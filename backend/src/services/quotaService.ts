// Layanan kuota pencarian lowongan: batas dan resetDay dari .env, pemakaian (usedCount) disimpan di MySQL SearchQuotaUsage.

import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export interface SearchQuotaInfo {
  limit: number;
  used: number;
  remaining: number;
  resetDate: string;
  exhausted: boolean;
  configured: boolean;
}

/** Menghitung periode YYYY-MM siklus berjalan dan tanggal reset berikutnya dari resetDay (1..28). */
export function getCurrentCycle(
  now = new Date(),
  resetDayInput = env.JOB_SEARCH_RESET_DAY
): { yearMonth: string; resetDate: string } {
  const year = now.getFullYear();
  const monthIndex = now.getMonth(); // 0..11
  const yearMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const resetDay = Math.min(28, Math.max(1, resetDayInput));
  let resetYear = year;
  let resetMonth = monthIndex + 1;

  if (now.getDate() >= resetDay) {
    resetMonth += 1;
    if (resetMonth > 12) {
      resetMonth = 1;
      resetYear += 1;
    }
  }

  const resetDate = `${resetYear}-${String(resetMonth).padStart(2, '0')}-${String(resetDay).padStart(2, '0')}`;
  return { yearMonth, resetDate };
}

/** Membaca status kuota bulan berjalan sebagai satu sumber kebenaran bagi /api/job-search/quota dan /api/settings. */
export async function getQuotaInfo(now = new Date()): Promise<SearchQuotaInfo> {
  const { yearMonth, resetDate } = getCurrentCycle(now);
  const row = await prisma.searchQuotaUsage.findUnique({ where: { yearMonth } });

  const limit = env.JOB_SEARCH_MONTHLY_QUOTA;
  const used = row?.usedCount ?? 0;
  const remaining = Math.max(0, limit - used);
  const configured = Boolean(env.OPENWEBNINJA_API_KEY || env.CAREERJET_AFFID);

  return {
    limit,
    used,
    remaining,
    resetDate,
    exhausted: remaining <= 0,
    configured,
  };
}

/** Menambah pemakaian kuota pencarian bulan berjalan sebesar 1 di MySQL. */
export async function incrementQuotaUsage(now = new Date()): Promise<SearchQuotaInfo> {
  const { yearMonth, resetDate } = getCurrentCycle(now);
  const updated = await prisma.searchQuotaUsage.upsert({
    where: { yearMonth },
    create: { yearMonth, usedCount: 1 },
    update: { usedCount: { increment: 1 } },
  });

  const limit = env.JOB_SEARCH_MONTHLY_QUOTA;
  const used = updated.usedCount;
  const remaining = Math.max(0, limit - used);
  const configured = Boolean(env.OPENWEBNINJA_API_KEY || env.CAREERJET_AFFID);

  return {
    limit,
    used,
    remaining,
    resetDate,
    exhausted: remaining <= 0,
    configured,
  };
}
