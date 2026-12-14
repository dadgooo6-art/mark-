import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Mail,
  MessageSquarePlus,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  APPLICATION_LIFECYCLE,
  getStatusDefinition,
  hasPermission,
  type AdminRole,
  type Language,
} from '../../shared/lifecycle';
import type {
  AdminApplicationRow,
  CandidateDocument,
  EmailNotificationRow,
  JobPosition,
  RecruitmentNoteRow,
  StatusHistoryEntry,
} from '../../types';
import { apiFetch } from '../../lib/api';

interface AdminApplicationsPanelProps {
  lang: Language;
  adminRole: AdminRole;
  jobs: JobPosition[];
  onDataChanged: () => void;
  onOpenOnboarding?: (path: string) => void;
}

interface ApplicationDetailPayload {
  application: Record<string, unknown> & {
    id: number;
    application_number: string;
    status: string;
    full_name: string;
    email: string;
    phone: string;
    country: string;
    city: string;
    date_of_birth: string;
    qualification: string;
    years_experience: number;
    skills: string;
    bio_experience: string;
    experience_summary: string;
    title_ar: string;
    title_en: string;
    salary_sar: number;
  };
  documents: CandidateDocument[];
  notes: RecruitmentNoteRow[];
  history: StatusHistoryEntry[];
  emails: EmailNotificationRow[];
}

