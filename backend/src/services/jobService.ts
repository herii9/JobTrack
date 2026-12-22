// Layanan Prisma untuk lowongan (JobPosting): list/filter, detail, tambah manual, simpan idempoten ke tracker, dan lewati.

import type {
  ApplyMethod,
  JobCardState,
  JobPosting,
  JobSource,
  WorkType,
} from '@prisma/client';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export interface CreateJobPayload {
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  description: string;
  requirements: string[];
  salaryRange?: string | null;
  applyMethod: ApplyMethod;
  applyTarget: string;
  subjectFormat?: string | null;
  deadline?: string | null;
  source?: JobSource;
}

export interface ListJobsFilter {
  cardState?: JobCardState;
  q?: string;
  location?: string;
  workType?: WorkType;
  sort?: 'relevance' | 'date' | 'salary';
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function toDateOnly(value: Date | null): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

/** Mengubah baris JobPosting Prisma menjadi DTO JobDetail yang identik dengan kontrak frontend. */
export function mapJobDetail(row: JobPosting) {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    workType: row.workType,
    description: row.description,
    requirements: toStringArray(row.requirements),
    salaryRange: row.salaryRange ?? null,
    applyMethod: row.applyMethod,
    applyTarget: row.applyTarget,
    subjectFormat: row.subjectFormat ?? null,
    deadline: toDateOnly(row.deadline),
    postedAt: toDateOnly(row.postedAt),
    source: row.source,
    matchScore: row.matchScore,
    matchReason: row.matchReason,
    matchedSkills: toStringArray(row.matchedSkills),
    missingSkills: toStringArray(row.missingSkills),
    cardState: row.cardState,
  };
}

function parseOptionalDate(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const date = new Date(raw.length === 10 ? `${raw}T00:00:00.000Z` : raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseMaxSalary(salaryRange: string | null): number {
  if (!salaryRange) return -1;
  const matches = salaryRange.match(/\d[\d.]*/g);
  if (!matches) return -1;
  const nums = matches.map((m) => Number(m.replace(/\./g, ''))).filter(Number.isFinite);
  return nums.length > 0 ? Math.max(...nums) : -1;
}

export async function listJobs(filter: ListJobsFilter = {}) {
  const rows = await prisma.jobPosting.findMany({
    where: {
      ...(filter.cardState ? { cardState: filter.cardState } : {}),
      ...(filter.workType ? { workType: filter.workType } : {}),
    },
    orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }],
  });

  const q = filter.q?.trim().toLowerCase() ?? '';
  const loc = filter.location?.trim().toLowerCase() ?? '';

  const filtered = rows.filter((row) => {
    if (q) {
      const haystack = `${row.title} ${row.company} ${row.description}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (loc && !row.location.toLowerCase().includes(loc)) {
      return false;
    }
    return true;
  });

  if (filter.sort === 'date') {
    filtered.sort(
      (a, b) =>
        (b.postedAt?.getTime() ?? b.createdAt.getTime()) -
        (a.postedAt?.getTime() ?? a.createdAt.getTime())
    );
  } else if (filter.sort === 'salary') {
    filtered.sort((a, b) => parseMaxSalary(b.salaryRange) - parseMaxSalary(a.salaryRange));
  }

  return filtered.map(mapJobDetail);
}

export async function getJobById(jobId: number) {
  const row = await prisma.jobPosting.findUnique({ where: { id: jobId } });
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }
  return mapJobDetail(row);
}

export async function createJob(input: CreateJobPayload) {
  const created = await prisma.jobPosting.create({
    data: {
      title: input.title,
      company: input.company,
      location: input.location,
      workType: input.workType,
      description: input.description,
      requirements: input.requirements,
      salaryRange: input.salaryRange ?? null,
      applyMethod: input.applyMethod,
      applyTarget: input.applyTarget,
      subjectFormat: input.subjectFormat ?? null,
      deadline: parseOptionalDate(input.deadline),
      postedAt: new Date(),
      source: input.source ?? 'MANUAL',
      matchScore: 0,
      matchReason: '',
      matchedSkills: [],
      missingSkills: [],
      cardState: 'ACTIVE',
    },
  });
  return mapJobDetail(created);
}

/** Menyimpan lowongan ke tracker secara idempoten tanpa menurunkan status aplikasi yang sudah lebih maju. */
export async function saveJob(jobId: number) {
  const job = await prisma.jobPosting.findUnique({ where: { id: jobId } });
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  const [updatedJob, application] = await prisma.$transaction([
    prisma.jobPosting.update({
      where: { id: jobId },
      data: { cardState: 'SAVED' },
    }),
    prisma.application.upsert({
      where: { jobPostingId: jobId },
      update: {},
      create: {
        jobPostingId: jobId,
        status: 'DISIMPAN',
        notes: '',
      },
      include: {
        jobPosting: { include: { document: { select: { id: true } } } },
      },
    }),
  ]);

  return {
    job: mapJobDetail(updatedJob),
    application: {
      id: application.id,
      jobId: application.jobPostingId,
      status: application.status,
      appliedAt: toDateOnly(application.appliedAt),
      notes: application.notes,
      statusUpdatedAt: application.statusUpdatedAt.toISOString(),
      hasDocument: Boolean(application.jobPosting.document),
      job: mapJobDetail(application.jobPosting),
    },
  };
}

export async function skipJob(jobId: number) {
  await prisma.jobPosting.update({
    where: { id: jobId },
    data: { cardState: 'SKIPPED' },
  });
}
