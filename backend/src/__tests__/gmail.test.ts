// Tes unit crypto, MIME builder (4 kombinasi lampiran), cek statis anti-send & scope tunggal, serta integrasi API Gmail (mock googleapis & pdfService).

import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { decryptSecret, encryptSecret } from '../lib/crypto.js';
import { buildRawMimeEmail } from '../lib/mimeBuilder.js';
import { prisma } from '../lib/prisma.js';

const mockDraftsCreate = vi.fn();
const mockGetToken = vi.fn();
const mockGenerateAuthUrl = vi.fn();
const mockSetCredentials = vi.fn();
const mockOn = vi.fn();
const mockGetProfile = vi.fn();

vi.mock('googleapis', () => {
  return {
    google: {
      auth: {
        OAuth2: class MockOAuth2 {
          generateAuthUrl = mockGenerateAuthUrl;
          getToken = mockGetToken;
          setCredentials = mockSetCredentials;
          on = mockOn;
        },
      },
      gmail: () => ({
        users: {
          drafts: {
            create: mockDraftsCreate,
          },
          getProfile: mockGetProfile,
        },
      }),
    },
  };
});

const mockEnsureDocumentPdfBuffer = vi.fn();

vi.mock('../services/pdfService.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pdfService.js')>();
  return {
    ...actual,
    ensureDocumentPdfBuffer: (...args: unknown[]) => mockEnsureDocumentPdfBuffer(...args),
  };
});

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(`${padded}${'='.repeat(padLen)}`, 'base64').toString('utf8');
}

function collectTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (entry.name.endsWith('.ts')) {
      files.push(full);
    }
  }
  return files;
}

