// Tes integrasi generator & unduh PDF ATS-friendly memakai Puppeteer nyata dan pdf-parse untuk memastikan teks dapat diseleksi.

import fs from 'node:fs';
import { PDFParse } from 'pdf-parse';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { closePdfBrowser } from '../lib/pdfBrowser.js';
import { prisma } from '../lib/prisma.js';

/** Mengekstrak teks dari buffer PDF memakai pdf-parse v2 untuk verifikasi teks vektor ramah ATS. */
async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
}

function binaryParser(
  res: NodeJS.ReadableStream,
  callback: (err: Error | null, body: Buffer) => void
) {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer | string) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  });
  res.on('end', () => {
    callback(null, Buffer.concat(chunks));
  });
}

describe('API Generator & Unduh PDF (/api/jobs/:jobId/documents/pdf)', () => {
  const app = createApp();
  let jobId = 0;
  const generatedFiles: string[] = [];

  beforeAll(async () => {
    await prisma.jobDocument.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();
    await prisma.profile.deleteMany();

    await prisma.profile.create({
      data: {
        id: 1,
        fullName: 'Dimas Pratama',
        headline: 'Fresh Graduate Informatika',
        email: 'dimas@contoh.id',
        phone: '081234567890',
        location: 'Bandung',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
        summary: 'Pengembang web React dan TypeScript.',
      },
    });

    const job = await prisma.jobPosting.create({
      data: {
        title: 'Frontend Developer (React)',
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
    jobId = job.id;

    await prisma.jobDocument.create({
      data: {
        jobPostingId: jobId,
        cvMarkdown: [
          '# DIMAS PRATAMA',
          'Bandung | dimas@contoh.id | 081234567890',
          '',
          '## RINGKASAN PROFIL',
          'Pengembang web React dan TypeScript.',
          '',
          '## PENGALAMAN',
          '### Frontend Intern || Jun – Des 2024',
          'PT Arkadia Software',
          '- Membangun antarmuka dashboard React responsif.',
        ].join('\n'),
        coverLetterMarkdown: [
          'Bandung, 23 Desember 2026',
          '',
          'Yth. Tim Rekrutmen PT Mitra Data,',
          '',
          'Saya Dimas Pratama melamar posisi Frontend Developer (React).',
        ].join('\n'),
        emailTo: 'hr@mitradata.id',
        emailSubject: 'Lamaran Frontend',
        emailBody: 'Terima kasih.',
      },
    });
  });

  afterAll(async () => {
    await closePdfBrowser();
    for (const filePath of generatedFiles) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    await prisma.jobDocument.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();
    await prisma.profile.deleteMany();
  });

  it('GET /api/jobs/:id/documents/pdf/cv mengembalikan PDF valid %PDF- dengan teks vektor ATS terbaca', async () => {
    const res = await request(app)
      .get(`/api/jobs/${jobId}/documents/pdf/cv`)
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toContain('CV-Dimas-Pratama.pdf');

    const buf = res.body as Buffer;
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const text = await extractPdfText(buf);
    expect(text).toContain('DIMAS PRATAMA');
    expect(text).toContain('Membangun antarmuka dashboard React responsif.');

    const docRow = await prisma.jobDocument.findUniqueOrThrow({ where: { jobPostingId: jobId } });
    if (docRow.cvPdfPath) generatedFiles.push(docRow.cvPdfPath);
  }, 30000);

  it('GET /api/jobs/:id/documents/pdf/cover_letter mengembalikan PDF valid dengan isi Cover Letter terbaca', async () => {
    const res = await request(app)
      .get(`/api/jobs/${jobId}/documents/pdf/cover_letter`)
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toContain('Cover-Letter-Dimas-Pratama.pdf');

    const buf = res.body as Buffer;
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const text = await extractPdfText(buf);
    expect(text).toContain('PT Mitra Data');

    const docRow = await prisma.jobDocument.findUniqueOrThrow({ where: { jobPostingId: jobId } });
    if (docRow.coverLetterPdfPath) generatedFiles.push(docRow.coverLetterPdfPath);
  }, 30000);

  it('meregenerasi PDF otomatis setelah cvMarkdown diedit melalui PUT /api/jobs/:id/documents', async () => {
    const putRes = await request(app).put(`/api/jobs/${jobId}/documents`).send({
      cvMarkdown: [
        '# DIMAS PRATAMA',
        'Bandung | dimas@contoh.id',
        '',
        '## RINGKASAN PROFIL',
        'Keunggulan Baru 2025 untuk frontend React.',
        '',
        '## SERTIFIKASI',
        '### BNSP Junior Web Developer || Mei 2026',
        'Badan Nasional Sertifikasi Profesi (BNSP)',
      ].join('\n'),
      coverLetterMarkdown: 'Yth. Tim Rekrutmen PT Mitra Data,',
    });
    expect(putRes.status).toBe(200);

    const res = await request(app)
      .get(`/api/jobs/${jobId}/documents/pdf/cv`)
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    const buf = res.body as Buffer;
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    const text = await extractPdfText(buf);
    expect(text).toContain('Keunggulan Baru 2025');
    expect(text).toContain('SERTIFIKASI');
    expect(text).toContain('BNSP Junior Web Developer');
    expect(text).toContain('Mei 2026');
    expect(text).toContain('Badan Nasional Sertifikasi Profesi (BNSP)');
  }, 30000);

  it('GET /api/jobs/:id/documents/pdf/email mengembalikan 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get(`/api/jobs/${jobId}/documents/pdf/email`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/jobs/99999/documents/pdf/cv mengembalikan 404 NOT_FOUND', async () => {
    const res = await request(app).get('/api/jobs/99999/documents/pdf/cv');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
