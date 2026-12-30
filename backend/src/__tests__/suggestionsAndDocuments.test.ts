// Tes integrasi API Saran AI & Dokumen Awal: generate/keputusan saran, filter missingSkills, redaksi identitas dua arah, dokumen ID/EN, portal, dan invalidasi PDF.

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

const mockCallTextJson = vi.fn();

vi.mock('../lib/aiClient.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/aiClient.js')>();
  return {
    ...actual,
    callTextJson: (...args: unknown[]) => mockCallTextJson(...args),
  };
});

const SECRET_IDENTITY = {
  fullName: 'Raka Rahasia 778',
  email: 'raka.rahasia.778@contoh.id',
  phone: '087788990011',
  location: 'Bandung Rahasia 778',
  linkedinUrl: 'https://linkedin.com/in/rakarahasia778',
  githubUrl: 'https://github.com/rakarahasia778',
  portfolioUrl: 'https://rakarahasia778.dev',
};

describe('API Saran AI & Dokumen Awal', () => {
  const app = createApp();
  let emailJobId = 0;
  let portalJobId = 0;
  let suggestionIds: number[] = [];

  beforeAll(async () => {
    await prisma.aiSuggestion.deleteMany();
    await prisma.jobDocument.deleteMany();
    await prisma.application.deleteMany();
    await prisma.screenshotUpload.deleteMany();
    await prisma.jobPosting.deleteMany();
    await prisma.certification.deleteMany();
    await prisma.skill.deleteMany();
    await prisma.education.deleteMany();
    await prisma.experience.deleteMany();
    await prisma.project.deleteMany();
    await prisma.profile.deleteMany();
    await prisma.userSettings.deleteMany();

    await prisma.profile.create({
      data: {
        id: 1,
        ...SECRET_IDENTITY,
        headline: 'Fresh Graduate Informatika',
        summary: `Saya ${SECRET_IDENTITY.fullName} dari ${SECRET_IDENTITY.location}.`,
        educations: {
          create: {
            institution: 'Universitas Teknologi',
            degree: 'S1',
            major: 'Informatika',
            startYear: 2021,
            graduationYear: 2025,
            gpa: '3.70',
          },
        },
        skills: {
          create: [
            { name: 'React', level: 'MAHIR' },
            { name: 'TypeScript', level: 'MENENGAH' },
            { name: 'Indonesia', level: 'MAHIR' },
            { name: 'Inggris', level: 'MENENGAH' },
          ],
        },
        experiences: {
          create: [
            {
              role: 'Frontend Intern',
              company: 'PT Arkadia',
              period: 'Jun – Des 2024',
              description: 'Mengembangkan antarmuka web React.',
              category: 'KERJA',
            },
            {
              role: 'Staf Kominfo',
              company: 'HIMATRO',
              period: 'Apr 2024 – Nov 2024',
              description: 'Mengelola informasi akademik mahasiswa.',
              category: 'ORGANISASI',
            },
            {
              role: 'Bangkit Academy 2024',
              company: 'Google, GoTo, Traveloka',
              period: 'Sep – Des 2024',
              description: 'Mempelajari Kotlin dan integrasi API.',
              category: 'PELATIHAN',
            },
          ],
        },
        projects: {
          create: {
            name: 'SiPantau',
            techStack: 'React, Node.js',
            description: 'Aplikasi kas RT.',
            url: SECRET_IDENTITY.githubUrl,
            period: 'Agu 2025 – Jun 2026',
          },
        },
        certifications: {
          create: [
            {
              name: 'BNSP Junior Web Developer',
              issuer: 'BNSP',
              issuedAt: 'Mei 2026',
              sortOrder: 0,
            },
            {
              name: 'Bangkit Academy',
              issuer: 'Google, GoTo, Traveloka',
              issuedAt: '',
              sortOrder: 1,
            },
          ],
        },
      },
    });

    await prisma.userSettings.create({
      data: {
        id: 1,
        targetRoles: ['Frontend Developer'],
        preferredLocations: ['Bandung'],
        workTypes: ['HYBRID'],
        minMatchScore: 60,
        documentLanguage: 'ID',
      },
    });

    const emailJob = await prisma.jobPosting.create({
      data: {
        title: 'Frontend Developer (React)',
        company: 'PT Mitra Data',
        location: 'Jakarta',
        workType: 'HYBRID',
        description: 'Membangun UI React dan GraphQL.',
        requirements: ['React', 'TypeScript', 'GraphQL'],
        applyMethod: 'EMAIL',
        applyTarget: 'rekrutmen@mitradata.id',
        subjectFormat: 'Lamaran_FE_NamaLengkap',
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
        status: 'DISIMPAN',
        notes: '',
      },
    });

    const portalJob = await prisma.jobPosting.create({
      data: {
        title: 'Web Developer',
        company: 'PT Portal Karir',
        location: 'Remote',
        workType: 'REMOTE',
        description: 'Pengembangan aplikasi web.',
        requirements: ['React'],
        applyMethod: 'PORTAL',
        applyTarget: 'https://portal.contoh.id/jobs/1',
        source: 'MANUAL',
        cardState: 'ACTIVE',
        matchedSkills: [],
        missingSkills: [],
      },
    });
    portalJobId = portalJob.id;
  });

  beforeEach(() => {
    mockCallTextJson.mockReset();
  });

  afterAll(async () => {
    await prisma.aiSuggestion.deleteMany();
    await prisma.jobDocument.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();
  });

  function assertPromptHasNoIdentity(callArg: unknown) {
    const raw = JSON.stringify(callArg);
    for (const value of Object.values(SECRET_IDENTITY)) {
      expect(raw).not.toContain(value);
    }
  }

  it('POST /api/jobs/:id/suggestions/generate menyimpan skor, skill, saran tanpa membocorkan identitas, dan memfilter missingSkills di CV', async () => {
    mockCallTextJson.mockResolvedValueOnce({
      matchScore: 82,
      matchReason: 'Cocok di React dan TypeScript.',
      matchedSkills: ['React', 'TypeScript'],
      missingSkills: ['GraphQL'],
      suggestions: [
        {
          targetDoc: 'CV',
          section: 'Ringkasan Profil',
          beforeText: 'Fresh graduate dengan fokus web.',
          afterText: 'Fresh graduate S1 Informatika berfokus pada React dan TypeScript untuk {{NAMA}}.',
          reason: 'Menonjolkan skill yang sesuai.',
        },
        {
          targetDoc: 'CV',
          section: 'Keahlian',
          beforeText: 'React, TypeScript',
          afterText: 'React, TypeScript, GraphQL', // Wajib terfilter karena GraphQL adalah missingSkills!
          reason: 'Tidak boleh lolos.',
        },
        {
          targetDoc: 'CV',
          section: 'Pengalaman — PT Arkadia',
          beforeText: 'Mengembangkan antarmuka web React.',
          afterText: 'Mengembangkan komponen UI responsif React dan TypeScript.',
          reason: 'Lebih spesifik.',
        },
        {
          targetDoc: 'COVER_LETTER',
          section: 'Paragraf Pembuka',
          beforeText: 'Saya melamar posisi ini.',
          afterText: 'Saya {{NAMA}} melamar posisi Frontend Developer (React).',
          reason: 'Menyebut posisi spesifik.',
        },
        {
          targetDoc: 'COVER_LETTER',
          section: 'Penutup',
          beforeText: 'Terima kasih.',
          afterText: 'Terima kasih atas pertimbangan Bapak/Ibu. Salam, {{NAMA}}.',
          reason: 'Penutup profesional.',
        },
      ],
    });

    const res = await request(app).post(`/api/jobs/${emailJobId}/suggestions/generate`);
    expect(res.status).toBe(200);
    expect(res.body.matchedSkills).toEqual(['React', 'TypeScript']);
    expect(res.body.missingSkills).toEqual(['GraphQL']);
    // 1 saran CV yang menambahkan GraphQL wajib dibuang -> tersisa 4 saran valid
    expect(res.body.totalCount).toBe(4);
    expect(res.body.decidedCount).toBe(0);
    suggestionIds = res.body.suggestions.map((s: { id: number }) => s.id);

    // Pastikan identitas tidak bocor ke prompt AI, tetapi sertifikasi Profil terkirim sebagai fakta
    assertPromptHasNoIdentity(mockCallTextJson.mock.calls[0]?.[0]);
    expect(JSON.stringify(mockCallTextJson.mock.calls[0]?.[0])).toContain(
      'BNSP Junior Web Developer'
    );

    // Pastikan placeholder {{NAMA}} sudah diisi ulang secara lokal sebelum disimpan
    expect(JSON.stringify(res.body.suggestions)).toContain(SECRET_IDENTITY.fullName);
    expect(JSON.stringify(res.body.suggestions)).not.toContain('{{');
  });

  it('PATCH /api/jobs/:id/suggestions/:sid menangani APPROVED, EDITED (wajib editedText), dan REJECTED', async () => {
    const emptyEdit = await request(app)
      .patch(`/api/jobs/${emailJobId}/suggestions/${suggestionIds[1]}`)
      .send({ decision: 'EDITED', editedText: '' });
    expect(emptyEdit.status).toBe(400);
    expect(emptyEdit.body.error.code).toBe('VALIDATION_ERROR');

    const approveRes = await request(app)
      .patch(`/api/jobs/${emailJobId}/suggestions/${suggestionIds[0]}`)
      .send({ decision: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.decision).toBe('APPROVED');

    const editRes = await request(app)
      .patch(`/api/jobs/${emailJobId}/suggestions/${suggestionIds[1]}`)
      .send({ decision: 'EDITED', editedText: 'TEKS_EDIT_DISETUJUI_123' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.decision).toBe('EDITED');

    const rejectRes = await request(app)
      .patch(`/api/jobs/${emailJobId}/suggestions/${suggestionIds[2]}`)
      .send({ decision: 'REJECTED' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.decision).toBe('REJECTED');
    // suggestionIds[3] dibiarkan PENDING

    const getRes = await request(app).get(`/api/jobs/${emailJobId}/suggestions`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.decidedCount).toBe(3);
    expect(getRes.body.totalCount).toBe(4);
  });

  it('POST /api/jobs/:id/documents/generate (EMAIL, bahasa EN): hanya terapkan APPROVED/EDITED, redaksi identitas, isi ulang lokal, dan naikkan status ke DISIAPKAN', async () => {
    await prisma.userSettings.update({
      where: { id: 1 },
      data: { documentLanguage: 'EN' },
    });

    const [workExp, project] = await Promise.all([
      prisma.experience.findFirstOrThrow({ where: { category: 'KERJA' } }),
      prisma.project.findFirstOrThrow(),
    ]);

    mockCallTextJson.mockResolvedValueOnce({
      cvSummary: 'Fresh graduate Informatics focused on React and TypeScript.',
      technicalSkillGroups: [
        { category: 'Web', skills: ['React', 'TypeScript', 'GraphQL'] },
      ],
      experienceBullets: [
        {
          experienceId: workExp.id,
          bullets: ['Built responsive React dashboards with TypeScript.'],
        },
      ],
      projectBullets: [
        {
          projectId: project.id,
          bullets: ['Developed neighborhood cash management app.'],
        },
      ],
      coverLetterMarkdown: 'Dear Hiring Team,\n\nI am {{NAMA}}.\n\nSincerely,\n{{NAMA}}',
      emailSubject: 'Lamaran_FE_{{NAMA}}',
      emailBody: 'Dear Hiring Team,\n\nPlease find my application.\n\nRegards,\n{{NAMA}}',
    });

    const res = await request(app).post(`/api/jobs/${emailJobId}/documents/generate`);
    expect(res.status).toBe(200);

    // Cek prompt AI: tanpa identitas, hanya saran APPROVED & EDITED, larangan missingSkills, subjectFormat, EN, dan sertifikasi Profil
    const callArg = mockCallTextJson.mock.calls[0]?.[0] as {
      systemPrompt: string;
      userPrompt: string;
    };
    assertPromptHasNoIdentity(callArg);
    const combinedPrompt = `${callArg.systemPrompt}\n${callArg.userPrompt}`;
    expect(combinedPrompt).toContain('TEKS_EDIT_DISETUJUI_123');
    expect(combinedPrompt).not.toContain('Menyebut posisi spesifik'); // REJECTED tidak boleh masuk
    expect(combinedPrompt).not.toContain('Penutup profesional'); // PENDING tidak boleh masuk
    expect(combinedPrompt).toContain('GraphQL');
    expect(combinedPrompt).toContain('Lamaran_FE_NamaLengkap');
    expect(combinedPrompt).toMatch(/English|Inggris/i);
    expect(combinedPrompt).toContain('BNSP Junior Web Developer');

    // Cek hasil dokumen tersimpan: kontak tanpa protokol, bebas {{ }}, dan susunan EN tepat
    const cv = res.body.cvMarkdown as string;
    expect(cv).toContain(SECRET_IDENTITY.fullName);
    expect(cv).toContain(SECRET_IDENTITY.phone);
    expect(cv).toContain(SECRET_IDENTITY.email);
    expect(cv).toContain('linkedin.com/in/rakarahasia778');
    expect(cv).not.toContain('https://linkedin.com');
    expect(cv).not.toContain('{{');
    expect(cv).not.toContain('GraphQL'); // missingSkills wajib dibuang

    const enOrder = [
      '## PROFESSIONAL SUMMARY',
      '## TECHNICAL SKILLS',
      '## EXPERIENCE',
      '## PROJECTS',
      '## EDUCATION',
      '## TRAINING AND CERTIFICATIONS',
      '## ORGANIZATIONS',
      '## LANGUAGES',
    ];
    for (let i = 0; i < enOrder.length; i += 1) {
      expect(cv).toContain(enOrder[i]);
      if (i > 0) {
        expect(cv.indexOf(enOrder[i - 1])).toBeLessThan(cv.indexOf(enOrder[i]));
      }
    }

    // Fakta deterministik dari Profil utuh & tidak diubah AI
    expect(cv).toContain('- **Web:** React, TypeScript');
    expect(cv).toContain('### Frontend Intern || Jun – Des 2024');
    expect(cv).toContain('*Agu 2025 – Jun 2026 | React, Node.js*');
    expect(cv).toContain('- Bangkit Academy 2024, Google, GoTo, Traveloka || Sep – Des 2024');
    expect(cv).toContain('- BNSP Junior Web Developer, BNSP || Mei 2026');
    expect(cv).toContain('- Bangkit Academy, Google, GoTo, Traveloka\n');
    expect(cv).toContain('### Staf Kominfo | HIMATRO');
    expect(cv).toContain('Indonesia (Advanced), Inggris (Intermediate)');

    expect(res.body.coverLetterMarkdown).toContain(SECRET_IDENTITY.fullName);
    expect(res.body.emailSubject).toContain(SECRET_IDENTITY.fullName);
    expect(res.body.emailBody).toContain(SECRET_IDENTITY.fullName);
    expect(res.body.applicationStatus).toBe('DISIAPKAN');
  });

  it('generateDocument tidak menurunkan status yang sudah INTERVIEW dan mengosongkan email pada jalur PORTAL', async () => {
    await prisma.application.update({
      where: { jobPostingId: emailJobId },
      data: { status: 'INTERVIEW' },
    });

    mockCallTextJson.mockResolvedValueOnce({
      cvSummary: 'Ringkasan',
      technicalSkillGroups: [],
      experienceBullets: [],
      projectBullets: [],
      coverLetterMarkdown: 'Dear Team, {{NAMA}}',
      emailSubject: 'Harus kosong',
      emailBody: 'Harus kosong',
    });

    const portalRes = await request(app).post(`/api/jobs/${portalJobId}/documents/generate`);
    expect(portalRes.status).toBe(200);
    expect(portalRes.body.emailTo).toBe('');
    expect(portalRes.body.emailSubject).toBe('');
    expect(portalRes.body.emailBody).toBe('');

    mockCallTextJson.mockResolvedValueOnce({
      cvSummary: 'Ringkasan',
      technicalSkillGroups: [],
      experienceBullets: [],
      projectBullets: [],
      coverLetterMarkdown: 'Dear Team, {{NAMA}}',
      emailSubject: 'Lamaran_FE_{{NAMA}}',
      emailBody: 'Body',
    });
    const emailRes = await request(app).post(`/api/jobs/${emailJobId}/documents/generate`);
    expect(emailRes.status).toBe(200);
    expect(emailRes.body.applicationStatus).toBe('INTERVIEW');
  });

  it('PUT /api/jobs/:id/documents menyimpan edit manual dan mengosongkan cvPdfPath saat cvMarkdown berubah', async () => {
    await prisma.jobDocument.update({
      where: { jobPostingId: emailJobId },
      data: { cvPdfPath: 'storage/pdfs/cv-lama.pdf', coverLetterPdfPath: 'storage/pdfs/cl-lama.pdf' },
    });

    const putRes = await request(app).put(`/api/jobs/${emailJobId}/documents`).send({
      cvMarkdown: '# CV BARU MANUAL',
      coverLetterMarkdown: 'Dear Team, ' + SECRET_IDENTITY.fullName,
      emailTo: 'rekrutmen@mitradata.id',
      emailSubject: 'Lamaran Baru',
      emailBody: 'Halo tim rekrutmen.',
    });

    expect(putRes.status).toBe(200);
    expect(putRes.body.cvMarkdown).toBe('# CV BARU MANUAL');

    const dbDoc = await prisma.jobDocument.findUniqueOrThrow({
      where: { jobPostingId: emailJobId },
    });
    expect(dbDoc.cvPdfPath).toBeNull();
  });

  it('bahasa ID menghasilkan urutan bagian Indonesia dan melewati bagian kosong saat data tidak ada', async () => {
    await prisma.userSettings.update({
      where: { id: 1 },
      data: { documentLanguage: 'ID' },
    });

    mockCallTextJson.mockResolvedValueOnce({
      cvSummary: 'Lulusan Informatika.',
      technicalSkillGroups: [{ category: 'Web', skills: ['React', 'TypeScript'] }],
      experienceBullets: [],
      projectBullets: [],
      coverLetterMarkdown: 'Hormat saya, {{NAMA}}',
      emailSubject: 'Lamaran',
      emailBody: 'Halo {{NAMA}}',
    });

    const fullIdRes = await request(app).post(`/api/jobs/${portalJobId}/documents/generate`);
    expect(fullIdRes.status).toBe(200);
    const fullCv = fullIdRes.body.cvMarkdown as string;
    const idOrder = [
      '## RINGKASAN PROFIL',
      '## KEAHLIAN TEKNIS',
      '## PENGALAMAN',
      '## PROYEK',
      '## PENDIDIKAN',
      '## PELATIHAN DAN SERTIFIKASI',
      '## ORGANISASI',
      '## BAHASA',
    ];
    for (let i = 0; i < idOrder.length; i += 1) {
      expect(fullCv).toContain(idOrder[i]);
      if (i > 0) {
        expect(fullCv.indexOf(idOrder[i - 1])).toBeLessThan(fullCv.indexOf(idOrder[i]));
      }
    }
    expect(fullCv).toContain('Indonesia (Mahir), Inggris (Menengah)');

    // Hapus sertifikasi, pelatihan, organisasi, dan skill bahasa -> bagian terkait tidak muncul.
    await prisma.certification.deleteMany();
    await prisma.experience.deleteMany({ where: { category: { in: ['PELATIHAN', 'ORGANISASI'] } } });
    await prisma.skill.deleteMany({ where: { name: { in: ['Indonesia', 'Inggris'] } } });

    mockCallTextJson.mockResolvedValueOnce({
      cvSummary: 'Lulusan Informatika.',
      technicalSkillGroups: [{ category: 'Web', skills: ['React'] }],
      experienceBullets: [],
      projectBullets: [],
      coverLetterMarkdown: 'Hormat saya, {{NAMA}}',
      emailSubject: 'Lamaran',
      emailBody: 'Halo {{NAMA}}',
    });

    const res = await request(app).post(`/api/jobs/${portalJobId}/documents/generate`);
    expect(res.status).toBe(200);
    expect(res.body.cvMarkdown).not.toContain('## PELATIHAN DAN SERTIFIKASI');
    expect(res.body.cvMarkdown).not.toContain('## TRAINING AND CERTIFICATIONS');
    expect(res.body.cvMarkdown).not.toContain('## ORGANISASI');
    expect(res.body.cvMarkdown).not.toContain('## BAHASA');
    expect(res.body.cvMarkdown).toContain('- **Lainnya:** TypeScript');
  });

  it('suggestionService toleran terhadap field non-kritis null/kosong, angka string, dan variasi huruf targetDoc', async () => {
    const rawAiResponse = {
      matchScore: '84',
      matchReason: null,
      matchedSkills: ['React', null, ''],
      missingSkills: null,
      suggestions: [
        {
          targetDoc: 'cover_letter',
          section: '',
          beforeText: null,
          afterText: 'Lamaran untuk {{NAMA}}.',
          reason: null,
        },
        {
          targetDoc: 'CV',
          section: 'Kosong',
          beforeText: null,
          afterText: '',
          reason: null,
        },
      ],
    };

    mockCallTextJson.mockImplementationOnce(
      async (params: { schema: { parse: (v: unknown) => unknown } }) =>
        params.schema.parse(rawAiResponse)
    );

    const res = await request(app).post(`/api/jobs/${portalJobId}/suggestions/generate`);
    expect(res.status).toBe(200);
    expect(res.body.matchScore).toBe(undefined);
    expect(res.body.job.matchScore).toBe(84);
    expect(res.body.matchedSkills).toEqual(['React']);
    expect(res.body.missingSkills).toEqual([]);
    expect(res.body.totalCount).toBe(1);
    expect(res.body.suggestions[0].targetDoc).toBe('COVER_LETTER');
    expect(res.body.suggestions[0].section).toBe('Ringkasan Profil');
    expect(res.body.suggestions[0].beforeText).toBe('');
    expect(res.body.suggestions[0].reason).toBe('');
    expect(res.body.suggestions[0].afterText).toContain(SECRET_IDENTITY.fullName);
  });

  it('menduplikasi panggilan POST /suggestions/generate paralel agar hanya memanggil AI 1 kali', async () => {
    let resolveAi!: (val: unknown) => void;
    const deferredAi = new Promise((resolve) => {
      resolveAi = resolve;
    });

    mockCallTextJson.mockImplementationOnce(() => deferredAi);

    const req1 = request(app).post(`/api/jobs/${portalJobId}/suggestions/generate`);
    const req2 = request(app).post(`/api/jobs/${portalJobId}/suggestions/generate`);

    // Beri jeda singkat agar kedua request masuk ke inFlight map sebelum respons AI selesai.
    await new Promise((resolve) => setTimeout(resolve, 40));
    resolveAi({
      matchScore: 78,
      matchReason: 'Cukup cocok',
      matchedSkills: ['React'],
      missingSkills: [],
      suggestions: [
        {
          targetDoc: 'CV',
          section: 'Ringkasan Profil',
          beforeText: 'Lama',
          afterText: 'Baru',
          reason: 'Lebih relevan',
        },
      ],
    });

    const [res1, res2] = await Promise.all([req1, req2]);
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(mockCallTextJson).toHaveBeenCalledTimes(1);
    expect(res1.body.job.matchScore).toBe(78);
    expect(res2.body.job.matchScore).toBe(78);
  });
});
