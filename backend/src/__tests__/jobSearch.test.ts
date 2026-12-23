// Tes integrasi pencarian lowongan: manual hemat kuota, cache 24 jam, deduplikasi, filter SKIPPED, fallback Careerjet/DB, kuota habis, dan sortir.

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import type { JobSearchProvider, NormalizedExternalJob } from '../services/jobSearchProvider.js';
import { JSearchProvider } from '../services/jobSearchProvider.js';
import { createJobSearchService } from '../services/jobSearchService.js';
import { getCurrentCycle } from '../services/quotaService.js';

const mockPrimarySearch = vi.fn<JobSearchProvider['search']>();
const mockFallbackSearch = vi.fn<JobSearchProvider['search']>();
const mockFallbackConfigured = vi.fn(() => false);

const mockPrimaryProvider: JobSearchProvider = {
  name: 'MockJSearch',
  isConfigured: () => true,
  search: (...args) => mockPrimarySearch(...args),
};

const mockFallbackProvider: JobSearchProvider = {
  name: 'MockCareerjet',
  isConfigured: () => mockFallbackConfigured(),
  search: (...args) => mockFallbackSearch(...args),
};

const SAMPLE_JOBS: NormalizedExternalJob[] = [
  {
    externalId: 'ext-1',
    title: 'Frontend Developer (React)',
    company: 'PT Mitra Data',
    location: 'Jakarta Selatan',
    workType: 'HYBRID',
    description: 'Membangun aplikasi web dengan React dan TypeScript.',
    requirements: ['React', 'TypeScript', 'GraphQL'],
    salaryRange: 'Rp 8.000.000 – Rp 12.000.000 / bulan',
    applyMethod: 'EMAIL',
    applyTarget: 'hr@mitradata.id',
    deadline: null,
    postedAt: new Date().toISOString().slice(0, 10),
  },
  // Duplikat berdasarkan kombinasi title + company + location (beda kapitalisasi/spasi & externalId berbeda).
  {
    externalId: 'ext-1-dup',
    title: '  frontend developer (react)  ',
    company: 'PT MITRA DATA',
    location: 'jakarta selatan',
    workType: 'HYBRID',
    description: 'Duplikat yang harus tersaring.',
    requirements: ['React'],
    salaryRange: 'Rp 8.000.000 – Rp 12.000.000 / bulan',
    applyMethod: 'PORTAL',
    applyTarget: 'https://dup.contoh.id',
    deadline: null,
    postedAt: new Date().toISOString().slice(0, 10),
  },
  {
    externalId: 'ext-2',
    title: 'Senior Node.js Engineer',
    company: 'PT Awan Cepat',
    location: 'Remote',
    workType: 'REMOTE',
    description: 'Membangun layanan backend Node.js.',
    requirements: ['Node.js', 'MySQL'],
    salaryRange: 'Rp 15.000.000 – Rp 20.000.000 / bulan',
    applyMethod: 'PORTAL',
    applyTarget: 'https://awancepat.id/jobs/2',
    deadline: null,
    postedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  },
];

