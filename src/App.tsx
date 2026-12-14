import React, { useCallback, useEffect, useState } from 'react';
import type { Language } from './shared/lifecycle';
import type { AuthUser, JobPosition } from './types';
import { apiFetch } from './lib/api';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { ApplicationModal } from './components/ApplicationModal';
import { CandidatePortal } from './components/CandidatePortal';
import { OnboardingPage } from './components/OnboardingPage';
import { AdminPortal } from './components/AdminPortal';

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [jobs, setJobs] = useState<JobPosition[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [portalInfo, setPortalInfo] = useState<Record<string, unknown>>({});
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyInitialJobId, setApplyInitialJobId] = useState<number | undefined>(undefined);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const res = await apiFetch<{ jobs: JobPosition[] }>('/api/jobs');
      setJobs(res.jobs);
    } catch {
      // handled gracefully
    } finally {
      setJobsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
    apiFetch<Record<string, unknown>>('/api/public/portal-info')
      .then(setPortalInfo)
      .catch(() => {});
    apiFetch<{ user: AuthUser | null }>('/api/auth/me')
      .then((res) => setCurrentUser(res.user))
      .catch(() => {});
  }, [loadJobs]);

  const navigate = useCallback((path: string, sectionId?: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
    }
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const openApplyModal = (job?: JobPosition) => {
    setApplyInitialJobId(job?.id);
    setApplyModalOpen(true);
  };

  const onboardingMatch = currentPath.match(/^\/onboarding\/([^/]+)$/);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#0B162C]">
      <Navbar
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        currentPath={currentPath}
        onNavigate={navigate}
        onOpenApply={() => openApplyModal()}
      />

      {onboardingMatch ? (
        <OnboardingPage
          lang={lang}
          token={decodeURIComponent(onboardingMatch[1])}
          onNavigate={(p) => navigate(p)}
        />
      ) : currentPath.startsWith('/admin') ? (
        <AdminPortal
          lang={lang}
          currentUser={currentUser}
          jobs={jobs}
          onUserChange={setCurrentUser}
          onJobsUpdated={loadJobs}
          onNavigate={(p) => navigate(p)}
        />
      ) : currentPath.startsWith('/candidate') ? (
        <CandidatePortal
          lang={lang}
          currentUser={currentUser}
          onUserChange={setCurrentUser}
          onNavigate={(p) => navigate(p)}
          onOpenApply={() => openApplyModal()}
        />
      ) : (
        <LandingPage
          lang={lang}
          jobs={jobs}
          jobsLoading={jobsLoading}
          portalInfo={portalInfo as Record<string, Record<string, string>>}
          onApplyForJob={(job) => openApplyModal(job)}
          onOpenGeneralApply={() => openApplyModal()}
          onNavigate={(p) => navigate(p)}
        />
      )}

      {applyModalOpen && (
        <ApplicationModal
          lang={lang}
          jobs={jobs}
          initialJobId={applyInitialJobId}
          currentUser={currentUser}
          onClose={() => setApplyModalOpen(false)}
          onSubmitted={(user) => {
            setCurrentUser(user);
          }}
          onGoToCandidatePortal={() => {
            setApplyModalOpen(false);
            navigate('/candidate');
          }}
        />
      )}
    </div>
  );
}
