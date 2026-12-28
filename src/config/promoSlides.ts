export interface PromoSlide {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  image: string;
  imageStorageKey?: string;
  href?: string;
  sortOrder?: number;
}

/**
 * Unlimited banner stack for "Trending today".
 * Add or remove as many slides as you want — the banner automatically
 * rotates through every item every 10 seconds.
 */
export const PROMO_SLIDES: PromoSlide[] = [
  {
    id: 'slide-monogram-bag-set',
    title: 'Classic Monogram 3-Piece Bag Set',
    subtitle: 'Handbag, pouch & card wallet • Black edition',
    badge: 'SPONSORED',
    image: '/assets/aistudio/1688_image_share_cb57f6b7663af99b6ed9b5d7457d1feb_cc183c9f.jpg',
  },
  {
    id: 'slide-trendy-sandals',
    title: 'Trendy Black Buckle Sandals',
    subtitle: 'Minimal everyday comfort • New arrival',
    badge: 'SPONSORED',
    image: '/assets/aistudio/IMG-20261225-WA0007_652c0d72.jpg',
  },
  {
    id: 'slide-two-tone-handbag',
    title: 'Two-Tone Crossbody Handbag',
    subtitle: 'Black & tan finish with charm • Featured pick',
    badge: 'SPONSORED',
    image: '/assets/aistudio/1688_image_share_6a504a4ec25d256d66bf9999eef667f5_f773a466.jpg',
  },
];

export const PROMO_AUTO_SCROLL_MS = 10000; // 10 seconds per slide