export const AdminApplicationsPanel: React.FC<AdminApplicationsPanelProps> = ({
  lang,
  adminRole,
  jobs,
  onDataChanged,
  onOpenOnboarding,
}) => {
  const [applications, setApplications] = useState<AdminApplicationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [jobFilter, setJobFilter] = useState('all');

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ApplicationDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [noteInput, setNoteInput] = useState('');
  const [docComments, setDocComments] = useState<Record<number, string>>({});
  const [actionMsg, setActionMsg] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
    onboardingUrl?: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const canApprove = hasPermission(adminRole, 'approve_or_reject_application');
  const canChangeStatus = hasPermission(adminRole, 'change_application_status');
  const canReviewDocs = hasPermission(adminRole, 'review_documents');

  const fetchList = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (jobFilter !== 'all') qs.set('jobId', jobFilter);

      const res = await apiFetch<{ applications: AdminApplicationRow[] }>(
        `/api/admin/applications?${qs.toString()}`
      );
      setApplications(res.applications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, [statusFilter, jobFilter]);

  const loadDetail = async (id: number, preserveMsg = false) => {
    setSelectedId(id);
    setDetailLoading(true);
    if (!preserveMsg) {
      setActionMsg(null);
    }
    try {
      const res = await apiFetch<ApplicationDetailPayload>(`/api/admin/applications/${id}`);
      setDetail(res);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!detail) return;
    setBusyAction(true);
    setActionMsg(null);
    try {
      const res = await apiFetch<{
        onboardingUrl: string;
        emailResult: { status: 'sent' | 'failed'; errorMessage?: string };
      }>(`/api/admin/applications/${detail.application.id}/approve`, { method: 'POST' });

      const emailOk = res.emailResult.status === 'sent';
      setActionMsg({
        type: emailOk ? 'success' : 'warning',
        text: emailOk
          ? lang === 'ar'
            ? 'تمت الموافقة المبدئية وإرسال رسالة البريد الإلكتروني بنجاح.'
            : 'Initial approval granted and email notification sent successfully.'
          : lang === 'ar'
            ? `تمت الموافقة المبدئية وإنشاء الرابط الآمن، لكن تعذر الإرسال البريدي: ${res.emailResult.errorMessage || 'SMTP غير مضبوط'}`
            : `Initial approval granted and secure link created, but email failed: ${res.emailResult.errorMessage || 'SMTP not configured'}`,
        onboardingUrl: res.onboardingUrl,
      });
      await loadDetail(detail.application.id, true);
      await fetchList();
      onDataChanged();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Approval error' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleReject = async () => {
    if (!detail) return;
    setBusyAction(true);
    setActionMsg(null);
    try {
      await apiFetch(`/api/admin/applications/${detail.application.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: noteInput.trim() }),
      });
      setNoteInput('');
      setActionMsg({
        type: 'success',
        text: lang === 'ar' ? 'تم رفض الطلب وتحديث السجل.' : 'Application rejected.',
      });
      await loadDetail(detail.application.id, true);
      await fetchList();
      onDataChanged();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Reject error' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!detail) return;
    setBusyAction(true);
    try {
      await apiFetch(`/api/admin/applications/${detail.application.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      await loadDetail(detail.application.id, true);
      await fetchList();
      onDataChanged();
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !noteInput.trim()) return;
    setBusyAction(true);
    try {
      await apiFetch(`/api/admin/applications/${detail.application.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ noteText: noteInput.trim() }),
      });
      setNoteInput('');
      await loadDetail(detail.application.id, true);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDocReview = async (docId: number, reviewStatus: 'approved' | 'revision_needed') => {
    if (!detail) return;
    setBusyAction(true);
    try {
      await apiFetch(`/api/admin/documents/${docId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ reviewStatus, comment: docComments[docId] || '' }),
      });
      await loadDetail(detail.application.id, true);
      await fetchList();
      onDataChanged();
    } finally {
      setBusyAction(false);
    }
  };

  const handleResendEmail = async () => {
    if (!detail) return;
    setBusyAction(true);
    try {
      const res = await apiFetch<{
        onboardingUrl: string;
        emailResult: { status: 'sent' | 'failed'; errorMessage?: string };
      }>(`/api/admin/applications/${detail.application.id}/resend-email`, { method: 'POST' });
      setActionMsg({
        type: res.emailResult.status === 'sent' ? 'success' : 'warning',
        text:
          res.emailResult.status === 'sent'
            ? lang === 'ar'
              ? 'تمت إعادة إرسال البريد الإلكتروني بنجاح.'
              : 'Email re-sent successfully.'
            : `${lang === 'ar' ? 'فشل الإرسال:' : 'Send failed:'} ${res.emailResult.errorMessage || ''}`,
        onboardingUrl: res.onboardingUrl,
      });
      await loadDetail(detail.application.id, true);
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') fetchList();
            }}
            placeholder={
              lang === 'ar'
                ? 'بحث بالاسم أو البريد أو رقم الطلب...'
                : 'Search by name, email, or application ID...'
            }
            className="w-full ps-9 pe-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
          />
        </div>

        <select
          aria-label={lang === 'ar' ? 'فلترة حسب الوظيفة' : 'Filter by position'}
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="all">{lang === 'ar' ? 'جميع الوظائف' : 'All Positions'}</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {lang === 'ar' ? j.title_ar : j.title_en}
            </option>
          ))}
        </select>

        <select
          aria-label={lang === 'ar' ? 'فلترة حسب الحالة' : 'Filter by status'}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="all">{lang === 'ar' ? 'جميع الحالات' : 'All Statuses'}</option>
          {APPLICATION_LIFECYCLE.map((s) => (
            <option key={s.code} value={s.code}>
              {lang === 'ar' ? s.labelAr : s.labelEn}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={fetchList}
          className="px-4 py-2 text-sm font-semibold bg-[#0B162C] text-white rounded-md hover:bg-[#112240] whitespace-nowrap cursor-pointer"
        >
          {lang === 'ar' ? 'بحث' : 'Search'}
        </button>
      </div>

      {/* Applications Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'جاري تحميل الطلبات...' : 'Loading applications...'}
          </div>
        ) : applications.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'لا توجد طلبات مطابقة لبحثك حالياً.' : 'No applications match your filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold text-start">{lang === 'ar' ? 'رقم الطلب' : 'ID'}</th>
                  <th className="py-3 px-4 font-semibold text-start">{lang === 'ar' ? 'المتقدم' : 'Applicant'}</th>
                  <th className="py-3 px-4 font-semibold text-start">{lang === 'ar' ? 'الوظيفة' : 'Position'}</th>
                  <th className="py-3 px-4 font-semibold text-start">{lang === 'ar' ? 'الخبرة' : 'Exp'}</th>
                  <th className="py-3 px-4 font-semibold text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-4 font-semibold text-start">{lang === 'ar' ? 'المستندات' : 'Docs'}</th>
                  <th className="py-3 px-4 font-semibold text-end">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((row) => {
                  const st = getStatusDefinition(row.status);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-data text-xs font-semibold text-[#0B162C]">
                        {row.application_number}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0B162C]">{row.full_name}</div>
                        <div className="text-xs text-slate-500">{row.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{lang === 'ar' ? row.title_ar : row.title_en}</div>
                        <div className="text-xs text-[#A88336] font-mono-data">
                          {row.salary_sar.toLocaleString('en-US')} SAR
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-xs text-slate-600">
                        {row.years_experience} {lang === 'ar' ? 'سنة' : 'yrs'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-semibold text-[#0B162C]">
                          {lang === 'ar' ? st.labelAr : st.labelEn}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-data text-xs text-slate-600">
                        {row.onboarding_docs_count}/3
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => loadDetail(row.id)}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#0B162C] text-white rounded hover:bg-[#112240] cursor-pointer"
                        >
                          {lang === 'ar' ? 'مراجعة' : 'Inspect'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Candidate Detail Inspector Modal */}
      {selectedId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspector-title"
          className="fixed inset-0 z-50 bg-[#0B162C]/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-lg border border-slate-200 max-w-4xl w-full max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 id="inspector-title" className="text-lg font-bold text-[#0B162C]">
                {detail
                  ? `${detail.application.application_number} · ${detail.application.full_name}`
                  : lang === 'ar'
                    ? 'تفاصيل الطلب'
                    : 'Application Details'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                aria-label="Close inspector"
                className="p-2 text-slate-500 hover:text-[#0B162C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading || !detail ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                {lang === 'ar' ? 'جاري التحميل...' : 'Loading details...'}
              </div>
            ) : (
              <div className="p-6 space-y-6 text-sm">
                {actionMsg && (
                  <div
                    role="status"
                    className={`p-4 rounded-md border space-y-2 ${
                      actionMsg.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : actionMsg.type === 'warning'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    <p className="font-medium">{actionMsg.text}</p>
                    {actionMsg.onboardingUrl && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <code className="text-xs bg-white px-2 py-1 rounded border border-slate-200 break-all" dir="ltr">
                          {actionMsg.onboardingUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard?.writeText(actionMsg.onboardingUrl!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#0B162C] text-white rounded cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{lang === 'ar' ? 'نسخ الرابط' : 'Copy Link'}</span>
                        </button>
                        {onOpenOnboarding && (
                          <button
                            type="button"
                            onClick={() => {
                              const u = new URL(actionMsg.onboardingUrl!);
                              setSelectedId(null);
                              onOpenOnboarding(u.pathname);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#C8A253] text-[#0B162C] rounded cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{lang === 'ar' ? 'فتح صفحة الاستكمال' : 'Open Onboarding'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Decision Bar */}
                <div className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {canApprove && (
                      <>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handleApprove}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 rounded-md cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {lang === 'ar'
                              ? 'الموافقة المبدئية وإرسال البريد'
                              : 'Initial Approval & Send Email'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handleReject}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 text-white hover:bg-red-800 rounded-md cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>{lang === 'ar' ? 'رفض الطلب' : 'Reject'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handleResendEmail}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-[#0B162C] hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'إعادة إرسال رابط الاستكمال' : 'Resend Link Email'}</span>
                        </button>
                      </>
                    )}
                  </div>

                  {canChangeStatus && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="detail-status-select" className="text-xs font-semibold text-slate-600">
                        {lang === 'ar' ? 'تغيير الحالة:' : 'Status:'}
                      </label>
                      <select
                        id="detail-status-select"
                        value={detail.application.status}
                        disabled={busyAction}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {APPLICATION_LIFECYCLE.map((s) => (
                          <option key={s.code} value={s.code}>
                            {lang === 'ar' ? s.labelAr : s.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Applicant Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-b border-slate-200 pb-5">
                  <div>
                    <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</span>
                    <span className="font-medium" dir="ltr">{detail.application.email}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'رقم الهاتف' : 'Phone'}</span>
                    <span className="font-mono-data" dir="ltr">{detail.application.phone}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'الموقع' : 'Location'}</span>
                    <span>{detail.application.country} · {detail.application.city}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'تاريخ الميلاد' : 'Date of Birth'}</span>
                    <span className="font-mono-data">{detail.application.date_of_birth}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'المؤهل الدراسي' : 'Qualification'}</span>
                    <span>{detail.application.qualification}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'الوظيفة والراتب' : 'Position & Salary'}</span>
                    <span>
                      {lang === 'ar' ? detail.application.title_ar : detail.application.title_en} ·{' '}
                      <strong className="font-mono-data">{detail.application.salary_sar.toLocaleString('en-US')} SAR</strong>
                    </span>
                  </div>
                </div>

                {/* Experience & Skills */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-md border border-slate-200">
                    <h4 className="font-bold text-[#0B162C] mb-1.5">{lang === 'ar' ? 'الخبرات السابقة' : 'Experience'}</h4>
                    <p className="text-slate-700 whitespace-pre-line">
                      {detail.application.experience_summary || detail.application.bio_experience || '—'}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-md border border-slate-200">
                    <h4 className="font-bold text-[#0B162C] mb-1.5">{lang === 'ar' ? 'المهارات' : 'Skills'}</h4>
                    <p className="text-slate-700 whitespace-pre-line">{detail.application.skills || '—'}</p>
                  </div>
                </div>

                {/* Documents & Review */}
                <div className="space-y-3">
                  <h4 className="font-bold text-[#0B162C]">
                    {lang === 'ar' ? 'السيرة الذاتية والمستندات المرفوعة (روابط مؤقتة آمنة)' : 'CV & Uploaded Documents (Signed Expiring Links)'}
                  </h4>
                  {detail.documents.length === 0 ? (
                    <p className="text-slate-500 text-xs">{lang === 'ar' ? 'لا توجد مستندات مرفوعة.' : 'No documents uploaded.'}</p>
                  ) : (
                    <div className="space-y-3">
                      {detail.documents.map((doc) => (
                        <div key={doc.id} className="p-4 border border-slate-200 rounded-md space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="font-semibold text-[#0B162C]">
                                {doc.document_type} — {doc.original_name}
                              </div>
                              <div className="text-xs text-slate-500 font-mono-data">
                                {Math.max(1, Math.round(doc.file_size / 1024))} KB · Status: {doc.review_status}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <a
                                href={doc.signedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-[#0B162C] rounded"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{lang === 'ar' ? 'عرض' : 'View'}</span>
                              </a>
                              <a
                                href={doc.downloadUrl || doc.signedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#0B162C] text-white hover:bg-[#112240] rounded"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{lang === 'ar' ? 'تنزيل' : 'Download'}</span>
                              </a>
                            </div>
                          </div>

                          {canReviewDocs && doc.document_type !== 'cv' && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                              <input
                                type="text"
                                placeholder={
                                  lang === 'ar' ? 'ملاحظة المراجع (اختياري أو سبب التعديل)...' : 'Reviewer comment...'
                                }
                                value={docComments[doc.id] ?? doc.reviewer_comment ?? ''}
                                onChange={(e) =>
                                  setDocComments((prev) => ({ ...prev, [doc.id]: e.target.value }))
                                }
                                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded"
                              />
                              {doc.review_status === 'approved' ? (
                                <span className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                                  {lang === 'ar' ? 'مستند معتمد' : 'Approved'}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleDocReview(doc.id, 'approved')}
                                  className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800 cursor-pointer"
                                >
                                  {lang === 'ar' ? 'اعتماد المستند' : 'Approve Doc'}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleDocReview(doc.id, 'revision_needed')}
                                className="px-3 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded hover:bg-amber-700 cursor-pointer"
                              >
                                {lang === 'ar' ? 'طلب إعادة الرفع' : 'Request Revision'}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recruitment Notes */}
                <div className="space-y-3 border-t border-slate-200 pt-5">
                  <h4 className="font-bold text-[#0B162C]">{lang === 'ar' ? 'الملاحظات الإدارية' : 'Recruitment Notes'}</h4>
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder={lang === 'ar' ? 'إضافة ملاحظة إدارية داخلية...' : 'Add internal recruitment note...'}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                    <button
                      type="submit"
                      disabled={busyAction || !noteInput.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B162C] text-white rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
                    </button>
                  </form>
                  <div className="space-y-2">
                    {detail.notes.map((n) => (
                      <div key={n.id} className="p-3 bg-slate-50 border border-slate-200 rounded text-xs">
                        <div className="font-semibold text-[#0B162C] mb-1">
                          {n.author_name} · <span className="font-mono-data text-slate-500">{n.created_at}</span>
                        </div>
                        <p className="text-slate-700">{n.note_text}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Email Notification History */}
                {detail.emails.length > 0 && (
                  <div className="space-y-2 border-t border-slate-200 pt-5">
                    <h4 className="font-bold text-[#0B162C]">
                      {lang === 'ar' ? 'سجل الإشعارات البريدية' : 'Email Notification Log'}
                    </h4>
                    <div className="space-y-2">
                      {detail.emails.map((em) => (
                        <div key={em.id} className="p-3 border border-slate-200 rounded text-xs flex flex-wrap justify-between gap-2">
                          <div>
                            <div className="font-semibold text-[#0B162C]">{em.subject}</div>
                            <div className="text-slate-500">
                              {em.recipient_email} · {em.sent_at || em.created_at}
                            </div>
                            {em.error_message && <div className="text-red-700 mt-1">{em.error_message}</div>}
                          </div>
                          <span className="font-mono-data font-semibold">
                            {em.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
