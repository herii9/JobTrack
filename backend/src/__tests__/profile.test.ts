// Tes integrasi API Profil: first-run DB kosong, edit identitas + validasi, CRUD penuh 4 sub-bagian, dan 404 id tidak ditemukan.

import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('API Profil (/api/profile)', () => {
  const app = createApp();

  beforeAll(async () => {
    await prisma.certification.deleteMany();
    await prisma.project.deleteMany();
    await prisma.experience.deleteMany();
    await prisma.skill.deleteMany();
    await prisma.education.deleteMany();
    await prisma.profile.deleteMany();
  });

  it('GET /api/profile pada DB kosong mengembalikan 200 dengan ProfileData default kosong', async () => {
    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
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
  });

  it('PUT /api/profile/identity menyimpan identitas dan menolak fullName kosong dengan 400', async () => {
    const badRes = await request(app).put('/api/profile/identity').send({
      fullName: '',
      email: 'budi@contoh.id',
    });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');

    const okRes = await request(app).put('/api/profile/identity').send({
      fullName: 'Budi Santoso',
      headline: 'Fresh Graduate Informatika',
      email: 'budi@contoh.id',
      phone: '081234567890',
      location: 'Bandung',
      linkedinUrl: 'https://linkedin.com/in/budisantoso',
      githubUrl: 'https://github.com/budisantoso',
      portfolioUrl: '',
      summary: 'Pengembang web React dan TypeScript.',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.fullName).toBe('Budi Santoso');

    const getRes = await request(app).get('/api/profile');
    expect(getRes.status).toBe(200);
    expect(getRes.body.identity.fullName).toBe('Budi Santoso');
    expect(getRes.body.identity.email).toBe('budi@contoh.id');
  });

  it('menjalankan siklus POST -> PUT -> DELETE untuk educations, skills, experiences, dan projects', async () => {
    // Education
    const eduCreate = await request(app).post('/api/profile/educations').send({
      institution: 'Universitas Contoh',
      degree: 'S1',
      major: 'Informatika',
      startYear: 2021,
      graduationYear: 2025,
      gpa: '3.75',
    });
    expect(eduCreate.status).toBe(201);
    const eduId = eduCreate.body.id as number;

    const eduUpdate = await request(app).put(`/api/profile/educations/${eduId}`).send({
      institution: 'Universitas Contoh',
      degree: 'S1',
      major: 'Teknik Informatika',
      startYear: 2021,
      graduationYear: 2025,
      gpa: '3.80',
    });
    expect(eduUpdate.status).toBe(200);
    expect(eduUpdate.body.major).toBe('Teknik Informatika');

    const eduDel = await request(app).delete(`/api/profile/educations/${eduId}`);
    expect(eduDel.status).toBe(204);

    // Skill
    const skillCreate = await request(app).post('/api/profile/skills').send({
      name: 'TypeScript',
      level: 'MENENGAH',
    });
    expect(skillCreate.status).toBe(201);
    const skillId = skillCreate.body.id as number;

    const skillUpdate = await request(app).put(`/api/profile/skills/${skillId}`).send({
      name: 'TypeScript',
      level: 'MAHIR',
    });
    expect(skillUpdate.status).toBe(200);
    expect(skillUpdate.body.level).toBe('MAHIR');

    const skillDel = await request(app).delete(`/api/profile/skills/${skillId}`);
    expect(skillDel.status).toBe(204);

    // Experience: tanpa category default KERJA; mendukung ORGANISASI dan PELATIHAN
    const expCreate = await request(app).post('/api/profile/experiences').send({
      role: 'Frontend Intern',
      company: 'PT Contoh Tech',
      period: 'Jun – Des 2024',
      description: 'Membangun UI React.',
    });
    expect(expCreate.status).toBe(201);
    expect(expCreate.body.category).toBe('KERJA');
    const expId = expCreate.body.id as number;

    const expUpdate = await request(app).put(`/api/profile/experiences/${expId}`).send({
      role: 'Junior Frontend',
      company: 'PT Contoh Tech',
      period: 'Jun – Des 2024',
      description: 'Membangun UI React dan Tailwind.',
      category: 'PELATIHAN',
    });
    expect(expUpdate.status).toBe(200);
    expect(expUpdate.body.role).toBe('Junior Frontend');
    expect(expUpdate.body.category).toBe('PELATIHAN');

    const orgCreate = await request(app).post('/api/profile/experiences').send({
      role: 'Staf Kominfo',
      company: 'HIMATRO',
      period: 'Apr 2024 – Nov 2024',
      description: 'Mengelola informasi akademik.',
      category: 'ORGANISASI',
    });
    expect(orgCreate.status).toBe(201);
    expect(orgCreate.body.category).toBe('ORGANISASI');
    const orgDel = await request(app).delete(`/api/profile/experiences/${orgCreate.body.id as number}`);
    expect(orgDel.status).toBe(204);

    const expDel = await request(app).delete(`/api/profile/experiences/${expId}`);
    expect(expDel.status).toBe(204);

    // Project: period opsional default "", boleh diisi teks bebas
    const projCreate = await request(app).post('/api/profile/projects').send({
      name: 'JobTrack',
      techStack: 'React, Express, Prisma',
      description: 'Asisten lamaran kerja pribadi.',
      url: 'https://github.com/contoh/jobtrack',
    });
    expect(projCreate.status).toBe(201);
    expect(projCreate.body.period).toBe('');
    const projId = projCreate.body.id as number;

    const projUpdate = await request(app).put(`/api/profile/projects/${projId}`).send({
      name: 'JobTrack v2',
      techStack: 'React, Express, Prisma, MySQL',
      description: 'Asisten lamaran kerja lokal.',
      url: 'https://github.com/contoh/jobtrack',
      period: 'Agu 2025 – Jun 2026',
    });
    expect(projUpdate.status).toBe(200);
    expect(projUpdate.body.name).toBe('JobTrack v2');
    expect(projUpdate.body.period).toBe('Agu 2025 – Jun 2026');

    const projEmptyPeriod = await request(app).post('/api/profile/projects').send({
      name: 'Proyek Tanpa Periode',
      techStack: 'TypeScript',
      description: 'Uji field opsional kosong.',
      period: '',
    });
    expect(projEmptyPeriod.status).toBe(201);
    expect(projEmptyPeriod.body.period).toBe('');
    const projEmptyDel = await request(app).delete(
      `/api/profile/projects/${projEmptyPeriod.body.id as number}`
    );
    expect(projEmptyDel.status).toBe(204);

    const projDel = await request(app).delete(`/api/profile/projects/${projId}`);
    expect(projDel.status).toBe(204);

    // Certification: name kosong ditolak 400, field opsional issuer/issuedAt kosong diterima
    const badCert = await request(app).post('/api/profile/certifications').send({
      name: '',
      issuer: 'BNSP',
    });
    expect(badCert.status).toBe(400);
    expect(badCert.body.error.code).toBe('VALIDATION_ERROR');

    const certCreate = await request(app).post('/api/profile/certifications').send({
      name: 'BNSP Junior Web Developer',
      issuer: '',
      issuedAt: '',
    });
    expect(certCreate.status).toBe(201);
    expect(certCreate.body.name).toBe('BNSP Junior Web Developer');
    expect(certCreate.body.issuer).toBe('');
    expect(certCreate.body.issuedAt).toBe('');
    const certId = certCreate.body.id as number;

    const certUpdate = await request(app).put(`/api/profile/certifications/${certId}`).send({
      name: 'BNSP Junior Web Developer',
      issuer: 'BNSP',
      issuedAt: 'Mei 2026',
    });
    expect(certUpdate.status).toBe(200);
    expect(certUpdate.body.issuer).toBe('BNSP');
    expect(certUpdate.body.issuedAt).toBe('Mei 2026');

    const profileAfterCert = await request(app).get('/api/profile');
    expect(profileAfterCert.status).toBe(200);
    expect(profileAfterCert.body.certifications).toHaveLength(1);
    expect(profileAfterCert.body.certifications[0].name).toBe('BNSP Junior Web Developer');

    const certDel = await request(app).delete(`/api/profile/certifications/${certId}`);
    expect(certDel.status).toBe(204);

    const certMissing = await request(app).delete(`/api/profile/certifications/${certId}`);
    expect(certMissing.status).toBe(404);
    expect(certMissing.body.error.code).toBe('NOT_FOUND');
  });

  it('DELETE /api/profile/skills/99999 mengembalikan 404 NOT_FOUND', async () => {
    const res = await request(app).delete('/api/profile/skills/99999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
