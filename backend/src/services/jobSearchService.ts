// Orkestrasi pencarian lowongan: muat awal hemat kuota, cache 24 jam, deduplikasi, fallback Careerjet/DB, dan scoring awal.

import crypto from 'node:crypto';
import type { JobPosting, WorkType } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { mapJobDetail } from './jobService.js';
import {
  CareerjetProvider,
  JSearchProvider,
  type DatePostedFilter,
  type JobSearchProvider,
  type NormalizedExternalJob,
} from './jobSearchProvider.js';
import { scoreJobAgainstProfile } from './matchScorer.js';
import { ensureProfile } from './profileService.js';
import { getQuotaInfo, incrementQuotaUsage, type SearchQuotaInfo } from './quotaService.js';
import { ensureSettings } from './settingsService.js';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const DATE_POSTED_MAX_DAYS: Record<Exclude<DatePostedFilter, 'ALL'>, number> = {
  TODAY: 1,
  '3DAYS': 3,
  WEEK: 7,
  MONTH: 30,
};

export interface JobSearchInput {
  q?: string;
  location?: string;
  workType?: WorkType | 'ALL';
  datePosted?: DatePostedFilter;
  sort?: 'relevance' | 'date' | 'salary';
  triggerSearch?: boolean;
  page?: number;
}

export interface JobSearchResult {
  items: ReturnType<typeof mapJobDetail>[];
  quota: SearchQuotaInfo;
  quotaExhausted: boolean;
  fromCache: boolean;
  fallbackFromDb?: boolean;
  errorMessage?: string;
}

export interface JobSearchService {
  searchJobs(input: JobSearchInput): Promise<JobSearchResult>;
}