describe('Gmail OAuth & Draft Gmail (/api/gmail & /api/jobs/:jobId/gmail-draft)', () => {
  const app = createApp();
  let emailJobId = 0;
  let portalJobId = 0;
  const savedEnv = {
    GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET,
    TOKEN_ENCRYPTION_KEY: env.TOKEN_ENCRYPTION_KEY,
  };

  beforeAll(async () => {
    (env as { GOOGLE_CLIENT_ID: string }).GOOGLE_CLIENT_ID = 'test-client-id';
    (env as { GOOGLE_CLIENT_SECRET: string }).GOOGLE_CLIENT_SECRET = 'test-client-secret';
    (env as { TOKEN_ENCRYPTION_KEY: string }).TOKEN_ENCRYPTION_KEY = 'test-encryption-key-32-chars!!';

    await prisma.gmailConnection.deleteMany();
    await prisma.jobDocument.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();

    const emailJob = await prisma.jobPosting.create({
      data: {
        title: 'Frontend Developer',
        company: 'PT Mitra Data',
        location: 'Jakarta',
        workType: 'HYBRID',
        description: 'Membangun UI React.',
        requirements: ['React'],
        applyMethod: 'EMAIL',
        applyTarget: 'hr@mitradata.id',
        source: 'MANUAL',
        cardState: 'SAVED',
        matchedSkills: [],
        missingSkills: [],
      },
    });
    emailJobId = emailJob.id;

    await prisma.application.create({
      data: {
        jobPostingId: emailJobId,
        status: 'DISIAPKAN',
        notes: '',
      },
    });

    await prisma.jobDocument.create({
      data: {
        jobPostingId: emailJobId,
        cvMarkdown: '# CV',
        coverLetterMarkdown: 'Cover Letter',
        emailTo: 'hr@mitradata.id',
        emailSubject: 'Lamaran Frontend',
        emailBody: 'Halo tim rekrutmen.',
      },
    });

    const portalJob = await prisma.jobPosting.create({
      data: {
        title: 'Web Engineer',
        company: 'PT Portal',
        location: 'Remote',
        workType: 'REMOTE',
        description: 'Portal job.',
        requirements: [],
        applyMethod: 'PORTAL',
        applyTarget: 'https://karir.contoh.id/job/1',
        source: 'MANUAL',
        cardState: 'ACTIVE',
        matchedSkills: [],
        missingSkills: [],
      },
    });
    portalJobId = portalJob.id;
  });

  beforeEach(() => {
    mockDraftsCreate.mockReset();
    mockGetToken.mockReset();
    mockGenerateAuthUrl.mockReset();
    mockSetCredentials.mockReset();
    mockOn.mockReset();
    mockGetProfile.mockReset();
    mockEnsureDocumentPdfBuffer.mockReset();
  });

  afterAll(async () => {
    (env as { GOOGLE_CLIENT_ID: string }).GOOGLE_CLIENT_ID = savedEnv.GOOGLE_CLIENT_ID;
    (env as { GOOGLE_CLIENT_SECRET: string }).GOOGLE_CLIENT_SECRET = savedEnv.GOOGLE_CLIENT_SECRET;
    (env as { TOKEN_ENCRYPTION_KEY: string }).TOKEN_ENCRYPTION_KEY = savedEnv.TOKEN_ENCRYPTION_KEY;

    await prisma.gmailConnection.deleteMany();
    await prisma.jobDocument.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();
  });

  it('crypto round-trip encryptSecret/decryptSecret dan gagal saat ciphertext dimodifikasi', () => {
    const encrypted = encryptSecret('rahasia-refresh-token-123');
    expect(encrypted).not.toContain('rahasia-refresh-token-123');
    expect(decryptSecret(encrypted)).toBe('rahasia-refresh-token-123');

    const tampered = `${encrypted.slice(0, -1)}${encrypted.endsWith('a') ? 'b' : 'a'}`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('buildRawMimeEmail mendukung 4 kombinasi lampiran PDF', () => {
    const cvAtt = { filename: 'CV.pdf', mimeType: 'application/pdf', content: Buffer.from('%PDF-CV') };
    const clAtt = { filename: 'CL.pdf', mimeType: 'application/pdf', content: Buffer.from('%PDF-CL') };

    const none = decodeBase64Url(
      buildRawMimeEmail({ to: 'a@b.id', subject: 'Tes', body: 'Halo', attachments: [] })
    );
    expect(none).toContain('Content-Type: text/plain');
    expect(none).not.toContain('multipart/mixed');

    const cvOnly = decodeBase64Url(
      buildRawMimeEmail({ to: 'a@b.id', subject: 'Tes', body: 'Halo', attachments: [cvAtt] })
    );
    expect(cvOnly).toContain('multipart/mixed');
    expect(cvOnly).toContain('filename="CV.pdf"');
    expect(cvOnly).not.toContain('filename="CL.pdf"');

    const clOnly = decodeBase64Url(
      buildRawMimeEmail({ to: 'a@b.id', subject: 'Tes', body: 'Halo', attachments: [clAtt] })
    );
    expect(clOnly).toContain('multipart/mixed');
    expect(clOnly).not.toContain('filename="CV.pdf"');
    expect(clOnly).toContain('filename="CL.pdf"');

    const both = decodeBase64Url(
      buildRawMimeEmail({ to: 'a@b.id', subject: 'Tes', body: 'Halo', attachments: [cvAtt, clAtt] })
    );
    expect(both).toContain('filename="CV.pdf"');
    expect(both).toContain('filename="CL.pdf"');
  });

  it('tes statis keamanan: tidak ada pemanggilan fungsi pengiriman email di backend/src', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const tsFiles = collectTsFiles(srcDir);
    const forbiddenMessagesSend = `messages${'.'}send`;
    const forbiddenDraftsSend = `drafts${'.'}send`;

    for (const file of tsFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Ditemukan larangan di ${file}`).not.toContain(forbiddenMessagesSend);
      expect(content, `Ditemukan larangan di ${file}`).not.toContain(forbiddenDraftsSend);
    }
  });

  it('GET /api/gmail/auth-url hanya meminta scope gmail.compose', async () => {
    mockGenerateAuthUrl.mockImplementationOnce((opts: { scope: string[] }) => {
      return `https://accounts.google.com/o/oauth2/v2/auth?scope=${encodeURIComponent(
        opts.scope.join(' ')
      )}`;
    });

    const res = await request(app).get('/api/gmail/auth-url');
    expect(res.status).toBe(200);
    const url = new URL(res.body.authUrl as string);
    expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/gmail.compose');
    expect(res.body.authUrl).not.toContain('gmail.send');
    expect(res.body.authUrl).not.toContain('gmail.readonly');
    expect(res.body.authUrl).not.toContain('mail.google.com');
  });

  it('POST /api/jobs/:id/gmail-draft mengembalikan 412 GMAIL_NOT_CONNECTED saat belum terhubung', async () => {
    const res = await request(app)
      .post(`/api/jobs/${emailJobId}/gmail-draft`)
      .send({ attachCv: true, attachCoverLetter: true });

    expect(res.status).toBe(412);
    expect(res.body.error.code).toBe('GMAIL_NOT_CONNECTED');
  });

  it('membuat draft Gmail hanya dengan lampiran CV dan tidak mengubah status ke TERKIRIM', async () => {
    await prisma.gmailConnection.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        email: 'kandidat@gmail.com',
        encryptedAccessToken: encryptSecret('access-123'),
        encryptedRefreshToken: encryptSecret('refresh-123'),
        scope: 'https://www.googleapis.com/auth/gmail.compose',
        connectedAt: new Date(),
      },
    });

    mockEnsureDocumentPdfBuffer.mockResolvedValueOnce({
      buffer: Buffer.from('%PDF-CV'),
      fileName: 'CV-Kandidat.pdf',
      filePath: '/tmp/cv.pdf',
    });
    mockDraftsCreate.mockResolvedValueOnce({ data: { id: 'r-draft-123' } });

    const res = await request(app)
      .post(`/api/jobs/${emailJobId}/gmail-draft`)
      .send({ attachCv: true, attachCoverLetter: false });

    expect(res.status).toBe(201);
    expect(res.body.draftId).toBe('r-draft-123');
    expect(res.body.attachedCv).toBe(true);
    expect(res.body.attachedCoverLetter).toBe(false);
    expect(mockEnsureDocumentPdfBuffer).toHaveBeenCalledTimes(1);
    expect(mockEnsureDocumentPdfBuffer).toHaveBeenCalledWith(emailJobId, 'cv');

    const rawDecoded = decodeBase64Url(
      mockDraftsCreate.mock.calls[0]?.[0]?.requestBody?.message?.raw as string
    );
    expect(rawDecoded).toContain('filename="CV-Kandidat.pdf"');

    // Status aplikasi wajib tetap DISIAPKAN (tidak pernah berubah otomatis ke TERKIRIM).
    const appRow = await prisma.application.findUniqueOrThrow({
      where: { jobPostingId: emailJobId },
    });
    expect(appRow.status).toBe('DISIAPKAN');
  });

  it('menangani invalid_grant dengan menghapus token di DB dan mengembalikan 412 GMAIL_TOKEN_EXPIRED', async () => {
    mockDraftsCreate.mockRejectedValueOnce(new Error('invalid_grant: Token has been expired'));

    const res = await request(app)
      .post(`/api/jobs/${emailJobId}/gmail-draft`)
      .send({ attachCv: false, attachCoverLetter: false });

    expect(res.status).toBe(412);
    expect(res.body.error.code).toBe('GMAIL_TOKEN_EXPIRED');

    const conn = await prisma.gmailConnection.findUnique({ where: { id: 1 } });
    expect(conn?.encryptedRefreshToken).toBeNull();
  });

  it('POST /api/jobs/:portalJobId/gmail-draft mengembalikan 400 VALIDATION_ERROR untuk lowongan PORTAL', async () => {
    const res = await request(app)
      .post(`/api/jobs/${portalJobId}/gmail-draft`)
      .send({ attachCv: true, attachCoverLetter: false });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('DELETE /api/gmail/connection memutuskan koneksi sehingga status menjadi connected: false', async () => {
    const delRes = await request(app).delete('/api/gmail/connection');
    expect(delRes.status).toBe(204);

    const statusRes = await request(app).get('/api/gmail/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.connected).toBe(false);
  });
});
