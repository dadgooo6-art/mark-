import type { AdminRole, ApplicationStatus, DocumentType, VisaStatus } from './shared/lifecycle';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  roleType: 'candidate' | 'admin';
  adminRole?: AdminRole;
}

export interface JobPosition {
  id: number;
  slug: string;
  title_ar: string;
  title_en: string;
  salary_sar: number;
  description_ar: string;
  description_en: string;
  responsibilities_ar: string;
  responsibilities_en: string;
  qualifications_ar: string;
  qualifications_en: string;
  experience_years: number;
  skills_ar: string;
  skills_en: string;
  conditions_ar: string;
  conditions_en: string;
  is_active: number;
  created_at: string;
}

export interface CandidateDocument {
  id: number;
  application_id: number;
  document_type: DocumentType;
  original_name: string;
  mime_type: string;
  file_size: number;
  review_status: 'pending' | 'approved' | 'revision_needed';
  reviewer_comment?: string;
  reviewer_name?: string;
  uploaded_at: string;
  signedUrl: string;
  downloadUrl?: string;
}

export interface StatusHistoryEntry {
  id: number;
  from_status: ApplicationStatus | null;
  to_status: ApplicationStatus;
  note: string;
  changed_by_name?: string;
  created_at: string;
}

export interface CandidateApplicationItem {
  id: number;
  application_number: string;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
  has_onboarding: number | boolean;
  job_id: number;
  title_ar: string;
  title_en: string;
  salary_sar: number;
  history: StatusHistoryEntry[];
  documents: CandidateDocument[];
  visa: {
    visa_status: VisaStatus;
    process_start_date: string | null;
    visa_issue_date: string | null;
    expected_travel_date: string | null;
    employer_cost_compliance_confirmed: number;
  } | null;
}

export interface AdminApplicationRow {
  id: number;
  application_number: string;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
  candidate_id: number;
  full_name: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  years_experience: number;
  qualification: string;
  job_id: number;
  title_ar: string;
  title_en: string;
  salary_sar: number;
  onboarding_docs_count: number;
}

export interface EmailNotificationRow {
  id: number;
  application_id: number;
  application_number?: string;
  recipient_email: string;
  subject: string;
  body: string;
  notification_type: string;
  status: 'pending' | 'sent' | 'failed';
  provider_message_id: string | null;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface RecruitmentNoteRow {
  id: number;
  application_id: number;
  note_text: string;
  author_name: string;
  author_role: string | null;
  created_at: string;
}

export interface VisaRecordRow {
  application_id: number;
  application_number: string;
  application_status: ApplicationStatus;
  full_name: string;
  email: string;
  phone: string;
  country: string;
  title_ar: string;
  title_en: string;
  salary_sar: number;
  visa_id: number | null;
  passport_number: string | null;
  visa_status: VisaStatus | null;
  process_start_date: string | null;
  visa_issue_date: string | null;
  expected_travel_date: string | null;
  notes: string | null;
  employer_cost_compliance_confirmed: number | null;
  documents: Array<{
    id: number;
    document_type: DocumentType;
    original_name: string;
    mime_type: string;
    uploaded_at: string;
    signedUrl: string;
  }>;
}

export interface AuditLogRow {
  id: number;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata_json: string;
  ip_address: string | null;
  created_at: string;
}
