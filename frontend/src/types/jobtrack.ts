import type { ApplicationStatus } from '../constants/status';

export type WorkType = 'ONSITE' | 'HYBRID' | 'REMOTE';
export type DatePostedFilter = 'ALL' | 'TODAY' | '3DAYS' | 'WEEK' | 'MONTH';
export type ApplyMethod = 'EMAIL' | 'PORTAL';
export type JobSource = 'SEARCH' | 'SCREENSHOT' | 'MANUAL';
export type JobCardState = 'ACTIVE' | 'SAVED' | 'SKIPPED';
export type SkillLevel = 'DASAR' | 'MENENGAH' | 'MAHIR';
export type ExperienceCategory = 'KERJA' | 'ORGANISASI' | 'PELATIHAN';
export type DocumentLanguage = 'ID' | 'EN';
export type SuggestionTargetDoc = 'CV' | 'COVER_LETTER';
export type SuggestionDecision = 'PENDING' | 'APPROVED' | 'EDITED' | 'REJECTED';
export type PdfDocType = 'cv' | 'cover_letter';

export class ServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly details?: Array<{ field?: string; message: string }>
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

export interface ProfileIdentity {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  summary: string;
}

export interface EducationItem {
  id: number;
  institution: string;
  degree: string;
  major: string;
  startYear: number;
  graduationYear: number;
  gpa: string;
}

export type EducationInput = Omit<EducationItem, 'id'>;

export interface SkillItem {
  id: number;
  name: string;
  level: SkillLevel;
}

export type SkillInput = Omit<SkillItem, 'id'>;

export interface ExperienceItem {
  id: number;
  role: string;
  company: string;
  period: string;
  description: string;
  category: ExperienceCategory;
}

export type ExperienceInput = Omit<ExperienceItem, 'id'>;

export interface ProjectItem {
  id: number;
  name: string;
  techStack: string;
  description: string;
  url: string;
  period: string;
}

export type ProjectInput = Omit<ProjectItem, 'id'>;

export interface CertificationItem {
  id: number;
  name: string;
  issuer: string;
  issuedAt: string;
  sortOrder?: number;
}

export interface CertificationInput {
  name: string;
  issuer: string;
  issuedAt: string;
}

export interface ProfileData {
  identity: ProfileIdentity;
  educations: EducationItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
}

export interface SearchQuotaInfo {
  limit: number;
  used: number;
  remaining: number;
  resetDate: string;
  exhausted: boolean;
  configured: boolean;
}

export interface SettingsData {
  preferences: {
    targetRoles: string[];
    preferredLocations: string[];
    workTypes: WorkType[];
    minMatchScore: number;
  };
  documentLanguage: DocumentLanguage;
  gmail: {
    configured: boolean;
    connected: boolean;
    email: string | null;
    connectedAt: string | null;
  };
  integrations: {
    jobSearchConfigured: boolean;
    jobSearchProviderName: string;
    aiConfigured: boolean;
    aiModelName: string;
  };
  quota: SearchQuotaInfo;
}

export interface UpdateSettingsInput {
  preferences: SettingsData['preferences'];
  documentLanguage: DocumentLanguage;
}

export interface JobDetail {
  id: number;
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  description: string;
  requirements: string[];
  salaryRange: string | null;
  applyMethod: ApplyMethod;
  applyTarget: string;
  subjectFormat: string | null;
  deadline: string | null;
  postedAt: string | null;
  source: JobSource;
  matchScore: number;
  matchReason: string;
  matchedSkills: string[];
  missingSkills: string[];
  cardState: JobCardState;
}

export interface JobSearchParams {
  q?: string;
  location?: string;
  workType?: WorkType | 'ALL';
  datePosted?: DatePostedFilter;
  sort?: 'relevance' | 'date' | 'salary';
  triggerSearch?: boolean;
}

export interface JobSearchResponse {
  items: JobDetail[];
  quota: SearchQuotaInfo;
  quotaExhausted: boolean;
  fromCache?: boolean;
  fallbackFromDb?: boolean;
  errorMessage?: string;
}

export interface CreateJobInput {
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  description: string;
  requirements: string[];
  salaryRange?: string | null;
  applyMethod: ApplyMethod;
  applyTarget: string;
  subjectFormat?: string | null;
  deadline?: string | null;
  source?: JobSource;
}

