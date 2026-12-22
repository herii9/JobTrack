// Tes integrasi API Screenshot: ekstraksi AI Vision (mock), gagal baca, validasi MIME, privasi tanpa data profil, preview aman, dan konfirmasi ke JobPosting.

import fs from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

const mockCallVisionJson = vi.fn();

vi.mock('../lib/aiClient.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/aiClient.js')>();
  return {
    ...actual,
    callVisionJson: (...args: unknown[]) => mockCallVisionJson(...args),
  };
});

// Buffer PNG 1x1 transparan minimal agar tes upload berjalan tanpa file fixture eksternal.
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const UNREADABLE_MESSAGE =
  'Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px.';

describe('API Screenshot (/api/screenshots)', () => {
  const app = createApp();
  const createdFilePaths: string[] = [];

  beforeAll(async () => {
    await prisma.application.deleteMany();
    await prisma.screenshotUpload.deleteMany();
    await prisma.jobPosting.deleteMany();
    await prisma.profile.deleteMany();

    // Seed profil unik untuk memastikan screenshotService tidak pernah menyertakan data pribadi ke prompt AI.
    await prisma.profile.create({
      data: {
        id: 1,
        fullName: 'RAHASIA_NAMA_PROFIL_991',
        headline: 'Penguji Privasi',
        email: 'rahasia.privasi.991@contoh.id',
        phone: '08991122334455',
        location: 'Kota Rahasia',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
        summary: 'Ringkasan rahasia tidak boleh terkirim ke AI Vision.',
      },
    });
  });

  beforeEach(() => {
    mockCallVisionJson.mockReset();
  });

  afterAll(async () => {
    for (const filePath of createdFilePaths) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    await prisma.application.deleteMany();
    await prisma.screenshotUpload.deleteMany();
    await prisma.jobPosting.deleteMany();
    await prisma.profile.deleteMany();
  });

  it('POST /api/screenshots/extract sukses (COMPLETED), menandai needsReview < 80, dan preview mengembalikan image/png', async () => {
    mockCallVisionJson.mockResolvedValueOnce({
      readable: true,
      extracted: {
        title: 'Frontend Developer (React)',
        company: 'PT Mitra Data Nusantara',
        location: 'Jakarta Selatan',
        workType: 'HYBRID',
        applyMethod: 'EMAIL',
        applyTarget: '',
        subjectFormat: 'Lamaran_Frontend_NamaLengkap',
        salaryRange: 'Rp 8.000.000 - Rp 12.000.000',
        deadline: '2026-12-30',
        description: 'Mengembangkan aplikasi React.',
        requirements: ['React', 'TypeScript'],
      },
      confidence: {
        title: 96,
        company: 94,
        deadline: 62,
        applyTarget: 0,
      },
    });

    const res = await request(app)
      .post('/api/screenshots/extract')
      .attach('files', TINY_PNG_BUFFER, { filename: 'loker.png', contentType: 'image/png' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('COMPLETED');
    expect(res.body.uploadIds).toHaveLength(1);
    expect(res.body.extracted.subjectFormat).toBe('Lamaran_Frontend_NamaLengkap');
    expect(res.body.extracted.applyTarget).toBe('');
    expect(res.body.confidence.title).toEqual({ score: 96, needsReview: false });
    expect(res.body.confidence.deadline).toEqual({ score: 62, needsReview: true });
    expect(res.body.confidence.applyTarget).toEqual({ score: 0, needsReview: true });

    const uploadId = res.body.uploadIds[0] as number;
    const row = await prisma.screenshotUpload.findUniqueOrThrow({ where: { id: uploadId } });
    createdFilePaths.push(row.filePath);

    // Pastikan tidak ada data profil pribadi yang ikut terkirim ke permintaan AI Vision.
    expect(mockCallVisionJson).toHaveBeenCalledTimes(1);
    const aiCallArg = mockCallVisionJson.mock.calls[0]?.[0] as {
      systemPrompt: string;
      userPrompt: string;
    };
    const combinedPrompts = `${aiCallArg.systemPrompt}\n${aiCallArg.userPrompt}`;
    expect(combinedPrompts).not.toContain('RAHASIA_NAMA_PROFIL_991');
    expect(combinedPrompts).not.toContain('rahasia.privasi.991@contoh.id');
    expect(combinedPrompts).not.toContain('08991122334455');
    // Pastikan prompt meminta AI menyusun ringkasan description dari teks gambar tanpa mengarang.
    expect(combinedPrompts).toMatch(/ringkasan singkat/i);
    expect(combinedPrompts).toMatch(/tugas, syarat, benefit/i);
    expect(combinedPrompts).toMatch(/jangan mengarang/i);

    // Pratinjau file aman berdasarkan ID DB mengembalikan image/png.
    const previewRes = await request(app).get(`/api/screenshots/${uploadId}/preview`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers['content-type']).toMatch(/image\/png/);
  });

  it('POST /api/screenshots/extract saat gambar tidak terbaca mengembalikan status FAILED dan pesan baku', async () => {
    mockCallVisionJson.mockResolvedValueOnce({
      readable: false,
      extracted: {
        title: '',
        company: '',
        location: '',
        workType: 'ONSITE',
        applyMethod: 'EMAIL',
        applyTarget: '',
        subjectFormat: '',
        salaryRange: '',
        deadline: '',
        description: '',
        requirements: [],
      },
      confidence: {},
    });

    const res = await request(app)
      .post('/api/screenshots/extract')
      .attach('files', TINY_PNG_BUFFER, { filename: 'buram.png', contentType: 'image/png' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('FAILED');
    expect(res.body.errorMessage).toBe(UNREADABLE_MESSAGE);
    expect(res.body.previewUrls).toHaveLength(1);

    const uploadId = res.body.uploadIds[0] as number;
    const row = await prisma.screenshotUpload.findUniqueOrThrow({ where: { id: uploadId } });
    createdFilePaths.push(row.filePath);
    expect(row.extractionStatus).toBe('FAILED');
  });

  it('POST /api/screenshots/extract menolak file non-gambar (.pdf) dengan 400 INVALID_FILE_TYPE', async () => {
    const res = await request(app)
      .post('/api/screenshots/extract')
      .attach('files', Buffer.from('%PDF-1.4 dummy'), {
        filename: 'dokumen.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
    expect(mockCallVisionJson).not.toHaveBeenCalled();
  });

  it('POST /api/screenshots/confirm membuat JobPosting SCREENSHOT, Application DISIMPAN, dan menautkan upload', async () => {
    mockCallVisionJson.mockResolvedValueOnce({
      readable: true,
      extracted: {
        title: 'Junior React Developer',
        company: 'PT Karya Digital',
        location: 'Bandung',
        workType: 'REMOTE',
        applyMethod: 'EMAIL',
        applyTarget: 'hr@karyadigital.id',
        subjectFormat: 'Lamaran React - Nama',
        salaryRange: '',
        deadline: '',
        description: 'Membangun aplikasi React.',
        requirements: ['React'],
      },
      confidence: { title: 95 },
    });

    const extractRes = await request(app)
      .post('/api/screenshots/extract')
      .attach('files', TINY_PNG_BUFFER, { filename: 'react.png', contentType: 'image/png' });

    const uploadId = extractRes.body.uploadIds[0] as number;
    const uploadRow = await prisma.screenshotUpload.findUniqueOrThrow({ where: { id: uploadId } });
    createdFilePaths.push(uploadRow.filePath);

    const confirmRes = await request(app)
      .post('/api/screenshots/confirm')
      .send({
        uploadIds: [uploadId],
        title: 'Junior React Developer',
        company: 'PT Karya Digital',
        location: 'Bandung',
        workType: 'REMOTE',
        applyMethod: 'EMAIL',
        applyTarget: 'hr@karyadigital.id',
        subjectFormat: 'Lamaran React - Nama',
        salaryRange: '',
        deadline: '',
        description: 'Membangun aplikasi React.',
        requirements: ['React'],
        saveToTracker: true,
      });

    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.job.source).toBe('SCREENSHOT');
    expect(confirmRes.body.job.cardState).toBe('SAVED');
    expect(confirmRes.body.application.status).toBe('DISIMPAN');

    const linkedRow = await prisma.screenshotUpload.findUniqueOrThrow({ where: { id: uploadId } });
    expect(linkedRow.jobPostingId).toBe(confirmRes.body.job.id);
  });

  it('POST /api/screenshots/confirm dengan description kosong tetap berhasil 201', async () => {
    const res = await request(app).post('/api/screenshots/confirm').send({
      uploadIds: [],
      title: 'Staff IT Support',
      company: 'PT Maju Bersama',
      location: 'Jakarta',
      workType: 'ONSITE',
      applyMethod: 'EMAIL',
      applyTarget: 'rekrutmen@majubersama.id',
      description: '',
      requirements: ['Networking dasar', 'Troubleshooting'],
      saveToTracker: false,
    });

    expect(res.status).toBe(201);
    expect(res.body.job.description).toBe('');
    expect(res.body.job.source).toBe('SCREENSHOT');
  });
});
