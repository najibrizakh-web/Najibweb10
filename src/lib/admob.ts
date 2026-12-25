import { ADS_CONFIG, AdPlacement } from '../config/ads';

interface NativeAdMobBridge {
  showBanner?: (options: { placement: AdPlacement; adUnitId: string }) => void;
  hideBanner?: (options: { placement: AdPlacement }) => void;
  showInterstitial?: (options: { adUnitId: string; context: string; appId?: string }) => Promise<void> | void;
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
    AdMobBridge?: NativeAdMobBridge;
    __najibAdsScriptPromise?: Promise<boolean>;
  }
}

/**
 * Loads the Google AdSense / AdMob Web companion script once when a real publisher ID is set.
 */
export function ensureGoogleAdsScript(clientId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !clientId) {
    return Promise.resolve(false);
  }

  if (window.__najibAdsScriptPromise) {
    return window.__najibAdsScriptPromise;
  }

  const existing = document.querySelector<HTMLScriptElement>(
    'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
  );
  if (existing) {
    window.__najibAdsScriptPromise = Promise.resolve(true);
    return window.__najibAdsScriptPromise;
  }

  window.__najibAdsScriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return window.__najibAdsScriptPromise;
}

/**
 * Pushes a single AdSense/AdMob web slot render request safely.
 */
export function pushGoogleAdSlot(): void {
  if (typeof window === 'undefined') return;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch {
    // Ignore duplicate push or ad-blocker errors safely
  }
}

/**
 * Notifies an optional native mobile WebView wrapper (Android/iOS AdMob) about banner visibility.
 */
export function notifyNativeBanner(placement: AdPlacement, adUnitId: string): void {
  if (typeof window === 'undefined' || !adUnitId) return;
  try {
    window.AdMobBridge?.showBanner?.({ placement, adUnitId });
  } catch {
    // Ignore when running outside a native mobile WebView
  }
}

/**
 * Notifies an optional native mobile WebView wrapper to present an interstitial ad safely.
 */
export async function notifyInterstitialOpportunity(context: string, appId?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const unitId = ADS_CONFIG.interstitialUnitId;
  if (!unitId || !window.AdMobBridge?.showInterstitial) return;
  try {
    await window.AdMobBridge.showInterstitial({
      adUnitId: unitId,
      context,
      appId,
    });
  } catch {
    // Never block user navigation if an interstitial fails to display
  }
}
