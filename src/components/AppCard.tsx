
import React from 'react';
import { AppItem } from '../types';

interface AppCardProps {
  app: AppItem;
  index: number;
  onGet: (app: AppItem) => void;
  isSaved?: boolean;
  onToggleSave?: (appId: string) => void;
}

const AppCard: React.FC<AppCardProps> = ({ app, index, onGet, isSaved = false, onToggleSave }) => {
  return (
    <div 
      style={{ animationDelay: `${index * 60}ms` }}
      className="liquid-glass animate-entry rounded-2xl md:rounded-[2rem] p-4 md:p-6 flex flex-col items-center text-center gap-4 md:gap-7 ios-transition border border-slate-900/10 dark:border-white/10 hover:border-sky-500/40 dark:hover:border-white/30 hover:translate-y-[-4px] group relative overflow-hidden h-full"
    >
      {/* Light Reflection */}
      <div className="absolute top-0 left-0 w-full h-[30%] bg-gradient-to-b from-white/30 dark:from-white/10 to-transparent pointer-events-none opacity-25"></div>

      {/* Subtle Bookmark Toggle */}
      {onToggleSave && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(app.id);
          }}
          aria-label={isSaved ? `Remove ${app.name} from saved` : `Save ${app.name}`}
          aria-pressed={isSaved}
          className={`absolute top-2.5 right-2.5 z-20 size-8 md:size-9 rounded-full flex items-center justify-center transition-all active:scale-90 ${
            isSaved
              ? 'bg-[#0055ff]/15 dark:bg-ios-cyan/20 text-[#0055ff] dark:text-ios-cyan border border-[#0055ff]/30 dark:border-ios-cyan/40'
              : 'bg-slate-900/5 dark:bg-white/5 text-slate-400 dark:text-white/35 hover:text-slate-800 dark:hover:text-white border border-transparent hover:border-slate-900/10 dark:hover:border-white/15'
          }`}
        >
          <span
            className="material-symbols-outlined text-[17px] md:text-[19px]"
            style={isSaved ? { fontVariationSettings: "'FILL' 1, 'wght' 600" } : undefined}
          >
            bookmark
          </span>
        </button>
      )}

      {/* RESTORED: Purely vertical stack for mobile 2-column support */}
      <div className="flex flex-col items-center gap-3 md:gap-6 relative z-10 w-full">
        {/* Icon */}
        <div className={`shrink-0 size-16 sm:size-20 md:size-32 rounded-xl md:rounded-[2rem] overflow-hidden bg-gradient-to-br ${app.gradient} flex items-center justify-center relative shadow-lg group-hover:shadow-ios-cyan/20 ios-transition ring-1 ring-white/20`}>
          {app.iconImage ? (
            <img
              src={app.iconImage}
              alt={app.name}
              className="w-full h-full object-cover group-hover:scale-110 ios-transition select-none"
            />
          ) : (
            <span className={`material-symbols-outlined text-3xl sm:text-4xl md:text-6xl ${app.iconColor} group-hover:scale-110 ios-transition drop-shadow-md select-none`}>
              {app.icon}
            </span>
          )}
          <div className="absolute inset-0 bg-gradient-to-tr from-black/30 via-transparent to-white/30 opacity-40 pointer-events-none"></div>
        </div>

        {/* Text Info */}
        <div className="flex flex-col items-center gap-1 md:gap-2 w-full">
          <h3 className="text-slate-900 dark:text-white font-black text-[11px] sm:text-sm md:text-xl leading-tight tracking-tight text-glow group-hover:text-[#0055ff] dark:group-hover:text-ios-cyan ios-transition line-clamp-1 w-full px-1">
            {app.name}
          </h3>
          <div className="inline-flex px-2 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/5 border border-slate-900/10 dark:border-white/10">
            <p className="text-slate-600 dark:text-white/40 text-[7px] md:text-[9px] font-black uppercase tracking-widest whitespace-nowrap">
              {app.category}
            </p>
          </div>
          <div className="hidden md:flex flex-col gap-0.5 mt-2 opacity-50 dark:opacity-20 group-hover:opacity-80 dark:group-hover:opacity-60 ios-transition items-center">
            <span className="text-slate-700 dark:text-white text-[9px] font-black uppercase tracking-[0.3em]">{app.downloads} SYNCED</span>
            <div className="h-0.5 w-8 bg-ios-cyan rounded-full"></div>
          </div>
        </div>
      </div>

      {/* Action Button */}
      <div className="w-full relative z-10 mt-auto pt-2">
        <button 
          onClick={(e) => { e.stopPropagation(); onGet(app); }}
          className="bg-slate-900/5 dark:bg-white/5 hover:bg-[#0055ff] dark:hover:bg-white hover:text-white dark:hover:text-black text-slate-900 dark:text-white font-black py-2.5 md:py-4 w-full rounded-xl ios-transition flex items-center justify-center gap-2 backdrop-blur-md text-[8px] md:text-xs uppercase tracking-[0.2em] md:tracking-[0.3em] border border-slate-900/10 dark:border-white/10 group-hover:border-transparent shadow-lg active:scale-95"
        >
          GET
          <span className="material-symbols-outlined text-sm md:text-lg">download</span>
        </button>
      </div>
    </div>
  );
};

export default AppCard;