/** Menghasilkan kunci cache SHA-256 dari parameter pencarian ter-normalisasi (tanpa data profil). */
function buildCacheKey(params: {
  q: string;
  location: string;
  workType: string;
  datePosted: string;
  page: number;
}): string {
  const normalized = JSON.stringify({
    q: params.q.trim().toLowerCase(),
    location: params.location.trim().toLowerCase(),
    workType: params.workType,
    datePosted: params.datePosted,
    page: params.page,
  });
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

/** Menyaring duplikat berdasarkan externalId dan pasangan normalisasi title|company|location. */
export function deduplicateJobs(jobs: NormalizedExternalJob[]): NormalizedExternalJob[] {
  const seenExternalIds = new Set<string>();
  const seenTriples = new Set<string>();
  const unique: NormalizedExternalJob[] = [];

  for (const job of jobs) {
    const extKey = job.externalId.trim().toLowerCase();
    const tripleKey = `${job.title.trim().toLowerCase()}|${job.company
      .trim()
      .toLowerCase()}|${job.location.trim().toLowerCase()}`;

    if (seenExternalIds.has(extKey) || seenTriples.has(tripleKey)) {
      continue;
    }
    seenExternalIds.add(extKey);
    seenTriples.add(tripleKey);
    unique.push(job);
  }
  return unique;
}

function parseMaxSalary(salaryRange: string | null): number {
  if (!salaryRange) return -1;
  const matches = salaryRange.match(/\d[\d.]*/g);
  if (!matches) return -1;
  const nums = matches.map((m) => Number(m.replace(/\./g, ''))).filter(Number.isFinite);
  return nums.length > 0 ? Math.max(...nums) : -1;
}

function parseOptionalDate(raw: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const parsed = new Date(raw.length === 10 ? `${raw}T00:00:00.000Z` : raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sortJobRows(rows: JobPosting[], sort: 'relevance' | 'date' | 'salary'): JobPosting[] {
  const copy = [...rows];
  if (sort === 'date') {
    copy.sort(
      (a, b) =>
        (b.postedAt?.getTime() ?? b.createdAt.getTime()) -
        (a.postedAt?.getTime() ?? a.createdAt.getTime())
    );
  } else if (sort === 'salary') {
    copy.sort((a, b) => parseMaxSalary(b.salaryRange) - parseMaxSalary(a.salaryRange));
  } else {
    copy.sort((a, b) => b.matchScore - a.matchScore || b.createdAt.getTime() - a.createdAt.getTime());
  }
  return copy;
}

/** Menormalisasi nama lokasi Indonesia/Inggris agar variasi penulisan (Jakarta, South Jakarta, Jakarta Selatan) tetap cocok. */
export function normalizeLocationText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\bselatan\b/g, 'south')
    .replace(/\butara\b/g, 'north')
    .replace(/\btimur\b/g, 'east')
    .replace(/\bbarat\b/g, 'west')
    .replace(/\bpusat\b/g, 'central')
    .replace(/\b(kota|kabupaten|provinsi|daerah khusus ibukota|dki)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function matchesLocationFilter(jobLocation: string, filterLocation: string): boolean {
  const normFilter = normalizeLocationText(filterLocation);
  if (!normFilter) return true;
  const normJob = normalizeLocationText(jobLocation);
  if (normJob.includes(normFilter) || normFilter.includes(normJob)) return true;

  const filterTokens = normFilter.split(' ').filter((t) => t.length >= 2);
  return filterTokens.every((token) => normJob.includes(token));
}

/** Membaca lowongan tersimpan dari MySQL (mengecualikan SKIPPED) tanpa memanggil API eksternal. */
async function querySavedSearchJobs(input: {
  q: string;
  location: string;
  workType: WorkType | 'ALL';
  datePosted: DatePostedFilter;
  sort: 'relevance' | 'date' | 'salary';
  includeAllSources?: boolean;
}) {
  const rows = await prisma.jobPosting.findMany({
    where: {
      ...(input.includeAllSources ? {} : { source: 'SEARCH' }),
      cardState: { not: 'SKIPPED' },
      ...(input.workType !== 'ALL' ? { workType: input.workType } : {}),
    },
    orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }],
  });

  const qLower = input.q.trim().toLowerCase();
  const maxDays =
    input.datePosted !== 'ALL' ? DATE_POSTED_MAX_DAYS[input.datePosted] : null;
  const nowMs = Date.now();

  const filtered = rows.filter((row) => {
    if (qLower) {
      const hay = `${row.title} ${row.company} ${row.description}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    if (input.location.trim() && !matchesLocationFilter(row.location, input.location)) {
      return false;
    }
    if (maxDays !== null) {
      const refTime = row.postedAt?.getTime() ?? row.createdAt.getTime();
      const diffDays = (nowMs - refTime) / (24 * 60 * 60 * 1000);
      if (diffDays > maxDays) return false;
    }
    return true;
  });

  return sortJobRows(filtered, input.sort).map(mapJobDetail);
}

/** Factory service pencarian agar penyedia eksternal dapat di-mock dengan bersih pada automated test. */
export function createJobSearchService(
  primaryProvider: JobSearchProvider = new JSearchProvider(),
  fallbackProvider: JobSearchProvider = new CareerjetProvider()
): JobSearchService {
  async function persistNormalizedJobs(uniqueJobs: NormalizedExternalJob[]): Promise<number[]> {
    await ensureProfile();
    const [profile, settings] = await Promise.all([
      prisma.profile.findUniqueOrThrow({
        where: { id: 1 },
        include: { skills: true },
      }),
      ensureSettings(),
    ]);

    const scoreSettings = {
      targetRoles: Array.isArray(settings.targetRoles) ? (settings.targetRoles as string[]) : [],
      preferredLocations: Array.isArray(settings.preferredLocations)
        ? (settings.preferredLocations as string[])
        : [],
      workTypes: Array.isArray(settings.workTypes) ? (settings.workTypes as WorkType[]) : [],
    };

    const jobIds: number[] = [];

    for (const item of uniqueJobs) {
      const score = scoreJobAgainstProfile(
        {
          title: item.title,
          location: item.location,
          workType: item.workType,
          description: item.description,
          requirements: item.requirements,
        },
        { skills: profile.skills },
        scoreSettings
      );

      // Upsert berdasarkan externalId; pertahankan cardState bila sudah SAVED/SKIPPED.
      // Lowongan baru masuk ke Tracker HANYA setelah pengguna menyimpannya secara manual.
      const saved = await prisma.jobPosting.upsert({
        where: { externalId: item.externalId },
        update: {
          title: item.title,
          company: item.company,
          location: item.location,
          workType: item.workType,
          description: item.description,
          requirements: item.requirements,
          salaryRange: item.salaryRange,
          matchScore: score.matchScore,
          matchReason: score.matchReason,
          matchedSkills: score.matchedSkills,
          missingSkills: score.missingSkills,
        },
        create: {
          externalId: item.externalId,
          title: item.title,
          company: item.company,
          location: item.location,
          workType: item.workType,
          description: item.description,
          requirements: item.requirements,
          salaryRange: item.salaryRange,
          applyMethod: item.applyMethod,
          applyTarget: item.applyTarget,
          deadline: parseOptionalDate(item.deadline),
          postedAt: parseOptionalDate(item.postedAt) ?? new Date(),
          source: 'SEARCH',
          matchScore: score.matchScore,
          matchReason: score.matchReason,
          matchedSkills: score.matchedSkills,
          missingSkills: score.missingSkills,
          cardState: 'ACTIVE',
        },
      });
      jobIds.push(saved.id);
    }

    return jobIds;
  }

  return {
    async searchJobs(input: JobSearchInput): Promise<JobSearchResult> {
      const q = input.q?.trim() ?? '';
      const location = input.location?.trim() ?? '';
      const workType = input.workType ?? 'ALL';
      const datePosted = input.datePosted ?? 'ALL';
      const sort = input.sort ?? 'relevance';
      const triggerSearch = input.triggerSearch === true;
      const page = input.page ?? 1;

      const currentQuota = await getQuotaInfo();

      // Muat awal halaman (triggerSearch=false): hanya baca hasil tersimpan di DB tanpa memotong kuota.
      if (!triggerSearch) {
        const items = await querySavedSearchJobs({ q, location, workType, datePosted, sort });
        return {
          items,
          quota: currentQuota,
          quotaExhausted: currentQuota.exhausted,
          fromCache: false,
        };
      }

      // Saat kata kunci/lokasi kosong, pakai preferensi Pengaturan lalu default "developer" dan "Indonesia".
      const settings = await ensureSettings();
      const prefRoles = Array.isArray(settings.targetRoles) ? (settings.targetRoles as string[]) : [];
      const prefLocs = Array.isArray(settings.preferredLocations)
        ? (settings.preferredLocations as string[])
        : [];
      const effectiveQ = q || prefRoles[0]?.trim() || 'developer';
      const effectiveLocation = location || prefLocs[0]?.trim() || 'Indonesia';

      const cacheKey = buildCacheKey({
        q: effectiveQ,
        location: effectiveLocation,
        workType,
        datePosted,
        page,
      });
      const cached = await prisma.jobSearchCache.findUnique({ where: { cacheKey } });

      // Cache hit 24 jam hanya dipakai bila tidak kosong agar cache gagal/kosong tidak mengunci hasil 0.
      const cachedResults = cached?.results as { jobIds?: unknown } | null;
      const cachedJobIds = Array.isArray(cachedResults?.jobIds)
        ? cachedResults.jobIds.filter((id): id is number => typeof id === 'number')
        : [];

      if (cached && cached.expiresAt.getTime() > Date.now() && cachedJobIds.length > 0) {
        const rows = await prisma.jobPosting.findMany({
          where: {
            id: { in: cachedJobIds },
            cardState: { not: 'SKIPPED' },
          },
        });

        console.info(
          `[JobSearch] cache_hit=true ids=${cachedJobIds.length} setelah_filter=${rows.length}`
        );

        return {
          items: sortJobRows(rows, sort).map(mapJobDetail),
          quota: currentQuota,
          quotaExhausted: currentQuota.exhausted,
          fromCache: true,
        };
      }

      let rawJobs: NormalizedExternalJob[] | null = null;
      let usedPrimaryQuota = false;
      let lastErrorMessage: string | undefined;

      // Coba penyedia utama (JSearch) hanya bila terkonfigurasi dan kuota masih tersisa.
      if (primaryProvider.isConfigured() && !currentQuota.exhausted) {
        try {
          rawJobs = await primaryProvider.search({
            q: effectiveQ,
            location: effectiveLocation,
            workType,
            datePosted,
            page,
          });
          usedPrimaryQuota = true;
        } catch (err) {
          lastErrorMessage =
            err instanceof Error ? err.message : 'Gagal menghubungi penyedia pencarian utama.';
          console.error(`[JobSearch] ${primaryProvider.name} gagal: ${lastErrorMessage}`);
          rawJobs = null;
        }
      }

      // Bila JSearch gagal atau kuota habis, jatuh ke Careerjet jika terkonfigurasi.
      if (rawJobs === null && fallbackProvider.isConfigured()) {
        try {
          rawJobs = await fallbackProvider.search({
            q: effectiveQ,
            location: effectiveLocation,
            workType,
            datePosted,
            page,
          });
        } catch (err) {
          const fallbackMsg =
            err instanceof Error ? err.message : 'Gagal menghubungi fallback Careerjet.';
          console.error(`[JobSearch] ${fallbackProvider.name} gagal: ${fallbackMsg}`);
          lastErrorMessage = lastErrorMessage ?? fallbackMsg;
          rawJobs = null;
        }
      }

      // Bila kedua penyedia tidak tersedia / kuota habis, kembalikan hasil tersimpan dari DB (PRD UC-1 Alternatif).
      if (rawJobs === null) {
        const fallbackItems = await querySavedSearchJobs({
          q: '',
          location: '',
          workType: 'ALL',
          datePosted: 'ALL',
          sort,
        });
        return {
          items: fallbackItems,
          quota: currentQuota,
          quotaExhausted: currentQuota.exhausted,
          fromCache: false,
          fallbackFromDb: true,
          ...(lastErrorMessage && !currentQuota.exhausted
            ? { errorMessage: lastErrorMessage }
            : {}),
        };
      }

      const uniqueJobs = deduplicateJobs(rawJobs);
      const jobIds = await persistNormalizedJobs(uniqueJobs);

      // Jangan menyimpan hasil kosong ke cache 24 jam agar pencarian berikutnya tetap bisa mengambil data baru.
      if (jobIds.length > 0) {
        await prisma.jobSearchCache.upsert({
          where: { cacheKey },
          update: {
            queryParams: { q: effectiveQ, location: effectiveLocation, workType, datePosted, page },
            results: { jobIds },
            expiresAt: new Date(Date.now() + CACHE_TTL_MS),
          },
          create: {
            cacheKey,
            queryParams: { q: effectiveQ, location: effectiveLocation, workType, datePosted, page },
            results: { jobIds },
            expiresAt: new Date(Date.now() + CACHE_TTL_MS),
          },
        });
      }

      const updatedQuota = usedPrimaryQuota ? await incrementQuotaUsage() : currentQuota;

      const rows =
        jobIds.length > 0
          ? await prisma.jobPosting.findMany({
              where: {
                id: { in: jobIds },
                cardState: { not: 'SKIPPED' },
              },
            })
          : [];

      console.info(
        `[JobSearch] diterima=${rawJobs.length} setelah_dedup=${uniqueJobs.length} tersimpan=${jobIds.length} setelah_filter=${rows.length}`
      );

      return {
        items: sortJobRows(rows, sort).map(mapJobDetail),
        quota: updatedQuota,
        quotaExhausted: updatedQuota.exhausted,
        fromCache: false,
      };
    },
  };
}
