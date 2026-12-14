export type Language = 'ar' | 'en';

export type ApplicationStatus =
  | 'new'
  | 'under_review'
  | 'initially_approved'
  | 'rejected'
  | 'awaiting_documents'
  | 'documents_uploaded'
  | 'documents_review'
  | 'documents_revision_needed'
  | 'documents_approved'
  | 'visa_processing'
  | 'visa_issued'
  | 'awaiting_travel'
  | 'hired';

export type AdminRole = 'super_admin' | 'recruitment_manager' | 'document_reviewer';

export type DocumentType =
  | 'passport'
  | 'national_id_front'
  | 'national_id_back'
  | 'cv'
  | 'visa_doc';

export type VisaStatus =
  | 'not_started'
  | 'medical_check'
  | 'wakala_issued'
  | 'embassy_processing'
  | 'visa_issued'
  | 'ticket_booked'
  | 'arrived';

export interface StatusDefinition {
  code: ApplicationStatus;
  order: number;
  labelAr: string;
  labelEn: string;
  tone: 'navy' | 'gold' | 'emerald' | 'amber' | 'crimson' | 'slate';
}

export const APPLICATION_LIFECYCLE: readonly StatusDefinition[] = [
  { code: 'new', order: 1, labelAr: 'طلب جديد', labelEn: 'New Application', tone: 'navy' },
  { code: 'under_review', order: 2, labelAr: 'قيد المراجعة', labelEn: 'Under Review', tone: 'slate' },
  { code: 'initially_approved', order: 3, labelAr: 'تمت الموافقة المبدئية', labelEn: 'Initially Approved', tone: 'gold' },
  { code: 'rejected', order: 4, labelAr: 'مرفوض', labelEn: 'Rejected', tone: 'crimson' },
  { code: 'awaiting_documents', order: 5, labelAr: 'بانتظار استكمال المستندات', labelEn: 'Awaiting Documents', tone: 'amber' },
  { code: 'documents_uploaded', order: 6, labelAr: 'المستندات مرفوعة', labelEn: 'Documents Uploaded', tone: 'navy' },
  { code: 'documents_review', order: 7, labelAr: 'مراجعة المستندات', labelEn: 'Documents Under Review', tone: 'slate' },
  { code: 'documents_revision_needed', order: 8, labelAr: 'المستندات بحاجة إلى تعديل', labelEn: 'Documents Need Revision', tone: 'amber' },
  { code: 'documents_approved', order: 9, labelAr: 'المستندات معتمدة', labelEn: 'Documents Approved', tone: 'emerald' },
  { code: 'visa_processing', order: 10, labelAr: 'إجراءات التأشيرة', labelEn: 'Visa Processing', tone: 'gold' },
  { code: 'visa_issued', order: 11, labelAr: 'التأشيرة صادرة', labelEn: 'Visa Issued', tone: 'emerald' },
  { code: 'awaiting_travel', order: 12, labelAr: 'بانتظار السفر', labelEn: 'Awaiting Travel', tone: 'navy' },
  { code: 'hired', order: 13, labelAr: 'تم التوظيف', labelEn: 'Hired', tone: 'emerald' },
] as const;

export const VALID_STATUS_SET = new Set<string>(APPLICATION_LIFECYCLE.map((s) => s.code));

export function getStatusDefinition(code: string): StatusDefinition {
  return (
    APPLICATION_LIFECYCLE.find((s) => s.code === code) ?? {
      code: 'new',
      order: 1,
      labelAr: 'طلب جديد',
      labelEn: 'New Application',
      tone: 'navy',
    }
  );
}

