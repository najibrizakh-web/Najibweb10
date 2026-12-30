import React, { useEffect, useState } from 'react';

const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-[calc(174px+env(safe-area-inset-bottom))] lg:bottom-24 left-4 z-[150] liquid-glass px-3.5 py-2 rounded-full border border-amber-400/40 bg-amber-500/20 text-[10px] font-black uppercase tracking-[0.15em] text-amber-200 flex items-center gap-2 shadow-xl">
      <span className="size-2 rounded-full bg-amber-300 animate-pulse" />
      Offline Mode
    </div>
  );
};

export default OfflineIndicator;