export interface ApplicationItem {
  id: number;
  jobId: number;
  status: ApplicationStatus;
  appliedAt: string | null;
  notes: string;
  statusUpdatedAt: string;
  hasDocument: boolean;
  job: JobDetail;
}

export interface ApplicationFilterParams {
  status?: ApplicationStatus | 'ALL';
  search?: string;
}

export interface UpdateApplicationInput {
  status?: ApplicationStatus;
  appliedAt?: string | null;
  notes?: string;
}

export interface DashboardSummary {
  todayDate: string;
  totalApplications: number;
  countsByStatus: Record<ApplicationStatus, number>;
  topRecommendations: JobDetail[];
  upcomingDeadlines: Array<{
    jobId: number;
    title: string;
    company: string;
    deadline: string;
    daysRemaining: number;
    status: ApplicationStatus | null;
  }>;
}

export interface ScreenshotFieldConfidence {
  score: number;
  needsReview: boolean;
}

export interface ScreenshotExtractionResult {
  uploadIds: number[];
  status: 'COMPLETED' | 'FAILED';
  errorMessage?: string;
  previewUrls: string[];
  extracted: {
    title: string;
    company: string;
    location: string;
    workType: WorkType;
    applyMethod: ApplyMethod;
    applyTarget: string;
    subjectFormat: string;
    salaryRange: string;
    deadline: string;
    description: string;
    requirements: string[];
  };
  confidence: Record<string, ScreenshotFieldConfidence>;
}

export interface ConfirmScreenshotJobInput {
  uploadIds: number[];
  title: string;
  company: string;
  location: string;
  workType: WorkType;
  applyMethod: ApplyMethod;
  applyTarget: string;
  subjectFormat?: string;
  salaryRange?: string;
  deadline?: string;
  description: string;
  requirements: string[];
  saveToTracker: boolean;
}

export interface AiSuggestionItem {
  id: number;
  jobId: number;
  targetDoc: SuggestionTargetDoc;
  section: string;
  beforeText: string;
  afterText: string;
  reason: string;
  decision: SuggestionDecision;
  editedText: string | null;
}

export interface JobSuggestionsResponse {
  job: JobDetail;
  matchedSkills: string[];
  missingSkills: string[];
  suggestions: AiSuggestionItem[];
  decidedCount: number;
  totalCount: number;
}

export interface UpdateSuggestionDecisionInput {
  decision: SuggestionDecision;
  editedText?: string | null;
}

export interface JobDocumentData {
  jobId: number;
  applyMethod: ApplyMethod;
  applyTarget: string;
  cvMarkdown: string;
  coverLetterMarkdown: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  updatedAt: string;
  gmailDraftId: string | null;
  gmailDraftCreatedAt: string | null;
  applicationStatus: ApplicationStatus | null;
}

export interface SaveDocumentInput {
  cvMarkdown: string;
  coverLetterMarkdown: string;
  emailTo?: string;
  emailSubject?: string;
  emailBody?: string;
}

export interface CreateGmailDraftInput {
  attachCv: boolean;
  attachCoverLetter: boolean;
}

export interface GmailDraftResult {
  draftId: string;
  gmailUrl: string;
  attachedCv: boolean;
  attachedCoverLetter: boolean;
  createdAt: string;
}

export interface CvDetectedIdentity {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
}

export interface CvImportPreviewResponse {
  redactedText: string;
  detectedIdentity: CvDetectedIdentity;
  stats: {
    charCount: number;
    redactedCount: number;
  };
}

export interface CvImportParseInput {
  redactedText: string;
  detectedIdentity?: Partial<CvDetectedIdentity>;
}

export interface CvImportParsedData {
  identity: ProfileIdentity;
  educations: EducationInput[];
  skills: SkillInput[];
  experiences: ExperienceInput[];
  projects: ProjectInput[];
  certifications: CertificationInput[];
}

export interface CvImportApplySummary {
  updatedIdentityFields: string[];
  added: {
    educations: number;
    skills: number;
    experiences: number;
    projects: number;
    certifications: number;
  };
  skippedDuplicates: {
    educations: number;
    skills: number;
    experiences: number;
    projects: number;
    certifications: number;
  };
}

export interface CvImportApplyResponse {
  profile: ProfileData;
  summary: CvImportApplySummary;
}
