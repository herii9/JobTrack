// Tes integrasi API Dashboard, Lowongan, dan Tracker terhadap database jobtrack_test.

import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('API Dashboard, Lowongan, dan Tracker', () => {
  const app = createApp();
  let createdJobId = 0;
  let createdApplicationId = 0;

  beforeAll(async () => {
    await prisma.application.deleteMany();
    await prisma.jobDocument.deleteMany();
    await prisma.aiSuggestion.deleteMany();
    await prisma.screenshotUpload.deleteMany();
    await prisma.jobPosting.deleteMany();
  });

  it('GET /api/dashboard pada DB kosong mengembalikan totalApplications 0 dan 6 status 0', async () => {
    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(200);
    expect(res.body.totalApplications).toBe(0);
    expect(res.body.countsByStatus).toEqual({
      DISIMPAN: 0,
      DISIAPKAN: 0,
      TERKIRIM: 0,
      INTERVIEW: 0,
      DITERIMA: 0,
      DITOLAK: 0,
    });
    expect(res.body.topRecommendations).toEqual([]);
    expect(res.body.upcomingDeadlines).toEqual([]);
  });

  it('POST /api/jobs membuat lowongan (201) dan GET /api/jobs/:id mengembalikan data yang sama', async () => {
    const futureDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const createRes = await request(app).post('/api/jobs').send({
      title: 'Frontend Developer (React)',
      company: 'PT Mitra Data Nusantara',
      location: 'Jakarta Selatan',
      workType: 'HYBRID',
      description: 'Membangun antarmuka web React.',
      requirements: ['React', 'TypeScript'],
      salaryRange: 'Rp 8.000.000 – Rp 12.000.000 / bulan',
      applyMethod: 'EMAIL',
      applyTarget: 'rekrutmen@mitradata.co.id',
      subjectFormat: 'Lamaran_Frontend_NamaLengkap',
      deadline: futureDeadline,
      source: 'MANUAL',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.title).toBe('Frontend Developer (React)');
    expect(createRes.body.company).toBe('PT Mitra Data Nusantara');
    expect(createRes.body.deadline).toBe(futureDeadline);
    expect(createRes.body.cardState).toBe('ACTIVE');
    createdJobId = createRes.body.id as number;

    const getRes = await request(app).get(`/api/jobs/${createdJobId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.id).toBe(createdJobId);
    expect(getRes.body.requirements).toEqual(['React', 'TypeScript']);
  });

  it('POST /api/jobs/:id/save membuat Application DISIMPAN dan bersifat idempoten', async () => {
    const first = await request(app).post(`/api/jobs/${createdJobId}/save`);
    expect(first.status).toBe(200);
    expect(first.body.application.status).toBe('DISIMPAN');
    expect(first.body.job.cardState).toBe('SAVED');
    createdApplicationId = first.body.application.id as number;

    const second = await request(app).post(`/api/jobs/${createdJobId}/save`);
    expect(second.status).toBe(200);
    expect(second.body.application.id).toBe(createdApplicationId);
    expect(second.body.application.status).toBe('DISIMPAN');

    const count = await prisma.application.count({ where: { jobPostingId: createdJobId } });
    expect(count).toBe(1);
  });

  it('PATCH /api/applications/:id mengubah status ke INTERVIEW dan save ulang tidak menurunkan status', async () => {
    const patchRes = await request(app)
      .patch(`/api/applications/${createdApplicationId}`)
      .send({
        status: 'INTERVIEW',
        notes: 'Interview user hari Senin.',
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.status).toBe('INTERVIEW');
    expect(patchRes.body.notes).toBe('Interview user hari Senin.');

    const saveAgain = await request(app).post(`/api/jobs/${createdJobId}/save`);
    expect(saveAgain.status).toBe(200);
    expect(saveAgain.body.application.status).toBe('INTERVIEW');
  });

  it('GET /api/applications memfilter status dan search akurat; status invalid ditolak 400', async () => {
    const matchRes = await request(app).get('/api/applications?status=INTERVIEW&search=mitra');
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.items).toHaveLength(1);
    expect(matchRes.body.items[0].id).toBe(createdApplicationId);

    const noMatchRes = await request(app).get('/api/applications?status=DISIMPAN&search=mitra');
    expect(noMatchRes.status).toBe(200);
    expect(noMatchRes.body.items).toHaveLength(0);

    const badStatus = await request(app)
      .patch(`/api/applications/${createdApplicationId}`)
      .send({ status: 'SELESAI' });
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/jobs/:id/mark-submitted mengubah status ke TERKIRIM dan mengisi appliedAt', async () => {
    const secondJob = await request(app).post('/api/jobs').send({
      title: 'Backend Node.js',
      company: 'PT Solusi Cloud',
      location: 'Remote',
      workType: 'REMOTE',
      description: 'Membangun API Express.',
      requirements: ['Node.js', 'MySQL'],
      applyMethod: 'PORTAL',
      applyTarget: 'https://karir.solusicloud.id/backend',
      source: 'MANUAL',
    });
    expect(secondJob.status).toBe(201);
    const secondJobId = secondJob.body.id as number;

    const submitRes = await request(app).post(`/api/jobs/${secondJobId}/mark-submitted`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.status).toBe('TERKIRIM');
    expect(submitRes.body.appliedAt).toBeTruthy();
  });

  it('POST /api/jobs/:id/skip menyembunyikan lowongan dari topRecommendations Dashboard', async () => {
    const skipRes = await request(app).post(`/api/jobs/${createdJobId}/skip`);
    expect(skipRes.status).toBe(204);

    const dashRes = await request(app).get('/api/dashboard');
    expect(dashRes.status).toBe(200);
    const ids = dashRes.body.topRecommendations.map((item: { id: number }) => item.id);
    expect(ids).not.toContain(createdJobId);

    const activeJobs = await request(app).get('/api/jobs?cardState=ACTIVE');
    expect(activeJobs.status).toBe(200);
    const activeIds = activeJobs.body.items.map((item: { id: number }) => item.id);
    expect(activeIds).not.toContain(createdJobId);
  });
});
