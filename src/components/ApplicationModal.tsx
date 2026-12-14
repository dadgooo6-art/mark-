import React, { useState } from 'react';
import { CheckCircle2, FileText, X } from 'lucide-react';
import type { Language } from '../shared/lifecycle';
import { isValidEmail, isValidPassword, isValidPhone, validateCvFileMeta } from '../shared/validation';
import type { AuthUser, JobPosition } from '../types';
import { t } from '../i18n/translations';
import { apiFetch, setAuthToken } from '../lib/api';

interface ApplicationModalProps {
  lang: Language;
  jobs: JobPosition[];
  initialJobId?: number;
  currentUser: AuthUser | null;
  onClose: () => void;
  onSubmitted: (user: AuthUser, applicationNumber: string) => void;
  onGoToCandidatePortal: () => void;
}

export const ApplicationModal: React.FC<ApplicationModalProps> = ({
  lang,
  jobs,
  initialJobId,
  currentUser,
  onClose,
  onSubmitted,
  onGoToCandidatePortal,
}) => {
  const copy = t(lang);
  const isCandidateLoggedIn = currentUser?.roleType === 'candidate';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('Egypt');
  const [city, setCity] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [qualification, setQualification] = useState('');
  const [yearsExperience, setYearsExperience] = useState('2');
  const [jobPositionId, setJobPositionId] = useState<string>(
    String(initialJobId || jobs[0]?.id || '')
  );
  const [experienceSummary, setExperienceSummary] = useState('');
  const [skills, setSkills] = useState('');
  const [password, setPassword] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [privacyConsent, setPrivacyConsent] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNumber, setSubmittedNumber] = useState<string | null>(null);

  const handleCvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setCvFile(null);
      return;
    }
    const check = validateCvFileMeta(file.name, file.type || 'application/octet-stream', file.size);
    if (!check.ok) {
      setError(lang === 'ar' ? check.reasonAr : check.reasonEn);
      e.target.value = '';
      setCvFile(null);
      return;
    }
    setError(null);
    setCvFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!jobPositionId) {
      setError(lang === 'ar' ? 'يرجى اختيار الوظيفة المطلوبة.' : 'Please select a position.');
      return;
    }
    if (!privacyConsent) {
      setError(
        lang === 'ar'
          ? 'يجب الموافقة على سياسة الخصوصية ومعالجة البيانات.'
          : 'You must agree to the privacy policy.'
      );
      return;
    }

    if (!isCandidateLoggedIn) {
      if (fullName.trim().length < 3) {
        setError(lang === 'ar' ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.');
        return;
      }
      if (!isValidEmail(email)) {
        setError(lang === 'ar' ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email.');
        return;
      }
      if (!isValidPhone(phone)) {
        setError(
          lang === 'ar'
            ? 'يرجى إدخال رقم هاتف صحيح مع رمز الدولة.'
            : 'Please enter a valid phone number with country code.'
        );
        return;
      }
      if (!country.trim() || !city.trim() || !dateOfBirth || !qualification.trim()) {
        setError(
          lang === 'ar'
            ? 'يرجى استكمال الدولة والمدينة وتاريخ الميلاد والمؤهل الدراسي.'
            : 'Please fill country, city, date of birth, and academic qualification.'
        );
        return;
      }
      if (!isValidPassword(password)) {
        setError(
          lang === 'ar'
            ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
            : 'Password must be at least 8 characters.'
        );
        return;
      }
      if (!cvFile) {
        setError(
          lang === 'ar' ? 'يرجى إرفاق ملف السيرة الذاتية.' : 'Please upload your CV file.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('jobPositionId', jobPositionId);
      formData.append('experienceSummary', experienceSummary.trim());
      formData.append('skills', skills.trim());
      formData.append('privacyConsent', String(privacyConsent));
      if (cvFile) formData.append('cv', cvFile);

      if (isCandidateLoggedIn && currentUser) {
        const res = await apiFetch<{ applicationNumber: string }>('/api/candidate/apply', {
          method: 'POST',
          body: formData,
        });
        setSubmittedNumber(res.applicationNumber);
        onSubmitted(currentUser, res.applicationNumber);
      } else {
        formData.append('fullName', fullName.trim());
        formData.append('email', email.trim());
        formData.append('phone', phone.trim());
        formData.append('country', country.trim());
        formData.append('city', city.trim());
        formData.append('dateOfBirth', dateOfBirth);
        formData.append('qualification', qualification.trim());
        formData.append('yearsExperience', yearsExperience);
        formData.append('password', password);

        const res = await apiFetch<{
          token: string;
          applicationNumber: string;
          user: AuthUser;
        }>('/api/candidates/register-and-apply', {
          method: 'POST',
          body: formData,
        });
        setAuthToken(res.token);
        setSubmittedNumber(res.applicationNumber);
        onSubmitted(res.user, res.applicationNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-heading"
      className="fixed inset-0 z-50 bg-[#0B162C]/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-lg border border-slate-200 max-w-3xl w-full max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="apply-modal-heading" className="text-xl font-bold text-[#0B162C]">
              {copy.applyModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="p-2 text-slate-500 hover:text-[#0B162C] rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedNumber ? (
          <div className="p-8 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-2xl font-bold text-[#0B162C]">{copy.applicationSuccessTitle}</h3>
            <div className="inline-block bg-[#F8F9FB] border border-[#C8A253]/50 rounded-md px-6 py-4">
              <div className="text-xs text-slate-500 mb-1">{copy.applicationSuccessNumber}</div>
              <div className="text-2xl font-bold text-[#0B162C] font-mono-data">
                {submittedNumber}
              </div>
            </div>
            <p className="text-sm text-slate-600 max-w-md mx-auto">{copy.applicationSuccessDesc}</p>
            <div className="pt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onGoToCandidatePortal}
                className="px-6 py-2.5 text-sm font-semibold bg-[#0B162C] text-white rounded-md hover:bg-[#112240] cursor-pointer"
              >
                {copy.goToTrackerBtn}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium bg-slate-100 text-slate-700 rounded-md hover:bg-slate-200 cursor-pointer"
              >
                {copy.closeBtn}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="apply-job" className="block text-sm font-semibold text-[#0B162C] mb-1.5">
                {copy.desiredJobLabel} *
              </label>
              <select
                id="apply-job"
                value={jobPositionId}
                onChange={(e) => setJobPositionId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
              >
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {lang === 'ar'
                      ? `${job.title_ar} (${job.title_en}) — ${job.salary_sar.toLocaleString('en-US')} ريال/شهر`
                      : `${job.title_en} (${job.title_ar}) — ${job.salary_sar.toLocaleString('en-US')} SAR/mo`}
                  </option>
                ))}
              </select>
            </div>

            {!isCandidateLoggedIn && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="apply-fullname" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.fullNameLabel} *
                  </label>
                  <input
                    id="apply-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-email" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.emailLabel} *
                  </label>
                  <input
                    id="apply-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    dir="ltr"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-phone" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.phoneLabel} *
                  </label>
                  <input
                    id="apply-phone"
                    type="tel"
                    required
                    placeholder="+201001234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    dir="ltr"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-dob" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.dobLabel} *
                  </label>
                  <input
                    id="apply-dob"
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-country" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.countryLabel} *
                  </label>
                  <input
                    id="apply-country"
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-city" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.cityLabel} *
                  </label>
                  <input
                    id="apply-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-qual" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.qualificationLabel} *
                  </label>
                  <input
                    id="apply-qual"
                    type="text"
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
                <div>
                  <label htmlFor="apply-exp-years" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.experienceYearsLabel} *
                  </label>
                  <input
                    id="apply-exp-years"
                    type="number"
                    min={0}
                    max={50}
                    required
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="apply-exp-summary" className="block text-sm font-medium text-slate-700 mb-1">
                  {copy.experienceSummaryLabel}
                </label>
                <textarea
                  id="apply-exp-summary"
                  rows={3}
                  value={experienceSummary}
                  onChange={(e) => setExperienceSummary(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                />
              </div>
              <div>
                <label htmlFor="apply-skills" className="block text-sm font-medium text-slate-700 mb-1">
                  {copy.skillsInputLabel}
                </label>
                <input
                  id="apply-skills"
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                />
              </div>
              <div>
                <label htmlFor="apply-cv" className="block text-sm font-medium text-slate-700 mb-1">
                  {copy.cvUploadLabel} {!isCandidateLoggedIn ? '*' : ''}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="apply-cv"
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    required={!isCandidateLoggedIn}
                    onChange={handleCvChange}
                    className="block w-full text-sm text-slate-600 file:me-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0B162C] file:text-white hover:file:bg-[#112240]"
                  />
                </div>
                {cvFile && (
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-emerald-700">
                    <FileText className="w-3.5 h-3.5" />
                    <span>
                      {cvFile.name} ({Math.round(cvFile.size / 1024)} KB)
                    </span>
                  </div>
                )}
              </div>

              {!isCandidateLoggedIn && (
                <div>
                  <label htmlFor="apply-password" className="block text-sm font-medium text-slate-700 mb-1">
                    {copy.passwordLabel} *
                  </label>
                  <input
                    id="apply-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#C8A253]"
                  />
                </div>
              )}

              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0B162C] focus:ring-[#C8A253]"
                />
                <span>{copy.privacyCheckboxLabel}</span>
              </label>
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm text-slate-600 hover:text-[#0B162C] cursor-pointer"
              >
                {copy.closeBtn}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] disabled:opacity-50 rounded-md cursor-pointer"
              >
                {submitting ? copy.submittingText : copy.submitApplicationBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
