
import React from 'react';

const SamsungLogo: React.FC<{ className?: string, text: string }> = ({ className = "", text }) => {
  return (
    <span className={`samsung-logo ${className}`}>
      {text.split('').map((char, i) => (
        char.toUpperCase() === 'A' ? (
          <span key={i} className="samsung-a"><span>A</span></span>
        ) : (
          <span key={i}>{char}</span>
        )
      ))}
    </span>
  );
};

const Footer: React.FC = () => {
  return (
    <footer className="glass-footer w-full pt-20 md:pt-32 pb-12 md:pb-16 px-6 lg:px-20 mt-32 md:mt-40 relative overflow-hidden">
      {/* Subtle sheen reflection for a flat glass surface */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
      
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 md:gap-20 mb-16 md:mb-24">
          
          {/* Brand Section */}
          <div className="flex flex-col gap-6 md:gap-10">
            <div className="flex flex-col gap-3 group">
              <div className="liquid-glass inline-flex flex-col self-start px-6 py-4 md:px-8 md:py-6 rounded-2xl border border-white/20 transition-all duration-700 hover:scale-105">
                 <SamsungLogo text="NAJIB RAZZAK" className="text-xl md:text-3xl" />
              </div>
              <div className="h-1 w-12 md:w-16 bg-gradient-to-r from-google-blue to-transparent rounded-full opacity-60 ml-1"></div>
            </div>
            <p className="text-white/50 text-sm md:text-base font-bold leading-relaxed max-w-xs uppercase tracking-tight">
              The ecosystem of the future. Secure. Transparent. Elegant. Optimized for the next generation of software distribution.
            </p>
          </div>

          {/* Nav Links Group 1 */}
          <div className="flex flex-col gap-6 md:gap-10">
            <h3 className="text-white/30 text-[10px] md:text-xs font-black uppercase tracking-[0.4em]">Infrastructure</h3>
            <nav className="flex flex-col gap-4 md:gap-6">
              {['Market Core', 'Premium Cloud', 'Wave Security', 'Dev Protocol'].map((link) => (
                <a key={link} className="text-white hover:text-ios-cyan transition-all duration-300 text-base md:text-lg font-black tracking-tighter uppercase w-fit" href="#">
                  {link}
                </a>
              ))}
            </nav>
          </div>

          {/* Nav Links Group 2 */}
          <div className="flex flex-col gap-6 md:gap-10">
            <h3 className="text-white/30 text-[10px] md:text-xs font-black uppercase tracking-[0.4em]">Foundation</h3>
            <nav className="flex flex-col gap-4 md:gap-6">
              {['VLab Research', 'Global News', 'Privacy Vault', 'Nodes'].map((link) => (
                <a key={link} className="text-white hover:text-ios-cyan transition-all duration-300 text-base md:text-lg font-black tracking-tighter uppercase w-fit" href="#">
                  {link}
                </a>
              ))}
            </nav>
          </div>

          {/* Interactive Section */}
          <div className="flex flex-col gap-8 md:gap-10">
            <h3 className="text-white/30 text-[10px] md:text-xs font-black uppercase tracking-[0.4em]">Neural Link</h3>
            <div className="flex flex-col gap-6 md:gap-8">
              <div className="relative group">
                <div className="liquid-glass flex items-center rounded-2xl md:rounded-3xl p-1.5 pr-1.5 pl-4 md:pl-6 focus-within:ring-2 ring-ios-cyan/30 transition-all duration-500">
                  <input 
                    className="bg-transparent border-none focus:ring-0 text-xs md:text-sm text-white placeholder:text-white/20 w-full py-2.5 md:py-3 font-bold uppercase tracking-widest" 
                    placeholder="ENCRYPTED ID" 
                    type="email"
                  />
                  <button className="bg-white text-black rounded-xl md:rounded-2xl size-10 md:size-12 flex items-center justify-center hover:scale-105 transition-all shadow-xl active:scale-95 group/btn shrink-0">
                    <span className="material-symbols-outlined text-xl md:text-2xl font-black group-hover/btn:translate-x-1 transition-transform">arrow_forward</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 md:gap-5 flex-wrap">
                {['public', 'alternate_email', 'hub', 'settings_input_antenna'].map((icon) => (
                  <a key={icon} className="liquid-glass size-11 md:size-14 rounded-xl md:rounded-2xl flex items-center justify-center hover:bg-white hover:text-black transition-all duration-500 group" href="#">
                    <span className="material-symbols-outlined text-xl md:text-3xl group-hover:font-black group-hover:scale-110 transition-all">{icon}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Legal & Versioning */}
        <div className="pt-10 md:pt-12 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6 md:gap-8 text-[9px] md:text-xs text-white/30 font-black uppercase tracking-[0.3em] md:tracking-[0.4em] text-center md:text-left">
          <p>© 2024 NAJIB RAZZAK. QUANTUM CORE READY.</p>
          <div className="flex flex-wrap justify-center items-center gap-6 md:gap-12">
            <a className="hover:text-ios-cyan transition-colors" href="#">PROTOCOLS</a>
            <a className="hover:text-ios-cyan transition-colors" href="#">ARCHIVE</a>
            <a className="hover:text-white transition-colors text-ios-cyan font-[900]" href="#">V_26.0_STABLE</a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