export const VISA_STATUS_DEFINITIONS: readonly {
  code: VisaStatus;
  labelAr: string;
  labelEn: string;
}[] = [
  { code: 'not_started', labelAr: 'لم تبدأ الإجراءات', labelEn: 'Not Started' },
  { code: 'medical_check', labelAr: 'الفحص الطبي', labelEn: 'Medical Examination' },
  { code: 'wakala_issued', labelAr: 'إصدار الوكالة والتفويض', labelEn: 'Wakala & Authorization Issued' },
  { code: 'embassy_processing', labelAr: 'قيد المعالجة بالسفارة', labelEn: 'Embassy Processing' },
  { code: 'visa_issued', labelAr: 'صدرت التأشيرة', labelEn: 'Visa Issued' },
  { code: 'ticket_booked', labelAr: 'تم حجز تذكرة السفر', labelEn: 'Flight Ticket Booked' },
  { code: 'arrived', labelAr: 'وصل واستلم العمل', labelEn: 'Arrived & Onboarded' },
];

export const ONBOARDING_DOCUMENT_TYPES: readonly {
  type: 'passport' | 'national_id_front' | 'national_id_back';
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
}[] = [
  {
    type: 'passport',
    labelAr: 'صورة واضحة من جواز السفر',
    labelEn: 'Clear Copy of Passport',
    descriptionAr: 'الصفحة الأولى التي تحتوي على البيانات والصورة الشخصية بوضوح تام.',
    descriptionEn: 'Full bio-data page showing photo, passport number, and expiration date clearly.',
  },
  {
    type: 'national_id_front',
    labelAr: 'صورة الرقم القومي المصري من الأمام',
    labelEn: 'Egyptian National ID (Front)',
    descriptionAr: 'الوجه الأمامي لبطاقة الرقم القومي سارية وواضحة البيانات.',
    descriptionEn: 'Clear front side of your valid Egyptian National ID card.',
  },
  {
    type: 'national_id_back',
    labelAr: 'صورة الرقم القومي المصري من الخلف',
    labelEn: 'Egyptian National ID (Back)',
    descriptionAr: 'الوجه الخلفي لبطاقة الرقم القومي موضحاً المهنة والعنوان وتاريخ الانتهاء.',
    descriptionEn: 'Clear back side of your Egyptian National ID card showing address and validity.',
  },
];

export type AdminPermission =
  | 'view_dashboard'
  | 'view_applications'
  | 'change_application_status'
  | 'approve_or_reject_application'
  | 'add_notes'
  | 'review_documents'
  | 'manage_visas'
  | 'manage_jobs'
  | 'manage_admin_users'
  | 'manage_settings'
  | 'view_audit_logs'
  | 'download_db_backup';

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  super_admin: new Set<AdminPermission>([
    'view_dashboard',
    'view_applications',
    'change_application_status',
    'approve_or_reject_application',
    'add_notes',
    'review_documents',
    'manage_visas',
    'manage_jobs',
    'manage_admin_users',
    'manage_settings',
    'view_audit_logs',
    'download_db_backup',
  ]),
  recruitment_manager: new Set<AdminPermission>([
    'view_dashboard',
    'view_applications',
    'change_application_status',
    'approve_or_reject_application',
    'add_notes',
    'review_documents',
    'manage_visas',
    'manage_jobs',
    'view_audit_logs',
  ]),
  document_reviewer: new Set<AdminPermission>([
    'view_dashboard',
    'view_applications',
    'add_notes',
    'review_documents',
  ]),
};

export function hasPermission(role: AdminRole | string | undefined | null, permission: AdminPermission): boolean {
  if (!role || !(role in ROLE_PERMISSIONS)) return false;
  return ROLE_PERMISSIONS[role as AdminRole].has(permission);
}

export function getRoleLabel(role: AdminRole | string, lang: Language): string {
  const labels: Record<AdminRole, { ar: string; en: string }> = {
    super_admin: { ar: 'مدير النظام العام (Super Admin)', en: 'Super Admin' },
    recruitment_manager: { ar: 'مدير التوظيف (Recruitment Manager)', en: 'Recruitment Manager' },
    document_reviewer: { ar: 'مراجع المستندات (Document Reviewer)', en: 'Document Reviewer' },
  };
  return labels[role as AdminRole]?.[lang] ?? role;
}

