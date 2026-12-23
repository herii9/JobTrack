// Implementasi penuh 100% HTTP JobTrackService (cutover final pl16, tanpa fallback mock di runtime produksi).

import type {
  AiSuggestionItem,
  ApplicationFilterParams,
  ApplicationItem,
  CertificationInput,
  CertificationItem,
  ConfirmScreenshotJobInput,
  CreateGmailDraftInput,
  CreateJobInput,
  CvImportApplyResponse,
  CvImportParsedData,
  CvImportParseInput,
  CvImportPreviewResponse,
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

export class HttpJobTrackService implements JobTrackService {
  // Dashboard
  getDashboard(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/api/dashboard');
  }

  // Profil & Pengaturan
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

  createCertification(input: CertificationInput): Promise<CertificationItem> {
    return apiRequest<CertificationItem>('/api/profile/certifications', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateCertification(id: number, input: CertificationInput): Promise<CertificationItem> {
    return apiRequest<CertificationItem>(`/api/profile/certifications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  deleteCertification(id: number): Promise<void> {
    return apiRequest<void>(`/api/profile/certifications/${id}`, {
      method: 'DELETE',
    });
  }

  // Impor CV (PDF lokal -> pratinjau redaksi -> parse AI terkonfirmasi -> simpan aditif)
  previewCvImport(file: File): Promise<CvImportPreviewResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return apiUpload<CvImportPreviewResponse>('/api/profile/import-cv/preview', formData);
  }

  parseCvImport(input: CvImportParseInput): Promise<CvImportParsedData> {
    return apiRequest<CvImportParsedData>('/api/profile/import-cv/parse', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  applyCvImport(input: CvImportParsedData): Promise<CvImportApplyResponse> {
    return apiRequest<CvImportApplyResponse>('/api/profile/import-cv/apply', {
      method: 'POST',
      body: JSON.stringify(input),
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

  // Pencarian Lowongan & Kuota
  getSearchQuota(): Promise<SearchQuotaInfo> {
    return apiRequest<SearchQuotaInfo>('/api/job-search/quota');
  }

  searchJobs(params: JobSearchParams): Promise<JobSearchResponse> {
    const query = new URLSearchParams();
    if (params.q?.trim()) query.set('q', params.q.trim());
    if (params.location?.trim()) query.set('location', params.location.trim());
    if (params.workType && params.workType !== 'ALL') query.set('workType', params.workType);
    if (params.datePosted && params.datePosted !== 'ALL') query.set('datePosted', params.datePosted);
    if (params.sort) query.set('sort', params.sort);
    if (params.triggerSearch) query.set('triggerSearch', 'true');
    const qs = query.toString();
    return apiRequest<JobSearchResponse>(qs ? `/api/job-search?${qs}` : '/api/job-search');
  }

  // Lowongan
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

  // Screenshot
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

  // Saran AI & Dokumen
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

  // PDF ATS-friendly
  downloadDocumentPdf(jobId: number, docType: PdfDocType): Promise<Blob> {
    return apiDownloadBlob(`/api/jobs/${jobId}/documents/pdf/${docType}`);
  }

  // Draft Gmail (scope gmail.compose saja, tanpa send)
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

  // Tracker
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
