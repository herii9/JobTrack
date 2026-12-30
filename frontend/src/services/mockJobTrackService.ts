import { STATUS_ORDER, type ApplicationStatus } from '../constants/status';
import { createInitialMockState, type MockStoreState } from '../data/mockData';
import type { JobTrackService } from './jobTrackService';
import {
  ServiceError,
  type AiSuggestionItem,
  type ApplicationFilterParams,
  type ApplicationItem,
  type CertificationInput,
  type CertificationItem,
  type ConfirmScreenshotJobInput,
  type CreateGmailDraftInput,
  type CreateJobInput,
  type CvImportApplyResponse,
  type CvImportParsedData,
  type CvImportParseInput,
  type CvImportPreviewResponse,
  type DashboardSummary,
  type DatePostedFilter,
  type EducationInput,
  type EducationItem,
  type ExperienceInput,
  type ExperienceItem,
  type GmailDraftResult,
  type JobDetail,
  type JobDocumentData,
  type JobSearchParams,
  type JobSearchResponse,
  type JobSuggestionsResponse,
  type PdfDocType,
  type ProfileData,
  type ProfileIdentity,
  type ProjectInput,
  type ProjectItem,
  type SaveDocumentInput,
  type ScreenshotExtractionResult,
  type SearchQuotaInfo,
  type SettingsData,
  type SkillInput,
  type SkillItem,
  type UpdateApplicationInput,
  type UpdateSettingsInput,
  type UpdateSuggestionDecisionInput,
} from '../types/jobtrack';

const DATE_POSTED_MAX_DAYS: Record<Exclude<DatePostedFilter, 'ALL'>, number> = {
  TODAY: 1,
  '3DAYS': 3,
  WEEK: 7,
  MONTH: 30,
};

function diffDays(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((to - from) / (24 * 60 * 60 * 1000));
}

function parseMaxSalary(salaryRange: string | null): number {
  if (!salaryRange) return -1;
  const matches = salaryRange.match(/\d[\d.]*/g);
  if (!matches) return -1;
  const nums = matches.map((m) => Number(m.replace(/\./g, ''))).filter(Number.isFinite);
  return nums.length > 0 ? Math.max(...nums) : -1;
}

export class MockJobTrackService implements JobTrackService {
  private state: MockStoreState;

  constructor() {
    this.state = createInitialMockState();
  }

  reset(): void {
    this.state = createInitialMockState();
  }

  setEmptyMode(enabled: boolean): void {
    this.state.emptyMode = enabled;
  }

  setMockQuotaUsed(used: number): void {
    const limit = this.state.settings.quota.limit;
    const clampedUsed = Math.max(0, Math.min(limit, used));
    const remaining = Math.max(0, limit - clampedUsed);
    this.state.settings.quota = {
      ...this.state.settings.quota,
      used: clampedUsed,
      remaining,
      exhausted: remaining <= 0,
    };
  }

  setGmailConnected(connected: boolean): void {
    this.state.settings.gmail = {
      ...this.state.settings.gmail,
      connected,
      email: connected ? this.state.profile.identity.email || 'dimas.pratama@email.com' : null,
      connectedAt: connected ? new Date().toISOString() : null,
    };
  }

  private allocId(): number {
    return this.state.nextId++;
  }

  private findJobOrThrow(jobId: number): JobDetail {
    const job = this.state.jobs.find((j) => j.id === jobId);
    if (!job) {
      throw new ServiceError('NOT_FOUND', 'Lowongan tidak ditemukan.');
    }
    return job;
  }

  async getDashboard(): Promise<DashboardSummary> {
    const countsByStatus = Object.fromEntries(
      STATUS_ORDER.map((status) => [status, 0])
    ) as Record<ApplicationStatus, number>;

    if (this.state.emptyMode) {
      return {
        todayDate: this.state.todayDate,
        totalApplications: 0,
        countsByStatus,
        topRecommendations: [],
        upcomingDeadlines: [],
      };
    }

    for (const app of this.state.applications) {
      countsByStatus[app.status] += 1;
    }

    const appByJobId = new Map(this.state.applications.map((a) => [a.jobId, a]));

    const topRecommendations = this.state.jobs
      .filter((j) => j.source === 'SEARCH' && j.cardState !== 'SKIPPED')
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5);

