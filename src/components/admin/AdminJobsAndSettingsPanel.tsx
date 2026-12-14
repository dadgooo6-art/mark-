import React, { useEffect, useState } from 'react';
import { Download, Plus, Save, Send, Trash2, UserPlus } from 'lucide-react';
import { getRoleLabel, type AdminRole, type Language } from '../../shared/lifecycle';
import type { AuditLogRow, JobPosition } from '../../types';
import { apiFetch } from '../../lib/api';

interface AdminUsersSectionProps {
  lang: Language;
}

export const AdminUsersPanel: React.FC<AdminUsersSectionProps> = ({ lang }) => {
  const [users, setUsers] = useState<
    Array<{
      id: number;
      user_id: number;
      role: AdminRole;
      department: string;
      email: string;
      full_name: string;
      is_active: number;
    }>
  >([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('recruitment_manager');
  const [department, setDepartment] = useState('Human Resources');
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<{ users: typeof users }>('/api/admin/users');
    setUsers(res.users);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, role, department }),
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setMsg(lang === 'ar' ? 'تم إنشاء حساب المسؤول بنجاح.' : 'Admin user created.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error creating user');
    }
  };

  const handleToggleActive = async (userId: number, currentActive: number) => {
    await apiFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !currentActive }),
    });
    await load();
  };

  const handleChangeRole = async (userId: number, nextRole: AdminRole) => {
    await apiFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0B162C]">
          {lang === 'ar' ? 'إضافة مسؤول توظيف جديد' : 'Add Recruitment Admin User'}
        </h3>
        {msg && <div className="p-3 text-xs bg-slate-50 border border-slate-200 rounded">{msg}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
          <input
            type="text"
            required
            placeholder={lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-md"
          />
          <input
            type="email"
            required
            dir="ltr"
            placeholder="email@domain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-md"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-md"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            className="px-3 py-2 border border-slate-300 rounded-md bg-white"
          >
            <option value="super_admin">Super Admin</option>
            <option value="recruitment_manager">Recruitment Manager</option>
            <option value="document_reviewer">Document Reviewer</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إضافة' : 'Create'}</span>
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm text-start border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الاسم' : 'Name'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'البريد' : 'Email'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الصلاحية' : 'Role'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.user_id}>
                <td className="py-3 px-4 font-semibold">{u.full_name}</td>
                <td className="py-3 px-4 font-mono-data text-xs">{u.email}</td>
                <td className="py-3 px-4">
                  <select
                    value={u.role}
                    onChange={(e) => handleChangeRole(u.user_id, e.target.value as AdminRole)}
                    className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                  >
                    <option value="super_admin">{getRoleLabel('super_admin', lang)}</option>
                    <option value="recruitment_manager">{getRoleLabel('recruitment_manager', lang)}</option>
                    <option value="document_reviewer">{getRoleLabel('document_reviewer', lang)}</option>
                  </select>
                </td>
                <td className="py-3 px-4 text-xs">
                  {u.is_active ? (lang === 'ar' ? 'نشط' : 'Active') : lang === 'ar' ? 'موقوف' : 'Disabled'}
                </td>
                <td className="py-3 px-4 text-end">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(u.user_id, u.is_active)}
                    className="px-3 py-1 text-xs border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    {u.is_active ? (lang === 'ar' ? 'تعطيل' : 'Disable') : lang === 'ar' ? 'تفعيل' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface AdminJobsPanelProps {
  lang: Language;
  onJobsUpdated: () => void;
}

