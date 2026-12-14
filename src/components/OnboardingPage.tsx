import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, FileText, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import {
  getStatusDefinition,
  ONBOARDING_DOCUMENT_TYPES,
  type Language,
} from '../shared/lifecycle';
import { validateOnboardingFileMeta } from '../shared/validation';
import type { CandidateDocument } from '../types';
import { t } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface OnboardingPageProps {
  lang: Language;
  token: string;
  onNavigate: (path: string) => void;
}

interface OnboardingApplicationSummary {
  id: number;
  applicationNumber: string;
  status: string;
  candidateName: string;
  email: string;
  jobTitleAr: string;
  jobTitleEn: string;
  salarySar: number;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({ lang, token, onNavigate }) => {
  const copy = t(lang);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appInfo, setAppInfo] = useState<OnboardingApplicationSummary | null>(null);
  const [docsByType, setDocsByType] = useState<Record<string, CandidateDocument>>({});
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const [submittingFinal, setSubmittingFinal] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const loadOnboarding = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        application: OnboardingApplicationSummary;
        documents: Record<string, CandidateDocument>;
      }>(`/api/onboarding/${encodeURIComponent(token)}`);
      setAppInfo(res.application);
      setDocsByType(res.documents || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load onboarding link');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOnboarding();
  }, [token]);

  const handleFileUpload = async (
    docType: 'passport' | 'national_id_front' | 'national_id_back',
    file: File | null
  ) => {
    if (!file) return;
    setError(null);

    const check = validateOnboardingFileMeta(file.name, file.type || 'application/octet-stream', file.size);
    if (!check.ok) {
      setError(lang === 'ar' ? check.reasonAr : check.reasonEn);
      return;
    }

    if (file.type.startsWith('image/')) {
      const previewUrl = URL.createObjectURL(file);
      setLocalPreviews((prev) => ({ ...prev, [docType]: previewUrl }));
    }

    setUploadingType(docType);
    try {
      const formData = new FormData();
      formData.append('documentType', docType);
      formData.append('file', file);

      const uploaded = await apiFetch<CandidateDocument>(
        `/api/onboarding/${encodeURIComponent(token)}/documents`,
        { method: 'POST', body: formData }
      );
      setDocsByType((prev) => ({ ...prev, [docType]: uploaded }));
      setSubmitSuccess(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingType(null);
    }
  };

  const allThreeUploaded = ONBOARDING_DOCUMENT_TYPES.every((d) => Boolean(docsByType[d.type]));

  const handleFinalSubmit = async () => {
    setError(null);
    setSubmittingFinal(true);
    try {
      await apiFetch(`/api/onboarding/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
      });
      setSubmitSuccess(true);
      await loadOnboarding();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmittingFinal(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F8F9FB] text-slate-600">
        {lang === 'ar' ? 'جاري التحقق من الرابط الشخصي الآمن...' : 'Verifying secure personal link...'}
      </div>
    );
  }

  if (!appInfo) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F8F9FB] px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#0B162C]">
            {lang === 'ar' ? 'تعذر فتح صفحة استكمال الإجراءات' : 'Onboarding Link Unavailable'}
          </h1>
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-5 py-2.5 text-sm font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
          >
            {lang === 'ar' ? 'العودة للرئيسية' : 'Return Home'}
          </button>
        </div>
      </div>
    );
  }

  const statusDef = getStatusDefinition(appInfo.status);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FB] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Congratulations & Approved Position Summary */}
        <section className="bg-[#0B162C] text-white rounded-lg border border-[#C8A253]/40 p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <p className="text-xs font-semibold text-[#E5C98B] mb-2">
                {lang === 'ar' ? 'صفحة استكمال إجراءات التوظيف الآمنة' : 'Secure Onboarding Document Portal'}
              </p>
              <h1
                className={`text-2xl sm:text-3xl font-bold text-white ${
                  lang === 'ar' ? 'font-display-ar' : 'font-display-en'
                }`}
              >
                {copy.onboardingCongrats}
              </h1>
            </div>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-md bg-white/10 text-[#E5C98B] border border-[#C8A253]/40">
              {lang === 'ar' ? statusDef.labelAr : statusDef.labelEn}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/15 text-sm">
            <div>
              <span className="text-xs text-slate-400 block mb-0.5">{copy.fullNameLabel}</span>
              <span className="font-semibold text-white">{appInfo.candidateName}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-0.5">
                {lang === 'ar' ? 'الوظيفة المقبول فيها' : 'Approved Position'}
              </span>
              <span className="font-semibold text-white">
                {lang === 'ar'
                  ? `${appInfo.jobTitleAr} (${appInfo.jobTitleEn})`
                  : `${appInfo.jobTitleEn} (${appInfo.jobTitleAr})`}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-0.5">
                {lang === 'ar' ? 'الراتب الشهري' : 'Monthly Salary'}
              </span>
              <span className="font-semibold text-[#E5C98B] font-mono-data">
                {appInfo.salarySar.toLocaleString('en-US')} SAR
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-0.5">
                {lang === 'ar' ? 'رقم الطلب' : 'Application ID'}
              </span>
              <span className="font-semibold text-white font-mono-data">{appInfo.applicationNumber}</span>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">{copy.onboardingInstructions}</p>
        </section>

        {error && (
          <div role="alert" className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-md text-sm">
            {error}
          </div>
        )}

        {submitSuccess && (
          <div
            role="status"
            className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md text-sm flex items-center gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'تم إرسال المستندات بنجاح وإشعار إدارة التوظيف. تم تحديث حالة الطلب إلى «المستندات مرفوعة».'
                : 'Documents submitted successfully. Recruitment management has been notified and your status is updated.'}
            </span>
          </div>
        )}

        {/* 3 Required Documents */}
        <div className="space-y-4">
          {ONBOARDING_DOCUMENT_TYPES.map((item, idx) => {
            const existing = docsByType[item.type];
            const isUploading = uploadingType === item.type;
            const isApproved = existing?.review_status === 'approved';
            const needsRevision = existing?.review_status === 'revision_needed';
            const previewImage =
              localPreviews[item.type] ||
              (existing?.mime_type?.startsWith('image/') ? existing.signedUrl : null);

            return (
              <div
                key={item.type}
                className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono-data text-[#A88336] mb-1">
                      0{idx + 1}.
                    </div>
                    <h2 className="text-lg font-bold text-[#0B162C]">
                      {lang === 'ar' ? item.labelAr : item.labelEn}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      {lang === 'ar' ? item.descriptionAr : item.descriptionEn}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isApproved ? (
                      <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-md">
                        {copy.docVerifiedStatus}
                      </span>
                    ) : needsRevision ? (
                      <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-md">
                        {copy.docRevisionStatus}
                      </span>
                    ) : existing ? (
                      <span className="text-xs font-semibold text-[#0B162C] bg-slate-100 border border-slate-200 px-3 py-1 rounded-md">
                        {copy.docUploadedStatus}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1 rounded-md">
                        {copy.docMissingStatus}
                      </span>
                    )}
                  </div>
                </div>

                {existing?.reviewer_comment && (
                  <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-md">
                    {lang === 'ar' ? 'ملاحظة المراجع:' : 'Reviewer Note:'} {existing.reviewer_comment}
                  </div>
                )}

                {/* Preview & File Input */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-2">
                  <div className="md:col-span-7">
                    {!isApproved && (
                      <label className="block">
                        <span className="sr-only">{lang === 'ar' ? item.labelAr : item.labelEn}</span>
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            disabled={isUploading}
                            onChange={(e) => handleFileUpload(item.type, e.target.files?.[0] || null)}
                            className="block w-full text-sm text-slate-600 file:me-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0B162C] file:text-white hover:file:bg-[#112240] cursor-pointer"
                          />
                        </div>
                        <p className="text-xs text-slate-500 mt-1.5">
                          JPG, JPEG, PNG, PDF · {lang === 'ar' ? 'الحد الأقصى 10 ميجابايت' : 'Max 10 MB'}
                          {existing ? ` · ${lang === 'ar' ? 'يمكنك الاستبدال قبل الاعتماد' : 'Replaceable before approval'}` : ''}
                        </p>
                      </label>
                    )}
                    {isUploading && (
                      <div className="flex items-center gap-2 text-xs text-[#0B162C] mt-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>{lang === 'ar' ? 'جاري التحقق والرفع الآمن...' : 'Validating and encrypting upload...'}</span>
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-5">
                    {existing ? (
                      <div className="border border-slate-200 rounded-md p-3 bg-[#F8F9FB] flex items-center gap-3">
                        {previewImage ? (
                          <img
                            src={previewImage}
                            alt={existing.original_name}
                            className="w-16 h-16 object-cover rounded border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded border border-slate-200 bg-white flex items-center justify-center shrink-0">
                            <FileText className="w-7 h-7 text-[#0B162C]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#0B162C] truncate">
                            {existing.original_name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono-data">
                            {Math.max(1, Math.round(existing.file_size / 1024))} KB
                          </div>
                          <a
                            href={existing.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#A88336] hover:text-[#0B162C] mt-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'معاينة آمنة' : 'Secure Preview'}</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="border border-dashed border-slate-300 rounded-md p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                        <Upload className="w-4 h-4 text-slate-400" />
                        <span>{lang === 'ar' ? 'معاينة الملف ستظهر هنا' : 'File preview appears here'}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Final Submit Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 text-xs text-slate-600 max-w-xl">
            <ShieldCheck className="w-4 h-4 text-[#A88336] shrink-0 mt-0.5" />
            <span>
              {lang === 'ar'
                ? 'جميع الملفات تحفظ في تخزين خاص مشفر وتفتح فقط عبر روابط مؤقتة خاصة بمسؤولي المراجعة.'
                : 'All files are stored in private non-public storage and accessed strictly via expiring signed links.'}
            </span>
          </div>

          <button
            type="button"
            disabled={!allThreeUploaded || submittingFinal}
            onClick={handleFinalSubmit}
            className="px-6 py-3 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] disabled:opacity-45 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submittingFinal
              ? lang === 'ar'
                ? 'جاري الإرسال...'
                : 'Submitting...'
              : copy.onboardingSubmitAllBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
