import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, FileText, LogOut, Plus, ShieldCheck } from 'lucide-react';
import {
  APPLICATION_LIFECYCLE,
  getStatusDefinition,
  VISA_STATUS_DEFINITIONS,
  type Language,
} from '../shared/lifecycle';
import type { AuthUser, CandidateApplicationItem } from '../types';
import { t } from '../i18n/translations';
import { apiFetch, setAuthToken } from '../lib/api';

interface CandidatePortalProps {
  lang: Language;
  currentUser: AuthUser | null;
  onUserChange: (user: AuthUser | null) => void;
  onNavigate: (path: string) => void;
  onOpenApply: () => void;
}

export const CandidatePortal: React.FC<CandidatePortalProps> = ({
  lang,
  currentUser,
  onUserChange,
  onNavigate,
  onOpenApply,
}) => {
  const copy = t(lang);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [candidateProfile, setCandidateProfile] = useState<Record<string, unknown> | null>(null);
  const [applications, setApplications] = useState<CandidateApplicationItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const isCandidate = currentUser?.roleType === 'candidate';

  const loadCandidateData = async () => {
    setDataLoading(true);
    setDataError(null);
    try {
      const res = await apiFetch<{
        candidate: Record<string, unknown>;
        applications: CandidateApplicationItem[];
      }>('/api/candidate/applications');
      setCandidateProfile(res.candidate);
      setApplications(res.applications);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load applications');
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (isCandidate) {
      loadCandidateData();
    }
  }, [isCandidate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password, portal: 'candidate' }),
      });
      setAuthToken(res.token);
      onUserChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
    onUserChange(null);
    setApplications([]);
  };

  const handleOpenOnboarding = async (appId: number) => {
    try {
      const res = await apiFetch<{ onboardingPath: string }>(
        `/api/candidate/applications/${appId}/onboarding-link`,
        { method: 'POST' }
      );
      onNavigate(res.onboardingPath);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not open onboarding page');
    }
  };

  if (!isCandidate) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FB] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-8">
          <p className="text-xs font-semibold text-[#A88336] mb-2">
            {lang === 'ar' ? 'بوابة المتقدمين' : 'Candidate Access'}
          </p>
          <h1
            className={`text-2xl font-bold text-[#0B162C] mb-2 ${
              lang === 'ar' ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {copy.candidatePortalTitle}
          </h1>
          <p className="text-sm text-slate-600 mb-6">{copy.candidateLoginSubtitle}</p>

          {authError && (
            <div role="alert" className="mb-4 p-3 text-sm bg-red-50 border border-red-200 text-red-800 rounded-md">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="cand-login-email" className="block text-sm font-medium text-slate-700 mb-1">
                {copy.emailLabel}
              </label>
              <input
                id="cand-login-email"
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
              />
            </div>
            <div>
              <label htmlFor="cand-login-pass" className="block text-sm font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <input
                id="cand-login-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] rounded-md cursor-pointer disabled:opacity-50"
            >
              {loading ? '...' : copy.signInBtn}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center text-sm text-slate-600">
            <p className="mb-3">
              {lang === 'ar' ? 'لم تتقدم لوظيفة بعد؟' : 'Haven’t submitted an application yet?'}
            </p>
            <button
              type="button"
              onClick={onOpenApply}
              className="text-sm font-semibold text-[#0B162C] hover:text-[#A88336] underline underline-offset-4 cursor-pointer"
            >
              {copy.navApplyCta}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FB] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 mb-1">
              {currentUser?.email}
              {candidateProfile?.phone ? ` · ${String(candidateProfile.phone)}` : ''}
            </p>
            <h1 className="text-2xl font-bold text-[#0B162C]">
              {lang === 'ar'
                ? `مرحباً، ${currentUser?.fullName}`
                : `Welcome, ${currentUser?.fullName}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenApply}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{copy.applyAnotherJobBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{copy.signOutBtn}</span>
            </button>
          </div>
        </div>

        {dataError && (
          <div role="alert" className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-md text-sm">
            {dataError}
          </div>
        )}

        {dataLoading ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500">
            {lang === 'ar' ? 'جاري تحميل الطلبات...' : 'Loading your applications...'}
          </div>
        ) : applications.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-4">
            <p className="text-slate-600">
              {lang === 'ar' ? 'لا توجد طلبات مسجلة حالياً.' : 'No applications found.'}
            </p>
            <button
              type="button"
              onClick={onOpenApply}
              className="px-5 py-2.5 text-sm font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
            >
              {copy.navApplyCta}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-[#0B162C]">{copy.myApplicationsTitle}</h2>

            {applications.map((app) => {
              const statusDef = getStatusDefinition(app.status);
              const needsOnboardingDocs = [
                'initially_approved',
                'awaiting_documents',
                'documents_revision_needed',
                'documents_uploaded',
                'documents_review',
              ].includes(app.status);

              return (
                <section
                  key={app.id}
                  className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                        <span className="font-mono-data font-semibold text-[#0B162C]">
                          {app.application_number}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{app.created_at.slice(0, 10)}</span>
                      </div>
                      <h3 className="text-xl font-bold text-[#0B162C]">
                        {lang === 'ar' ? `${app.title_ar} (${app.title_en})` : `${app.title_en} (${app.title_ar})`}
                      </h3>
                      <p className="text-sm text-[#A88336] font-mono-data mt-1">
                        {app.salary_sar.toLocaleString('en-US')} {copy.salaryPerMonth}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm font-bold text-[#0B162C] bg-slate-100 px-3.5 py-1.5 rounded-md">
                        {lang === 'ar' ? statusDef.labelAr : statusDef.labelEn}
                      </span>
                      {needsOnboardingDocs && (
                        <button
                          type="button"
                          onClick={() => handleOpenOnboarding(app.id)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#C8A253] text-[#0B162C] hover:bg-[#E5C98B] rounded-md cursor-pointer"
                        >
                          <span>{copy.completeDocsBtn}</span>
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 13-stage Lifecycle Progress */}
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 mb-3">
                      {lang === 'ar' ? 'مراحل الطلب (13 مرحلة)' : '13-Stage Recruitment Lifecycle'}
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                      {APPLICATION_LIFECYCLE.map((stage) => {
                        const isRejected = app.status === 'rejected' && stage.code === 'rejected';
                        const isCurrent = stage.code === app.status;
                        const isCompleted =
                          app.status !== 'rejected' &&
                          stage.code !== 'rejected' &&
                          stage.order < statusDef.order;

                        return (
                          <div
                            key={stage.code}
                            className={`p-2.5 rounded-md border text-xs ${
                              isRejected
                                ? 'bg-red-50 border-red-300 text-red-900 font-semibold'
                                : isCurrent
                                  ? 'bg-[#0B162C] border-[#0B162C] text-white font-semibold'
                                  : isCompleted
                                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                    : 'bg-slate-50 border-slate-200 text-slate-500'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="font-mono-data text-[11px]">{stage.order}</span>
                              {isCompleted && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                            </div>
                            <div className="leading-snug">
                              {lang === 'ar' ? stage.labelAr : stage.labelEn}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Visa Status Summary (if started) */}
                  {app.visa && (
                    <div className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-md space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <h4 className="text-sm font-bold text-[#0B162C] flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#A88336]" />
                          <span>{lang === 'ar' ? 'حالة إجراءات التأشيرة والاستقدام' : 'Visa & Mobilization Status'}</span>
                        </h4>
                        <span className="text-xs font-semibold text-[#0B162C]">
                          {VISA_STATUS_DEFINITIONS.find((v) => v.code === app.visa?.visa_status)?.[
                            lang === 'ar' ? 'labelAr' : 'labelEn'
                          ] || app.visa.visa_status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-6 gap-y-1">
                        {app.visa.process_start_date && (
                          <span>
                            {lang === 'ar' ? 'بدء الإجراءات:' : 'Started:'} {app.visa.process_start_date}
                          </span>
                        )}
                        {app.visa.visa_issue_date && (
                          <span>
                            {lang === 'ar' ? 'إصدار التأشيرة:' : 'Visa Issued:'} {app.visa.visa_issue_date}
                          </span>
                        )}
                        {app.visa.expected_travel_date && (
                          <span>
                            {lang === 'ar' ? 'السفر المتوقع:' : 'Expected Travel:'} {app.visa.expected_travel_date}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-emerald-800">
                        {lang === 'ar'
                          ? 'تتحمل المنشأة كافة رسوم التأشيرة والاستقدام وفق نظام العمل السعودي دون أي رسوم على المتقدم.'
                          : 'All statutory visa and mobilization fees are covered by the employer under Saudi Labor Law.'}
                      </p>
                    </div>
                  )}

                  {/* Uploaded Documents Summary */}
                  {app.documents.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 mb-2">
                        {lang === 'ar' ? 'المستندات المرفقة' : 'Submitted Documents'}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {app.documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-3 border border-slate-200 rounded-md flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[#0B162C] truncate">{doc.original_name}</div>
                              <div className="text-slate-500 mt-0.5">
                                {doc.document_type} · {doc.review_status}
                              </div>
                              {doc.reviewer_comment && (
                                <div className="text-amber-700 mt-1">{doc.reviewer_comment}</div>
                              )}
                            </div>
                            <a
                              href={doc.signedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 text-[#0B162C] hover:bg-slate-100 rounded-md shrink-0"
                              aria-label={`View ${doc.original_name}`}
                            >
                              <FileText className="w-4 h-4" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
