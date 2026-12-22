// Adapter pencarian lowongan (JSearch via OpenWeb Ninja search-v2 dan fallback Careerjet).
// Privasi: permintaan ke API eksternal HANYA berisi kata kunci, lokasi, dan filter — tanpa data profil atau log API key.

import type { ApplyMethod, WorkType } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

export type DatePostedFilter = 'ALL' | 'TODAY' | '3DAYS' | 'WEEK' | 'MONTH';

export interface ProviderSearchQuery {
  q: string;
  location: string;
  workType: WorkType | 'ALL';
  datePosted: DatePostedFilter;
  page: number;
}

export interface NormalizedExternalJob {
  externalId: string;
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  description: string;
  requirements: string[];
  salaryRange: string | null;
  applyMethod: ApplyMethod;
  applyTarget: string;
  deadline: string | null;
  postedAt: string | null;
}

export interface JobSearchProvider {
  readonly name: string;
  isConfigured(): boolean;
  search(query: ProviderSearchQuery): Promise<NormalizedExternalJob[]>;
}

const DATE_POSTED_MAP: Record<DatePostedFilter, string> = {
  ALL: 'all',
  TODAY: 'today',
  '3DAYS': '3days',
  WEEK: 'week',
  MONTH: 'month',
};

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

function detectWorkType(text: string, isRemoteFlag?: boolean): WorkType {
  if (isRemoteFlag) return 'REMOTE';
  const lower = text.toLowerCase();
  if (lower.includes('remote') || lower.includes('wfh')) return 'REMOTE';
  if (lower.includes('hybrid')) return 'HYBRID';
  return 'ONSITE';
}

function detectApplyInfo(rawLink: string, description: string): {
  applyMethod: ApplyMethod;
  applyTarget: string;
} {
  if (rawLink && /^https?:\/\//i.test(rawLink.trim())) {
    return { applyMethod: 'PORTAL', applyTarget: rawLink.trim() };
  }
  const emailMatch = EMAIL_PATTERN.exec(description);
  if (emailMatch) {
    return { applyMethod: 'EMAIL', applyTarget: emailMatch[0] };
  }
  return { applyMethod: 'PORTAL', applyTarget: rawLink?.trim() || 'https://example.com' };
}

/** Menghapus nilai API key dari teks galat sebelum dicatat ke log atau dikirim ke UI. */
function sanitizeErrorText(raw: string, secret: string): string {
  const trimmed = raw.trim().slice(0, 300);
  if (!secret) return trimmed;
  return trimmed.split(secret).join('[REDACTED]');
}

/** Mengekstrak pesan galat singkat dari body respons HTTP penyedia lowongan. */
async function readProviderErrorMessage(response: Response, secret: string): Promise<string> {
  try {
    const text = await response.text();
    if (!text) return response.statusText || 'Respons kosong';
    try {
      const json = JSON.parse(text) as { message?: unknown; error?: { message?: unknown } | string };
      const msg =
        typeof json.error === 'object' && json.error?.message
          ? String(json.error.message)
          : typeof json.error === 'string'
            ? json.error
            : json.message
              ? String(json.message)
              : text;
      return sanitizeErrorText(msg, secret);
    } catch {
      return sanitizeErrorText(text, secret);
    }
  } catch {
    return response.statusText || 'Gagal membaca respons galat';
  }
}

/** Implementasi default penyedia JSearch melalui OpenWeb Ninja search-v2 (timeout 10 detik, tanpa logging API key). */
export class JSearchProvider implements JobSearchProvider {
  readonly name = 'JSearch';

  isConfigured(): boolean {
    return Boolean(env.OPENWEBNINJA_API_KEY);
  }

  async search(query: ProviderSearchQuery): Promise<NormalizedExternalJob[]> {
    if (!env.OPENWEBNINJA_API_KEY) {
      throw new AppError(
        503,
        'JOB_SEARCH_NOT_CONFIGURED',
        'Sumber pencarian lowongan belum dikonfigurasi pada server.'
      );
    }

    const keyword = query.q.trim() || 'developer';
    const targetLocation = query.location.trim() || 'Indonesia';
    const formattedQuery = `${keyword} jobs in ${targetLocation}`;
    const url = new URL('https://api.openwebninja.com/jsearch/search-v2');
    url.searchParams.set('query', formattedQuery);
    url.searchParams.set('country', 'id');
    url.searchParams.set('num_pages', '1');
    url.searchParams.set('date_posted', DATE_POSTED_MAP[query.datePosted] ?? 'all');
    if (query.workType === 'REMOTE') {
      // Endpoint OpenWeb Ninja search-v2 memakai parameter work_from_home untuk filter remote.
      url.searchParams.set('work_from_home', 'true');
    }

    // Log URL tanpa API key untuk memudahkan diagnosa alur pencarian.
    console.info(`[JSearch] GET ${url.toString()}`);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'x-api-key': env.OPENWEBNINJA_API_KEY,
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const detail = await readProviderErrorMessage(response, env.OPENWEBNINJA_API_KEY);
      // Catat status dan pesan galat untuk diagnosa tanpa pernah mencatat OPENWEBNINJA_API_KEY.
      console.error(`[JSearch] HTTP ${response.status}: ${detail}`);
      throw new AppError(
        502,
        'JOB_SEARCH_UPSTREAM_ERROR',
        `Pencarian JSearch gagal (HTTP ${response.status}): ${detail}`
      );
    }

