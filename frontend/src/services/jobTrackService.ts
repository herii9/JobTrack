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

export interface JobTrackService {
  getDashboard(): Promise<DashboardSummary>;

  getProfile(): Promise<ProfileData>;
  updateIdentity(input: ProfileIdentity): Promise<ProfileIdentity>;
  createEducation(input: EducationInput): Promise<EducationItem>;
  updateEducation(id: number, input: EducationInput): Promise<EducationItem>;
  deleteEducation(id: number): Promise<void>;
  createSkill(input: SkillInput): Promise<SkillItem>;
  updateSkill(id: number, input: SkillInput): Promise<SkillItem>;
  deleteSkill(id: number): Promise<void>;
  createExperience(input: ExperienceInput): Promise<ExperienceItem>;
  updateExperience(id: number, input: ExperienceInput): Promise<ExperienceItem>;
  deleteExperience(id: number): Promise<void>;
  createProject(input: ProjectInput): Promise<ProjectItem>;
  updateProject(id: number, input: ProjectInput): Promise<ProjectItem>;
  deleteProject(id: number): Promise<void>;
  createCertification(input: CertificationInput): Promise<CertificationItem>;
  updateCertification(id: number, input: CertificationInput): Promise<CertificationItem>;
  deleteCertification(id: number): Promise<void>;

  previewCvImport(file: File): Promise<CvImportPreviewResponse>;
  parseCvImport(input: CvImportParseInput): Promise<CvImportParsedData>;
  applyCvImport(input: CvImportParsedData): Promise<CvImportApplyResponse>;

  getSettings(): Promise<SettingsData>;
  updateSettings(input: UpdateSettingsInput): Promise<SettingsData>;

  getSearchQuota(): Promise<SearchQuotaInfo>;
  searchJobs(params: JobSearchParams): Promise<JobSearchResponse>;

  getJobById(jobId: number): Promise<JobDetail>;
  createJob(input: CreateJobInput): Promise<JobDetail>;
  saveJob(jobId: number): Promise<{ job: JobDetail; application: ApplicationItem }>;
  skipJob(jobId: number): Promise<void>;

  extractScreenshots(files: File[]): Promise<ScreenshotExtractionResult>;
  confirmScreenshotJob(
    input: ConfirmScreenshotJobInput
  ): Promise<{ job: JobDetail; application?: ApplicationItem }>;

  getSuggestions(jobId: number): Promise<JobSuggestionsResponse>;
  generateSuggestions(jobId: number): Promise<JobSuggestionsResponse>;
  updateSuggestionDecision(
    jobId: number,
    suggestionId: number,
    input: UpdateSuggestionDecisionInput
  ): Promise<AiSuggestionItem>;

  getDocument(jobId: number): Promise<JobDocumentData>;
  generateDocument(jobId: number): Promise<JobDocumentData>;
  saveDocument(jobId: number, input: SaveDocumentInput): Promise<JobDocumentData>;
  downloadDocumentPdf(jobId: number, docType: PdfDocType): Promise<Blob>;

  getGmailAuthUrl(): Promise<{ authUrl: string }>;
  disconnectGmail(): Promise<void>;
  createGmailDraft(jobId: number, input: CreateGmailDraftInput): Promise<GmailDraftResult>;

  listApplications(params?: ApplicationFilterParams): Promise<ApplicationItem[]>;
  updateApplication(applicationId: number, input: UpdateApplicationInput): Promise<ApplicationItem>;
  markJobAsSubmitted(jobId: number): Promise<ApplicationItem>;
}
