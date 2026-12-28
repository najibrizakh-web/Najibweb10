import React, { useEffect, useRef, useState } from 'react';
import { ADS_CONFIG } from '../config/ads';
import { PROMO_AUTO_SCROLL_MS, PROMO_SLIDES, PromoSlide } from '../config/promoSlides';
import { notifyNativeBanner } from '../lib/admob';

interface SearchAndPromoProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  slides?: PromoSlide[];
}

const SearchAndPromo: React.FC<SearchAndPromoProps> = ({
  searchQuery,
  onSearchChange,
  slides = PROMO_SLIDES,
}) => {
  const headerSlotId = ADS_CONFIG.slots.header;
  const totalSlides = slides.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    notifyNativeBanner('header', headerSlotId);
  }, [headerSlotId]);

  // Keep active index valid if slides array changes
  useEffect(() => {
    if (totalSlides > 0 && activeIndex >= totalSlides) {
      setActiveIndex(0);
    }
  }, [totalSlides, activeIndex]);

  // Automatic 10-second rotation across unlimited stacked slides
  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, PROMO_AUTO_SCROLL_MS);
    return () => window.clearInterval(timer);
  }, [totalSlides, isPaused]);

  const goToNext = () => {
    if (totalSlides <= 1) return;
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  };

  const goToPrev = () => {
    if (totalSlides <= 1) return;
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    if (startX !== null && endX !== null) {
      const delta = endX - startX;
      if (Math.abs(delta) > 40) {
        if (delta < 0) goToNext();
        else goToPrev();
      }
    }
    setIsPaused(false);
  };

  return (
    <section className="w-full flex flex-col gap-5 md:gap-7 animate-entry">
      {/* Search Bar */}
      <div className="px-4 lg:px-20 max-w-[1500px] mx-auto w-full">
        <div className="liquid-glass w-full flex items-center gap-3 rounded-2xl md:rounded-full px-4 md:px-6 h-12 md:h-14 border border-white/15 focus-within:border-ios-cyan/60 focus-within:ring-2 focus-within:ring-ios-cyan/20 transition-all shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search apps..."
            aria-label="Search apps"
            className="w-full bg-transparent border-none outline-none text-sm md:text-base font-semibold text-white placeholder:text-white/40"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="size-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          ) : null}
          <span className="material-symbols-outlined text-2xl text-ios-cyan shrink-0 select-none">
            search
          </span>
        </div>
      </div>

      {/* Trending Today - Full Edge-to-Edge Auto-Scrolling Banner Stack */}
      {totalSlides > 0 && (
        <div className="flex flex-col gap-3 w-full">
          <div className="px-4 lg:px-20 max-w-[1500px] mx-auto w-full flex items-center justify-between">
            <h2 className="text-lg sm:text-xl md:text-2xl font-black tracking-tight text-white">
              Trending today
            </h2>
            <span className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.22em] text-white/35">
              {activeIndex + 1} / {totalSlides}
            </span>
          </div>

          <div
            className="w-full h-[210px] sm:h-[260px] md:h-[300px] rounded-none border-y border-x-0 border-white/15 bg-[#000a24] relative overflow-hidden shadow-[0_14px_40px_rgba(0,20,80,0.45)] group"
            data-ad-placement="header"
            data-ad-unit-id={headerSlotId || undefined}
            data-admob-app-id={ADS_CONFIG.admobAppId || undefined}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* Stacked slides with smooth crossfade + subtle scale */}
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              const content = (
                <>
                  {/* Full-bleed blurred ambient backdrop matching the product photo */}
                  <img
                    src={slide.image}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-45 pointer-events-none"
                  />
                  {/* Dark theme tint overlay so the banner blends with the site palette */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#000511]/90 via-[#001a4d]/55 to-[#000511]/85 pointer-events-none" />

                  {/* Inner aligned product showcase */}
                  <div className="max-w-[1500px] mx-auto w-full h-full px-4 lg:px-20 py-4 sm:py-6 relative z-10 flex items-center justify-between gap-4 sm:gap-8">
                    <div className="flex flex-col justify-between h-full min-w-0 flex-1 py-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-[9px] font-black uppercase tracking-[0.18em] text-white border border-white/20">
                          {slide.badge || 'SPONSORED'}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-lg sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-tight line-clamp-2 drop-shadow-md">
                          {slide.title}
                        </h3>
                        <p className="text-[11px] sm:text-xs md:text-sm font-semibold text-white/75 mt-1.5 line-clamp-2">
                          {slide.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Sharp uncropped product photo */}
                    <div className="h-full aspect-square max-h-[176px] sm:max-h-[212px] md:max-h-[252px] shrink-0 overflow-hidden bg-white/95 border border-white/25 shadow-[0_12px_35px_rgba(0,0,0,0.45)] flex items-center justify-center">
                      <img
                        src={slide.image}
                        alt={slide.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                </>
              );

              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 w-full h-full transition-all duration-700 ease-out ${
                    isActive
                      ? 'opacity-100 scale-100 z-10 pointer-events-auto'
                      : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
                  }`}
                >
                  {slide.href ? (
                    <a
                      href={slide.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full h-full"
                    >
                      {content}
                    </a>
                  ) : (
                    content
                  )}
                </div>
              );
            })}

            {/* Prev / Next arrows for manual browsing */}
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  onClick={goToPrev}
                  aria-label="Previous slide"
                  className="hidden sm:flex absolute left-3 lg:left-6 top-1/2 -translate-y-1/2 z-20 size-9 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-md border border-white/20 items-center justify-center text-white/80 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                >
                  <span className="material-symbols-outlined text-xl">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={goToNext}
                  aria-label="Next slide"
                  className="hidden sm:flex absolute right-3 lg:right-6 top-1/2 -translate-y-1/2 z-20 size-9 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-md border border-white/20 items-center justify-center text-white/80 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                >
                  <span className="material-symbols-outlined text-xl">chevron_right</span>
                </button>
              </>
            )}

            {/* Slide dots indicator */}
            {totalSlides > 1 && (
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/10">
                {slides.map((slide, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isActive ? 'w-5 bg-ios-cyan' : 'w-1.5 bg-white/40 hover:bg-white/75'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Subtle 10-second auto-scroll progress bar */}
            {totalSlides > 1 && !isPaused && (
              <div
                key={activeIndex}
                className="absolute bottom-0 left-0 h-[2px] bg-ios-cyan/90 z-20 pointer-events-none"
                style={{
                  animation: `promoProgress ${PROMO_AUTO_SCROLL_MS}ms linear forwards`,
                }}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default SearchAndPromo;
