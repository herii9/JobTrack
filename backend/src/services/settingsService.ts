// Layanan Prisma untuk pengaturan user (id=1), status koneksi Gmail, status integrasi .env (tanpa membocorkan rahasia), dan kuota bulanan.

import type { DocumentLanguage, WorkType } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

const SETTINGS_SINGLETON_ID = 1;

export interface UpdateSettingsPayload {
  preferences: {
    targetRoles: string[];
    preferredLocations: string[];
    workTypes: WorkType[];
    minMatchScore: number;
  };
  documentLanguage: DocumentLanguage;
}

/** Menghitung periode YYYY-MM dan tanggal reset berikutnya dari JOB_SEARCH_RESET_DAY. */
export function getCurrentQuotaPeriod(now = new Date()): { yearMonth: string; resetDate: string } {
  const year = now.getFullYear();
  const monthIndex = now.getMonth(); // 0..11
  const yearMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const resetDay = Math.min(28, Math.max(1, env.JOB_SEARCH_RESET_DAY));
  let resetYear = year;
  let resetMonth = monthIndex + 1; // bulan ini (1..12)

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

/** Memastikan baris UserSettings singleton (id=1) selalu tersedia pada database kosong. */
export async function ensureSettings() {
  return prisma.userSettings.upsert({
    where: { id: SETTINGS_SINGLETON_ID },
    update: {},
    create: {
      id: SETTINGS_SINGLETON_ID,
      targetRoles: [],
      preferredLocations: [],
      workTypes: [],
      minMatchScore: 60,
      documentLanguage: 'ID',
    },
  });
}

async function buildSettingsResponse(row: Awaited<ReturnType<typeof ensureSettings>>) {
  const { yearMonth, resetDate } = getCurrentQuotaPeriod();
  const [gmailConn, quotaRow] = await Promise.all([
    prisma.gmailConnection.findUnique({ where: { id: SETTINGS_SINGLETON_ID } }),
    prisma.searchQuotaUsage.findUnique({ where: { yearMonth } }),
  ]);

  const limit = env.JOB_SEARCH_MONTHLY_QUOTA;
  const used = quotaRow?.usedCount ?? 0;
  const remaining = Math.max(0, limit - used);

  // Hanya kirim status boolean dan nama publik; jangan pernah menyertakan nilai API key/secret di respons.
  const gmailConfigured = Boolean(
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.TOKEN_ENCRYPTION_KEY
  );
  const jobSearchConfigured = Boolean(env.RAPIDAPI_KEY);
  const aiConfigured = Boolean(env.AI_API_KEY);

  return {
    preferences: {
      targetRoles: Array.isArray(row.targetRoles) ? (row.targetRoles as string[]) : [],
      preferredLocations: Array.isArray(row.preferredLocations)
        ? (row.preferredLocations as string[])
        : [],
      workTypes: Array.isArray(row.workTypes) ? (row.workTypes as WorkType[]) : [],
      minMatchScore: row.minMatchScore,
    },
    documentLanguage: row.documentLanguage,
    gmail: {
      configured: gmailConfigured,
      connected: Boolean(gmailConn?.encryptedRefreshToken),
      email: gmailConn?.email ?? null,
      connectedAt: gmailConn?.connectedAt ? gmailConn.connectedAt.toISOString() : null,
    },
    integrations: {
      jobSearchConfigured,
      jobSearchProviderName: 'JSearch (RapidAPI)',
      aiConfigured,
      aiModelName: env.AI_MODEL || 'Belum diatur',
    },
    quota: {
      limit,
      used,
      remaining,
      resetDate,
      exhausted: remaining <= 0,
      configured: jobSearchConfigured,
    },
  };
}

export async function getSettings() {
  const row = await ensureSettings();
  return buildSettingsResponse(row);
}

export async function updateSettings(input: UpdateSettingsPayload) {
  await ensureSettings();
  const updated = await prisma.userSettings.update({
    where: { id: SETTINGS_SINGLETON_ID },
    data: {
      targetRoles: input.preferences.targetRoles,
      preferredLocations: input.preferences.preferredLocations,
      workTypes: input.preferences.workTypes,
      minMatchScore: input.preferences.minMatchScore,
      documentLanguage: input.documentLanguage,
    },
  });
  return buildSettingsResponse(updated);
}
