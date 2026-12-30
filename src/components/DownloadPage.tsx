
import React, { useState, useEffect, useMemo } from 'react';
import { AppItem } from '../types';
import { APPS } from '../constants';
import AppCard from './AppCard';
import AdBanner from './AdBanner';
import { notifyInterstitialOpportunity } from '../lib/admob';
import { extractYouTubeVideoId, getYouTubePlayerUrl, getYouTubeWatchUrl } from '../lib/youtube';

interface DownloadPageProps {
  app: AppItem;
  allApps?: AppItem[];
  onBack: () => void;
  onSelectApp: (app: AppItem) => void;
  isSaved?: boolean;
  savedAppIds?: string[];
  onToggleSave?: (appId: string) => void;
}

const DownloadPage: React.FC<DownloadPageProps> = ({
  app,
  allApps,
  onBack,
  onSelectApp,
  isSaved = false,
  savedAppIds = [],
  onToggleSave,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isRedirected, setIsRedirected] = useState(false);

  // Filter for related apps in the same category (excluding current)
  const relatedApps = useMemo(() => {
    const source = allApps || APPS;
    return source.filter(a => a.category === app.category && a.id !== app.id).slice(0, 3);
  }, [allApps, app.id, app.category]);

  const tutorialVideoId = useMemo(
    () => extractYouTubeVideoId(app.tutorialVideoUrl),
    [app.tutorialVideoUrl]
  );

  const startDownload = () => {
    setDownloading(true);
    setProgress(0);
    setIsRedirected(false);
    // Initial random estimate between 8 and 14 seconds
    setTimeLeft(Math.floor(Math.random() * 7) + 8);
  };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (downloading && progress < 100) {
      const interval = 120; // ms
      timer = setTimeout(() => {
        const increment = Math.random() * 2 + 0.5;
        const newProgress = Math.min(progress + increment, 100);
        setProgress(newProgress);
      }, interval);
    }
    return () => clearTimeout(timer);
  }, [downloading, progress]);

  // Sync the timeLeft display with the actual progress percentage
  useEffect(() => {
    if (downloading && progress < 100) {
      const totalEstimatedSeconds = 12; 
      const remainingSeconds = Math.ceil(totalEstimatedSeconds * (1 - progress / 100));
      setTimeLeft(remainingSeconds);
    } else if (progress >= 100) {
      setTimeLeft(0);
    }
  }, [progress, downloading]);

  // AUTOMATIC REDIRECTION LOGIC
  useEffect(() => {
    if (progress === 100 && !isRedirected) {
      const redirectTimer = setTimeout(async () => {
        setIsRedirected(true);
        // Optional native WebView AdMob interstitial before opening external download node
        await notifyInterstitialOpportunity('install_complete', app.id);
        // Automatically open the configured safe download link or fallback Play Store link
        const candidateUrl = (app.downloadUrl || '').trim();
        const safeUrl = /^https?:\/\//i.test(candidateUrl)
          ? candidateUrl
          : 'https://play.google.com/store';
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
      }, 1800); // 1.8s delay so user sees "Complete" before jump
      return () => clearTimeout(redirectTimer);
    }
  }, [progress, isRedirected, app.downloadUrl, app.id]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setDownloading(false);
    setProgress(0);
    setTimeLeft(0);
    setIsRedirected(false);
  }, [app.id]);

  return (
    <div className="w-full animate-entry">
      {/* Navigation */}
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-white/40 hover:text-white transition-colors mb-8 md:mb-12 uppercase font-black text-[9px] md:text-[10px] tracking-[0.3em] group"
      >
        <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">arrow_back</span>
        Return to Core
      </button>

      {/* Main App Hero Section */}
      <div className="liquid-glass rounded-[2rem] md:rounded-[3rem] p-6 md:p-16 border border-white/20 relative overflow-hidden mb-8 md:mb-12">
        <div className="relative z-10 flex flex-col xl:flex-row gap-8 md:gap-12 lg:gap-20 items-center lg:items-start">
          <div className={`size-40 sm:size-48 md:size-64 rounded-[2.5rem] md:rounded-[4rem] overflow-hidden bg-gradient-to-br ${app.gradient} flex items-center justify-center shadow-2xl relative ring-1 ring-white/30 shrink-0`}>
             {app.iconImage ? (
               <img
                 src={app.iconImage}
                 alt={app.name}
                 className="w-full h-full object-cover select-none"
               />
             ) : (
               <span className={`material-symbols-outlined text-[80px] sm:text-[100px] md:text-[140px] ${app.iconColor} drop-shadow-2xl`}>
                 {app.icon}
               </span>
             )}
             <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/20 pointer-events-none"></div>
          </div>

          <div className="flex-1 text-center lg:text-left w-full">
            <div className="inline-flex px-3 py-1 md:px-4 md:py-1.5 rounded-full bg-white/5 border border-white/10 mb-4 md:mb-6">
              <span className="text-ios-cyan text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em]">{app.category} PROTOCOL</span>
            </div>
            
            <h1 className="text-4xl md:text-5xl lg:text-7xl font-black text-white tracking-tighter uppercase mb-4 leading-tight text-glow">
              {app.name}
            </h1>
            
            <p className="text-white/50 text-sm md:text-lg font-medium leading-relaxed mb-8 md:mb-10 max-w-2xl mx-auto lg:mx-0">
              {app.description || "Deploying advanced liquid logic to streamline your digital workflow with unmatched precision and speed."}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4 mb-8 md:mb-12">
              {[
                { label: 'Rating', value: `${app.rating} ★` },
                { label: 'Version', value: app.version || '1.0.0' },
                { label: 'Size', value: app.size || '24 MB' },
                { label: 'Downloads', value: app.downloads },
              ].map((stat, i) => (
                <div key={i} className="bg-white/5 rounded-xl md:rounded-2xl p-3 md:p-4 border border-white/5 text-center hover:bg-white/10 transition-colors">
                  <p className="text-[7px] md:text-[8px] text-white/30 font-black uppercase tracking-widest mb-0.5 md:mb-1">{stat.label}</p>
                  <p className="text-white font-black text-xs md:text-sm">{stat.value}</p>
                </div>
              ))}
            </div>

            {!downloading ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-fit">
                <button 
                  onClick={startDownload}
                  className="w-full sm:w-fit bg-white text-black font-black px-12 md:px-16 py-4 md:py-6 rounded-2xl md:rounded-3xl text-[10px] md:text-xs uppercase tracking-[0.3em] md:tracking-[0.4em] hover:scale-[1.03] active:scale-95 transition-all shadow-[0_15px_40px_-10px_rgba(255,255,255,0.3)]"
                >
                  INSTALL PROTOCOL
                </button>
                {onToggleSave && (
                  <button
                    type="button"
                    onClick={() => onToggleSave(app.id)}
                    aria-pressed={isSaved}
                    className={`inline-flex items-center justify-center gap-2 px-6 py-4 md:py-6 rounded-2xl md:rounded-3xl text-[10px] md:text-xs font-black uppercase tracking-[0.2em] border transition-all active:scale-95 ${
                      isSaved
                        ? 'bg-ios-cyan/20 text-ios-cyan border-ios-cyan/45'
                        : 'bg-white/5 text-white/80 hover:text-white border-white/15 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-lg"
                      style={isSaved ? { fontVariationSettings: "'FILL' 1, 'wght' 600" } : undefined}
                    >
                      bookmark
                    </span>
                    {isSaved ? 'Saved' : 'Save'}
                  </button>
                )}
              </div>
            ) : (
              <div className="w-full flex flex-col gap-3 md:gap-4">
                <div className="flex justify-between items-end text-[8px] md:text-[10px] font-black text-white/50 uppercase tracking-[0.2em] md:tracking-[0.3em] mb-1">
                  <div className="flex flex-col items-start gap-1">
                    <span className="text-white/80">
                      {progress < 100 ? 'Syncing Neural Layers...' : 'Integration Complete'}
                    </span>
                    {progress < 100 ? (
                      <span className="text-ios-cyan animate-pulse">
                        ESTIMATED SYNC TIME: {timeLeft.toString().padStart(2, '0')}s
                      </span>
                    ) : (
                      <span className="text-ios-cyan animate-pulse">
                        REDIRECTING TO OFFICIAL NODE...
                      </span>
                    )}
                  </div>
                  <span className="text-white text-sm md:text-lg font-black">{Math.floor(progress)}%</span>
                </div>
                <div className="h-3 md:h-4 w-full bg-white/5 rounded-full overflow-hidden border border-white/10 relative shadow-inner">
                  <div 
                    className={`h-full bg-gradient-to-r from-ios-blue via-ios-cyan to-white transition-all duration-300 shadow-[0_0_20px_rgba(0,229,255,0.5)] rounded-full`}
                    style={{ width: `${progress}%` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* In-Article Ad Placement after Hero */}
      <div className="my-10 md:my-12">
        <AdBanner type="in-grid" placement="download-hero" />
      </div>

      {/* Tutorial Video Section (YouTube Embed) */}
      {tutorialVideoId && (
        <div className="mb-10 md:mb-14">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 md:mb-6 px-1">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-rose-500/15 border border-rose-400/35 flex items-center justify-center">
                <span className="material-symbols-outlined text-lg text-rose-400">play_circle</span>
              </div>
              <h3 className="text-white text-sm md:text-base font-black uppercase tracking-[0.2em]">
                Tutorial Video
              </h3>
            </div>
            <a
              href={getYouTubeWatchUrl(tutorialVideoId)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-black uppercase tracking-[0.18em] text-ios-cyan hover:text-white flex items-center gap-1 transition-colors"
            >
              Watch on YouTube
              <span className="material-symbols-outlined text-sm">open_in_new</span>
            </a>
          </div>

          <div className="liquid-glass rounded-[1.5rem] md:rounded-[2.5rem] p-2 sm:p-3 border border-white/15 overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
            <div className="aspect-video w-full rounded-[1rem] md:rounded-[2rem] overflow-hidden bg-black">
              <iframe
                src={getYouTubePlayerUrl(tutorialVideoId)}
                title={`${app.name} tutorial video`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      )}

      {/* Interface Preview Section */}
      <div className="mb-8 md:mb-12">
        <h3 className="text-white/30 text-[9px] md:text-[10px] font-black uppercase tracking-[0.4em] mb-4 md:mb-6 px-4">Interface Preview</h3>
        <div className="flex gap-4 md:gap-6 overflow-x-auto no-scrollbar pb-6 px-4 scroll-smooth">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="min-w-[260px] sm:min-w-[320px] md:min-w-[450px] aspect-video liquid-glass rounded-[1.5rem] md:rounded-[2.5rem] border border-white/10 overflow-hidden relative group cursor-zoom-in shrink-0">
              <div className={`absolute inset-0 bg-gradient-to-br ${app.gradient} opacity-5 group-hover:opacity-15 transition-opacity`}></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="material-symbols-outlined text-white/5 text-4xl md:text-6xl group-hover:scale-110 transition-transform duration-1000">grid_view</span>
              </div>
              <div className="absolute bottom-4 left-4 md:bottom-6 md:left-6 right-4 md:right-6 flex justify-between items-center opacity-40">
                <div className="h-1.5 md:h-2 w-16 md:w-24 bg-white/20 rounded-full"></div>
                <div className="size-6 md:size-8 rounded-full bg-white/20"></div>
              </div>
              <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-[inherit]"></div>
            </div>
          ))}
        </div>
      </div>

      {/* Secondary Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-16 md:mb-20">
        <div className="liquid-glass rounded-[1.8rem] md:rounded-[2.5rem] p-6 md:p-8 border border-white/5 flex flex-col">
          <h3 className="text-white/40 font-black text-[9px] md:text-[10px] uppercase tracking-[0.4em] mb-4 md:mb-6">Security Report</h3>
          <div className="flex flex-col gap-3 md:gap-4 flex-grow">
            {[
              { icon: 'verified_user', text: 'SHA-256 Verified' },
              { icon: 'encrypt', text: 'Zero-Trust Distribution' },
              { icon: 'shield', text: 'Malware Free' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 text-emerald-400">
                <span className="material-symbols-outlined text-lg md:text-xl">{item.icon}</span>
                <span className="text-[9px] md:text-[10px] font-black uppercase tracking-widest">{item.text}</span>
              </div>
            ))}
          </div>
          <p className="text-white/20 text-[8px] md:text-[9px] uppercase font-bold mt-4 md:mt-6 pt-4 border-t border-white/5">Last Global Scan: 14s ago</p>
        </div>
        
        <div className="liquid-glass rounded-[1.8rem] md:rounded-[2.5rem] p-6 md:p-8 border border-white/5">
          <h3 className="text-white/40 font-black text-[9px] md:text-[10px] uppercase tracking-[0.4em] mb-4 md:mb-6">System Requirements</h3>
          <div className="flex flex-col gap-2 md:gap-3">
            {[
              { k: 'OS', v: 'LiquidOS 14.2+' },
              { k: 'Memory', v: '4GB Unified RAM' },
              { k: 'Engine', v: 'Neural M3+' },
              { k: 'Display', v: 'Retina XDR' },
              { k: 'Space', v: app.size ? `${app.size} Min` : '100MB Min' }
            ].map((req, idx) => (
              <div key={idx} className="flex justify-between items-center border-b border-white/5 last:border-0 pb-2">
                <span className="text-[9px] md:text-[10px] text-white/40 uppercase font-bold tracking-wider">{req.k}</span>
                <span className="text-[9px] md:text-[10px] text-white font-black tracking-tight">{req.v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Download Page Bottom Banner Ad */}
      <div className="my-10 md:my-14">
        <AdBanner type="footer" placement="download-bottom" />
      </div>

      {/* Related Apps Section */}
      {relatedApps.length > 0 && (
        <div className="mt-16 md:mt-24 border-t border-white/10 pt-16 md:pt-24">
          <div className="mb-8 md:mb-16 flex flex-col gap-3 md:gap-4 items-center md:items-start text-center md:text-left">
            <h3 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tighter uppercase leading-none text-glow">
              Resonating Protocols
            </h3>
            <p className="text-white/30 text-[8px] md:text-[10px] font-black uppercase tracking-[0.4em] md:tracking-[0.5em]">Optimized suggestions based on your selection</p>
            <div className="h-1 w-12 md:w-20 bg-ios-cyan rounded-full opacity-40"></div>
          </div>
          
          <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 md:gap-10">
            {relatedApps.map((relatedApp, index) => (
              <AppCard 
                key={relatedApp.id} 
                app={relatedApp} 
                index={index} 
                onGet={onSelectApp}
                isSaved={savedAppIds.includes(relatedApp.id)}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </div>
      )}
      
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 1.5s infinite ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default DownloadPage;
