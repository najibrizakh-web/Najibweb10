import React, { useEffect, useState } from 'react';
import { ThemeMode } from '../types';

interface SettingsPageProps {
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onOpenPrivacy: () => void;
  onOpenAbout: () => void;
}

const RATING_STORAGE_KEY = 'naaji_user_app_rating';

const SettingsPage: React.FC<SettingsPageProps> = ({
  themeMode,
  onThemeChange,
  onOpenPrivacy,
  onOpenAbout,
}) => {
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const [rating, setRating] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(RATING_STORAGE_KEY));
      return saved >= 1 && saved <= 5 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const handleShare = async () => {
    const shareUrl = window.location.origin;
    const shareData = {
      title: 'Najib Razzak Software Marketplace',
      text: 'Discover curated AI, Security, Gaming, Earning, and Iconic apps with video tutorials.',
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        setShareMessage('Thanks for sharing!');
        return;
      }
    } catch {
      // User cancelled share sheet or browser denied; fall back to clipboard copy
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareMessage('App link copied to clipboard.');
    } catch {
      setShareMessage(shareUrl);
    }
  };

  const handleSelectRating = (stars: number) => {
    setRating(stars);
    setRatingSubmitted(true);
    try {
      localStorage.setItem(RATING_STORAGE_KEY, String(stars));
    } catch {
      // Ignore storage quota errors
    }
  };

  const themeHelperText =
    themeMode === 'auto'
      ? "Auto follows your phone's setting."
      : themeMode === 'light'
      ? 'Light mode is active across the app.'
      : 'Dark liquid-glass mode is active.';

  return (
    <section className="w-full max-w-2xl animate-entry pb-8">
      <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white mb-6">
        Settings
      </h1>

      <div className="flex flex-col gap-4">
        {/* App Identity Card matching Screenshot 2 */}
        <div className="liquid-glass rounded-[1.75rem] p-5 flex items-center gap-4">
          <div className="shrink-0 size-16 rounded-2xl bg-gradient-to-br from-[#0055ff] to-[#00c8ff] shadow-lg shadow-blue-500/30 flex items-center justify-center ring-1 ring-white/25">
            <span className="font-serif font-bold text-3xl text-white select-none">N</span>
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white truncate">
              Najib Razzak
            </h2>
            <p className="text-sm font-medium text-slate-600 dark:text-white/50 tabular-nums">
              Version 2.6.0
            </p>
          </div>
        </div>

        {/* Appearance Card with Light / Dark / Auto segmented control */}
        <div className="liquid-glass rounded-[1.75rem] p-5">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-3.5">
            Appearance
          </h3>

          <div
            role="radiogroup"
            aria-label="Theme appearance"
            className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-900/10 dark:border-white/10"
          >
            {(
              [
                { id: 'dark', label: 'Dark' },
                { id: 'light', label: 'Light' },
                { id: 'auto', label: 'Auto' },
              ] as const
            ).map((option) => {
              const active = themeMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onThemeChange(option.id)}
                  className={`h-11 rounded-xl text-sm font-extrabold transition-all duration-200 whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-[#0055ff] to-[#00b8ff] text-white shadow-md shadow-blue-500/30'
                      : 'text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs sm:text-[13px] font-medium text-slate-600 dark:text-white/50 mt-3">
            {themeHelperText}
          </p>
        </div>

        {/* Action List Card matching Screenshot 2 */}
        <div className="liquid-glass rounded-[1.75rem] overflow-hidden divide-y divide-slate-900/10 dark:divide-white/10">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="w-full min-h-[60px] px-5 py-3.5 flex items-center gap-4 text-left hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[24px] text-sky-600 dark:text-ios-cyan shrink-0">
              ios_share
            </span>
            <div className="flex-1 min-w-0">
              <span className="block text-[15px] font-bold text-slate-900 dark:text-white truncate">
                Share the app
              </span>
              {shareMessage && (
                <span className="block text-xs font-semibold text-sky-600 dark:text-ios-cyan mt-0.5 truncate">
                  {shareMessage}
                </span>
              )}
            </div>
            <span className="material-symbols-outlined text-slate-400 dark:text-white/35 shrink-0">
              chevron_right
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRatingSubmitted(false);
              setIsRateModalOpen(true);
            }}
            className="w-full min-h-[60px] px-5 py-3.5 flex items-center gap-4 text-left hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[24px] text-sky-600 dark:text-ios-cyan shrink-0">
              star
            </span>
            <div className="flex-1 min-w-0">
              <span className="block text-[15px] font-bold text-slate-900 dark:text-white truncate">
                Rate this app
              </span>
              {rating > 0 && (
                <span className="block text-xs font-medium text-slate-500 dark:text-white/45 mt-0.5 tabular-nums">
                  Your rating: {rating} / 5
                </span>
              )}
            </div>
            <span className="material-symbols-outlined text-slate-400 dark:text-white/35 shrink-0">
              chevron_right
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenPrivacy}
            className="w-full min-h-[60px] px-5 py-3.5 flex items-center gap-4 text-left hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[24px] text-sky-600 dark:text-ios-cyan shrink-0">
              policy
            </span>
            <span className="flex-1 min-w-0 text-[15px] font-bold text-slate-900 dark:text-white truncate">
              Privacy policy
            </span>
            <span className="material-symbols-outlined text-slate-400 dark:text-white/35 shrink-0">
              chevron_right
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            className="w-full min-h-[60px] px-5 py-3.5 flex items-center gap-4 text-left hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[24px] text-sky-600 dark:text-ios-cyan shrink-0">
              info
            </span>
            <span className="flex-1 min-w-0 text-[15px] font-bold text-slate-900 dark:text-white truncate">
              About us
            </span>
            <span className="material-symbols-outlined text-slate-400 dark:text-white/35 shrink-0">
              chevron_right
            </span>
          </button>
        </div>
      </div>

      {/* Inline Rating Dialog */}
      {isRateModalOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md"
          onClick={() => setIsRateModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Rate Najib Razzak Software Marketplace"
            className="w-full max-w-sm liquid-glass rounded-3xl p-6 text-center bg-white/95 dark:bg-[#06122c]/95 border border-slate-200 dark:border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black text-slate-900 dark:text-white mb-1">
              Enjoying the app?
            </h3>
            <p className="text-sm text-slate-600 dark:text-white/55 mb-5">
              Tap a star below to rate your experience.
            </p>

            <div className="flex items-center justify-center gap-2 mb-5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleSelectRating(star)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  className="size-11 rounded-xl flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                >
                  <span
                    className={`material-symbols-outlined text-3xl ${
                      star <= rating
                        ? 'text-amber-400'
                        : 'text-slate-300 dark:text-white/25'
                    }`}
                    style={
                      star <= rating
                        ? { fontVariationSettings: "'FILL' 1, 'wght' 600" }
                        : undefined
                    }
                  >
                    star
                  </span>
                </button>
              ))}
            </div>

            {ratingSubmitted && (
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-4 tabular-nums">
                Thank you for rating us {rating}/5!
              </p>
            )}

            <button
              type="button"
              onClick={() => setIsRateModalOpen(false)}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#0055ff] to-[#00b8ff] text-white text-sm font-extrabold shadow-md hover:brightness-110 active:scale-95 transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default SettingsPage;
