import React, { useEffect, useState } from 'react';
import { ADS_CONFIG, AdPlacement, hasLiveWebAdConfig } from '../config/ads';
import { ensureGoogleAdsScript, notifyNativeBanner, pushGoogleAdSlot } from '../lib/admob';

export type AdBannerType = 'header' | 'vertical' | 'in-grid' | 'footer' | 'mobile-anchor';

interface AdBannerProps {
  type: AdBannerType;
  placement?: AdPlacement;
  className?: string;
}

const DEFAULT_PLACEMENT: Record<AdBannerType, AdPlacement> = {
  header: 'header',
  vertical: 'vertical',
  'in-grid': 'in-grid',
  footer: 'footer',
  'mobile-anchor': 'mobile-anchor',
};

const AD_FORMAT_MAP: Record<AdBannerType, 'horizontal' | 'vertical' | 'fluid' | 'auto'> = {
  header: 'horizontal',
  vertical: 'vertical',
  'in-grid': 'fluid',
  footer: 'auto',
  'mobile-anchor': 'horizontal',
};

const AdBanner: React.FC<AdBannerProps> = ({ type, placement, className = '' }) => {
  const [dismissed, setDismissed] = useState(false);
  const resolvedPlacement = placement || DEFAULT_PLACEMENT[type];
  const slotId = ADS_CONFIG.slots[resolvedPlacement];
  const isLive = hasLiveWebAdConfig(slotId);
  const adFormat = AD_FORMAT_MAP[type];

  useEffect(() => {
    if (dismissed) return;

    notifyNativeBanner(resolvedPlacement, slotId);

    if (!isLive) return;
    let active = true;
    ensureGoogleAdsScript(ADS_CONFIG.adsenseClientId).then((loaded) => {
      if (active && loaded) {
        pushGoogleAdSlot();
      }
    });
    return () => {
      active = false;
    };
  }, [dismissed, isLive, resolvedPlacement, slotId]);

  if (type === 'mobile-anchor' && dismissed) {
    return null;
  }

  const label = (
    <div className="text-[9px] md:text-[10px] font-black tracking-[0.22em] text-white/20 uppercase mb-2 text-center w-full select-none">
      ADVERTISEMENT
    </div>
  );

  const renderLiveAdUnit = (extraClass = '') => (
    <ins
      className={`adsbygoogle block w-full ${extraClass}`}
      style={{ display: 'block', background: 'transparent' }}
      data-ad-client={ADS_CONFIG.adsenseClientId}
      data-ad-slot={slotId}
      data-ad-format={adFormat}
      data-full-width-responsive="true"
    />
  );

  // Mobile-only sticky bottom compact anchor banner (locked with .ad-wrapper / .ad-box)
  if (type === 'mobile-anchor') {
    return (
      <div
        className={`lg:hidden fixed bottom-[calc(66px+env(safe-area-inset-bottom))] left-0 right-0 z-40 pt-1.5 pb-1.5 glass-footer bg-[#000511]/60 overflow-hidden ${className}`}
        data-ad-placement={resolvedPlacement}
        data-ad-unit-id={slotId || undefined}
        data-admob-app-id={ADS_CONFIG.admobAppId || undefined}
      >
        <div className="ad-wrapper">
          <div className="w-full flex items-center justify-between px-3 shrink-0">
            <span className="ad-label text-white/35 font-bold select-none">
              Advertisement
            </span>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Hide banner ad"
              className="size-[18px] rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/70 hover:text-white transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[12px] leading-none">close</span>
            </button>
          </div>

          <div className="ad-box liquid-glass flex items-center justify-center">
            {isLive ? (
              <ins
                className="adsbygoogle block w-full"
                style={{
                  display: 'block',
                  width: '100%',
                  height: '100%',
                  maxHeight: '100%',
                  overflow: 'hidden',
                }}
                data-ad-client={ADS_CONFIG.adsenseClientId}
                data-ad-slot={slotId}
                data-ad-format="horizontal"
                data-full-width-responsive="false"
              />
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer pointer-events-none"
                />
                <span className="relative z-10 flex items-center gap-1.5 text-white/40 text-[9px] font-bold tracking-[0.18em] uppercase whitespace-nowrap">
                  <span className="material-symbols-outlined text-sm text-ios-cyan/60">ads_click</span>
                  AdMob Adaptive Banner
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // CLS Prevention: containers have fixed or minimum heights matching existing liquid glass design
  if (type === 'header') {
    return (
      <div
        className={`w-full flex flex-col items-center ${className}`}
        data-ad-placement={resolvedPlacement}
        data-ad-unit-id={slotId || undefined}
        data-admob-app-id={ADS_CONFIG.admobAppId || undefined}
      >
        {label}
        <div className="w-full max-w-[728px] min-h-[60px] sm:min-h-[90px] liquid-glass rounded-xl md:rounded-2xl flex items-center justify-center text-white/15 text-[9px] sm:text-[10px] font-bold tracking-[0.2em] uppercase border border-white/10 relative overflow-hidden">
          {isLive ? (
            renderLiveAdUnit('min-h-[60px] sm:min-h-[90px]')
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer pointer-events-none"></div>
              <span className="relative z-10 flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-ios-cyan/40">ad_units</span>
                AdMob Banner • 728 × 90
              </span>
            </>
          )}
        </div>
      </div>
    );
  }

  if (type === 'footer') {
    return (
      <div
        className={`w-full flex flex-col items-center ${className}`}
        data-ad-placement={resolvedPlacement}
        data-ad-unit-id={slotId || undefined}
        data-admob-app-id={ADS_CONFIG.admobAppId || undefined}
      >
        {label}
        <div className="w-full max-w-[970px] min-h-[90px] md:min-h-[120px] liquid-glass rounded-2xl md:rounded-[2rem] flex items-center justify-center text-white/15 text-[9px] sm:text-[10px] font-bold tracking-[0.2em] uppercase border border-white/10 relative overflow-hidden">
          {isLive ? (
            renderLiveAdUnit('min-h-[90px] md:min-h-[120px]')
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer pointer-events-none"></div>
              <span className="relative z-10 flex items-center gap-2">
                <span className="material-symbols-outlined text-lg text-ios-cyan/40">campaign</span>
                AdMob Adaptive Banner • 970 × 90
              </span>
            </>
          )}
        </div>
      </div>
    );
  }

  if (type === 'in-grid') {
    return (
      <div
        className={`w-full flex flex-col items-center my-6 md:my-10 col-span-full ${className}`}
        data-ad-placement={resolvedPlacement}
        data-ad-unit-id={slotId || undefined}
        data-admob-app-id={ADS_CONFIG.admobAppId || undefined}
      >
        {label}
        <div className={`w-full min-h-[200px] md:min-h-[250px] liquid-glass rounded-[2rem] flex flex-col items-center justify-center gap-2 text-white/15 text-[10px] font-bold tracking-[0.2em] uppercase border border-white/10 relative overflow-hidden text-center ${isLive ? '' : 'px-6'}`}>
          {isLive ? (
            renderLiveAdUnit('min-h-[200px] md:min-h-[250px]')
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-tr from-white/5 via-transparent to-white/5 pointer-events-none"></div>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.04] to-transparent animate-shimmer pointer-events-none"></div>
              <span className="material-symbols-outlined text-3xl text-ios-cyan/30 relative z-10">
                featured_video
              </span>
              <span className="relative z-10">AdMob Native In-Feed Slot</span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`hidden lg:flex flex-col items-center sticky top-8 z-0 ${className}`}
      data-ad-placement={resolvedPlacement}
      data-ad-unit-id={slotId || undefined}
      data-admob-app-id={ADS_CONFIG.admobAppId || undefined}
    >
      {label}
      <div className="w-[300px] h-[600px] liquid-glass rounded-[2.5rem] flex flex-col items-center justify-center gap-3 text-white/15 text-[10px] font-bold tracking-[0.2em] uppercase border border-white/10 p-8 text-center relative overflow-hidden">
        {isLive ? (
          renderLiveAdUnit('h-full min-h-[580px]')
        ) : (
          <>
            <span className="material-symbols-outlined text-4xl text-ios-cyan/30">ads_click</span>
            <span>AdMob Skyscraper</span>
            <span className="text-[9px] text-white/10 tracking-[0.25em]">300 × 600</span>
            <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-white/5 to-transparent pointer-events-none"></div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdBanner;