export interface ApprovalEmailInput {
  candidateName: string;
  jobTitleAr: string;
  jobTitleEn: string;
  salarySar: number;
  applicationNumber: string;
  onboardingUrl: string;
}

export function buildApprovalEmailContent(input: ApprovalEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const formattedSalary = input.salarySar.toLocaleString('en-US');
  const subject = 'تهانينا! تمت الموافقة المبدئية على طلب توظيفك.';

  const text = [
    'عزيزي المتقدم،',
    '',
    'يسعدنا إبلاغك بأنه تمت الموافقة المبدئية على طلب التوظيف الخاص بك.',
    '',
    'بيانات الطلب:',
    `- اسم المتقدم: ${input.candidateName}`,
    `- الوظيفة: ${input.jobTitleAr} (${input.jobTitleEn})`,
    `- الراتب الشهري: ${formattedSalary} ريال سعودي`,
    `- رقم الطلب: ${input.applicationNumber}`,
    '',
    'يرجى الدخول إلى الرابط التالي لاستكمال بياناتك ورفع المستندات المطلوبة لاستكمال إجراءات التوظيف.',
    '',
    `[استكمال إجراءات التوظيف]: ${input.onboardingUrl}`,
    '',
    'مع تمنياتنا لك بالتوفيق.',
    '',
    'إدارة التوظيف.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<body style="margin:0;padding:24px;background-color:#F8F9FB;font-family:Tahoma,Arial,sans-serif;color:#0B162C;direction:rtl;text-align:right;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
    <div style="background:#0B162C;padding:24px 28px;border-bottom:3px solid #C8A253;">
      <p style="margin:0;color:#C8A253;font-size:13px;letter-spacing:0.5px;">بوابة التوظيف – منتجع درة الرياض</p>
      <h1 style="margin:8px 0 0;color:#FFFFFF;font-size:20px;font-weight:700;">تهانينا! تمت الموافقة المبدئية على طلب توظيفك.</h1>
    </div>
    <div style="padding:28px;line-height:1.8;font-size:15px;">
      <p style="margin:0 0 16px;">عزيزي المتقدم،</p>
      <p style="margin:0 0 20px;">يسعدنا إبلاغك بأنه تمت الموافقة المبدئية على طلب التوظيف الخاص بك.</p>
      <div style="background:#F8F9FB;border:1px solid #E2E8F0;border-radius:6px;padding:16px 20px;margin-bottom:24px;">
        <p style="margin:0 0 10px;font-weight:700;color:#0B162C;">بيانات الطلب:</p>
        <ul style="margin:0;padding:0 18px;color:#334155;">
          <li>اسم المتقدم: <strong>${escapeHtml(input.candidateName)}</strong></li>
          <li>الوظيفة: <strong>${escapeHtml(input.jobTitleAr)} (${escapeHtml(input.jobTitleEn)})</strong></li>
          <li>الراتب الشهري: <strong>${formattedSalary} ريال سعودي</strong></li>
          <li>رقم الطلب: <strong style="font-family:monospace;">${escapeHtml(input.applicationNumber)}</strong></li>
        </ul>
      </div>
      <p style="margin:0 0 22px;">يرجى الدخول إلى الرابط التالي لاستكمال بياناتك ورفع المستندات المطلوبة لاستكمال إجراءات التوظيف.</p>
      <div style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(input.onboardingUrl)}" style="display:inline-block;background:#0B162C;color:#FFFFFF;border:1px solid #C8A253;text-decoration:none;padding:12px 28px;border-radius:6px;font-weight:700;font-size:15px;">استكمال إجراءات التوظيف</a>
      </div>
      <p style="margin:24px 0 6px;">مع تمنياتنا لك بالتوفيق.</p>
      <p style="margin:0;font-weight:700;color:#0B162C;">إدارة التوظيف.</p>
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
