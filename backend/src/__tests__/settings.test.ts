// Tes integrasi API Pengaturan: default DB kosong, simpan preferensi/bahasa, validasi Zod, dan tidak membocorkan secret .env.

import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

describe('API Pengaturan (/api/settings)', () => {
  const app = createApp();

  beforeAll(async () => {
    await prisma.userSettings.deleteMany();
    await prisma.gmailConnection.deleteMany();
    await prisma.searchQuotaUsage.deleteMany();
  });

  it('GET /api/settings pada DB kosong mengembalikan default valid dan kuota used 0', async () => {
    const res = await request(app).get('/api/settings');

    expect(res.status).toBe(200);
    expect(res.body.preferences).toEqual({
      targetRoles: [],
      preferredLocations: [],
      workTypes: [],
      minMatchScore: 60,
    });
    expect(res.body.documentLanguage).toBe('ID');
    expect(res.body.quota.limit).toBe(env.JOB_SEARCH_MONTHLY_QUOTA);
    expect(res.body.quota.used).toBe(0);
    expect(res.body.quota.remaining).toBe(env.JOB_SEARCH_MONTHLY_QUOTA);
    expect(res.body.gmail.connected).toBe(false);
  });

  it('PUT /api/settings menyimpan preferensi dan bahasa EN secara persisten', async () => {
    const payload = {
      preferences: {
        targetRoles: ['Frontend Developer'],
        preferredLocations: ['Bandung', 'Remote'],
        workTypes: ['HYBRID', 'REMOTE'],
        minMatchScore: 75,
      },
      documentLanguage: 'EN',
    };

    const putRes = await request(app).put('/api/settings').send(payload);
    expect(putRes.status).toBe(200);
    expect(putRes.body.preferences).toEqual(payload.preferences);
    expect(putRes.body.documentLanguage).toBe('EN');

    const getRes = await request(app).get('/api/settings');
    expect(getRes.status).toBe(200);
    expect(getRes.body.preferences.minMatchScore).toBe(75);
    expect(getRes.body.documentLanguage).toBe('EN');
  });

  it('PUT /api/settings menolak minMatchScore di luar 0-100 atau bahasa selain ID/EN', async () => {
    const badScore = await request(app).put('/api/settings').send({
      preferences: {
        targetRoles: [],
        preferredLocations: [],
        workTypes: [],
        minMatchScore: 105,
      },
      documentLanguage: 'ID',
    });
    expect(badScore.status).toBe(400);
    expect(badScore.body.error.code).toBe('VALIDATION_ERROR');

    const badLang = await request(app).put('/api/settings').send({
      preferences: {
        targetRoles: [],
        preferredLocations: [],
        workTypes: [],
        minMatchScore: 60,
      },
      documentLanguage: 'JP',
    });
    expect(badLang.status).toBe(400);
    expect(badLang.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/settings tidak pernah membocorkan secret API key dari .env', async () => {
    const prevAiKey = env.AI_API_KEY;
    const prevOpenWebKey = env.OPENWEBNINJA_API_KEY;
    const prevClientId = env.GOOGLE_CLIENT_ID;
    const prevSecret = env.GOOGLE_CLIENT_SECRET;
    const prevEncKey = env.TOKEN_ENCRYPTION_KEY;

    (env as { AI_API_KEY: string }).AI_API_KEY = 'SUPER_SECRET_AI_KEY_TEST';
    (env as { OPENWEBNINJA_API_KEY: string }).OPENWEBNINJA_API_KEY = 'SUPER_SECRET_OPENWEB_KEY_TEST';
    (env as { GOOGLE_CLIENT_ID: string }).GOOGLE_CLIENT_ID = '';
    (env as { GOOGLE_CLIENT_SECRET: string }).GOOGLE_CLIENT_SECRET = 'SUPER_SECRET_GOOGLE_TEST';
    (env as { TOKEN_ENCRYPTION_KEY: string }).TOKEN_ENCRYPTION_KEY = 'SUPER_SECRET_ENC_TEST';

    try {
      const res = await request(app).get('/api/settings');
      expect(res.status).toBe(200);
      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('SUPER_SECRET_AI_KEY_TEST');
      expect(raw).not.toContain('SUPER_SECRET_OPENWEB_KEY_TEST');
      expect(raw).not.toContain('SUPER_SECRET_GOOGLE_TEST');
      expect(raw).not.toContain('SUPER_SECRET_ENC_TEST');
      expect(res.body.integrations.aiConfigured).toBe(true);
      expect(res.body.integrations.jobSearchConfigured).toBe(true);
      expect(res.body.gmail.configured).toBe(false); // GOOGLE_CLIENT_ID dikosongkan pada tes ini
    } finally {
      (env as { AI_API_KEY: string }).AI_API_KEY = prevAiKey;
      (env as { OPENWEBNINJA_API_KEY: string }).OPENWEBNINJA_API_KEY = prevOpenWebKey;
      (env as { GOOGLE_CLIENT_ID: string }).GOOGLE_CLIENT_ID = prevClientId;
      (env as { GOOGLE_CLIENT_SECRET: string }).GOOGLE_CLIENT_SECRET = prevSecret;
      (env as { TOKEN_ENCRYPTION_KEY: string }).TOKEN_ENCRYPTION_KEY = prevEncKey;
    }
  });
});