export const AdminJobsPanel: React.FC<AdminJobsPanelProps> = ({ lang, onJobsUpdated }) => {
  const [jobs, setJobs] = useState<JobPosition[]>([]);
  const [editing, setEditing] = useState<Partial<JobPosition> | null>(null);

  const load = async () => {
    const res = await apiFetch<{ jobs: JobPosition[] }>('/api/admin/jobs');
    setJobs(res.jobs);
  };

  useEffect(() => {
    load();
  }, []);

  const handleNew = () => {
    setEditing({
      title_ar: '',
      title_en: '',
      salary_sar: 5000,
      experience_years: 2,
      description_ar: '',
      description_en: '',
      responsibilities_ar: '',
      responsibilities_en: '',
      qualifications_ar: '',
      qualifications_en: '',
      skills_ar: '',
      skills_en: '',
      conditions_ar: '',
      conditions_en: '',
      is_active: 1,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.id) {
      await apiFetch(`/api/admin/jobs/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(editing),
      });
    } else {
      await apiFetch('/api/admin/jobs', {
        method: 'POST',
        body: JSON.stringify(editing),
      });
    }
    setEditing(null);
    await load();
    onJobsUpdated();
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/admin/jobs/${id}`, { method: 'DELETE' });
    await load();
    onJobsUpdated();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-base font-bold text-[#0B162C]">
          {lang === 'ar' ? 'إدارة الوظائف والرواتب' : 'Jobs & Compensation Management'}
        </h3>
        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إضافة وظيفة جديدة' : 'Add Position'}</span>
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المسمى بالعربية' : 'Title (Arabic)'} *</label>
              <input
                type="text"
                required
                value={editing.title_ar || ''}
                onChange={(e) => setEditing({ ...editing, title_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المسمى بالإنجليزية' : 'Title (English)'} *</label>
              <input
                type="text"
                required
                dir="ltr"
                value={editing.title_en || ''}
                onChange={(e) => setEditing({ ...editing, title_en: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الراتب الشهري (ريال)' : 'Salary (SAR)'} *</label>
              <input
                type="number"
                required
                min={1000}
                value={editing.salary_sar || 0}
                onChange={(e) => setEditing({ ...editing, salary_sar: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono-data"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'سنوات الخبرة' : 'Experience Years'}</label>
              <input
                type="number"
                min={0}
                value={editing.experience_years || 0}
                onChange={(e) => setEditing({ ...editing, experience_years: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono-data"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الوصف (عربي)' : 'Description (AR)'}</label>
              <textarea
                rows={2}
                value={editing.description_ar || ''}
                onChange={(e) => setEditing({ ...editing, description_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الوصف (إنجليزي)' : 'Description (EN)'}</label>
              <textarea
                rows={2}
                dir="ltr"
                value={editing.description_en || ''}
                onChange={(e) => setEditing({ ...editing, description_en: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المهام (عربي)' : 'Duties (AR)'}</label>
              <textarea
                rows={2}
                value={editing.responsibilities_ar || ''}
                onChange={(e) => setEditing({ ...editing, responsibilities_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المهام (إنجليزي)' : 'Duties (EN)'}</label>
              <textarea
                rows={2}
                dir="ltr"
                value={editing.responsibilities_en || ''}
                onChange={(e) => setEditing({ ...editing, responsibilities_en: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المؤهلات والمهارات (عربي)' : 'Qualifications (AR)'}</label>
              <textarea
                rows={2}
                value={editing.qualifications_ar || ''}
                onChange={(e) => setEditing({ ...editing, qualifications_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الشروط (عربي)' : 'Conditions (AR)'}</label>
              <textarea
                rows={2}
                value={editing.conditions_ar || ''}
                onChange={(e) => setEditing({ ...editing, conditions_ar: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={Boolean(editing.is_active)}
                onChange={(e) => setEditing({ ...editing, is_active: e.target.checked ? 1 : 0 })}
              />
              <span>{lang === 'ar' ? 'وظيفة نشطة ومتاحة للتقديم' : 'Active & Open for Applications'}</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs text-slate-600 cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'حفظ الوظيفة' : 'Save Position'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm text-start border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المسمى الوظيفي' : 'Title'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الراتب الشهري' : 'Salary'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الخبرة' : 'Exp'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إدارة' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="py-3 px-4">
                  <div className="font-semibold text-[#0B162C]">{j.title_ar}</div>
                  <div className="text-xs text-slate-500">{j.title_en}</div>
                </td>
                <td className="py-3 px-4 font-mono-data font-semibold">
                  {j.salary_sar.toLocaleString('en-US')} SAR
                </td>
                <td className="py-3 px-4 tabular-nums">{j.experience_years}+</td>
                <td className="py-3 px-4 text-xs">
                  {j.is_active ? (lang === 'ar' ? 'نشطة' : 'Active') : lang === 'ar' ? 'مؤرشفة' : 'Archived'}
                </td>
                <td className="py-3 px-4 text-end space-x-2 space-x-reverse">
                  <button
                    type="button"
                    onClick={() => setEditing(j)}
                    className="px-3 py-1 text-xs bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                  >
                    {lang === 'ar' ? 'تعديل' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(j.id)}
                    aria-label={`Delete ${j.title_en}`}
                    className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer align-middle"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminSettingsAndAuditPanel: React.FC<{
  lang: Language;
  canManageSettings: boolean;
  canBackup: boolean;
}> = ({ lang, canManageSettings, canBackup }) => {
  const [smtp, setSmtp] = useState({
    host: '',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    from: '',
    hasPassword: false,
    source: 'none',
  });
  const [smtpStatusMsg, setSmtpStatusMsg] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);

  useEffect(() => {
    if (canManageSettings) {
      apiFetch<{ smtp: typeof smtp }>('/api/admin/settings').then((res) =>
        setSmtp({ ...res.smtp, pass: '' })
      );
    }
    apiFetch<{ logs: AuditLogRow[] }>('/api/admin/audit-logs').then((res) => setAuditLogs(res.logs));
  }, [canManageSettings]);

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmtpStatusMsg(null);
    await apiFetch('/api/admin/settings/smtp', {
      method: 'PUT',
      body: JSON.stringify(smtp),
    });
    setSmtpStatusMsg(lang === 'ar' ? 'تم حفظ إعدادات SMTP وتشفير كلمة المرور بنجاح.' : 'SMTP configuration saved securely.');
  };

  const handleTestSmtp = async () => {
    setSmtpStatusMsg(lang === 'ar' ? 'جاري فحص الاتصال...' : 'Testing SMTP connection...');
    const res = await apiFetch<{ ok: boolean; message: string }>('/api/admin/settings/test-smtp', {
      method: 'POST',
    });
    setSmtpStatusMsg(res.message);
  };

  const handleDownloadBackup = async () => {
    const res = await fetch('/api/admin/backup', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `durrat_recruitment_backup_${new Date().toISOString().slice(0, 10)}.db`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {canManageSettings && (
        <form onSubmit={handleSaveSmtp} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0B162C]">
              {lang === 'ar' ? 'إعدادات خادم البريد الإلكتروني (SMTP)' : 'SMTP Email Delivery Configuration'}
            </h3>
            <span className="text-xs text-slate-500 font-mono-data">
              Source: {smtp.source} {smtp.hasPassword ? '· Password saved' : ''}
            </span>
          </div>

          {smtpStatusMsg && (
            <div className="p-3 text-xs bg-slate-50 border border-slate-200 rounded">{smtpStatusMsg}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <input
              type="text"
              dir="ltr"
              placeholder="SMTP Host (e.g. smtp.gmail.com)"
              value={smtp.host}
              onChange={(e) => setSmtp({ ...smtp, host: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-md"
            />
            <input
              type="number"
              dir="ltr"
              placeholder="Port (587)"
              value={smtp.port}
              onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) })}
              className="px-3 py-2 border border-slate-300 rounded-md font-mono-data"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="SMTP Username"
              value={smtp.user}
              onChange={(e) => setSmtp({ ...smtp, user: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-md"
            />
            <input
              type="password"
              dir="ltr"
              placeholder={smtp.hasPassword ? '•••••••• (Leave blank to keep)' : 'SMTP Password / App Key'}
              value={smtp.pass}
              onChange={(e) => setSmtp({ ...smtp, pass: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-md"
            />
            <input
              type="email"
              dir="ltr"
              placeholder="From Email (careers@domain.com)"
              value={smtp.from}
              onChange={(e) => setSmtp({ ...smtp, from: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-md"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={smtp.secure}
                onChange={(e) => setSmtp({ ...smtp, secure: e.target.checked })}
              />
              <span>TLS/SSL (Port 465)</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'حفظ إعدادات البريد' : 'Save SMTP Settings'}</span>
            </button>
            <button
              type="button"
              onClick={handleTestSmtp}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-[#0B162C] rounded-md cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'اختبار الاتصال' : 'Test SMTP Connection'}</span>
            </button>
          </div>
        </form>
      )}

      {canBackup && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#0B162C]">
              {lang === 'ar' ? 'النسخ الاحتياطي لقاعدة البيانات' : 'Database Backup'}
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              {lang === 'ar'
                ? 'تنزيل نسخة احتياطية كاملة وآمنة من قاعدة البيانات SQLite.'
                : 'Download a consistent binary snapshot of the production SQLite database.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#C8A253] text-[#0B162C] hover:bg-[#E5C98B] rounded-md cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تنزيل نسخة احتياطية (.db)' : 'Download Backup (.db)'}</span>
          </button>
        </div>
      )}

      {/* Audit Logs */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#0B162C]">
            {lang === 'ar' ? 'سجل التدقيق الأمني والإداري (Audit Log)' : 'Security & Administrative Audit Log'}
          </h3>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs text-start border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
              <tr>
                <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'الوقت' : 'Timestamp'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المسؤول' : 'Actor'}</th>
                <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'الكيان' : 'Entity'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-mono-data text-slate-500">{log.created_at}</td>
                  <td className="py-2.5 px-4">
                    {log.actor_email || 'system'} ({log.actor_role || '—'})
                  </td>
                  <td className="py-2.5 px-4 font-mono-data font-semibold text-[#0B162C]">{log.action}</td>
                  <td className="py-2.5 px-4 font-mono-data text-slate-600">
                    {log.entity_type} #{log.entity_id || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
