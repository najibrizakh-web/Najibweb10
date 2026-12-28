import React from 'react';
import { Category } from '../types';

interface NavbarProps {
  activeCategory: Category;
  onCategoryChange: (category: Category) => void;
}

const Navbar: React.FC<NavbarProps> = ({ activeCategory, onCategoryChange }) => {
  const categories: Category[] = ['All', 'AI', 'Security', 'Gaming', 'Earning', 'Iconic'];

  const iconMap: Record<Category, string> = {
    All: 'home',
    AI: 'auto_awesome',
    Security: 'shield_lock',
    Gaming: 'sports_esports',
    Earning: 'paid',
    Iconic: 'grid_view',
  };

  return (
    <nav
      aria-label="App categories"
      className="fixed bottom-0 left-0 right-0 z-[120] glass-footer bg-[#000511]/60 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_40px_rgba(0,0,0,0.3)]"
    >
      {/* Subtle top sheen matching Footer */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none"></div>

      <div className="max-w-[760px] mx-auto px-2 sm:px-6 h-[66px] grid grid-cols-6 items-center">
        {categories.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onCategoryChange(category)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center h-full gap-0.5 transition-all duration-300 group ${
                isActive ? 'text-white' : 'text-white/45 hover:text-white/80'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[24px] sm:text-[26px] transition-all duration-300 ${
                  isActive ? 'scale-105 text-white drop-shadow-[0_0_12px_rgba(0,229,255,0.55)]' : ''
                }`}
                style={isActive ? { fontVariationSettings: "'FILL' 1, 'wght' 600" } : undefined}
              >
                {iconMap[category]}
              </span>

              <span
                className={`text-[9px] sm:text-[10px] tracking-[0.04em] leading-none whitespace-nowrap transition-colors ${
                  isActive ? 'font-extrabold text-white' : 'font-semibold text-white/45'
                }`}
              >
                {category}
              </span>

              {/* Active bottom indicator pill matching reference */}
              <span
                className={`absolute bottom-1.5 h-[3px] rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-7 bg-white shadow-[0_0_10px_rgba(0,229,255,0.85)] opacity-100'
                    : 'w-0 bg-transparent opacity-0'
                }`}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default Navbar;
