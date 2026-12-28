import React from 'react';

const SamsungLogo: React.FC<{ className?: string; text: string }> = ({ className = '', text }) => {
  return (
    <span className={`samsung-logo ${className}`}>
      {text.split('').map((char, i) =>
        char.toUpperCase() === 'A' ? (
          <span key={i} className="samsung-a">
            <span>A</span>
          </span>
        ) : (
          <span key={i}>{char}</span>
        )
      )}
    </span>
  );
};

const Footer: React.FC = () => {
  return (
    <footer className="glass-footer w-full pt-12 md:pt-16 pb-10 md:pb-12 px-6 lg:px-20 mt-12 md:mt-20 relative overflow-hidden">
      {/* Subtle sheen reflection for a flat glass surface */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Restored Brand Logo & Description (left-aligned) */}
        <div className="flex flex-col items-start text-left gap-6 md:gap-8 mb-10 md:mb-12">
          <div className="flex flex-col gap-3 group">
            <div className="liquid-glass inline-flex flex-col self-start px-6 py-4 md:px-8 md:py-6 rounded-2xl border border-white/20 transition-all duration-700 hover:scale-105">
              <SamsungLogo text="NAJIB RAZZAK" className="text-xl md:text-3xl" />
            </div>
            <div className="h-1 w-12 md:w-16 bg-gradient-to-r from-google-blue to-transparent rounded-full opacity-60 ml-1"></div>
          </div>
          <p className="text-white/50 text-sm md:text-base font-bold leading-relaxed max-w-md uppercase tracking-tight">
            The ecosystem of the future. Secure. Transparent. Elegant. Optimized for the next generation of software distribution.
          </p>
        </div>

        {/* Legal & Versioning */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-[9px] md:text-xs text-white/30 font-black uppercase tracking-[0.3em] md:tracking-[0.4em] text-left">
          <p>© {new Date().getFullYear()} NAJIB RAZZAK. QUANTUM CORE READY.</p>
          <span className="text-ios-cyan font-[900]">V_26.0_STABLE</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
