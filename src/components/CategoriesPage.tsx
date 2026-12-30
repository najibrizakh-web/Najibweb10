import React, { useMemo, useState } from 'react';
import { AppItem, Category } from '../types';

interface CategoriesPageProps {
  apps: AppItem[];
  onSelectCategory: (category: Category) => void;
  onSearchSubmit: (query: string) => void;
}

interface CategoryCardMeta {
  id: Category;
  label: string;
  initial: string;
  surfaceClass: string;
  borderClass: string;
  initialColorClass: string;
}

const CATEGORY_CARDS: CategoryCardMeta[] = [
  {
    id: 'All',
    label: 'All Apps',
    initial: 'A',
    surfaceClass: 'from-[#dbeafe] to-[#bfdbfe] dark:from-[#0b3366]/90 dark:to-[#081c3a]/90',
    borderClass: 'border-sky-300/60 dark:border-sky-400/20 hover:border-sky-500/70 dark:hover:border-sky-300/45',
    initialColorClass: 'text-sky-700/15 dark:text-sky-300/20',
  },
  {
    id: 'AI',
    label: 'AI',
    initial: 'A',
    surfaceClass: 'from-[#cffafe] to-[#a5f3fc] dark:from-[#0d3b66]/90 dark:to-[#072140]/90',
    borderClass: 'border-cyan-300/60 dark:border-cyan-400/20 hover:border-cyan-500/70 dark:hover:border-cyan-300/45',
    initialColorClass: 'text-cyan-800/15 dark:text-cyan-300/20',
  },
  {
    id: 'Security',
    label: 'Security',
    initial: 'S',
    surfaceClass: 'from-[#ccfbf1] to-[#99f6e4] dark:from-[#16404a]/90 dark:to-[#0a222b]/90',
    borderClass: 'border-teal-300/60 dark:border-teal-400/20 hover:border-teal-500/70 dark:hover:border-teal-300/45',
    initialColorClass: 'text-teal-800/15 dark:text-teal-300/20',
  },
  {
    id: 'Gaming',
    label: 'Gaming',
    initial: 'G',
    surfaceClass: 'from-[#ede9fe] to-[#ddd6fe] dark:from-[#3b2152]/90 dark:to-[#1f1030]/90',
    borderClass: 'border-violet-300/60 dark:border-violet-400/20 hover:border-violet-500/70 dark:hover:border-violet-300/45',
    initialColorClass: 'text-violet-800/15 dark:text-violet-300/20',
  },
  {
    id: 'Earning',
    label: 'Earning',
    initial: 'E',
    surfaceClass: 'from-[#fef3c7] to-[#fde68a] dark:from-[#4d3324]/90 dark:to-[#291a12]/90',
    borderClass: 'border-amber-300/60 dark:border-amber-400/20 hover:border-amber-500/70 dark:hover:border-amber-300/45',
    initialColorClass: 'text-amber-800/15 dark:text-amber-200/20',
  },
  {
    id: 'Iconic',
    label: 'Iconic',
    initial: 'I',
    surfaceClass: 'from-[#fce7f3] to-[#fbcfe8] dark:from-[#4b2342]/90 dark:to-[#271124]/90',
    borderClass: 'border-pink-300/60 dark:border-pink-400/20 hover:border-pink-500/70 dark:hover:border-pink-300/45',
    initialColorClass: 'text-pink-800/15 dark:text-pink-300/20',
  },
];

const CategoriesPage: React.FC<CategoriesPageProps> = ({
  apps,
  onSelectCategory,
  onSearchSubmit,
}) => {
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<Category, number> = {
      All: apps.length,
      AI: 0,
      Security: 0,
      Gaming: 0,
      Earning: 0,
      Iconic: 0,
    };
    for (const app of apps) {
      if (app.category in map && app.category !== 'All') {
        map[app.category] += 1;
      }
    }
    return map;
  }, [apps]);

  const visibleCards = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return CATEGORY_CARDS;
    return CATEGORY_CARDS.filter(
      (card) =>
        card.label.toLowerCase().includes(trimmed) ||
        card.id.toLowerCase().includes(trimmed)
    );
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (visibleCards.length === 1) {
      onSelectCategory(visibleCards[0].id);
      return;
    }
    onSearchSubmit(trimmed);
  };

  return (
    <section className="w-full animate-entry pb-6">
      {/* Header Row matching reference layout */}
      <div className="flex items-center gap-3 sm:gap-5 mb-2.5">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          Categories
        </h1>

        <form
          onSubmit={handleSubmit}
          className="flex-1 max-w-[420px] ml-auto liquid-glass rounded-2xl p-1.5 flex items-center gap-2 border border-slate-300/60 dark:border-white/12 focus-within:border-sky-500/70 dark:focus-within:border-ios-cyan/60 transition-colors"
        >
          <button
            type="submit"
            aria-label="Search categories or apps"
            className="shrink-0 size-10 rounded-xl bg-gradient-to-br from-[#0055ff] to-[#00b8ff] text-white flex items-center justify-center shadow-md shadow-blue-500/25 hover:brightness-110 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">search</span>
          </button>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-white/40 outline-none pr-2"
          />
        </form>
      </div>

      <p className="text-sm font-medium text-slate-600 dark:text-white/50 mb-6">
        Pick what you want to explore
      </p>

      {/* 2-column mobile grid matching reference, 3-column on wider desktop */}
      {visibleCards.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
          {visibleCards.map((card) => {
            const count = counts[card.id] ?? 0;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectCategory(card.id)}
                className={`group relative h-[132px] sm:h-[156px] rounded-[1.5rem] p-4 sm:p-5 text-left overflow-hidden border bg-gradient-to-br ${card.surfaceClass} ${card.borderClass} backdrop-blur-2xl shadow-lg shadow-slate-900/5 dark:shadow-black/30 flex flex-col justify-end transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ios-cyan`}
              >
                {/* Soft top glass sheen */}
                <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 dark:from-white/10 to-transparent pointer-events-none" />

                {/* Oversized stylized letter mark matching screenshot */}
                <span
                  aria-hidden="true"
                  className={`absolute -right-1 top-1/2 -translate-y-1/2 text-[98px] sm:text-[118px] font-black leading-none select-none pointer-events-none transition-transform duration-300 group-hover:scale-105 ${card.initialColorClass}`}
                >
                  {card.initial}
                </span>

                {/* Category Label & Live Count */}
                <div className="relative z-10 flex flex-col gap-0.5">
                  <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                    {card.label}
                  </span>
                  <span className="text-xs sm:text-[13px] font-semibold text-slate-700/80 dark:text-white/70 tabular-nums">
                    {count} {count === 1 ? 'app' : 'apps'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="liquid-glass rounded-3xl p-10 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-4xl text-slate-400 dark:text-white/30">
            search_off
          </span>
          <p className="text-sm font-bold text-slate-700 dark:text-white/70">
            No category matches "{query.trim()}"
          </p>
          <button
            type="button"
            onClick={() => onSearchSubmit(query.trim())}
            className="mt-1 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0055ff] to-[#00b8ff] text-white text-xs font-extrabold tracking-wide shadow-md hover:brightness-110 active:scale-95 transition-all"
          >
            Search apps for "{query.trim()}"
          </button>
        </div>
      )}
    </section>
  );
};

export default CategoriesPage;