    const upcomingDeadlines = this.state.jobs
      .filter((j) => j.deadline && j.cardState !== 'SKIPPED')
      .map((j) => ({
        jobId: j.id,
        title: j.title,
        company: j.company,
        deadline: j.deadline as string,
        daysRemaining: diffDays(this.state.todayDate, j.deadline as string),
        status: appByJobId.get(j.id)?.status ?? null,
      }))
      .filter((d) => d.daysRemaining >= 0)
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 5);

    return {
      todayDate: this.state.todayDate,
      totalApplications: this.state.applications.length,
      countsByStatus,
      topRecommendations,
      upcomingDeadlines,
    };
  }

  async getProfile(): Promise<ProfileData> {
    return structuredClone(this.state.profile);
  }

  async updateIdentity(input: ProfileIdentity): Promise<ProfileIdentity> {
    this.state.profile.identity = { ...input };
    return { ...this.state.profile.identity };
  }

  async createEducation(input: EducationInput): Promise<EducationItem> {
    const item: EducationItem = { id: this.allocId(), ...input };
    this.state.profile.educations.push(item);
    return { ...item };
  }

  async updateEducation(id: number, input: EducationInput): Promise<EducationItem> {
    const idx = this.state.profile.educations.findIndex((e) => e.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data pendidikan tidak ditemukan.');
    const updated: EducationItem = { id, ...input };
    this.state.profile.educations[idx] = updated;
    return { ...updated };
  }

  async deleteEducation(id: number): Promise<void> {
    const idx = this.state.profile.educations.findIndex((e) => e.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data pendidikan tidak ditemukan.');
    this.state.profile.educations.splice(idx, 1);
  }

  async createSkill(input: SkillInput): Promise<SkillItem> {
    const item: SkillItem = { id: this.allocId(), ...input };
    this.state.profile.skills.push(item);
    return { ...item };
  }

  async updateSkill(id: number, input: SkillInput): Promise<SkillItem> {
    const idx = this.state.profile.skills.findIndex((s) => s.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data skill tidak ditemukan.');
    const updated: SkillItem = { id, ...input };
    this.state.profile.skills[idx] = updated;
    return { ...updated };
  }

  async deleteSkill(id: number): Promise<void> {
    const idx = this.state.profile.skills.findIndex((s) => s.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data skill tidak ditemukan.');
    this.state.profile.skills.splice(idx, 1);
  }

  async createExperience(input: ExperienceInput): Promise<ExperienceItem> {
    const item: ExperienceItem = {
      id: this.allocId(),
      ...input,
      category: input.category ?? 'KERJA',
    };
    this.state.profile.experiences.push(item);
    return { ...item };
  }

  async updateExperience(id: number, input: ExperienceInput): Promise<ExperienceItem> {
    const idx = this.state.profile.experiences.findIndex((e) => e.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data pengalaman tidak ditemukan.');
    const updated: ExperienceItem = { id, ...input, category: input.category ?? 'KERJA' };
    this.state.profile.experiences[idx] = updated;
    return { ...updated };
  }

  async deleteExperience(id: number): Promise<void> {
    const idx = this.state.profile.experiences.findIndex((e) => e.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data pengalaman tidak ditemukan.');
    this.state.profile.experiences.splice(idx, 1);
  }

  async createProject(input: ProjectInput): Promise<ProjectItem> {
    const item: ProjectItem = {
      id: this.allocId(),
      ...input,
      period: input.period ?? '',
    };
    this.state.profile.projects.push(item);
    return { ...item };
  }

  async updateProject(id: number, input: ProjectInput): Promise<ProjectItem> {
    const idx = this.state.profile.projects.findIndex((p) => p.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data proyek tidak ditemukan.');
    const updated: ProjectItem = { id, ...input, period: input.period ?? '' };
    this.state.profile.projects[idx] = updated;
    return { ...updated };
  }

  async deleteProject(id: number): Promise<void> {
    const idx = this.state.profile.projects.findIndex((p) => p.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Data proyek tidak ditemukan.');
    this.state.profile.projects.splice(idx, 1);
  }

  async createCertification(input: CertificationInput): Promise<CertificationItem> {
    const item: CertificationItem = {
      id: this.allocId(),
      name: input.name,
      issuer: input.issuer ?? '',
      issuedAt: input.issuedAt ?? '',
      sortOrder: this.state.profile.certifications.length,
    };
    this.state.profile.certifications.push(item);
    return structuredClone(item);
  }

  async updateCertification(id: number, input: CertificationInput): Promise<CertificationItem> {
    const idx = this.state.profile.certifications.findIndex((c) => c.id === id);
    if (idx === -1) throw new ServiceError('NOT_FOUND', 'Sertifikasi tidak ditemukan.');
    const updated: CertificationItem = {
      ...this.state.profile.certifications[idx],
      name: input.name,
      issuer: input.issuer ?? '',
      issuedAt: input.issuedAt ?? '',
    };
    this.state.profile.certifications[idx] = updated;
    return structuredClone(updated);
  }

  async deleteCertification(id: number): Promise<void> {
    this.state.profile.certifications = this.state.profile.certifications.filter(
      (c) => c.id !== id
    );
  }

  async getSettings(): Promise<SettingsData> {
    return structuredClone(this.state.settings);
  }

  async updateSettings(input: UpdateSettingsInput): Promise<SettingsData> {
    this.state.settings = {
      ...this.state.settings,
      preferences: structuredClone(input.preferences),
      documentLanguage: input.documentLanguage,
    };
    return structuredClone(this.state.settings);
  }

  async getSearchQuota(): Promise<SearchQuotaInfo> {
    return { ...this.state.settings.quota };
  }

  async searchJobs(params: JobSearchParams): Promise<JobSearchResponse> {
    const quotaBefore = this.state.settings.quota;
    const isManual = params.triggerSearch === true;

    if (isManual && !quotaBefore.exhausted) {
      this.setMockQuotaUsed(quotaBefore.used + 1);
    }

    const quota = { ...this.state.settings.quota };
    const keyword = params.q?.trim().toLowerCase() ?? '';
    const location = params.location?.trim().toLowerCase() ?? '';
    const workType = params.workType && params.workType !== 'ALL' ? params.workType : null;
    const datePosted = params.datePosted && params.datePosted !== 'ALL' ? params.datePosted : null;

    let items = this.state.jobs.filter((j) => j.source === 'SEARCH' && j.cardState !== 'SKIPPED');

    // Saat kuota habis, tetap tampilkan hasil terakhir tanpa memotong daftar dengan query baru
    if (!quota.exhausted) {
      if (keyword) {
        items = items.filter(
          (j) =>
            j.title.toLowerCase().includes(keyword) ||
            j.company.toLowerCase().includes(keyword) ||
            j.description.toLowerCase().includes(keyword)
        );
      }
      if (location) {
        items = items.filter((j) => j.location.toLowerCase().includes(location));
      }
      if (workType) {
        items = items.filter((j) => j.workType === workType);
      }
      if (datePosted) {
        const maxDays = DATE_POSTED_MAX_DAYS[datePosted];
        items = items.filter((j) => {
          if (!j.postedAt) return false;
          const age = diffDays(j.postedAt, this.state.todayDate);
          return age >= 0 && age <= maxDays;
        });
      }
    }

    // Deduplikasi berdasarkan judul + perusahaan + lokasi
    const seen = new Set<string>();
    const deduped = items.filter((j) => {
      const key = `${j.title.toLowerCase().trim()}|${j.company.toLowerCase().trim()}|${j.location.toLowerCase().trim()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const sort = params.sort ?? 'relevance';
    deduped.sort((a, b) => {
      if (sort === 'date') {
        return (b.postedAt ?? '').localeCompare(a.postedAt ?? '');
      }
      if (sort === 'salary') {
        return parseMaxSalary(b.salaryRange) - parseMaxSalary(a.salaryRange);
      }
      return b.matchScore - a.matchScore;
    });

    return {
      items: structuredClone(deduped),
      quota,
      quotaExhausted: quota.exhausted,
    };
  }

  async getJobById(jobId: number): Promise<JobDetail> {
    return structuredClone(this.findJobOrThrow(jobId));
  }

  async createJob(input: CreateJobInput): Promise<JobDetail> {
    const job: JobDetail = {
      id: this.allocId(),
      title: input.title,
      company: input.company,
      location: input.location,
      workType: input.workType,
      description: input.description,
      requirements: [...input.requirements],
      salaryRange: input.salaryRange ?? null,
      applyMethod: input.applyMethod,
      applyTarget: input.applyTarget,
      subjectFormat: input.subjectFormat ?? null,
      deadline: input.deadline ?? null,
      postedAt: this.state.todayDate,
      source: input.source ?? 'MANUAL',
      matchScore: 80,
      matchReason: 'Lowongan ditambahkan manual sesuai profil kamu.',
      matchedSkills: ['React', 'Git'],
      missingSkills: [],
      cardState: 'ACTIVE',
    };
    this.state.jobs.unshift(job);
    return structuredClone(job);
  }

  async saveJob(jobId: number): Promise<{ job: JobDetail; application: ApplicationItem }> {
    const job = this.findJobOrThrow(jobId);
    job.cardState = 'SAVED';

    let application = this.state.applications.find((a) => a.jobId === jobId);
    if (!application) {
      application = {
        id: this.allocId(),
        jobId,
        status: 'DISIMPAN',
        appliedAt: null,
        notes: '',
        statusUpdatedAt: new Date().toISOString(),
        hasDocument: Boolean(this.state.documentsByJobId[jobId]),
        job,
      };
      this.state.applications.unshift(application);
    }

    return {
      job: structuredClone(job),
      application: structuredClone(application),
    };
  }

  async skipJob(jobId: number): Promise<void> {
    const job = this.findJobOrThrow(jobId);
    job.cardState = 'SKIPPED';
  }

  async extractScreenshots(files: File[]): Promise<ScreenshotExtractionResult> {
    const uploadIds = files.map(() => this.allocId());
    const previewUrls = files.map((file) => `mock://screenshot/${encodeURIComponent(file.name)}`);
    const hasUnreadable = files.some((f) => /gagal|blur/i.test(f.name));

    if (hasUnreadable) {
      return {
        uploadIds,
        status: 'FAILED',
        errorMessage:
          'Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px.',
        previewUrls,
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
      };
    }

    return {
      uploadIds,
      status: 'COMPLETED',
      previewUrls,
      extracted: {
        title: 'Frontend Developer (React)',
        company: 'PT Mitra Data Nusantara',
        location: 'Jakarta Selatan',
        workType: 'HYBRID',
        applyMethod: 'EMAIL',
        applyTarget: 'rekrutmen@mitradata.co.id',
        subjectFormat: 'Lamaran_Frontend_NamaLengkap',
        salaryRange: 'Rp 8.000.000 – Rp 12.000.000 / bulan',
        deadline: '2025-07-14',
        description:
          'Membangun antarmuka aplikasi web modern menggunakan React, TypeScript, dan Tailwind CSS.',
        requirements: ['React', 'Tailwind CSS', 'TypeScript', 'Git'],
      },
      confidence: {
        title: { score: 96, needsReview: false },
        company: { score: 94, needsReview: false },
        location: { score: 92, needsReview: false },
        applyTarget: { score: 95, needsReview: false },
        deadline: { score: 68, needsReview: true },
        salaryRange: { score: 72, needsReview: true },
      },
    };
  }

  async confirmScreenshotJob(
    input: ConfirmScreenshotJobInput
  ): Promise<{ job: JobDetail; application?: ApplicationItem }> {
    const job: JobDetail = {
      id: this.allocId(),
      title: input.title,
      company: input.company,
      location: input.location,
      workType: input.workType,
      description: input.description,
      requirements: [...input.requirements],
      salaryRange: input.salaryRange || null,
      applyMethod: input.applyMethod,
      applyTarget: input.applyTarget,
      subjectFormat: input.subjectFormat || null,
      deadline: input.deadline || null,
      postedAt: this.state.todayDate,
      source: 'SCREENSHOT',
      matchScore: 88,
      matchReason: 'Diekstrak dari screenshot dan cocok dengan keahlian profil kamu.',
      matchedSkills: ['React', 'Tailwind CSS', 'TypeScript'],
      missingSkills: [],
      cardState: input.saveToTracker ? 'SAVED' : 'ACTIVE',
    };
    this.state.jobs.unshift(job);

    if (input.saveToTracker) {
      const saved = await this.saveJob(job.id);
      return { job: saved.job, application: saved.application };
    }

    return { job: structuredClone(job) };
  }

  async getSuggestions(jobId: number): Promise<JobSuggestionsResponse> {
    const job = this.findJobOrThrow(jobId);
    const suggestions = this.state.suggestionsByJobId[jobId] ?? [];
    const decidedCount = suggestions.filter((s) => s.decision !== 'PENDING').length;

    return {
      job: structuredClone(job),
      matchedSkills: [...job.matchedSkills],
      missingSkills: [...job.missingSkills],
      suggestions: structuredClone(suggestions),
      decidedCount,
      totalCount: suggestions.length,
    };
  }

  async generateSuggestions(jobId: number): Promise<JobSuggestionsResponse> {
    const job = this.findJobOrThrow(jobId);
    if (!this.state.suggestionsByJobId[jobId]) {
      this.state.suggestionsByJobId[jobId] = [
        {
          id: this.allocId(),
          jobId,
          targetDoc: 'CV',
          section: 'Ringkasan Profil',
          beforeText: this.state.profile.identity.summary,
          afterText: `${this.state.profile.identity.summary} Siap berkontribusi sebagai ${job.title} di ${job.company}.`,
          reason: 'Menyesuaikan ringkasan profil agar relevan dengan posisi tujuan.',
          decision: 'PENDING',
          editedText: null,
        },
        {
          id: this.allocId(),
          jobId,
          targetDoc: 'COVER_LETTER',
          section: 'Paragraf Pembuka',
          beforeText: 'Saya mengajukan lamaran untuk posisi yang sedang dibuka.',
          afterText: `Saya ${this.state.profile.identity.fullName} mengajukan lamaran untuk posisi ${job.title} di ${job.company}.`,
          reason: 'Menyebutkan posisi dan perusahaan secara spesifik.',
          decision: 'PENDING',
          editedText: null,
        },
      ];
    }
    return this.getSuggestions(jobId);
  }

  async updateSuggestionDecision(
    jobId: number,
    suggestionId: number,
    input: UpdateSuggestionDecisionInput
  ): Promise<AiSuggestionItem> {
    this.findJobOrThrow(jobId);
    const list = this.state.suggestionsByJobId[jobId] ?? [];
    const item = list.find((s) => s.id === suggestionId);
    if (!item) {
      throw new ServiceError('NOT_FOUND', 'Saran perubahan tidak ditemukan.');
    }
    if (input.decision === 'EDITED' && !input.editedText?.trim()) {
      throw new ServiceError('VALIDATION_ERROR', 'Teks hasil edit wajib diisi.');
    }

    item.decision = input.decision;
    item.editedText = input.decision === 'EDITED' ? (input.editedText ?? null) : null;
    return { ...item };
  }

  async getDocument(jobId: number): Promise<JobDocumentData> {
    this.findJobOrThrow(jobId);
    const doc = this.state.documentsByJobId[jobId];
    if (!doc) {
      return this.generateDocument(jobId);
    }
    const app = this.state.applications.find((a) => a.jobId === jobId);
    return {
      ...doc,
      applicationStatus: app?.status ?? doc.applicationStatus,
    };
  }

  async generateDocument(jobId: number): Promise<JobDocumentData> {
    const job = this.findJobOrThrow(jobId);
    const existing = this.state.documentsByJobId[jobId];
    const now = new Date().toISOString();

    const doc: JobDocumentData = existing
      ? { ...existing, updatedAt: now }
      : {
          jobId,
          applyMethod: job.applyMethod,
          applyTarget: job.applyTarget,
          // Memakai konvensi Markdown CV ATS (pl8b): nama kapital dan heading bagian kapital.
          cvMarkdown: `# ${this.state.profile.identity.fullName.toUpperCase()}\n${this.state.profile.identity.location} | ${this.state.profile.identity.email}\n\n## RINGKASAN PROFIL\n${this.state.profile.identity.summary}`,
          coverLetterMarkdown: `Yth. Tim Rekrutmen ${job.company},\n\nSaya ${this.state.profile.identity.fullName} melamar posisi ${job.title}.`,
          emailTo: job.applyMethod === 'EMAIL' ? job.applyTarget : '',
          emailSubject:
            job.applyMethod === 'EMAIL'
              ? (job.subjectFormat ?? `Lamaran ${job.title} - ${this.state.profile.identity.fullName}`)
              : '',
          emailBody:
            job.applyMethod === 'EMAIL'
              ? `Yth. Tim Rekrutmen ${job.company},\n\nBersama email ini saya melampirkan CV dan surat lamaran untuk posisi ${job.title}.`
              : '',
          updatedAt: now,
          gmailDraftId: null,
          gmailDraftCreatedAt: null,
          applicationStatus: 'DISIAPKAN',
        };

    this.state.documentsByJobId[jobId] = doc;

    let app = this.state.applications.find((a) => a.jobId === jobId);
    if (!app) {
      const saved = await this.saveJob(jobId);
      app = this.state.applications.find((a) => a.id === saved.application.id);
    }
    if (app) {
      app.hasDocument = true;
      if (app.status === 'DISIMPAN') {
        app.status = 'DISIAPKAN';
        app.statusUpdatedAt = now;
      }
      doc.applicationStatus = app.status;
    }

    return { ...doc };
  }

  async saveDocument(jobId: number, input: SaveDocumentInput): Promise<JobDocumentData> {
    const doc = await this.getDocument(jobId);
    const updated: JobDocumentData = {
      ...doc,
      cvMarkdown: input.cvMarkdown,
      coverLetterMarkdown: input.coverLetterMarkdown,
      emailTo: input.emailTo ?? doc.emailTo,
      emailSubject: input.emailSubject ?? doc.emailSubject,
      emailBody: input.emailBody ?? doc.emailBody,
      updatedAt: new Date().toISOString(),
    };
    this.state.documentsByJobId[jobId] = updated;
    return { ...updated };
  }

  async downloadDocumentPdf(jobId: number, docType: PdfDocType): Promise<Blob> {
    const doc = await this.getDocument(jobId);
    const content = docType === 'cv' ? doc.cvMarkdown : doc.coverLetterMarkdown;
    return new Blob([content], { type: 'application/pdf' });
  }

  async getGmailAuthUrl(): Promise<{ authUrl: string }> {
    this.setGmailConnected(true);
    return { authUrl: 'mock://gmail/connected' };
  }

  async disconnectGmail(): Promise<void> {
    this.setGmailConnected(false);
  }

  async createGmailDraft(
    jobId: number,
    input: CreateGmailDraftInput
  ): Promise<GmailDraftResult> {
    const job = this.findJobOrThrow(jobId);
    if (!this.state.settings.gmail.connected) {
      throw new ServiceError(
        'GMAIL_NOT_CONNECTED',
        'Akun Gmail belum terhubung. Hubungkan Gmail di Pengaturan terlebih dahulu.'
      );
    }
    if (job.applyMethod !== 'EMAIL') {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Lowongan ini memakai jalur portal, bukan email.'
      );
    }

    const doc = await this.getDocument(jobId);
    const createdAt = new Date().toISOString();
    const draftId = `mock-draft-${this.allocId()}`;

    this.state.documentsByJobId[jobId] = {
      ...doc,
      gmailDraftId: draftId,
      gmailDraftCreatedAt: createdAt,
    };

    return {
      draftId,
      gmailUrl: 'https://mail.google.com/mail/u/0/#drafts',
      attachedCv: input.attachCv,
      attachedCoverLetter: input.attachCoverLetter,
      createdAt,
    };
  }

  async listApplications(params?: ApplicationFilterParams): Promise<ApplicationItem[]> {
    if (this.state.emptyMode) return [];

    let items = [...this.state.applications];
    if (params?.status && params.status !== 'ALL') {
      items = items.filter((a) => a.status === params.status);
    }
    const q = params?.search?.trim().toLowerCase();
    if (q) {
      items = items.filter(
        (a) =>
          a.job.title.toLowerCase().includes(q) ||
          a.job.company.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q)
      );
    }

    return structuredClone(items);
  }

  async updateApplication(
    applicationId: number,
    input: UpdateApplicationInput
  ): Promise<ApplicationItem> {
    const app = this.state.applications.find((a) => a.id === applicationId);
    if (!app) {
      throw new ServiceError('NOT_FOUND', 'Data lamaran tidak ditemukan.');
    }

    if (input.status) {
      app.status = input.status;
      app.statusUpdatedAt = new Date().toISOString();
      if (input.status === 'TERKIRIM' && !app.appliedAt && input.appliedAt === undefined) {
        app.appliedAt = this.state.todayDate;
      }
    }
    if (input.appliedAt !== undefined) {
      app.appliedAt = input.appliedAt;
    }
    if (input.notes !== undefined) {
      app.notes = input.notes;
    }

    return structuredClone(app);
  }

  async markJobAsSubmitted(jobId: number): Promise<ApplicationItem> {
    let app = this.state.applications.find((a) => a.jobId === jobId);
    if (!app) {
      const saved = await this.saveJob(jobId);
      app = this.state.applications.find((a) => a.id === saved.application.id)!;
    }
    return this.updateApplication(app.id, {
      status: 'TERKIRIM',
      appliedAt: app.appliedAt ?? this.state.todayDate,
    });
  }

  async previewCvImport(_file: File): Promise<CvImportPreviewResponse> {
    const redactedText = [
      '{{NAMA}}',
      '{{EMAIL}} | {{TELEPON}} | {{ALAMAT}}',
      '{{TAUTAN}}',
      '',
      'PENDIDIKAN',
      'Universitas Teknologi Nusantara - S1 Informatika (2021 - 2025)',
      'SKILL',
      'React, Docker',
    ].join('\n');

    return {
      redactedText,
      detectedIdentity: {
        fullName: 'Nama dari CV',
        email: 'cv@contoh.id',
        phone: '081200001111',
        location: 'Bandung',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
      },
      stats: {
        charCount: redactedText.length,
        redactedCount: 4,
      },
    };
  }

  async parseCvImport(input: CvImportParseInput): Promise<CvImportParsedData> {
    return {
      identity: {
        fullName: input.detectedIdentity?.fullName ?? '',
        headline: 'Fresh Graduate Informatika',
        email: input.detectedIdentity?.email ?? '',
        phone: input.detectedIdentity?.phone ?? '',
        location: input.detectedIdentity?.location ?? '',
        linkedinUrl: input.detectedIdentity?.linkedinUrl ?? '',
        githubUrl: input.detectedIdentity?.githubUrl ?? '',
        portfolioUrl: input.detectedIdentity?.portfolioUrl ?? '',
        summary: 'Lulusan Informatika berpengalaman React dan TypeScript.',
      },
      educations: [
        {
          institution: 'Politeknik Negeri Bandung',
          degree: 'D3',
          major: 'Teknik Komputer',
          startYear: 0,
          graduationYear: 0,
          gpa: '',
        },
      ],
      skills: [
        { name: 'React', level: 'MAHIR' },
        { name: 'Docker', level: 'MENENGAH' },
      ],
      experiences: [
        {
          role: 'Backend Intern',
          company: 'PT Nusantara Cloud',
          period: 'Agu 2024 - Des 2024',
          description: 'Membangun REST API Express.',
          category: 'KERJA',
        },
      ],
      projects: [
        {
          name: 'JobTrack Mock Project',
          techStack: 'React, Express',
          description: 'Proyek hasil impor CV.',
          url: '',
          period: '',
        },
      ],
      certifications: [
        {
          name: 'BNSP Junior Web Developer',
          issuer: 'BNSP',
          issuedAt: 'Mei 2026',
        },
      ],
    };
  }

  async applyCvImport(input: CvImportParsedData): Promise<CvImportApplyResponse> {
    const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
    const summary: CvImportApplyResponse['summary'] = {
      updatedIdentityFields: [],
      added: { educations: 0, skills: 0, experiences: 0, projects: 0, certifications: 0 },
      skippedDuplicates: {
        educations: 0,
        skills: 0,
        experiences: 0,
        projects: 0,
        certifications: 0,
      },
    };

    const identityFields: Array<keyof ProfileIdentity> = [
      'fullName',
      'headline',
      'email',
      'phone',
      'location',
      'linkedinUrl',
      'githubUrl',
      'portfolioUrl',
      'summary',
    ];
    for (const field of identityFields) {
      const incoming = (input.identity[field] ?? '').trim();
      const current = (this.state.profile.identity[field] ?? '').trim();
      if (!current && incoming) {
        this.state.profile.identity[field] = incoming;
        summary.updatedIdentityFields.push(field);
      }
    }

    for (const edu of input.educations) {
      if (!edu.institution.trim()) continue;
      const dup = this.state.profile.educations.some(
        (e) =>
          norm(e.institution) === norm(edu.institution) &&
          (norm(e.major) === norm(edu.major) ||
            (edu.graduationYear > 0 && edu.graduationYear === e.graduationYear))
      );
      if (dup) {
        summary.skippedDuplicates.educations += 1;
        continue;
      }
      this.state.profile.educations.push({ id: this.allocId(), ...edu });
      summary.added.educations += 1;
    }

    for (const exp of input.experiences) {
      if (!exp.role.trim() && !exp.company.trim()) continue;
      const dup = this.state.profile.experiences.some(
        (e) =>
          norm(e.company) === norm(exp.company) &&
          norm(e.role) === norm(exp.role) &&
          (!norm(exp.period) || !norm(e.period) || norm(exp.period) === norm(e.period))
      );
      if (dup) {
        summary.skippedDuplicates.experiences += 1;
        continue;
      }
      this.state.profile.experiences.push({ id: this.allocId(), ...exp });
      summary.added.experiences += 1;
    }

    for (const proj of input.projects) {
      if (!proj.name.trim()) continue;
      const dup = this.state.profile.projects.some((p) => norm(p.name) === norm(proj.name));
      if (dup) {
        summary.skippedDuplicates.projects += 1;
        continue;
      }
      this.state.profile.projects.push({ id: this.allocId(), ...proj });
      summary.added.projects += 1;
    }

    for (const skill of input.skills) {
      if (!skill.name.trim()) continue;
      const dup = this.state.profile.skills.some((s) => norm(s.name) === norm(skill.name));
      if (dup) {
        summary.skippedDuplicates.skills += 1;
        continue;
      }
      this.state.profile.skills.push({ id: this.allocId(), ...skill });
      summary.added.skills += 1;
    }

    for (const cert of input.certifications ?? []) {
      if (!cert.name.trim()) continue;
      const dup = this.state.profile.certifications.some(
        (c) => norm(c.name) === norm(cert.name)
      );
      if (dup) {
        summary.skippedDuplicates.certifications += 1;
        continue;
      }
      this.state.profile.certifications.push({
        id: this.allocId(),
        ...cert,
        sortOrder: this.state.profile.certifications.length,
      });
      summary.added.certifications += 1;
    }

    return {
      profile: structuredClone(this.state.profile),
      summary,
    };
  }
}
