// Delegasi service hibrida agar fitur pl10–pl16 dapat dipindahkan ke API asli satu per satu tanpa memutus fitur lain.

import type {
  AiSuggestionItem,
  ApplicationFilterParams,
  ApplicationItem,
  ConfirmScreenshotJobInput,
  CreateGmailDraftInput,
  CreateJobInput,
  DashboardSummary,
  EducationInput,
  EducationItem,
  ExperienceInput,
  ExperienceItem,
  GmailDraftResult,
  JobDetail,
  JobDocumentData,
  JobSearchParams,
  JobSearchResponse,
  JobSuggestionsResponse,
  PdfDocType,
  ProfileData,
  ProfileIdentity,
  ProjectInput,
  ProjectItem,
  SaveDocumentInput,
  ScreenshotExtractionResult,
  SearchQuotaInfo,
  SettingsData,
  SkillInput,
  SkillItem,
  UpdateApplicationInput,
  UpdateSettingsInput,
  UpdateSuggestionDecisionInput,
} from '../types/jobtrack';
import { apiDownloadBlob, apiRequest, apiUpload } from './httpClient';
import type { JobTrackService } from './jobTrackService';
import type { MockJobTrackService } from './mockJobTrackService';

export class HybridJobTrackService implements JobTrackService {
  constructor(private readonly mock: MockJobTrackService) {}

  // [PL11] Dashboard — sudah terhubung ke backend API asli.
  getDashboard(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/api/dashboard');
  }

  // [PL10] Profil & Pengaturan — sudah terhubung ke backend API asli.
  getProfile(): Promise<ProfileData> {
    return apiRequest<ProfileData>('/api/profile');
  }

