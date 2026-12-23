// Layanan Prisma untuk pengaturan user (id=1), status koneksi Gmail, status integrasi .env (tanpa membocorkan rahasia), dan kuota bulanan.

import type { DocumentLanguage, WorkType } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { getCurrentCycle, getQuotaInfo } from './quotaService.js';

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
  return getCurrentCycle(now);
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
  const [gmailConn, quota] = await Promise.all([
    prisma.gmailConnection.findUnique({ where: { id: SETTINGS_SINGLETON_ID } }),
    getQuotaInfo(),
  ]);

  // Hanya kirim status boolean dan nama publik; jangan pernah menyertakan nilai API key/secret di respons.
  const gmailConfigured = Boolean(
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.TOKEN_ENCRYPTION_KEY
  );
  const jobSearchConfigured = quota.configured;
  const aiConfigured = Boolean(env.AI_API_KEY);
  const jobSearchProviderName = env.OPENWEBNINJA_API_KEY
    ? env.CAREERJET_AFFID
      ? 'JSearch (OpenWeb Ninja) + Fallback Careerjet'
      : 'JSearch (OpenWeb Ninja)'
    : env.CAREERJET_AFFID
      ? 'Careerjet'
      : 'JSearch (OpenWeb Ninja)';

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
      jobSearchProviderName,
      aiConfigured,
      aiModelName: env.AI_MODEL || 'Belum diatur',
    },
    quota,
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