describe('API Pencarian Lowongan (/api/job-search)', () => {
  const customService = createJobSearchService(mockPrimaryProvider, mockFallbackProvider);
  const app = createApp({ jobSearchService: customService });

  beforeAll(async () => {
    await prisma.jobSearchCache.deleteMany();
    await prisma.searchQuotaUsage.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();
    await prisma.skill.deleteMany();
    await prisma.profile.deleteMany();
    await prisma.userSettings.deleteMany();

    await prisma.profile.create({
      data: {
        id: 1,
        fullName: 'RAHASIA_KANDIDAT_555',
        headline: 'Fresh Graduate Informatika',
        email: 'rahasia555@contoh.id',
        phone: '085555555555',
        location: 'Bandung',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
        summary: 'Pengembang React.',
        skills: {
          create: [
            { name: 'React', level: 'MAHIR' },
            { name: 'TypeScript', level: 'MENENGAH' },
          ],
        },
      },
    });

    await prisma.userSettings.create({
      data: {
        id: 1,
        targetRoles: ['Frontend Developer'],
        preferredLocations: ['Jakarta'],
        workTypes: ['HYBRID', 'REMOTE'],
        minMatchScore: 60,
        documentLanguage: 'ID',
      },
    });
  });

  beforeEach(() => {
    mockPrimarySearch.mockReset();
    mockFallbackSearch.mockReset();
    mockFallbackConfigured.mockReturnValue(false);
  });

  afterAll(async () => {
    await prisma.jobSearchCache.deleteMany();
    await prisma.searchQuotaUsage.deleteMany();
    await prisma.application.deleteMany();
    await prisma.jobPosting.deleteMany();
  });

  it('muat awal (triggerSearch=false) tidak memanggil provider dan tidak menambah kuota', async () => {
    const res = await request(app).get('/api/job-search');
    expect(res.status).toBe(200);
    expect(mockPrimarySearch).not.toHaveBeenCalled();
    expect(res.body.quota.used).toBe(0);
    expect(res.body.items).toEqual([]);
  });

  it('pencarian manual pertama memanggil provider 1x, mendeduplikasi hasil, tanpa data profil, dan menaikkan kuota ke 1', async () => {
    mockPrimarySearch.mockResolvedValueOnce(SAMPLE_JOBS);

    const res = await request(app).get(
      '/api/job-search?q=react&location=jakarta&datePosted=WEEK&triggerSearch=true'
    );

    expect(res.status).toBe(200);
    expect(mockPrimarySearch).toHaveBeenCalledTimes(1);
    expect(res.body.fromCache).toBe(false);
    expect(res.body.quotaExhausted).toBe(false);
    // 3 entri dengan 1 duplikat -> tersisa 2 lowongan unik.
    expect(res.body.items).toHaveLength(2);
    expect(res.body.quota.used).toBe(1);

    // Pastikan permintaan ke API pencarian tidak membawa data pribadi profil.
    const querySent = JSON.stringify(mockPrimarySearch.mock.calls[0]?.[0]);
    expect(querySent).not.toContain('RAHASIA_KANDIDAT_555');
    expect(querySent).not.toContain('rahasia555@contoh.id');
    expect(querySent).not.toContain('085555555555');
  });

  it('pencarian kedua dengan parameter sama memakai cache 24 jam tanpa memotong kuota', async () => {
    const res = await request(app).get(
      '/api/job-search?q=react&location=jakarta&datePosted=WEEK&triggerSearch=true'
    );

    expect(res.status).toBe(200);
    expect(mockPrimarySearch).not.toHaveBeenCalled();
    expect(res.body.fromCache).toBe(true);
    expect(res.body.quota.used).toBe(1);
    expect(res.body.items).toHaveLength(2);
  });

  it('GET /api/job-search/quota dan GET /api/settings melaporkan angka kuota identik', async () => {
    const quotaRes = await request(app).get('/api/job-search/quota');
    const settingsRes = await request(app).get('/api/settings');

    expect(quotaRes.status).toBe(200);
    expect(settingsRes.status).toBe(200);
    expect(quotaRes.body.used).toBe(1);
    expect(quotaRes.body.remaining).toBe(env.JOB_SEARCH_MONTHLY_QUOTA - 1);
    expect(settingsRes.body.quota.used).toBe(quotaRes.body.used);
    expect(settingsRes.body.quota.remaining).toBe(quotaRes.body.remaining);
  });

  it('sortir relevance, date, dan salary mengembalikan urutan yang benar', async () => {
    const byRelevance = await request(app).get('/api/job-search?sort=relevance');
    expect(byRelevance.body.items[0].title).toBe('Frontend Developer (React)');

    const bySalary = await request(app).get('/api/job-search?sort=salary');
    expect(bySalary.body.items[0].title).toBe('Senior Node.js Engineer');

    const byDate = await request(app).get('/api/job-search?sort=date');
    expect(byDate.body.items[0].title).toBe('Frontend Developer (React)');
  });

  it('lowongan yang di-SKIP tidak tampil lagi meski dari cache 24 jam', async () => {
    const listRes = await request(app).get('/api/job-search');
    const targetId = listRes.body.items[0].id as number;

    const skipRes = await request(app).post(`/api/jobs/${targetId}/skip`);
    expect(skipRes.status).toBe(204);

    const cachedRes = await request(app).get(
      '/api/job-search?q=react&location=jakarta&datePosted=WEEK&triggerSearch=true'
    );
    expect(cachedRes.status).toBe(200);
    const ids = cachedRes.body.items.map((item: { id: number }) => item.id);
    expect(ids).not.toContain(targetId);
  });

  it('saat kuota habis dan Careerjet tidak terkonfigurasi, tidak memanggil provider dan mengembalikan hasil tersimpan DB', async () => {
    const { yearMonth } = getCurrentCycle();
    await prisma.searchQuotaUsage.upsert({
      where: { yearMonth },
      create: { yearMonth, usedCount: env.JOB_SEARCH_MONTHLY_QUOTA },
      update: { usedCount: env.JOB_SEARCH_MONTHLY_QUOTA },
    });

    const res = await request(app).get('/api/job-search?q=python&triggerSearch=true');
    expect(res.status).toBe(200);
    expect(res.body.quotaExhausted).toBe(true);
    expect(res.body.quota.remaining).toBe(0);
    expect(mockPrimarySearch).not.toHaveBeenCalled();
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
  });

  it('saat kuota habis tetapi Careerjet terkonfigurasi, jatuh ke fallback Careerjet', async () => {
    mockFallbackConfigured.mockReturnValue(true);
    mockFallbackSearch.mockResolvedValueOnce([
      {
        externalId: 'cj-1',
        title: 'Python Backend',
        company: 'PT Fallback',
        location: 'Yogyakarta',
        workType: 'ONSITE',
        description: 'Fallback dari Careerjet.',
        requirements: ['Python'],
        salaryRange: null,
        applyMethod: 'PORTAL',
        applyTarget: 'https://careerjet.contoh.id/1',
        deadline: null,
        postedAt: new Date().toISOString().slice(0, 10),
      },
    ]);

    const res = await request(app).get('/api/job-search?q=python&triggerSearch=true');
    expect(res.status).toBe(200);
    expect(mockPrimarySearch).not.toHaveBeenCalled();
    expect(mockFallbackSearch).toHaveBeenCalledTimes(1);
    expect(res.body.items[0].title).toBe('Python Backend');
  });

  it('JSearchProvider memanggil endpoint OpenWeb Ninja search-v2 dengan x-api-key & country=id, dan tidak membocorkan API key di log saat HTTP 403', async () => {
    const prevKey = env.OPENWEBNINJA_API_KEY;
    (env as { OPENWEBNINJA_API_KEY: string }).OPENWEBNINJA_API_KEY = 'RAHASIA_OPENWEB_KEY_999';

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const provider = new JSearchProvider();

      // 1. Respons sukses search-v2 memakai format data.jobs[] dengan job_location & job_salary_string
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'OK',
            data: {
              jobs: [
                {
                  job_id: 'js-1',
                  job_title: 'React Dev',
                  employer_name: 'Tech ID',
                  job_location: 'South Jakarta, ID',
                  job_description: 'React & TypeScript',
                  job_salary_string: 'Rp 9jt - Rp 12jt',
                  job_apply_link: 'https://tech.id/apply',
                  job_is_remote: true,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

      const jobs = await provider.search({
        q: 'developer',
        location: 'Jakarta',
        workType: 'REMOTE',
        datePosted: 'WEEK',
        page: 1,
      });

      const [calledUrl, calledInit] = fetchSpy.mock.calls[0] ?? [];
      const parsedUrl = new URL(String(calledUrl));
      expect(`${parsedUrl.origin}${parsedUrl.pathname}`).toBe(
        'https://api.openwebninja.com/jsearch/search-v2'
      );
      expect(parsedUrl.searchParams.get('country')).toBe('id');
      expect(parsedUrl.searchParams.get('query')).toBe('developer jobs in Jakarta');
      expect(parsedUrl.searchParams.get('work_from_home')).toBe('true');
      expect((calledInit?.headers as Record<string, string>)['x-api-key']).toBe(
        'RAHASIA_OPENWEB_KEY_999'
      );
      expect(jobs).toHaveLength(1);
      expect(jobs[0].location).toBe('South Jakarta, ID');
      expect(jobs[0].salaryRange).toBe('Rp 9jt - Rp 12jt');

      // 2. Respons HTTP 403 yang mengandung key di body tidak boleh membocorkan key ke log atau pesan error
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'Forbidden for key RAHASIA_OPENWEB_KEY_999' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        )
      );

      await expect(
        provider.search({ q: 'react', location: '', workType: 'ALL', datePosted: 'ALL', page: 1 })
      ).rejects.toThrow(/HTTP 403/);

      const loggedText = errorSpy.mock.calls.flat().join(' ');
      expect(loggedText).toContain('HTTP 403');
      expect(loggedText).not.toContain('RAHASIA_OPENWEB_KEY_999');
      expect(loggedText).toContain('[REDACTED]');

      // 3. Respons HTTP 200 dengan status: "ERROR" tetap melempar error
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status: 'ERROR', error: { message: 'Query parameter is required.' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

      await expect(
        provider.search({ q: 'react', location: '', workType: 'ALL', datePosted: 'ALL', page: 1 })
      ).rejects.toThrow(/Query parameter is required/);
    } finally {
      (env as { OPENWEBNINJA_API_KEY: string }).OPENWEBNINJA_API_KEY = prevKey;
      fetchSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it('tidak memakai cache kosong dan mencocokkan lokasi Jakarta Selatan vs South Jakarta', async () => {
    const emptyRes = await request(app).get('/api/job-search?q=developer&location=Jakarta%20Selatan');
    expect(emptyRes.status).toBe(200);
    // Lowongan "Frontend Developer (React)" sebelumnya di-SKIP, jadi cek langsung pada "South Jakarta".
    const saved = await prisma.jobPosting.create({
      data: {
        externalId: 'loc-test-1',
        title: 'Developer Lokasi Test',
        company: 'PT Lokasi',
        location: 'South Jakarta, ID',
        workType: 'ONSITE',
        description: 'Developer React',
        requirements: [],
        applyMethod: 'PORTAL',
        applyTarget: 'https://lokasi.contoh.id',
        source: 'SEARCH',
        cardState: 'ACTIVE',
        matchScore: 70,
        matchReason: '',
        matchedSkills: [],
        missingSkills: [],
      },
    });
    const locRes = await request(app).get('/api/job-search?q=developer&location=Jakarta%20Selatan');
    expect(locRes.status).toBe(200);
    expect(locRes.body.items.map((i: { id: number }) => i.id)).toContain(saved.id);
  });

  it('filter tanggal, tipe kerja, dan urutan bekerja pada hasil cache (q, location) tanpa memotong kuota atau membuang hasil', async () => {
    const { yearMonth } = getCurrentCycle();
    await prisma.searchQuotaUsage.upsert({
      where: { yearMonth },
      create: { yearMonth, usedCount: 0 },
      update: { usedCount: 0 },
    });

    const daysAgo = (d: number) =>
      new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // 3 lowongan Pekanbaru mirip kasus nyata (termasuk 1 judul tanpa kata "developer" dan postedAt 17 hari lalu).
    mockPrimarySearch.mockResolvedValueOnce([
      {
        externalId: 'pkb-1',
        title: 'Software Engineer',
        company: 'PT Riau Digital',
        location: 'Pekanbaru, ID',
        workType: 'ONSITE',
        description: 'Membangun sistem web.',
        requirements: ['TypeScript'],
        salaryRange: 'Rp 7.000.000 – Rp 9.000.000',
        applyMethod: 'PORTAL',
        applyTarget: 'https://riau.id/1',
        deadline: null,
        postedAt: daysAgo(17),
      },
      {
        externalId: 'pkb-2',
        title: 'Frontend React',
        company: 'PT Sumatra Tech',
        location: 'Riau, ID',
        workType: 'HYBRID',
        description: 'UI React.',
        requirements: ['React'],
        salaryRange: 'Rp 10.000.000 – Rp 14.000.000',
        applyMethod: 'PORTAL',
        applyTarget: 'https://sumatra.id/2',
        deadline: null,
        postedAt: daysAgo(5),
      },
      {
        externalId: 'pkb-3',
        title: 'Remote Programmer',
        company: 'PT Nasional',
        location: 'Pekanbaru, ID',
        workType: 'REMOTE',
        description: 'Fullstack.',
        requirements: ['React', 'Node.js'],
        salaryRange: 'Rp 12.000.000 – Rp 18.000.000',
        applyMethod: 'EMAIL',
        applyTarget: 'hr@nasional.id',
        deadline: null,
        postedAt: daysAgo(1),
      },
    ]);

    const initial = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&triggerSearch=true'
    );
    expect(initial.status).toBe(200);
    expect(initial.body.items).toHaveLength(3);
    expect(mockPrimarySearch).toHaveBeenCalledTimes(1);
    expect(initial.body.quota.used).toBe(1);

    // 1. Mengubah urutan (relevance / date / salary) tidak boleh mengubah jumlah hasil (tetap 3).
    for (const sort of ['relevance', 'date', 'salary']) {
      const sortRes = await request(app).get(
        `/api/job-search?q=developer&location=Pekanbaru&sort=${sort}&triggerSearch=false`
      );
      expect(sortRes.status).toBe(200);
      expect(sortRes.body.items).toHaveLength(3);
      expect(sortRes.body.quota.used).toBe(1);
    }

    // 2. Filter tanggal MONTH (30 hari): ketiganya (1, 5, 17 hari lalu) wajib tampil.
    const monthRes = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&datePosted=MONTH&triggerSearch=true'
    );
    expect(monthRes.status).toBe(200);
    expect(monthRes.body.items).toHaveLength(3);
    expect(monthRes.body.fromCache).toBe(true);
    expect(mockPrimarySearch).toHaveBeenCalledTimes(1);
    expect(monthRes.body.quota.used).toBe(1);

    // 3. Filter tanggal WEEK (7 hari): hanya pkb-2 (5 hari) & pkb-3 (1 hari).
    const weekRes = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&datePosted=WEEK&triggerSearch=false'
    );
    expect(weekRes.body.items).toHaveLength(2);

    // 4. Filter tipe kerja ONSITE: hanya pkb-1.
    const onsiteRes = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&workType=ONSITE&triggerSearch=false'
    );
    expect(onsiteRes.body.items).toHaveLength(1);
    expect(onsiteRes.body.items[0].title).toBe('Software Engineer');

    // 5. Gabungan filter: MONTH + ONSITE + sort=date -> 1 hasil (pkb-1).
    const comboRes = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&datePosted=MONTH&workType=ONSITE&sort=date&triggerSearch=false'
    );
    expect(comboRes.body.items).toHaveLength(1);
    expect(comboRes.body.items[0].title).toBe('Software Engineer');

    // 6. Lowongan tanpa postedAt tetap muncul di ALL, tersaring hanya saat datePosted aktif.
    await prisma.jobPosting.update({
      where: { externalId: 'pkb-1' },
      data: { postedAt: null },
    });
    const allWithNullDate = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&datePosted=ALL&triggerSearch=false'
    );
    expect(allWithNullDate.body.items).toHaveLength(3);

    const monthWithoutNullDate = await request(app).get(
      '/api/job-search?q=developer&location=Pekanbaru&datePosted=MONTH&triggerSearch=false'
    );
    expect(monthWithoutNullDate.body.items).toHaveLength(2);
    expect(mockPrimarySearch).toHaveBeenCalledTimes(1);
  });
});
