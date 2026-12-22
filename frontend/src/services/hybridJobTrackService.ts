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
import { apiRequest } from './httpClient';
import type { JobTrackService } from './jobTrackService';
import type { MockJobTrackService } from './mockJobTrackService';

export class HybridJobTrackService implements JobTrackService {
  constructor(private readonly mock: MockJobTrackService) {}

  // [PL11] Dashboard
  getDashboard(): Promise<DashboardSummary> {
    return this.mock.getDashboard();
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

  // [PL11] Lowongan
  getJobById(jobId: number): Promise<JobDetail> {
    return this.mock.getJobById(jobId);
  }

  createJob(input: CreateJobInput): Promise<JobDetail> {
    return this.mock.createJob(input);
  }

  saveJob(jobId: number): Promise<{ job: JobDetail; application: ApplicationItem }> {
    return this.mock.saveJob(jobId);
  }

  skipJob(jobId: number): Promise<void> {
    return this.mock.skipJob(jobId);
  }

  // [PL12] Screenshot
  extractScreenshots(files: File[]): Promise<ScreenshotExtractionResult> {
    return this.mock.extractScreenshots(files);
  }

  confirmScreenshotJob(
    input: ConfirmScreenshotJobInput
  ): Promise<{ job: JobDetail; application?: ApplicationItem }> {
    return this.mock.confirmScreenshotJob(input);
  }

  // [PL13] Saran AI & Dokumen
  getSuggestions(jobId: number): Promise<JobSuggestionsResponse> {
    return this.mock.getSuggestions(jobId);
  }

  generateSuggestions(jobId: number): Promise<JobSuggestionsResponse> {
    return this.mock.generateSuggestions(jobId);
  }

  updateSuggestionDecision(
    jobId: number,
    suggestionId: number,
    input: UpdateSuggestionDecisionInput
  ): Promise<AiSuggestionItem> {
    return this.mock.updateSuggestionDecision(jobId, suggestionId, input);
  }

  getDocument(jobId: number): Promise<JobDocumentData> {
    return this.mock.getDocument(jobId);
  }

  generateDocument(jobId: number): Promise<JobDocumentData> {
    return this.mock.generateDocument(jobId);
  }

  saveDocument(jobId: number, input: SaveDocumentInput): Promise<JobDocumentData> {
    return this.mock.saveDocument(jobId, input);
  }

  // [PL14] PDF
  downloadDocumentPdf(jobId: number, docType: PdfDocType): Promise<Blob> {
    return this.mock.downloadDocumentPdf(jobId, docType);
  }

  // [PL15] Draft Gmail
  getGmailAuthUrl(): Promise<{ authUrl: string }> {
    return this.mock.getGmailAuthUrl();
  }

  disconnectGmail(): Promise<void> {
    return this.mock.disconnectGmail();
  }

  createGmailDraft(jobId: number, input: CreateGmailDraftInput): Promise<GmailDraftResult> {
    return this.mock.createGmailDraft(jobId, input);
  }

  // [PL11] Tracker
  listApplications(params?: ApplicationFilterParams): Promise<ApplicationItem[]> {
    return this.mock.listApplications(params);
  }

  updateApplication(applicationId: number, input: UpdateApplicationInput): Promise<ApplicationItem> {
    return this.mock.updateApplication(applicationId, input);
  }

  markJobAsSubmitted(jobId: number): Promise<ApplicationItem> {
    return this.mock.markJobAsSubmitted(jobId);
  }
}
