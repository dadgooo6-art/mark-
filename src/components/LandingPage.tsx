import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Language } from '../shared/lifecycle';
import type { JobPosition } from '../types';
import { t } from '../i18n/translations';

interface PortalInfo {
  portal_contact?: {
    email?: string;
    phone?: string;
    locationAr?: string;
    locationEn?: string;
  };
  saudi_labor_compliance?: {
    noteAr?: string;
    noteEn?: string;
  };
}

interface LandingPageProps {
  lang: Language;
  jobs: JobPosition[];
  jobsLoading?: boolean;
  portalInfo: PortalInfo;
  onApplyForJob: (job: JobPosition) => void;
  onOpenGeneralApply: () => void;
  onNavigate: (path: string) => void;
}

const HERO_IMG = '/src/assets/images/hero_luxury_resort_1797248796943.jpg';
const COURTYARD_IMG = '/src/assets/images/resort_spa_courtyard_1797248797570.jpg';
const CHEF_IMG = '/src/assets/images/culinary_chef_kitchen_1797248796928.jpg';
const SECURITY_IMG = '/src/assets/images/resort_security_concierge_1797248796877.jpg';

function pickJobImage(slug: string): string {
  if (slug.includes('chef') || slug.includes('culinary') || slug.includes('kitchen')) {
    return CHEF_IMG;
  }
  if (slug.includes('security')) {
    return SECURITY_IMG;
  }
  return COURTYARD_IMG;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  lang,
  jobs,
  jobsLoading = false,
  portalInfo,
  onApplyForJob,
  onOpenGeneralApply,
  onNavigate,
}) => {
  const copy = t(lang);
  const [selectedJob, setSelectedJob] = useState<JobPosition | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const scrollToJobs = () => {
    const el = document.getElementById('jobs-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#0B162C]">
      {/* 1. Luxury Hero Section */}
      <section className="relative bg-[#0B162C] text-white overflow-hidden">
        <div className="relative min-h-[540px] lg:min-h-[620px] flex items-center">
          <img
            src={HERO_IMG}
            alt={lang === 'ar' ? 'منتجع درة الرياض الفاخر' : 'Durrat Al Riyadh Luxury Resort'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B162C]/95 via-[#0B162C]/70 to-[#0B162C]/45"
          />

          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
            <div className="max-w-3xl">
              <p className="text-xs sm:text-sm font-medium text-[#E5C98B] tracking-wide mb-4">
                {copy.heroEyebrow}
              </p>
              <h1
                className={`text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.15] mb-6 ${
                  lang === 'ar' ? 'font-display-ar' : 'font-display-en'
                }`}
                style={{ textWrap: 'balance' }}
              >
                {copy.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl mb-9">
                {copy.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenGeneralApply}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#C8A253] text-[#0B162C] hover:bg-[#E5C98B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{copy.heroApplyNow}</span>
                  <DirArrow className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={scrollToJobs}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-white/10 text-white hover:bg-white/20 border border-white/25 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{copy.heroBrowseJobs}</span>
                </button>
              </div>

              <div className="mt-10 pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-300">
                <span>{copy.heroLocationLabel}</span>
                <span aria-hidden="true" className="text-[#C8A253]">
                  ·
                </span>
                <span>{copy.heroComplianceNote}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Career Overview Split */}
      <section className="py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#A88336] mb-3">
              {lang === 'ar' ? 'درة الرياض – إنتركونتيننتال' : 'Durrat Al Riyadh – InterContinental'}
            </p>
            <h2
              className={`text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B162C] mb-5 leading-snug ${
                lang === 'ar' ? 'font-display-ar' : 'font-display-en'
              }`}
            >
              {copy.introTitle}
            </h2>
            <p className="text-slate-600 text-base leading-relaxed mb-8">{copy.introBody}</p>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200">
              <div>
                <div className="text-2xl font-bold text-[#0B162C] tabular-nums font-mono-data">
                  {jobs.length}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {lang === 'ar' ? 'مسارات توظيف مفتوحة' : 'Open Career Tracks'}
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#0B162C] tabular-nums font-mono-data">
                  13
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {lang === 'ar' ? 'مرحلة متابعة شفافة' : 'Tracked Lifecycle Stages'}
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#0B162C] tabular-nums font-mono-data">
                  0 SAR
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {lang === 'ar' ? 'رسوم على المتقدم' : 'Applicant Fees'}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-72 lg:h-full min-h-[320px] rounded-lg overflow-hidden border border-slate-200 bg-[#112240]">
              <img
                src={COURTYARD_IMG}
                alt={lang === 'ar' ? 'ساحة منتجع درة الرياض' : 'Resort Sanctuary Courtyard'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Available Positions */}
      <section id="jobs-section" className="py-16 lg:py-24 bg-[#F8F9FB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <h2
                className={`text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B162C] mb-3 ${
                  lang === 'ar' ? 'font-display-ar' : 'font-display-en'
                }`}
              >
                {copy.jobsSectionTitle}
              </h2>
              <p className="text-slate-600 max-w-2xl text-base">{copy.jobsSectionDesc}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/candidate')}
              className="text-sm font-semibold text-[#0B162C] hover:text-[#A88336] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            >
              {copy.navCandidate}
            </button>
          </div>

          {jobsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden h-[420px] animate-pulse"
                >
                  <div className="h-48 bg-slate-200" />
                  <div className="p-6 space-y-4">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-6 bg-slate-200 rounded w-2/3" />
                    <div className="h-4 bg-slate-100 rounded w-full" />
                    <div className="h-4 bg-slate-100 rounded w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-slate-500">
              {copy.noJobsAvailable}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {jobs.map((job) => {
                const primaryTitle = lang === 'ar' ? job.title_ar : job.title_en;
                const secondaryTitle = lang === 'ar' ? job.title_en : job.title_ar;
                const description = lang === 'ar' ? job.description_ar : job.description_en;

                return (
                  <article
                    key={job.id}
                    className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between transition-colors hover:border-[#C8A253]"
                  >
                    <div>
                      <div className="h-48 bg-[#112240] overflow-hidden border-b border-slate-200">
                        <img
                          src={pickJobImage(job.slug)}
                          alt={`${primaryTitle} — ${secondaryTitle}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="p-6">
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                          <span>{secondaryTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {job.experience_years}+ {copy.yearsUnit}
                          </span>
                        </div>

                        <h3 className="text-xl font-bold text-[#0B162C] mb-3">{primaryTitle}</h3>

                        <div className="mb-4 pb-4 border-b border-slate-100 flex items-baseline gap-2">
                          <span className="text-2xl font-bold text-[#0B162C] font-mono-data tabular-nums">
                            {job.salary_sar.toLocaleString('en-US')}
                          </span>
                          <span className="text-xs font-medium text-[#A88336]">{copy.salaryPerMonth}</span>
                        </div>

                        <p className="text-sm text-slate-600 leading-relaxed line-clamp-3 mb-5">
                          {description}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-2 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onApplyForJob(job)}
                        className="flex-1 px-4 py-2.5 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {copy.applyJobBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedJob(job)}
                        className="px-4 py-2.5 text-sm font-medium text-[#0B162C] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {copy.viewDetailsBtn}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Benefits Section */}
      <section id="benefits-section" className="py-16 lg:py-24 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2
            className={`text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B162C] mb-12 ${
              lang === 'ar' ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {copy.benefitsTitle}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {copy.benefitsList.map((item) => (
              <div key={item.num} className="pt-5 border-t border-[#C8A253]/50">
                <div className="text-xs font-semibold text-[#A88336] font-mono-data mb-2">
                  {item.num}.
                </div>
                <h3 className="text-lg font-bold text-[#0B162C] mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Application Steps */}
      <section id="steps-section" className="py-16 lg:py-24 bg-[#0B162C] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2
            className={`text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-12 ${
              lang === 'ar' ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {copy.stepsTitle}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {copy.stepsList.map((step) => (
              <div key={step.num} className="border-t border-white/15 pt-6">
                <div className="text-sm font-semibold text-[#C8A253] font-mono-data mb-3">
                  {step.num}
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. FAQ Accordion */}
      <section className="py-16 lg:py-24 bg-[#F8F9FB]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2
            className={`text-2xl sm:text-3xl font-bold text-[#0B162C] mb-10 ${
              lang === 'ar' ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {copy.faqTitle}
          </h2>

          <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-lg overflow-hidden">
            {copy.faqItems.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-start hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="font-semibold text-[#0B162C] text-base">{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#A88336] shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{faq.a}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Footer */}
      <footer className="bg-[#060D1C] text-slate-300 border-t border-[#C8A253]/25 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-6 space-y-3">
            <h3 className="text-base font-bold text-white">{copy.footerDisclaimerTitle}</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-xl">
              {copy.footerDisclaimer}
            </p>
            <p className="text-xs text-[#E5C98B]">
              {lang === 'ar'
                ? portalInfo.saudi_labor_compliance?.noteAr
                : portalInfo.saudi_labor_compliance?.noteEn}
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <h4 className="font-semibold text-white mb-3">{copy.footerContactTitle}</h4>
            <div className="flex items-center gap-2 text-slate-400">
              <Mail className="w-4 h-4 text-[#C8A253] shrink-0" />
              <span className="font-mono-data text-xs">
                {portalInfo.portal_contact?.email || 'careers@durrat-recruitment.example'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-400">
              <Phone className="w-4 h-4 text-[#C8A253] shrink-0" />
              <span className="font-mono-data text-xs" dir="ltr">
                {portalInfo.portal_contact?.phone || '+966 11 000 0000'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-400">
              <MapPin className="w-4 h-4 text-[#C8A253] shrink-0" />
              <span className="text-xs">
                {lang === 'ar'
                  ? portalInfo.portal_contact?.locationAr
                  : portalInfo.portal_contact?.locationEn}
              </span>
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col items-start gap-3 text-sm">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex items-center gap-2 text-[#E5C98B] hover:text-white underline underline-offset-4 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{copy.footerPrivacyBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/candidate')}
              className="text-slate-300 hover:text-white cursor-pointer"
            >
              {copy.navCandidate}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="text-slate-300 hover:text-white cursor-pointer"
            >
              {copy.navAdmin}
            </button>
          </div>
        </div>
      </footer>

      {/* Job Details Modal */}
      {selectedJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-detail-title"
          className="fixed inset-0 z-50 bg-[#0B162C]/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-lg border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  {selectedJob.title_ar} / {selectedJob.title_en}
                </p>
                <h3 id="job-detail-title" className="text-2xl font-bold text-[#0B162C]">
                  {lang === 'ar' ? selectedJob.title_ar : selectedJob.title_en}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label={copy.closeBtn}
                className="p-2 text-slate-500 hover:text-[#0B162C] rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-5 space-y-5 text-sm">
              <div className="flex flex-wrap items-center gap-6 pb-4 border-b border-slate-100">
                <div>
                  <span className="text-xs text-slate-500 block">{copy.salaryPerMonth}</span>
                  <span className="text-xl font-bold text-[#0B162C] font-mono-data tabular-nums">
                    {selectedJob.salary_sar.toLocaleString('en-US')} SAR
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">{copy.yearsExpLabel}</span>
                  <span className="text-xl font-bold text-[#0B162C] tabular-nums">
                    {selectedJob.experience_years}+ {copy.yearsUnit}
                  </span>
                </div>
              </div>

              <p className="text-slate-700 leading-relaxed">
                {lang === 'ar' ? selectedJob.description_ar : selectedJob.description_en}
              </p>

              <div>
                <h4 className="font-bold text-[#0B162C] mb-2">{copy.dutiesTitle}</h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {(lang === 'ar' ? selectedJob.responsibilities_ar : selectedJob.responsibilities_en)
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-[#0B162C] mb-2">{copy.qualificationsTitle}</h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {(lang === 'ar' ? selectedJob.qualifications_ar : selectedJob.qualifications_en)
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-[#0B162C] mb-2">{copy.skillsTitle}</h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {(lang === 'ar' ? selectedJob.skills_ar : selectedJob.skills_en)
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-[#0B162C] mb-2">{copy.conditionsTitle}</h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {(lang === 'ar' ? selectedJob.conditions_ar : selectedJob.conditions_en)
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 text-sm text-slate-600 hover:text-[#0B162C] cursor-pointer"
              >
                {copy.closeBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedJob;
                  setSelectedJob(null);
                  onApplyForJob(target);
                }}
                className="px-6 py-2.5 text-sm font-semibold bg-[#0B162C] text-white hover:bg-[#112240] rounded-md cursor-pointer"
              >
                {copy.applyJobBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
          className="fixed inset-0 z-50 bg-[#0B162C]/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-lg border border-slate-200 max-w-lg w-full p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 id="privacy-modal-title" className="text-lg font-bold text-[#0B162C]">
                {copy.privacyTitle}
              </h3>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label={copy.closeBtn}
                className="p-1.5 text-slate-500 hover:text-[#0B162C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="py-5 text-sm text-slate-600 leading-relaxed">{copy.privacyBody}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="px-5 py-2 text-sm font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
              >
                {copy.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
