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
import type { JobTrackService } from './jobTrackService';
import type { MockJobTrackService } from './mockJobTrackService';

export class HybridJobTrackService implements JobTrackService {
  constructor(private readonly mock: MockJobTrackService) {}

  // [PL11] Dashboard
  getDashboard(): Promise<DashboardSummary> {
    return this.mock.getDashboard();
  }

  // [PL10] Profil & Pengaturan
  getProfile(): Promise<ProfileData> {
    return this.mock.getProfile();
  }

  updateIdentity(input: ProfileIdentity): Promise<ProfileIdentity> {
    return this.mock.updateIdentity(input);
  }

  createEducation(input: EducationInput): Promise<EducationItem> {
    return this.mock.createEducation(input);
  }

  updateEducation(id: number, input: EducationInput): Promise<EducationItem> {
    return this.mock.updateEducation(id, input);
  }

  deleteEducation(id: number): Promise<void> {
    return this.mock.deleteEducation(id);
  }

  createSkill(input: SkillInput): Promise<SkillItem> {
    return this.mock.createSkill(input);
  }

  updateSkill(id: number, input: SkillInput): Promise<SkillItem> {
    return this.mock.updateSkill(id, input);
  }

  deleteSkill(id: number): Promise<void> {
    return this.mock.deleteSkill(id);
  }

  createExperience(input: ExperienceInput): Promise<ExperienceItem> {
    return this.mock.createExperience(input);
  }

  updateExperience(id: number, input: ExperienceInput): Promise<ExperienceItem> {
    return this.mock.updateExperience(id, input);
  }

  deleteExperience(id: number): Promise<void> {
    return this.mock.deleteExperience(id);
  }

  createProject(input: ProjectInput): Promise<ProjectItem> {
    return this.mock.createProject(input);
  }

  updateProject(id: number, input: ProjectInput): Promise<ProjectItem> {
    return this.mock.updateProject(id, input);
  }

  deleteProject(id: number): Promise<void> {
    return this.mock.deleteProject(id);
  }

  getSettings(): Promise<SettingsData> {
    return this.mock.getSettings();
  }

  updateSettings(input: UpdateSettingsInput): Promise<SettingsData> {
    return this.mock.updateSettings(input);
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
