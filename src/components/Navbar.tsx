
import React from 'react';
import { Category } from '../types';

interface NavbarProps {
  activeCategory: Category;
  onCategoryChange: (category: Category) => void;
}

const Navbar: React.FC<NavbarProps> = ({ activeCategory, onCategoryChange }) => {
  const categories: Category[] = ['All', 'AI', 'Security', 'Gaming', 'Earning', 'Iconic'];

  // Mapping icons to match the aesthetic of the provided image while keeping app functionality
  const iconMap: Record<Category, string> = {
    'All': 'home',
    'AI': 'sensors', // Similar to "Live" icon in image
    'Security': 'shield_lock',
    'Gaming': 'movie', // Similar to "Videos" icon in image
    'Earning': 'playlist_add_check', // Similar to "Playlist" icon in image
    'Iconic': 'settings' // Similar to "Settings" icon in image
  };

  return (
    <nav className="w-full flex flex-col items-center animate-entry relative z-50 py-6 md:py-8">
      {/* iOS 26 High-Fidelity Floating Pill - Full End-to-End Width */}
      <div className="relative w-full">
        {/* Soft Shadow/Glow base */}
        <div className="absolute inset-0 bg-black/20 blur-3xl rounded-full -z-10"></div>
        
        <div className="liquid-glass-clone w-full flex items-center justify-between px-4 sm:px-8 md:px-12 py-4 md:py-6 rounded-[2rem] md:rounded-[3.5rem] border border-white/20 shadow-2xl relative overflow-hidden">
          
          {/* Internal Glass Reflection (Top edge highlight) */}
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"></div>

          <div className="w-full grid grid-cols-6 items-center gap-1 sm:gap-4 md:gap-8">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => onCategoryChange(category)}
                className={`flex flex-col items-center justify-center gap-1.5 md:gap-2 transition-all duration-500 group relative w-full ${
                  activeCategory === category 
                    ? 'scale-110 opacity-100' 
                    : 'opacity-50 hover:opacity-80 hover:scale-105'
                }`}
              >
                {/* Active Indicator Glow */}
                {activeCategory === category && (
                  <div className="absolute -inset-3 md:-inset-4 bg-white/10 blur-xl rounded-full -z-10 animate-pulse"></div>
                )}

                {/* Icon - Perfectly Centered */}
                <span className={`material-symbols-outlined text-xl sm:text-2xl md:text-3xl transition-transform duration-500 ${
                  activeCategory === category ? 'text-white' : 'text-white/80'
                }`}>
                  {iconMap[category]}
                </span>

                {/* Label - Small, clean, and centered below */}
                <span className="text-[8px] sm:text-[9px] md:text-[11px] font-bold tracking-[0.06em] md:tracking-[0.1em] text-white whitespace-nowrap">
                  {category}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .liquid-glass-clone {
          background: rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(25px) saturate(180%) brightness(1.1);
          -webkit-backdrop-filter: blur(25px) saturate(180%) brightness(1.1);
        }

        @keyframes pulse-soft {
          0%, 100% { opacity: 0.1; transform: scale(1); }
          50% { opacity: 0.2; transform: scale(1.1); }
        }

        .animate-pulse {
          animation: pulse-soft 3s infinite ease-in-out;
        }
      `}</style>
    </nav>
  );
};

export default Navbar;
