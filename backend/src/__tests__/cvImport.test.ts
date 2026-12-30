// Tes integrasi Impor CV (PDF lokal, redaksi sebelum AI, parse mock, dan simpan aditif anti-duplikat).
// PDF uji dibangun secara programatis di dalam tes (tanpa meng-commit file PDF pribadi).

import fs from 'node:fs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { resolveCvUploadDir } from '../middleware/uploadCvPdf.js';

const mockCallTextJson = vi.fn();

vi.mock('../lib/aiClient.js', () => ({
  callTextJson: (...args: unknown[]) => mockCallTextJson(...args),
  callVisionJson: vi.fn(),
}));

/** Escaping teks untuk operator literal PDF (...) Tj. */
function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Membangun buffer PDF 1.4 valid minimal dengan lapisan teks (atau kosong untuk simulasi PDF scan). */
function buildMinimalPdfBuffer(lines: string[]): Buffer {
  const streamLines =
    lines.length > 0
      ? [
          'BT',
          '/F1 12 Tf',
          '50 780 Td',
          '16 TL',
          ...lines.map((line, idx) =>
            idx === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`
          ),
          'ET',
        ].join('\n')
      : '';

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamLines, 'utf8')} >>\nstream\n${streamLines}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

const SAMPLE_CV_LINES = [
  'Nadia Kusuma',
  'Fresh Graduate Informatika',
  'Email: nadia.kusuma@contoh.id | +62 813-4567-8901',
  'Alamat: Jl. Merdeka No. 12, Bandung, Jawa Barat',
  'https://linkedin.com/in/nadiakusuma | https://github.com/nadiakusuma | https://nadiakusuma.dev',
  'RINGKASAN',
  'Lulusan Teknik Informatika dengan fokus pengembangan aplikasi web React dan Node.js.',
  'PENDIDIKAN',
  'Institut Teknologi Bandung - S1 Teknik Informatika (2020 - 2024) IPK 3.72',
  'PENGALAMAN',
  'Frontend Intern - PT Inovasi Digital (Feb 2024 - Jul 2024)',
  'Membangun dashboard operasional berbasis React dan TypeScript.',
  'PROYEK',
  'Sistem Antrean Klinik - React, Express, MySQL',
  'SKILL',
  'React, TypeScript, Node.js, MySQL',
];

function listUploadedFiles(): string[] {
  const dir = resolveCvUploadDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir);
}

describe('API Impor CV (/api/profile/import-cv)', () => {
  const app = createApp();

  beforeEach(async () => {
    mockCallTextJson.mockReset();
    await prisma.certification.deleteMany();
    await prisma.education.deleteMany();
    await prisma.skill.deleteMany();
    await prisma.experience.deleteMany();
    await prisma.project.deleteMany();
    await prisma.profile.deleteMany();

    // Bersihkan folder sementara sebelum tiap tes untuk memastikan pengecekan sisa file akurat.
    const dir = resolveCvUploadDir();
    for (const file of fs.readdirSync(dir)) {
      fs.unlinkSync(`${dir}/${file}`);
    }
  });

  it('menolak file non-PDF dengan 400 INVALID_FILE_TYPE tanpa memanggil AI', async () => {
    const res = await request(app)
      .post('/api/profile/import-cv/preview')
      .attach('file', Buffer.from('bukan pdf'), {
        filename: 'cv.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
    expect(mockCallTextJson).not.toHaveBeenCalled();
    expect(listUploadedFiles()).toHaveLength(0);
  });

  it('menolak file lebih dari 5 MB dengan 400 FILE_TOO_LARGE', async () => {
    const bigBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 0x20);
    const res = await request(app)
      .post('/api/profile/import-cv/preview')
      .attach('file', bigBuffer, {
        filename: 'terlalu-besar.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(mockCallTextJson).not.toHaveBeenCalled();
    expect(listUploadedFiles()).toHaveLength(0);
  });

  it('menolak PDF hasil scan tanpa teks dengan 400 PDF_NO_TEXT dan menghapus file sementara', async () => {
    const scanPdf = buildMinimalPdfBuffer([]);
    const res = await request(app)
      .post('/api/profile/import-cv/preview')
      .attach('file', scanPdf, {
        filename: 'scan.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PDF_NO_TEXT');
    expect(res.body.error.message).toBe(
      'PDF tidak berisi teks. Gunakan PDF yang dibuat dari dokumen digital, bukan hasil scan.'
    );
    expect(mockCallTextJson).not.toHaveBeenCalled();
    expect(listUploadedFiles()).toHaveLength(0);
  });

  it('preview mengekstrak & meredaksi identitas lokal, menghapus file, tanpa memanggil AI atau menulis DB', async () => {
    const digitalPdf = buildMinimalPdfBuffer(SAMPLE_CV_LINES);
    const res = await request(app)
      .post('/api/profile/import-cv/preview')
      .attach('file', digitalPdf, {
        filename: 'nadia-cv-pribadi.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(200);
    expect(res.body.redactedText).toContain('{{NAMA}}');
    expect(res.body.redactedText).toContain('{{EMAIL}}');
    expect(res.body.redactedText).toContain('{{TELEPON}}');
    expect(res.body.redactedText).toContain('{{ALAMAT}}');
    expect(res.body.redactedText).toContain('{{TAUTAN}}');
    expect(res.body.redactedText).not.toContain('Nadia Kusuma');
    expect(res.body.redactedText).not.toContain('nadia.kusuma@contoh.id');
    expect(res.body.redactedText).not.toContain('+62 813-4567-8901');
    expect(res.body.redactedText).not.toContain('Jl. Merdeka No. 12');
    expect(res.body.redactedText).not.toContain('https://linkedin.com/in/nadiakusuma');
    expect(res.body.redactedText).not.toContain('https://github.com/nadiakusuma');
    expect(res.body.redactedText).not.toContain('https://nadiakusuma.dev');

    expect(res.body.detectedIdentity.fullName).toBe('Nadia Kusuma');
    expect(res.body.detectedIdentity.email).toBe('nadia.kusuma@contoh.id');
    expect(res.body.stats.charCount).toBeGreaterThan(0);
    expect(mockCallTextJson).not.toHaveBeenCalled();
    expect(listUploadedFiles()).toHaveLength(0);

    // Pastikan tidak ada baris pendidikan/pengalaman/proyek/skill yang ditulis pada tahap preview.
    expect(await prisma.education.count()).toBe(0);
    expect(await prisma.experience.count()).toBe(0);
    expect(await prisma.project.count()).toBe(0);
    expect(await prisma.skill.count()).toBe(0);
  });

  it('parse tidak membocorkan identitas PDF maupun Profile DB ke callTextJson, menyertakan aturan skill.level MENENGAH, dan tidak menulis DB', async () => {
    await prisma.profile.create({
      data: {
        id: 1,
        fullName: 'Raka RahasiaDB',
        headline: '',
        email: 'raka.db@contoh.id',
        phone: '089911223344',
        location: 'Surabaya Rahasia',
        linkedinUrl: 'https://linkedin.com/in/rakadb',
        githubUrl: 'https://github.com/rakadb',
        portfolioUrl: 'https://rakadb.dev',
        summary: '',
      },
    });

    const digitalPdf = buildMinimalPdfBuffer(SAMPLE_CV_LINES);
    const previewRes = await request(app)
      .post('/api/profile/import-cv/preview')
      .attach('file', digitalPdf, {
        filename: 'nadia-cv.pdf',
        contentType: 'application/pdf',
      });
    expect(previewRes.status).toBe(200);

    mockCallTextJson.mockResolvedValueOnce({
      headline: 'Fresh Graduate Informatika',
      summary: 'Halo saya {{NAMA}} dengan penanda tak dikenal {{RAHASIA}}.',
      educations: [
        {
          institution: 'Institut Teknologi Bandung',
          degree: 'S1',
          major: 'Teknik Informatika',
          startYear: 2020,
          graduationYear: 2024,
          gpa: '3.72',
        },
      ],
      skills: [{ name: 'React', level: 'MENENGAH' }],
      experiences: [
        {
          role: 'Frontend Intern',
          company: 'PT Inovasi Digital',
          period: 'Feb 2024 - Jul 2024',
          description: 'Membangun dashboard operasional.',
          category: 'KERJA',
        },
        {
          role: 'Staf Kominfo',
          company: 'HIMATRO',
          period: 'Apr 2024 - Nov 2024',
          description: 'Mengelola informasi akademik.',
          category: 'ORGANISASI',
        },
        {
          role: 'Bangkit Academy 2024',
          company: 'Google',
          period: 'Sep - Des 2024',
          description: 'Belajar Kotlin.',
          category: 'PELATIHAN',
        },
      ],
      projects: [
        {
          name: 'Sistem Antrean Klinik',
          techStack: 'React, Express, MySQL',
          description: 'Aplikasi antrean pasien.',
          url: '',
          period: 'Agu 2024 - Des 2024',
        },
      ],
      certifications: [
        {
          name: 'BNSP Junior Web Developer',
          issuer: 'BNSP',
          issuedAt: 'Mei 2026',
        },
        {
          name: 'Bangkit Academy {{NAMA}}',
          issuer: '',
          issuedAt: '',
        },
      ],
    });

    const parseRes = await request(app)
      .post('/api/profile/import-cv/parse')
      .send({
        // Sengaja sisipkan nilai identitas untuk memastikan lapisan redaksi ulang /parse tetap menahan kebocoran.
        redactedText: `${previewRes.body.redactedText}\nCatatan tambahan: raka.db@contoh.id`,
        detectedIdentity: previewRes.body.detectedIdentity,
      });

    expect(parseRes.status).toBe(200);
    expect(mockCallTextJson).toHaveBeenCalledTimes(1);

    const callArg = mockCallTextJson.mock.calls[0][0];
    const serializedArgs = JSON.stringify({
      systemPrompt: callArg.systemPrompt,
      userPrompt: callArg.userPrompt,
    });

    // Pastikan argumen ke AI tidak memuat satu pun identitas dari PDF uji maupun Profile DB.
    for (const secret of [
      'Nadia Kusuma',
      'nadia.kusuma@contoh.id',
      '+62 813-4567-8901',
      'Jl. Merdeka No. 12',
      'https://linkedin.com/in/nadiakusuma',
      'https://github.com/nadiakusuma',
      'https://nadiakusuma.dev',
      'Raka RahasiaDB',
      'raka.db@contoh.id',
      '089911223344',
      'Surabaya Rahasia',
      'https://linkedin.com/in/rakadb',
      'https://github.com/rakadb',
      'https://rakadb.dev',
    ]) {
      expect(serializedArgs).not.toContain(secret);
    }

    // Pastikan prompt memuat aturan skill.level default MENENGAH tanpa menebak.
    expect(callArg.systemPrompt).toContain('MENENGAH');
    expect(callArg.systemPrompt.toLowerCase()).toContain('jangan menebak');
    expect(callArg.systemPrompt).toContain('certifications');
    expect(callArg.systemPrompt).toContain('ORGANISASI');
    expect(callArg.systemPrompt).toContain('PELATIHAN');
    expect(callArg.systemPrompt).toContain('period');

    expect(parseRes.body.experiences[1].category).toBe('ORGANISASI');
    expect(parseRes.body.experiences[2].category).toBe('PELATIHAN');
    expect(parseRes.body.projects[0].period).toBe('Agu 2024 - Des 2024');

    // Respons sudah diisi ulang lokal dan bebas kurung kurawal ganda / penanda tak dikenal.
    expect(parseRes.body.identity.fullName).toBe('Nadia Kusuma');
    expect(parseRes.body.identity.summary).toContain('Nadia Kusuma');
    expect(parseRes.body.identity.summary).not.toContain('{{');
    expect(parseRes.body.identity.summary).not.toContain('}}');
    expect(parseRes.body.identity.summary).not.toContain('RAHASIA');
    expect(parseRes.body.certifications).toEqual([
      {
        name: 'BNSP Junior Web Developer',
        issuer: 'BNSP',
        issuedAt: 'Mei 2026',
      },
      {
        name: 'Bangkit Academy Nadia Kusuma',
        issuer: '',
        issuedAt: '',
      },
    ]);

    // Belum ada perubahan ke DB pada tahap parse.
    expect(await prisma.education.count()).toBe(0);
    expect(await prisma.experience.count()).toBe(0);
    expect(await prisma.project.count()).toBe(0);
    expect(await prisma.skill.count()).toBe(0);
    expect(await prisma.certification.count()).toBe(0);
  });

  it('meneruskan error AI_NOT_CONFIGURED (503) dan AI_SERVICE_ERROR (502) pada /parse', async () => {
    mockCallTextJson.mockRejectedValueOnce(
      new AppError(503, 'AI_NOT_CONFIGURED', 'Layanan AI belum dikonfigurasi.')
    );
    const res503 = await request(app)
      .post('/api/profile/import-cv/parse')
      .send({ redactedText: 'PENDIDIKAN\nUniversitas Contoh Informatika 2024' });
    expect(res503.status).toBe(503);
    expect(res503.body.error.code).toBe('AI_NOT_CONFIGURED');

    mockCallTextJson.mockRejectedValueOnce(
      new AppError(502, 'AI_SERVICE_ERROR', 'Gagal memanggil layanan AI.')
    );
    const res502 = await request(app)
      .post('/api/profile/import-cv/parse')
      .send({ redactedText: 'PENDIDIKAN\nUniversitas Contoh Informatika 2024' });
    expect(res502.status).toBe(502);
    expect(res502.body.error.code).toBe('AI_SERVICE_ERROR');
  });

  it('apply menyimpan secara aditif, melewati duplikat, dan tidak menimpa field identitas yang sudah terisi', async () => {
    await prisma.profile.create({
      data: {
        id: 1,
        fullName: 'Dimas Pratama',
        headline: '',
        email: 'dimas@contoh.id',
        phone: '',
        location: '',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
        summary: '',
        educations: {
          create: {
            institution: 'Universitas Teknologi Nusantara',
            degree: 'S1',
            major: 'Teknik Informatika',
            startYear: 2021,
            graduationYear: 2025,
            gpa: '3.68',
          },
        },
        experiences: {
          create: {
            role: 'Frontend Intern',
            company: 'PT Arkadia Software',
            period: 'Feb 2024 - Jul 2024',
            description: 'Membangun UI React.',
          },
        },
        projects: {
          create: {
            name: 'SiPantau',
            techStack: 'React',
            description: 'Monitoring magang.',
            url: '',
          },
        },
        skills: {
          create: {
            name: 'React',
            level: 'MAHIR',
          },
        },
        certifications: {
          create: {
            name: 'BNSP Junior Web Developer',
            issuer: 'BNSP',
            issuedAt: 'Mei 2026',
          },
        },
      },
    });

    const applyRes = await request(app)
      .post('/api/profile/import-cv/apply')
      .send({
        identity: {
          fullName: 'Nama Baru',
          headline: 'Fresh Graduate Informatika',
          email: 'baru@contoh.id',
          phone: '08123456789',
          location: 'Bandung',
          linkedinUrl: '',
          githubUrl: 'https://github.com/dimas',
          portfolioUrl: '',
          summary: '',
        },
        educations: [
          {
            institution: '  universitas   teknologi nusantara ',
            degree: 'S1',
            major: 'teknik informatika',
            startYear: 2021,
            graduationYear: 2025,
            gpa: '',
          },
          {
            institution: 'Politeknik Negeri Bandung',
            degree: 'D3',
            major: 'Teknik Komputer',
            startYear: 0,
            graduationYear: 0,
            gpa: '',
          },
        ],
        experiences: [
          {
            role: 'frontend intern',
            company: 'PT ARKADIA SOFTWARE',
            period: 'Feb 2024 - Jul 2024',
            description: 'Duplikat',
            category: 'KERJA',
          },
          {
            role: 'Backend Intern',
            company: 'PT Nusantara Cloud',
            period: 'Agu 2024 - Des 2024',
            description: 'Membangun REST API Express.',
            category: 'ORGANISASI',
          },
        ],
        projects: [
          {
            name: '  sipantau ',
            techStack: 'React',
            description: 'Duplikat',
            url: '',
            period: '2024',
          },
          {
            name: 'JobTrack',
            techStack: 'React, Express, MySQL',
            description: 'Pelacak lamaran.',
            url: '',
            period: 'Agu 2025 - Jun 2026',
          },
        ],
        skills: [
          { name: 'react', level: 'MENENGAH' },
          { name: 'TypeScript', level: 'MENENGAH' },
        ],
        certifications: [
          { name: '  bnsp   junior web developer ', issuer: 'BNSP', issuedAt: 'Mei 2026' },
          { name: 'Bangkit Academy Cloud Computing', issuer: '', issuedAt: '' },
        ],
      });

    expect(applyRes.status).toBe(200);
    expect(applyRes.body.profile.identity.fullName).toBe('Dimas Pratama');
    expect(applyRes.body.profile.identity.email).toBe('dimas@contoh.id');
    expect(applyRes.body.profile.identity.phone).toBe('08123456789');
    expect(applyRes.body.profile.identity.location).toBe('Bandung');
    expect(applyRes.body.summary.updatedIdentityFields).toEqual([
      'headline',
      'phone',
      'location',
      'githubUrl',
    ]);
    expect(applyRes.body.summary.added).toEqual({
      educations: 1,
      skills: 1,
      experiences: 1,
      projects: 1,
      certifications: 1,
    });
    expect(applyRes.body.summary.skippedDuplicates).toEqual({
      educations: 1,
      skills: 1,
      experiences: 1,
      projects: 1,
      certifications: 1,
    });
    expect(applyRes.body.profile.certifications).toHaveLength(2);
    expect(
      applyRes.body.profile.experiences.find(
        (e: { company: string }) => e.company === 'PT Nusantara Cloud'
      )?.category
    ).toBe('ORGANISASI');
    expect(
      applyRes.body.profile.projects.find((p: { name: string }) => p.name === 'JobTrack')?.period
    ).toBe('Agu 2025 - Jun 2026');
  });

  it('menerima field opsional kosong dan array kosong pada /apply tanpa VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/profile/import-cv/apply')
      .send({
        identity: {
          fullName: '',
          headline: '',
          email: '',
          phone: '',
          location: '',
          linkedinUrl: '',
          githubUrl: '',
          portfolioUrl: '',
          summary: '',
        },
        educations: [],
        skills: [],
        experiences: [],
        projects: [],
        certifications: [],
      });

    expect(res.status).toBe(200);
    expect(res.body.summary.added).toEqual({
      educations: 0,
      skills: 0,
      experiences: 0,
      projects: 0,
      certifications: 0,
    });
  });
});
