import React from 'react';
import PWAInstallButton from './PWAInstallButton';

const SamsungLogo: React.FC<{ className?: string, text: string }> = ({ className = "", text }) => {
  return (
    <span className={`samsung-logo ${className}`}>
      {text.split('').map((char, i) => (
        char.toUpperCase() === 'A' ? (
          <span key={i} className="samsung-a"><span>A</span></span>
        ) : (
          <span key={i}>{char}</span>
        )
      ))}
    </span>
  );
};

interface HeaderProps {
  onToggleTransparency: () => void;
  isTransparencyEnabled: boolean;
  onOpenRecordApp: () => void;
  isRecordAppOpen: boolean;
  isAdminAuthenticated: boolean;
  onGoHome?: () => void;
}

const Header: React.FC<HeaderProps> = ({
  onToggleTransparency,
  isTransparencyEnabled,
  onOpenRecordApp,
  isRecordAppOpen,
  isAdminAuthenticated,
  onGoHome,
}) => {
  return (
    <header className="sticky top-0 sticky-header px-4 lg:px-20 py-3 md:py-5 w-full flex justify-center items-center backdrop-blur-3xl">
      <div className="max-w-[1500px] w-full flex justify-between items-center gap-3">
        {/* Network Indicator - Hidden on extra small mobile */}
        <div className="hidden sm:flex items-center gap-2 group cursor-default">
          <div className="size-1.5 md:size-2 bg-ios-cyan rounded-full animate-pulse shadow-[0_0_8px_rgba(0,229,255,0.6)]"></div>
          <span className="text-[8px] md:text-[9px] font-black uppercase tracking-[0.3em] text-slate-500 dark:text-white/30 group-hover:text-slate-700 dark:group-hover:text-white/50 transition-colors">Neural Online</span>
        </div>

        {/* Brand Logo */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-4 text-left hover:opacity-90 transition-opacity"
        >
          <SamsungLogo text="NAJIB RAZZAK" className="text-lg md:text-2xl" />
        </button>

        {/* Actions - Opposite the logo */}
        <div className="flex items-center gap-2 md:gap-3">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenRecordApp}
            className={`liquid-glass h-9 md:h-11 px-3.5 md:px-5 rounded-full ios-transition flex items-center gap-1.5 md:gap-2 group border ${
              isRecordAppOpen
                ? 'bg-slate-900 text-white dark:bg-white dark:text-black border-slate-900 dark:border-white shadow-[0_0_25px_rgba(0,85,255,0.2)] dark:shadow-[0_0_25px_rgba(255,255,255,0.25)]'
                : 'text-slate-900 dark:text-white border-slate-900/15 dark:border-white/15 hover:border-sky-500/60 dark:hover:border-ios-cyan/50 hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
            title={isAdminAuthenticated ? 'Record App Manager (Unlocked)' : 'Record App (Admin Lock)'}
          >
            <span
              className={`material-symbols-outlined text-base md:text-lg ios-transition ${
                isRecordAppOpen ? 'text-white dark:text-black' : 'text-[#0055ff] dark:text-ios-cyan group-hover:scale-110'
              }`}
            >
              {isRecordAppOpen ? 'close' : isAdminAuthenticated ? 'admin_panel_settings' : 'lock'}
            </span>
            <span className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] whitespace-nowrap">
              Record App
            </span>
          </button>

          <button 
            type="button"
            onClick={onToggleTransparency}
            className={`liquid-glass size-9 md:size-11 rounded-full ios-transition flex items-center justify-center group ${isTransparencyEnabled ? 'bg-slate-900 text-white dark:bg-white dark:text-black' : 'text-slate-900 dark:text-white border-slate-900/10 dark:border-white/10'}`}
            title="Toggle System Clarity"
          >
            <span className="material-symbols-outlined text-lg md:text-xl group-hover:scale-110 ios-transition">
              {isTransparencyEnabled ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
