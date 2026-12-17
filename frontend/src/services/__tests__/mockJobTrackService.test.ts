import { MockJobTrackService } from '../mockJobTrackService';
import { ServiceError } from '../../types/jobtrack';

describe('MockJobTrackService', () => {
  let service: MockJobTrackService;

  beforeEach(() => {
    service = new MockJobTrackService();
  });

  it('mengembalikan ringkasan dashboard 34 lamaran dengan distribusi status persis sesuai design.md', async () => {
    const dashboard = await service.getDashboard();

    expect(dashboard.totalApplications).toBe(34);
    expect(dashboard.countsByStatus).toEqual({
      DISIMPAN: 12,
      DISIAPKAN: 5,
      TERKIRIM: 9,
      INTERVIEW: 3,
      DITERIMA: 1,
      DITOLAK: 4,
    });
    expect(dashboard.topRecommendations.length).toBeGreaterThan(0);
    expect(dashboard.upcomingDeadlines.length).toBeGreaterThan(0);
  });

  it('mengembalikan profil Dimas Pratama lengkap sesuai data contoh design.md Bagian 8', async () => {
    const profile = await service.getProfile();

    expect(profile.identity.fullName).toBe('Dimas Pratama');
    expect(profile.educations[0]).toMatchObject({
      institution: 'Universitas Teknologi Nusantara',
      gpa: '3.68',
    });
    expect(profile.experiences).toHaveLength(1);
    expect(profile.experiences[0].company).toBe('PT Arkadia Software');
    expect(profile.projects.map((p) => p.name)).toEqual([
      'SiPantau',
      'Sistem Rekomendasi Katalog Buku',
    ]);
    expect(profile.skills.map((s) => s.name)).toEqual([
      'React',
      'Tailwind CSS',
      'TypeScript',
      'Node.js',
      'Git',
      'PostgreSQL',
      'Python',
    ]);
  });

  it('saveJob menambahkan aplikasi berstatus DISIMPAN secara idempoten dan memperbarui Dashboard', async () => {
    const before = await service.getDashboard();
    const first = await service.saveJob(4);

    expect(first.job.cardState).toBe('SAVED');
    expect(first.application.status).toBe('DISIMPAN');

    const afterFirst = await service.getDashboard();
    expect(afterFirst.totalApplications).toBe(before.totalApplications + 1);
    expect(afterFirst.countsByStatus.DISIMPAN).toBe(before.countsByStatus.DISIMPAN + 1);

    const second = await service.saveJob(4);
    const afterSecond = await service.getDashboard();
    expect(second.application.id).toBe(first.application.id);
    expect(afterSecond.totalApplications).toBe(afterFirst.totalApplications);
  });

  it('skipJob menyembunyikan lowongan dari hasil searchJobs', async () => {
    await service.skipJob(6);
    const result = await service.searchJobs({});

    expect(result.items.some((job) => job.id === 6)).toBe(false);
  });

  it('updateSuggestionDecision mengubah status saran dan memperbarui decidedCount', async () => {
    const initial = await service.getSuggestions(1);
    expect(initial.totalCount).toBeGreaterThanOrEqual(4);
    expect(initial.decidedCount).toBe(0);

    const firstId = initial.suggestions[0].id;
    const updated = await service.updateSuggestionDecision(1, firstId, {
      decision: 'APPROVED',
    });
    expect(updated.decision).toBe('APPROVED');

    const afterApprove = await service.getSuggestions(1);
    expect(afterApprove.decidedCount).toBe(1);

    await service.updateSuggestionDecision(1, firstId, {
      decision: 'EDITED',
      editedText: 'Teks revisi manual kandidat',
    });
    const afterEdit = await service.getSuggestions(1);
    expect(afterEdit.decidedCount).toBe(1);
    expect(afterEdit.suggestions[0].editedText).toBe('Teks revisi manual kandidat');
  });

  it('createGmailDraft gagal saat Gmail putus dan saat berhasil tidak mengubah status ke TERKIRIM', async () => {
    const appsBefore = await service.listApplications();
    const appJob1Before = appsBefore.find((a) => a.jobId === 1);
    const statusBefore = appJob1Before?.status;

    const draft = await service.createGmailDraft(1, {
      attachCv: true,
      attachCoverLetter: false,
    });
    expect(draft.draftId).toBeTruthy();
    expect(draft.attachedCv).toBe(true);
    expect(draft.attachedCoverLetter).toBe(false);

    const appsAfter = await service.listApplications();
    const appJob1After = appsAfter.find((a) => a.jobId === 1);
    expect(appJob1After?.status).toBe(statusBefore);
    expect(appJob1After?.status).not.toBe('TERKIRIM');

    await service.disconnectGmail();
    await expect(
      service.createGmailDraft(1, { attachCv: true, attachCoverLetter: true })
    ).rejects.toThrowError(ServiceError);

    try {
      await service.createGmailDraft(1, { attachCv: true, attachCoverLetter: true });
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceError);
      expect((err as ServiceError).code).toBe('GMAIL_NOT_CONNECTED');
    }
  });

  it('extractScreenshots mengembalikan status FAILED bila nama file mengandung gagal atau blur', async () => {
    const badFile = new File(['dummy'], 'lowongan-gagal.png', { type: 'image/png' });
    const failed = await service.extractScreenshots([badFile]);

    expect(failed.status).toBe('FAILED');
    expect(failed.errorMessage).toBe(
      'Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px.'
    );
  });

  it('saat kuota habis searchJobs mengembalikan quotaExhausted true dan tetap menyertakan hasil terakhir', async () => {
    service.setMockQuotaUsed(200);
    const result = await service.searchJobs({ q: 'Frontend', triggerSearch: true });

    expect(result.quotaExhausted).toBe(true);
    expect(result.quota.remaining).toBe(0);
    expect(result.quota.exhausted).toBe(true);
    expect(result.items.length).toBeGreaterThan(0);
  });
});