  updateIdentity(input: ProfileIdentity): Promise<ProfileIdentity> {
    return apiRequest<ProfileIdentity>('/api/profile/identity', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  createEducation(input: EducationInput): Promise<EducationItem> {
    return apiRequest<EducationItem>('/api/profile/educations', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateEducation(id: number, input: EducationInput): Promise<EducationItem> {
    return apiRequest<EducationItem>(`/api/profile/educations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  deleteEducation(id: number): Promise<void> {
    return apiRequest<void>(`/api/profile/educations/${id}`, {
      method: 'DELETE',
    });
  }

  createSkill(input: SkillInput): Promise<SkillItem> {
    return apiRequest<SkillItem>('/api/profile/skills', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateSkill(id: number, input: SkillInput): Promise<SkillItem> {
    return apiRequest<SkillItem>(`/api/profile/skills/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  deleteSkill(id: number): Promise<void> {
    return apiRequest<void>(`/api/profile/skills/${id}`, {
      method: 'DELETE',
    });
  }

  createExperience(input: ExperienceInput): Promise<ExperienceItem> {
    return apiRequest<ExperienceItem>('/api/profile/experiences', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateExperience(id: number, input: ExperienceInput): Promise<ExperienceItem> {
    return apiRequest<ExperienceItem>(`/api/profile/experiences/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  deleteExperience(id: number): Promise<void> {
    return apiRequest<void>(`/api/profile/experiences/${id}`, {
      method: 'DELETE',
    });
  }

  createProject(input: ProjectInput): Promise<ProjectItem> {
    return apiRequest<ProjectItem>('/api/profile/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateProject(id: number, input: ProjectInput): Promise<ProjectItem> {
    return apiRequest<ProjectItem>(`/api/profile/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  deleteProject(id: number): Promise<void> {
    return apiRequest<void>(`/api/profile/projects/${id}`, {
      method: 'DELETE',
    });
  }

  getSettings(): Promise<SettingsData> {
    return apiRequest<SettingsData>('/api/settings');
  }

  updateSettings(input: UpdateSettingsInput): Promise<SettingsData> {
    return apiRequest<SettingsData>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  // [PL16] Pencarian Lowongan & Kuota
  getSearchQuota(): Promise<SearchQuotaInfo> {
    return this.mock.getSearchQuota();
  }

  searchJobs(params: JobSearchParams): Promise<JobSearchResponse> {
    return this.mock.searchJobs(params);
  }

  // [PL11] Lowongan — sudah terhubung ke backend API asli.
  getJobById(jobId: number): Promise<JobDetail> {
    return apiRequest<JobDetail>(`/api/jobs/${jobId}`);
  }

  createJob(input: CreateJobInput): Promise<JobDetail> {
    return apiRequest<JobDetail>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  saveJob(jobId: number): Promise<{ job: JobDetail; application: ApplicationItem }> {
    return apiRequest<{ job: JobDetail; application: ApplicationItem }>(`/api/jobs/${jobId}/save`, {
      method: 'POST',
    });
  }

  skipJob(jobId: number): Promise<void> {
    return apiRequest<void>(`/api/jobs/${jobId}/skip`, {
      method: 'POST',
    });
  }

  // [PL12] Screenshot — sudah terhubung ke backend API asli.
  extractScreenshots(files: File[]): Promise<ScreenshotExtractionResult> {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });
    return apiUpload<ScreenshotExtractionResult>('/api/screenshots/extract', formData);
  }

  confirmScreenshotJob(
    input: ConfirmScreenshotJobInput
  ): Promise<{ job: JobDetail; application?: ApplicationItem }> {
    return apiRequest<{ job: JobDetail; application?: ApplicationItem }>('/api/screenshots/confirm', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // [PL13] Saran AI & Dokumen — sudah terhubung ke backend API asli.
  getSuggestions(jobId: number): Promise<JobSuggestionsResponse> {
    return apiRequest<JobSuggestionsResponse>(`/api/jobs/${jobId}/suggestions`);
  }

  generateSuggestions(jobId: number): Promise<JobSuggestionsResponse> {
    return apiRequest<JobSuggestionsResponse>(`/api/jobs/${jobId}/suggestions/generate`, {
      method: 'POST',
    });
  }

  updateSuggestionDecision(
    jobId: number,
    suggestionId: number,
    input: UpdateSuggestionDecisionInput
  ): Promise<AiSuggestionItem> {
    return apiRequest<AiSuggestionItem>(`/api/jobs/${jobId}/suggestions/${suggestionId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  getDocument(jobId: number): Promise<JobDocumentData> {
    return apiRequest<JobDocumentData>(`/api/jobs/${jobId}/documents`);
  }

  generateDocument(jobId: number): Promise<JobDocumentData> {
    return apiRequest<JobDocumentData>(`/api/jobs/${jobId}/documents/generate`, {
      method: 'POST',
    });
  }

  saveDocument(jobId: number, input: SaveDocumentInput): Promise<JobDocumentData> {
    return apiRequest<JobDocumentData>(`/api/jobs/${jobId}/documents`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  // [PL14] PDF — sudah terhubung ke backend API asli (Puppeteer + @jobtrack/document-renderer).
  downloadDocumentPdf(jobId: number, docType: PdfDocType): Promise<Blob> {
    return apiDownloadBlob(`/api/jobs/${jobId}/documents/pdf/${docType}`);
  }

  // [PL15] Draft Gmail — sudah terhubung ke backend API asli (scope gmail.compose saja, tanpa send).
  getGmailAuthUrl(): Promise<{ authUrl: string }> {
    return apiRequest<{ authUrl: string }>('/api/gmail/auth-url');
  }

  disconnectGmail(): Promise<void> {
    return apiRequest<void>('/api/gmail/connection', {
      method: 'DELETE',
    });
  }

  createGmailDraft(jobId: number, input: CreateGmailDraftInput): Promise<GmailDraftResult> {
    return apiRequest<GmailDraftResult>(`/api/jobs/${jobId}/gmail-draft`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // [PL11] Tracker — sudah terhubung ke backend API asli.
  async listApplications(params?: ApplicationFilterParams): Promise<ApplicationItem[]> {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') {
      query.set('status', params.status);
    }
    if (params?.search?.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString();
    const path = qs ? `/api/applications?${qs}` : '/api/applications';
    const res = await apiRequest<{ items: ApplicationItem[] }>(path);
    return res.items;
  }

  updateApplication(applicationId: number, input: UpdateApplicationInput): Promise<ApplicationItem> {
    return apiRequest<ApplicationItem>(`/api/applications/${applicationId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  markJobAsSubmitted(jobId: number): Promise<ApplicationItem> {
    return apiRequest<ApplicationItem>(`/api/jobs/${jobId}/mark-submitted`, {
      method: 'POST',
    });
  }
}
