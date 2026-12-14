import React, { useState } from 'react';
import { Globe, Menu, X } from 'lucide-react';
import type { Language } from '../shared/lifecycle';
import { t } from '../i18n/translations';

interface NavbarProps {
  lang: Language;
  onToggleLang: () => void;
  currentPath: string;
  onNavigate: (path: string, sectionId?: string) => void;
  onOpenApply: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onToggleLang,
  currentPath,
  onNavigate,
  onOpenApply,
}) => {
  const copy = t(lang);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSectionLink = (path: string, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(path, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B162C]/95 backdrop-blur-md border-b border-[#C8A253]/25 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSectionLink('/')}
          className={`text-base sm:text-lg font-semibold tracking-tight text-white hover:text-[#E5C98B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            lang === 'ar' ? 'font-display-ar text-xl' : 'font-display-en'
          }`}
        >
          {copy.brandTitle}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-200">
          <button
            type="button"
            onClick={() => handleSectionLink('/', 'jobs-section')}
            className="hover:text-[#E5C98B] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            {copy.navJobs}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/', 'benefits-section')}
            className="hover:text-[#E5C98B] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            {copy.navBenefits}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/', 'steps-section')}
            className="hover:text-[#E5C98B] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            {copy.navSteps}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/candidate')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer ${
              currentPath === '/candidate' ? 'text-[#E5C98B] underline underline-offset-8' : 'hover:text-[#E5C98B]'
            }`}
          >
            {copy.navCandidate}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/admin')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer ${
              currentPath.startsWith('/admin') ? 'text-[#E5C98B] underline underline-offset-8' : 'hover:text-[#E5C98B]'
            }`}
          >
            {copy.navAdmin}
          </button>
        </nav>

        {/* Zone 3: Language Switch & Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white border border-white/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#C8A253]" />
            <span>{copy.langSwitch}</span>
          </button>

          <button
            type="button"
            onClick={onOpenApply}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold bg-[#C8A253] text-[#0B162C] hover:bg-[#E5C98B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.navApplyCta}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-md text-slate-200 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0B162C] border-t border-white/10 px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleSectionLink('/', 'jobs-section')}
            className="block w-full text-start px-3 py-2.5 text-sm text-slate-100 hover:bg-white/5 rounded-md"
          >
            {copy.navJobs}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/', 'benefits-section')}
            className="block w-full text-start px-3 py-2.5 text-sm text-slate-100 hover:bg-white/5 rounded-md"
          >
            {copy.navBenefits}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/', 'steps-section')}
            className="block w-full text-start px-3 py-2.5 text-sm text-slate-100 hover:bg-white/5 rounded-md"
          >
            {copy.navSteps}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/candidate')}
            className="block w-full text-start px-3 py-2.5 text-sm text-slate-100 hover:bg-white/5 rounded-md"
          >
            {copy.navCandidate}
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('/admin')}
            className="block w-full text-start px-3 py-2.5 text-sm text-slate-100 hover:bg-white/5 rounded-md"
          >
            {copy.navAdmin}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenApply();
            }}
            className="w-full mt-2 px-4 py-2.5 text-sm font-semibold bg-[#C8A253] text-[#0B162C] rounded-md"
          >
            {copy.navApplyCta}
          </button>
        </div>
      )}
    </header>
  );
};
