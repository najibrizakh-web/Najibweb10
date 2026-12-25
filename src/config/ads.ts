export type AdPlacement =
  | 'header'
  | 'in-grid'
  | 'vertical'
  | 'download-hero'
  | 'download-bottom'
  | 'footer'
  | 'mobile-anchor';

export interface AdSlotConfig {
  placement: AdPlacement;
  slotId: string;
  format: 'auto' | 'rectangle' | 'horizontal' | 'vertical' | 'fluid';
  sizeLabel: string;
  label: string;
  minHeightClass: string;
}

const env = import.meta.env;

export const ADS_CONFIG = {
  admobAppId: (env.VITE_ADMOB_APP_ID || '').trim(),
  adsenseClientId: (env.VITE_ADSENSE_CLIENT_ID || '').trim(),
  interstitialUnitId: (env.VITE_ADMOB_INTERSTITIAL_UNIT_ID || '').trim(),
  slots: {
    header: (env.VITE_ADMOB_HEADER_SLOT_ID || '').trim(),
    'in-grid': (env.VITE_ADMOB_NATIVE_FEED_SLOT_ID || '').trim(),
    vertical: (env.VITE_ADMOB_SIDEBAR_SLOT_ID || '').trim(),
    'download-hero': (env.VITE_ADMOB_DOWNLOAD_HERO_SLOT_ID || '').trim(),
    'download-bottom': (env.VITE_ADMOB_DOWNLOAD_BOTTOM_SLOT_ID || '').trim(),
    footer: (env.VITE_ADMOB_FOOTER_SLOT_ID || '').trim(),
    'mobile-anchor': (env.VITE_ADMOB_MOBILE_ANCHOR_SLOT_ID || '').trim(),
  } satisfies Record<AdPlacement, string>,
};

export function hasLiveWebAdConfig(slotId: string): boolean {
  return Boolean(ADS_CONFIG.adsenseClientId && slotId);
}
