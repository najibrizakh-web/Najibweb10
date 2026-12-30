import React from 'react';
import { AppView } from '../types';

interface NavbarProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  savedCount?: number;
}

interface NavItem {
  id: Extract<AppView, 'home' | 'categories' | 'saved' | 'settings'>;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'categories', label: 'Categories', icon: 'grid_view' },
  { id: 'saved', label: 'Saved', icon: 'bookmark' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const Navbar: React.FC<NavbarProps> = ({ activeView, onViewChange, savedCount = 0 }) => {
  const effectiveActive =
    activeView === 'privacy' || activeView === 'about' ? 'settings' : activeView;

  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-[120] glass-footer bg-white/80 dark:bg-[#000511]/70 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_40px_rgba(0,0,0,0.12)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.35)]"
    >
      {/* Subtle top sheen */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-slate-900/10 dark:via-white/20 to-transparent pointer-events-none" />

      <div className="max-w-[640px] mx-auto px-3 sm:px-6 h-[66px] grid grid-cols-4 items-center">
        {NAV_ITEMS.map((item) => {
          const isActive = effectiveActive === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onViewChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center h-full gap-1 transition-all duration-200 ${
                isActive
                  ? 'text-[#0055ff] dark:text-ios-cyan'
                  : 'text-slate-500 dark:text-white/45 hover:text-slate-900 dark:hover:text-white/80'
              }`}
            >
              {/* Active top indicator bar matching Screenshot 1 */}
              <span
                className={`absolute top-0 h-[3px] rounded-b-full transition-all duration-200 ${
                  isActive
                    ? 'w-9 bg-gradient-to-r from-[#0055ff] to-[#00e5ff] shadow-[0_2px_10px_rgba(0,229,255,0.6)] opacity-100'
                    : 'w-0 opacity-0'
                }`}
              />

              <span className="relative inline-flex items-center justify-center">
                <span
                  className={`material-symbols-outlined text-[24px] transition-transform duration-200 ${
                    isActive ? 'scale-105' : ''
                  }`}
                  style={isActive ? { fontVariationSettings: "'FILL' 1, 'wght' 600" } : undefined}
                >
                  {item.icon}
                </span>

                {item.id === 'saved' && savedCount > 0 && (
                  <span className="sr-only">({savedCount} saved)</span>
                )}
              </span>

              <span
                className={`text-[10px] sm:text-[11px] leading-none whitespace-nowrap tracking-[0.02em] ${
                  isActive ? 'font-extrabold' : 'font-semibold'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default Navbar;
