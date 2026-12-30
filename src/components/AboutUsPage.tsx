import React from 'react';
import { Category } from '../types';

interface AboutUsPageProps {
  totalApps: number;
  onBack: () => void;
  onSelectCategory: (category: Category) => void;
}

const PILLARS = [
  {
    icon: 'verified',
    title: 'Curated Software',
    description:
      'Every app listing is organized with clear details including version, file size, ratings, and direct access links.',
  },
  {
    icon: 'play_circle',
    title: 'Video Tutorials',
    description:
      'Selected apps include embedded YouTube walkthroughs so you can learn how to install and use each tool with confidence.',
  },
  {
    icon: 'bolt',
    title: 'Fast & Lightweight',
    description:
      'Built as an installable Progressive Web App with offline caching, saved bookmarks, and Light, Dark, or Auto themes.',
  },
];

const QUICK_CATEGORIES: Category[] = ['AI', 'Security', 'Gaming', 'Earning', 'Iconic'];

const AboutUsPage: React.FC<AboutUsPageProps> = ({
  totalApps,
  onBack,
  onSelectCategory,
}) => {
  return (
    <article className="w-full max-w-3xl animate-entry pb-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 mb-6 text-sm font-bold text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white transition-colors group"
      >
        <span className="material-symbols-outlined text-lg group-hover:-translate-x-0.5 transition-transform">
          arrow_back
        </span>
        Back to Settings
      </button>

      {/* Hero Identity Card */}
      <div className="liquid-glass rounded-[1.75rem] p-6 sm:p-8 mb-5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <div className="shrink-0 size-20 rounded-2xl bg-gradient-to-br from-[#0055ff] to-[#00c8ff] shadow-lg shadow-blue-500/30 flex items-center justify-center ring-1 ring-white/25">
          <span className="font-serif font-bold text-4xl text-white select-none">N</span>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mb-1.5">
            About Najib Razzak
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-white/70">
            A modern software marketplace curating{' '}
            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
              {totalApps}+
            </span>{' '}
            helpful mobile tools across AI, Security, Gaming, Earning, and Iconic design utilities.
          </p>
        </div>
      </div>

      {/* Mission & Pillars */}
      <div className="liquid-glass rounded-[1.75rem] p-6 sm:p-8 mb-5">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mb-2">
          Our Mission
        </h2>
        <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-white/70 mb-6">
          Our goal is to make discovering reliable, useful apps simple and fast—especially on
          mobile. Instead of digging through cluttered stores, you can browse focused categories,
          watch step-by-step video guides, and bookmark your favorite tools in one clean place.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-2xl p-4 bg-slate-900/5 dark:bg-white/5 border border-slate-900/10 dark:border-white/10"
            >
              <span className="material-symbols-outlined text-2xl text-sky-600 dark:text-ios-cyan mb-2 block">
                {pillar.icon}
              </span>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                {pillar.title}
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-white/60">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Explore Categories & Contact */}
      <div className="liquid-glass rounded-[1.75rem] p-6 sm:p-8 flex flex-col gap-5">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mb-3">
            Explore Categories
          </h2>
          <div className="flex flex-wrap gap-2">
            {QUICK_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-slate-900/5 dark:bg-white/5 border border-slate-900/10 dark:border-white/15 text-slate-800 dark:text-white hover:bg-sky-500/15 dark:hover:bg-ios-cyan/15 hover:border-sky-500/40 dark:hover:border-ios-cyan/40 transition-colors"
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Contact & Support
            </h2>
            <p className="text-xs text-slate-600 dark:text-white/55">
              Reach out for app suggestions, feedback, or inquiries.
            </p>
          </div>
          <a
            href="mailto:najibrazakh113@gmail.com"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0055ff] to-[#00b8ff] text-white text-xs font-extrabold shadow-md shadow-blue-500/20 hover:brightness-110 active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-base">mail</span>
            najibrazakh113@gmail.com
          </a>
        </div>
      </div>
    </article>
  );
};

export default AboutUsPage;
