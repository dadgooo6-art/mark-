import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Plane,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { getRoleLabel, hasPermission, type Language } from '../shared/lifecycle';
import type { AuthUser, EmailNotificationRow, JobPosition } from '../types';
import { apiFetch, setAuthToken } from '../lib/api';
import { AdminApplicationsPanel } from './admin/AdminApplicationsPanel';
import { AdminVisasPanel } from './admin/AdminVisasPanel';
import {
  AdminJobsPanel,
  AdminSettingsAndAuditPanel,
  AdminUsersPanel,
} from './admin/AdminJobsAndSettingsPanel';

interface AdminPortalProps {
  lang: Language;
  currentUser: AuthUser | null;
  jobs: JobPosition[];
  onUserChange: (user: AuthUser | null) => void;
  onJobsUpdated: () => void;
  onNavigate: (path: string) => void;
}

type AdminTab = 'overview' | 'applications' | 'visas' | 'jobs' | 'users' | 'settings';

export const AdminPortal: React.FC<AdminPortalProps> = ({
  lang,
  currentUser,
  jobs,
  onUserChange,
  onJobsUpdated,
  onNavigate,
}) => {
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupName, setSetupName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<{
    metrics: {
      totalApplicants: number;
      newApplications: number;
      underReview: number;
      approved: number;
      rejected: number;
      awaitingDocuments: number;
      completedFiles: number;
    };
    byJob: Array<{
      id: number;
      title_ar: string;
      title_en: string;
      salary_sar: number;
      application_count: number;
    }>;
    recentEmails: EmailNotificationRow[];
  } | null>(null);

  const isAdmin = currentUser?.roleType === 'admin' && Boolean(currentUser.adminRole);

  useEffect(() => {
    if (!isAdmin) {
      apiFetch<{ adminSetupRequired: boolean }>('/api/auth/admin/status')
        .then((res) => setSetupRequired(res.adminSetupRequired))
        .catch(() => setSetupRequired(false));
    }
  }, [isAdmin]);

  const loadDashboard = async () => {
    const res = await apiFetch<typeof dashboard>('/api/admin/dashboard');
    setDashboard(res);
  };

  useEffect(() => {
    if (isAdmin) {
      loadDashboard();
    }
  }, [isAdmin]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/admin/bootstrap', {
        method: 'POST',
        body: JSON.stringify({ fullName: setupName, email, password }),
      });
      setAuthToken(res.token);
      onUserChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, portal: 'admin' }),
      });
      setAuthToken(res.token);
      onUserChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
    onUserChange(null);
  };

  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FB] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-8">
          <p className="text-xs font-semibold text-[#A88336] mb-2">
            {lang === 'ar' ? 'الإدارة المحمية بالصلاحيات' : 'Role-Protected Administration'}
          </p>
          <h1
            className={`text-2xl font-bold text-[#0B162C] mb-2 ${
              lang === 'ar' ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {setupRequired
              ? lang === 'ar'
                ? 'إعداد حساب المدير العام الأول (Super Admin)'
                : 'Initial Super Admin Setup'
              : lang === 'ar'
                ? 'تسجيل دخول لوحة التحكم'
                : 'Admin Control Panel Sign In'}
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            {setupRequired
              ? lang === 'ar'
                ? 'لم يتم تعيين حساب مدير للنظام بعد. أنشئ حساب المدير العام الآن لإغلاق الإعداد الأولي وتفعيل البوابة.'
                : 'No administrator account has been claimed yet. Create the primary Super Admin account to lock initial setup.'
              : lang === 'ar'
                ? 'سجّل الدخول بحساب مسؤول التوظيف المصرح له.'
                : 'Sign in with an authorized recruitment administration account.'}
          </p>

          {authError && (
            <div role="alert" className="mb-4 p-3 text-sm bg-red-50 border border-red-200 text-red-800 rounded-md">
              {authError}
            </div>
          )}

          {setupRequired ? (
            <form onSubmit={handleBootstrap} className="space-y-4">
              <div>
                <label htmlFor="setup-name" className="block text-sm font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <input
                  id="setup-name"
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="setup-email" className="block text-sm font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني الإداري' : 'Admin Email'}
                </label>
                <input
                  id="setup-email"
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="setup-pass" className="block text-sm font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 chars)'}
                </label>
                <input
                  id="setup-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] rounded-md cursor-pointer"
              >
                {authLoading ? '...' : lang === 'ar' ? 'اعتماد حساب المدير العام' : 'Claim Super Admin Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-sm font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="admin-pass" className="block text-sm font-medium text-slate-700 mb-1">
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] rounded-md cursor-pointer"
              >
                {authLoading ? '...' : lang === 'ar' ? 'دخول لوحة الإدارة' : 'Sign In to Admin'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const role = currentUser!.adminRole!;
  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }> = [
    {
      id: 'overview',
      label: lang === 'ar' ? 'نظرة عامة والإحصائيات' : 'Overview & KPIs',
      icon: <LayoutDashboard className="w-4 h-4" />,
      visible: true,
    },
    {
      id: 'applications',
      label: lang === 'ar' ? 'إدارة الطلبات والمستندات' : 'Applications & Docs',
      icon: <FileCheck2 className="w-4 h-4" />,
      visible: hasPermission(role, 'view_applications'),
    },
    {
      id: 'visas',
      label: lang === 'ar' ? 'التأشيرات والاستقدام' : 'Visa & Mobilization',
      icon: <Plane className="w-4 h-4" />,
      visible: hasPermission(role, 'manage_visas'),
    },
    {
      id: 'jobs',
      label: lang === 'ar' ? 'الوظائف والرواتب' : 'Jobs & Salaries',
      icon: <Briefcase className="w-4 h-4" />,
      visible: hasPermission(role, 'manage_jobs'),
    },
    {
      id: 'users',
      label: lang === 'ar' ? 'مسؤولو التوظيف' : 'Admin Users',
      icon: <Users className="w-4 h-4" />,
      visible: hasPermission(role, 'manage_admin_users'),
    },
    {
      id: 'settings',
      label: lang === 'ar' ? 'البريد والتدقيق والنسخ' : 'SMTP, Audit & Backup',
      icon: <Settings className="w-4 h-4" />,
      visible: hasPermission(role, 'view_audit_logs') || hasPermission(role, 'manage_settings'),
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F9FB] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0B162C] text-white border-b lg:border-b-0 lg:border-e border-[#C8A253]/25 shrink-0 p-4 flex flex-col justify-between">
        <div>
          <div className="pb-4 mb-4 border-b border-white/10">
            <div className="text-xs text-[#E5C98B] flex items-center gap-1.5 mb-1">
              <Shield className="w-3.5 h-3.5" />
              <span>{getRoleLabel(role, lang)}</span>
            </div>
            <div className="font-bold text-sm truncate">{currentUser?.fullName}</div>
            <div className="text-xs text-slate-400 truncate font-mono-data">{currentUser?.email}</div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navItems
              .filter((item) => item.visible)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-[#C8A253] text-[#0B162C] font-semibold'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 hidden lg:flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-white/10 rounded-md cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
        {activeTab === 'overview' && dashboard && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-[#0B162C]">
              {lang === 'ar' ? 'مؤشرات التوظيف المباشرة' : 'Live Recruitment Metrics'}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                {
                  label: lang === 'ar' ? 'إجمالي المتقدمين' : 'Total Applicants',
                  value: dashboard.metrics.totalApplicants,
                },
                {
                  label: lang === 'ar' ? 'الطلبات الجديدة' : 'New Applications',
                  value: dashboard.metrics.newApplications,
                },
                {
                  label: lang === 'ar' ? 'قيد المراجعة' : 'Under Review',
                  value: dashboard.metrics.underReview,
                },
                {
                  label: lang === 'ar' ? 'المقبولون' : 'Approved',
                  value: dashboard.metrics.approved,
                },
                {
                  label: lang === 'ar' ? 'المرفوضون' : 'Rejected',
                  value: dashboard.metrics.rejected,
                },
                {
                  label: lang === 'ar' ? 'بانتظار المستندات' : 'Awaiting Documents',
                  value: dashboard.metrics.awaitingDocuments,
                },
                {
                  label: lang === 'ar' ? 'الملفات المكتملة' : 'Completed Files',
                  value: dashboard.metrics.completedFiles,
                },
              ].map((stat, idx) => (
                <div key={idx} className="bg-white border border-slate-200 rounded-lg p-5">
                  <div className="text-xs text-slate-500 mb-1">{stat.label}</div>
                  <div className="text-2xl font-bold text-[#0B162C] font-mono-data tabular-nums">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <h3 className="text-base font-bold text-[#0B162C] mb-4">
                  {lang === 'ar' ? 'الطلبات حسب الوظيفة' : 'Applications by Position'}
                </h3>
                <div className="divide-y divide-slate-100">
                  {dashboard.byJob.map((j) => (
                    <div key={j.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <span className="font-semibold text-[#0B162C]">
                          {lang === 'ar' ? j.title_ar : j.title_en}
                        </span>
                        <span className="text-xs text-slate-500 ms-2 font-mono-data">
                          ({j.salary_sar.toLocaleString('en-US')} SAR)
                        </span>
                      </div>
                      <span className="font-mono-data font-bold text-[#0B162C]">
                        {j.application_count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <h3 className="text-base font-bold text-[#0B162C] mb-4">
                  {lang === 'ar' ? 'آخر إشعارات البريد الإلكتروني' : 'Recent Email Notifications'}
                </h3>
                {dashboard.recentEmails.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {lang === 'ar' ? 'لم تُرسل إشعارات بريدية بعد.' : 'No email notifications logged yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {dashboard.recentEmails.map((em) => (
                      <div key={em.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0B162C] truncate">{em.recipient_email}</div>
                          <div className="text-slate-500 font-mono-data">
                            {em.application_number} · {em.sent_at || em.created_at}
                          </div>
                        </div>
                        <span
                          className={`font-mono-data font-semibold shrink-0 ${
                            em.status === 'sent' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {em.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'applications' && (
          <AdminApplicationsPanel
            lang={lang}
            adminRole={role}
            jobs={jobs}
            onDataChanged={loadDashboard}
            onOpenOnboarding={(p) => onNavigate(p)}
          />
        )}

        {activeTab === 'visas' && <AdminVisasPanel lang={lang} onDataChanged={loadDashboard} />}

        {activeTab === 'jobs' && <AdminJobsPanel lang={lang} onJobsUpdated={onJobsUpdated} />}

        {activeTab === 'users' && <AdminUsersPanel lang={lang} />}

        {activeTab === 'settings' && (
          <AdminSettingsAndAuditPanel
            lang={lang}
            canManageSettings={hasPermission(role, 'manage_settings')}
            canBackup={hasPermission(role, 'download_db_backup')}
          />
        )}
      </main>
    </div>
  );
};
