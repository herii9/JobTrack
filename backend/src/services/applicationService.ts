// Layanan Prisma untuk Tracker lamaran (6 status tetap) dan agregasi ringkasan Dashboard real-time.

import type { ApplicationStatus, JobPosting } from '@prisma/client';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { mapJobDetail } from './jobService.js';

export const STATUS_ORDER: readonly ApplicationStatus[] = [
  'DISIMPAN',
  'DISIAPKAN',
  'TERKIRIM',
  'INTERVIEW',
  'DITERIMA',
  'DITOLAK',
] as const;

export interface ListApplicationsFilter {
  status?: ApplicationStatus | 'ALL';
  search?: string;
}

export interface UpdateApplicationPayload {
  status?: ApplicationStatus;
  appliedAt?: string | null;
  notes?: string;
}

function toDateOnly(value: Date | null): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

function mapApplication(row: {
  id: number;
  jobPostingId: number;
  status: ApplicationStatus;
  appliedAt: Date | null;
  notes: string;
  statusUpdatedAt: Date;
  jobPosting: JobPosting & { document: { id: number } | null };
}) {
  return {
    id: row.id,
    jobId: row.jobPostingId,
    status: row.status,
    appliedAt: toDateOnly(row.appliedAt),
    notes: row.notes,
    statusUpdatedAt: row.statusUpdatedAt.toISOString(),
    hasDocument: Boolean(row.jobPosting.document),
    job: mapJobDetail(row.jobPosting),
  };
}

export async function listApplications(filter: ListApplicationsFilter = {}) {
  const rows = await prisma.application.findMany({
    where:
      filter.status && filter.status !== 'ALL'
        ? { status: filter.status }
        : undefined,
    include: {
      jobPosting: { include: { document: { select: { id: true } } } },
    },
    orderBy: [{ statusUpdatedAt: 'desc' }, { id: 'desc' }],
  });

  const q = filter.search?.trim().toLowerCase() ?? '';
  const filtered = q
    ? rows.filter((row) =>
        `${row.jobPosting.title} ${row.jobPosting.company} ${row.notes}`
          .toLowerCase()
          .includes(q)
      )
    : rows;

  return filtered.map(mapApplication);
}

export async function updateApplication(id: number, input: UpdateApplicationPayload) {
  const existing = await prisma.application.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Data lamaran tidak ditemukan.');
  }

  let nextAppliedAt = existing.appliedAt;
  if (input.appliedAt !== undefined) {
    if (input.appliedAt === null || input.appliedAt.trim() === '') {
      nextAppliedAt = null;
    } else {
      const parsed = new Date(
        input.appliedAt.length === 10 ? `${input.appliedAt}T00:00:00.000Z` : input.appliedAt
      );
      nextAppliedAt = Number.isNaN(parsed.getTime()) ? existing.appliedAt : parsed;
    }
  } else if (input.status === 'TERKIRIM' && !existing.appliedAt) {
    // Saat pengguna menandai status Terkirim secara manual tanpa tanggal, isi otomatis tanggal hari ini.
    nextAppliedAt = new Date();
  }

  const statusChanged = input.status !== undefined && input.status !== existing.status;

  const updated = await prisma.application.update({
    where: { id },
    data: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      appliedAt: nextAppliedAt,
      ...(statusChanged ? { statusUpdatedAt: new Date() } : {}),
    },
    include: {
      jobPosting: { include: { document: { select: { id: true } } } },
    },
  });

  return mapApplication(updated);
}

/** Hanya dipanggil oleh aksi manual pengguna untuk menandai lamaran sebagai Terkirim. */
export async function markJobAsSubmitted(jobId: number) {
  const job = await prisma.jobPosting.findUnique({ where: { id: jobId } });
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Lowongan tidak ditemukan.');
  }

  const existing = await prisma.application.findUnique({ where: { jobPostingId: jobId } });
  const now = new Date();

  const saved = existing
    ? await prisma.application.update({
        where: { id: existing.id },
        data: {
          status: 'TERKIRIM',
          appliedAt: existing.appliedAt ?? now,
          statusUpdatedAt: now,
        },
        include: {
          jobPosting: { include: { document: { select: { id: true } } } },
        },
      })
    : await prisma.application.create({
        data: {
          jobPostingId: jobId,
          status: 'TERKIRIM',
          appliedAt: now,
          notes: '',
          statusUpdatedAt: now,
        },
        include: {
          jobPosting: { include: { document: { select: { id: true } } } },
        },
      });

  await prisma.jobPosting.update({
    where: { id: jobId },
    data: { cardState: 'SAVED' },
  });

  return mapApplication(saved);
}

export async function deleteApplication(id: number) {
  await prisma.application.delete({ where: { id } });
}

export async function getDashboardSummary() {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const startOfToday = new Date(`${todayIso}T00:00:00.000Z`);

  const [grouped, recommendationRows, deadlineRows] = await Promise.all([
    prisma.application.groupBy({
      by: ['status'],
      _count: { status: true },
    }),
    prisma.jobPosting.findMany({
      where: { cardState: { not: 'SKIPPED' } },
      orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }],
      take: 5,
    }),
    prisma.jobPosting.findMany({
      where: {
        deadline: { gte: startOfToday },
        cardState: { not: 'SKIPPED' },
      },
      include: { application: { select: { status: true } } },
      orderBy: { deadline: 'asc' },
      take: 5,
    }),
  ]);

  const countsByStatus: Record<ApplicationStatus, number> = {
    DISIMPAN: 0,
    DISIAPKAN: 0,
    TERKIRIM: 0,
    INTERVIEW: 0,
    DITERIMA: 0,
    DITOLAK: 0,
  };

  let totalApplications = 0;
  for (const row of grouped) {
    countsByStatus[row.status] = row._count.status;
    totalApplications += row._count.status;
  }

  const upcomingDeadlines = deadlineRows
    .filter((row): row is typeof row & { deadline: Date } => row.deadline !== null)
    .map((row) => {
      const daysRemaining = Math.max(
        0,
        Math.round((row.deadline.getTime() - startOfToday.getTime()) / (24 * 60 * 60 * 1000))
      );
      return {
        jobId: row.id,
        title: row.title,
        company: row.company,
        deadline: toDateOnly(row.deadline)!,
        daysRemaining,
        status: row.application?.status ?? null,
      };
    });

  return {
    todayDate: todayIso,
    totalApplications,
    countsByStatus,
    topRecommendations: recommendationRows.map(mapJobDetail),
    upcomingDeadlines,
  };
}