    const payload = (await response.json()) as {
      status?: string;
      error?: { message?: unknown; code?: unknown } | string;
      data?: Array<Record<string, unknown>> | { jobs?: Array<Record<string, unknown>> };
    };

    if (payload.status === 'ERROR') {
      const rawMsg =
        typeof payload.error === 'object' && payload.error?.message
          ? String(payload.error.message)
          : typeof payload.error === 'string'
            ? payload.error
            : 'Permintaan ditolak oleh JSearch.';
      const detail = sanitizeErrorText(rawMsg, env.OPENWEBNINJA_API_KEY);
      console.error(`[JSearch] status=ERROR: ${detail}`);
      throw new AppError(502, 'JOB_SEARCH_UPSTREAM_ERROR', `Pencarian JSearch gagal: ${detail}`);
    }

    // OpenWeb Ninja search-v2 mengembalikan array lowongan di data.jobs (tetap dukung fallback array data langsung).
    const rows = Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(payload.data?.jobs)
        ? payload.data.jobs
        : [];
    console.info(`[JSearch] diterima=${rows.length}`);

    const mapped = rows.map((item, idx) => {
      const title = String(item.job_title ?? '').trim() || 'Posisi Tidak Disebutkan';
      const company = String(item.employer_name ?? '').trim() || 'Perusahaan';
      const city = String(item.job_city ?? '').trim();
      const country = String(item.job_country ?? '').trim();
      const jobLocation = String(item.job_location ?? '').trim();
      const location =
        jobLocation || [city, country].filter(Boolean).join(', ') || targetLocation;
      const description = String(item.job_description ?? '').trim();
      const highlights = item.job_highlights as { Qualifications?: unknown } | undefined;
      const qualifications = Array.isArray(highlights?.Qualifications)
        ? highlights.Qualifications.filter((q): q is string => typeof q === 'string')
        : [];
      const applyLink = String(item.job_apply_link ?? '').trim();
      const { applyMethod, applyTarget } = detectApplyInfo(applyLink, description);

      const minSal = typeof item.job_min_salary === 'number' ? item.job_min_salary : null;
      const maxSal = typeof item.job_max_salary === 'number' ? item.job_max_salary : null;
      const currency = String(item.job_salary_currency ?? 'IDR');
      const salaryString =
        typeof item.job_salary_string === 'string' ? item.job_salary_string.trim() : '';
      const salaryRange =
        minSal && maxSal
          ? `${currency} ${minSal.toLocaleString('id-ID')} – ${maxSal.toLocaleString('id-ID')}`
          : salaryString || null;

      const postedIso =
        typeof item.job_posted_at_datetime_utc === 'string'
          ? item.job_posted_at_datetime_utc.slice(0, 10)
          : null;

      return {
        externalId: String(item.job_id ?? `jsearch-${idx}-${title}-${company}`),
        title,
        company,
        location,
        workType: detectWorkType(`${title} ${location} ${description}`, Boolean(item.job_is_remote)),
        description,
        requirements: qualifications,
        salaryRange,
        applyMethod,
        applyTarget,
        deadline: null,
        postedAt: postedIso,
      };
    });

    console.info(`[JSearch] setelah_pemetaan=${mapped.length}`);
    return mapped;
  }
}

/** Implementasi fallback penyedia Careerjet (hanya aktif bila CAREERJET_AFFID diisi di .env). */
export class CareerjetProvider implements JobSearchProvider {
  readonly name = 'Careerjet';

  isConfigured(): boolean {
    return Boolean(env.CAREERJET_AFFID);
  }

  async search(query: ProviderSearchQuery): Promise<NormalizedExternalJob[]> {
    if (!env.CAREERJET_AFFID) {
      throw new AppError(
        503,
        'JOB_SEARCH_NOT_CONFIGURED',
        'Fallback pencarian Careerjet belum dikonfigurasi.'
      );
    }

    const url = new URL('http://public.api.careerjet.net/search');
    url.searchParams.set('affid', env.CAREERJET_AFFID);
    url.searchParams.set('locale_code', 'id_ID');
    url.searchParams.set('keywords', query.q.trim() || 'developer');
    if (query.location.trim()) {
      url.searchParams.set('location', query.location.trim());
    }
    url.searchParams.set('page', String(query.page));

    const response = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      throw new AppError(
        502,
        'JOB_SEARCH_UPSTREAM_ERROR',
        'Fallback Careerjet sedang tidak dapat diakses.'
      );
    }

    const payload = (await response.json()) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(payload.jobs) ? payload.jobs : [];

    return rows.map((item, idx) => {
      const title = String(item.title ?? '').trim() || 'Posisi Tidak Disebutkan';
      const company = String(item.company ?? '').trim() || 'Perusahaan';
      const location = String(item.locations ?? '').trim() || 'Indonesia';
      const description = String(item.description ?? '').trim();
      const applyLink = String(item.url ?? '').trim();
      const { applyMethod, applyTarget } = detectApplyInfo(applyLink, description);

      return {
        externalId: `careerjet-${idx}-${title}-${company}-${location}`.slice(0, 191),
        title,
        company,
        location,
        workType: detectWorkType(`${title} ${location} ${description}`),
        description,
        requirements: [],
        salaryRange: item.salary ? String(item.salary) : null,
        applyMethod,
        applyTarget,
        deadline: null,
        postedAt: null,
      };
    });
  }
}
