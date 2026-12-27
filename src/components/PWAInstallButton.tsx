import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install Najib Tech App"
        className="liquid-glass h-9 md:h-11 px-3 md:px-4 rounded-full ios-transition flex items-center gap-1.5 border border-ios-cyan/40 text-ios-cyan hover:bg-ios-cyan hover:text-black active:scale-95"
      >
        <span className="material-symbols-outlined text-base md:text-lg">install_mobile</span>
        <span className="hidden sm:inline text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] whitespace-nowrap">
          Install
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install on iPhone / iPad"
          className="liquid-glass h-9 md:h-11 px-3 md:px-4 rounded-full ios-transition flex items-center gap-1.5 border border-white/15 text-white/80 hover:border-ios-cyan/50 hover:text-ios-cyan active:scale-95"
        >
          <span className="material-symbols-outlined text-base md:text-lg">install_mobile</span>
          <span className="hidden sm:inline text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] whitespace-nowrap">
            Install
          </span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
            <div className="liquid-glass max-w-xs w-full rounded-[2rem] p-6 border border-white/20 text-center flex flex-col items-center gap-4">
              <div className="size-12 rounded-2xl bg-ios-cyan/15 border border-ios-cyan/40 flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl text-ios-cyan">ios_share</span>
              </div>
              <h3 className="text-base font-black uppercase tracking-tight text-white">
                Add to Home Screen
              </h3>
              <p className="text-xs text-white/65 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Select <strong>Add to Home Screen</strong> to install Najib Tech.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-white text-black font-black text-[10px] uppercase tracking-[0.2em] hover:bg-ios-cyan transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export default PWAInstallButton;
