import React from 'react';
import { AppItem } from '../types';
import AppCard from './AppCard';

interface SavedPageProps {
  savedApps: AppItem[];
  onGetApp: (app: AppItem) => void;
  onToggleSave: (appId: string) => void;
  onBrowseCategories: () => void;
}

const SavedPage: React.FC<SavedPageProps> = ({
  savedApps,
  onGetApp,
  onToggleSave,
  onBrowseCategories,
}) => {
  return (
    <section className="w-full animate-entry pb-6">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
          Saved
        </h1>
        <p className="text-sm font-medium text-slate-600 dark:text-white/50 tabular-nums">
          {savedApps.length === 0
            ? 'Bookmark your favorite apps for quick access'
            : `${savedApps.length} saved ${savedApps.length === 1 ? 'app' : 'apps'} on this device`}
        </p>
      </div>

      {savedApps.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-6">
          {savedApps.map((app, index) => (
            <AppCard
              key={app.id}
              app={app}
              index={index}
              onGet={onGetApp}
              isSaved
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      ) : (
        <div className="liquid-glass rounded-3xl px-6 py-16 flex flex-col items-center text-center gap-4">
          <div className="size-16 rounded-2xl bg-sky-500/10 dark:bg-ios-cyan/10 border border-sky-500/20 dark:border-ios-cyan/25 flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl text-sky-600 dark:text-ios-cyan">
              bookmark
            </span>
          </div>
          <div className="max-w-sm">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mb-1">
              No saved apps yet
            </h2>
            <p className="text-sm text-slate-600 dark:text-white/55">
              Tap the bookmark icon on any app card or detail page to keep it here for later.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseCategories}
            className="mt-1 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#0055ff] to-[#00b8ff] text-white text-xs font-extrabold tracking-wide shadow-lg shadow-blue-500/25 hover:brightness-110 active:scale-95 transition-all"
          >
            Browse Categories
          </button>
        </div>
      )}
    </section>
  );
};

export default SavedPage;
