import React, { useState, useMemo, useEffect } from 'react';
import { APPS } from './constants';
import { Category, AppItem } from './types';
import Navbar from './components/Navbar';
import AppCard from './components/AppCard';
import AdBanner from './components/AdBanner';
import Footer from './components/Footer';
import DownloadPage from './components/DownloadPage';
import Header from './components/Header';
import RecordAppPage from './components/RecordAppPage';

const APPS_PER_PAGE = 8;
const TOKEN_STORAGE_KEY = 'najib_admin_token';

function App() {
  const [apps, setApps] = useState<AppItem[]>(APPS);
  const [activeCategory, setActiveCategory] = useState<Category>('All');
  const [transparencyMode, setTransparencyMode] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedApp, setSelectedApp] = useState<AppItem | null>(null);
  const [isRecordAppOpen, setIsRecordAppOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  // Load shared apps list from backend
  useEffect(() => {
    let active = true;
    fetch('/api/apps')
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          return res.json();
        }
        return null;
      })
      .then((data) => {
        if (active && data && Array.isArray(data.apps)) {
          setApps(data.apps);
        }
      })
      .catch(() => {
        // Fall back to default apps if server is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Verify existing admin session token if present
  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((res) => {
        if (active && !res.ok) {
          setAdminToken(null);
          try {
            sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // ignore network hiccup
      });
    return () => {
      active = false;
    };
  }, [adminToken]);

  const filteredApps = useMemo(() => {
    return apps.filter(app => {
      return activeCategory === 'All' || app.category === activeCategory;
    });
  }, [apps, activeCategory]);

  const totalPages = Math.ceil(filteredApps.length / APPS_PER_PAGE);
  
  const displayedApps = useMemo(() => {
    const startIndex = (currentPage - 1) * APPS_PER_PAGE;
    return filteredApps.slice(startIndex, startIndex + APPS_PER_PAGE);
  }, [filteredApps, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory]);

  useEffect(() => {
    if (currentPage > 1 && currentPage > totalPages) {
      setCurrentPage(Math.max(1, totalPages));
    }
  }, [currentPage, totalPages]);

  useEffect(() => {
    if (transparencyMode) {
      document.documentElement.style.setProperty('--glass-opacity', '0.02');
      document.documentElement.style.setProperty('--blur-strength', '120px');
      document.documentElement.style.setProperty('--glass-border', '0.05');
    } else {
      document.documentElement.style.setProperty('--glass-opacity', '0.04');
      document.documentElement.style.setProperty('--blur-strength', '80px');
      document.documentElement.style.setProperty('--glass-border', '0.1');
    }
  }, [transparencyMode]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGetApp = (app: AppItem) => {
    setIsRecordAppOpen(false);
    setSelectedApp(app);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleRecordApp = () => {
    setSelectedApp(null);
    setIsRecordAppOpen(prev => !prev);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = () => {
    setSelectedApp(null);
    setIsRecordAppOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = (token: string) => {
    setAdminToken(token);
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleAddApp = async (newApp: Omit<AppItem, 'id'>): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) return { ok: false, error: 'Authentication required' };
    try {
      const res = await fetch('/api/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(newApp),
      });
      const data = await res.json();
      if (res.status === 401) {
        handleLogout();
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }
      if (!res.ok || !Array.isArray(data.apps)) {
        return { ok: false, error: data.error || 'Failed to publish app' };
      }
      setApps(data.apps);
      setCurrentPage(1);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while publishing app' };
    }
  };

  const handleUploadIcon = async (dataUrl: string): Promise<{ ok: boolean; url?: string; error?: string }> => {
    if (!adminToken) return { ok: false, error: 'Authentication required' };
    try {
      const res = await fetch('/api/upload-icon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (res.status === 401) {
        handleLogout();
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }
      if (!res.ok || !data.url) {
        return { ok: false, error: data.error || 'Failed to upload icon image' };
      }
      return { ok: true, url: data.url };
    } catch {
      return { ok: false, error: 'Network error while uploading icon' };
    }
  };

  const handleDeleteApp = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) return { ok: false, error: 'Authentication required' };
    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      const data = await res.json();
      if (res.status === 401) {
        handleLogout();
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }
      if (!res.ok || !Array.isArray(data.apps)) {
        return { ok: false, error: data.error || 'Failed to remove app' };
      }
      setApps(data.apps);
      if (selectedApp?.id === id) {
        setSelectedApp(null);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while removing app' };
    }
  };

  const handleResetDefaults = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) return { ok: false, error: 'Authentication required' };
    try {
      const res = await fetch('/api/apps/reset', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      const data = await res.json();
      if (res.status === 401) {
        handleLogout();
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }
      if (!res.ok || !Array.isArray(data.apps)) {
        return { ok: false, error: data.error || 'Failed to restore defaults' };
      }
      setApps(data.apps);
      setCurrentPage(1);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while restoring defaults' };
    }
  };

  return (
    <div className="min-h-screen flex flex-col selection:bg-ios-cyan selection:text-black relative">
      
      {/* Sticky Header */}
      <Header 
        onToggleTransparency={() => setTransparencyMode(!transparencyMode)} 
        isTransparencyEnabled={transparencyMode}
        onOpenRecordApp={handleToggleRecordApp}
        isRecordAppOpen={isRecordAppOpen}
        isAdminAuthenticated={Boolean(adminToken)}
        onGoHome={handleGoHome}
      />

      {/* Category Menu - Placed ABOVE the top ad card */}
      {!selectedApp && !isRecordAppOpen && (
        <header className="px-4 lg:px-20 max-w-[1500px] mx-auto w-full relative z-30 pt-2 md:pt-6">
          <div className="flex flex-col items-center animate-entry">
            <Navbar 
              activeCategory={activeCategory} 
              onCategoryChange={setActiveCategory} 
            />
          </div>
        </header>
      )}

      {/* Top Banner Ad Slot - Below the menu */}
      {!isRecordAppOpen && (
        <div className="max-w-[1500px] mx-auto w-full px-4 lg:px-20 pt-2 pb-6 md:pt-4 md:pb-12 z-10">
          <AdBanner type="header" placement="header" className="mx-auto" />
        </div>
      )}

      {/* Main Layout Grid */}
      <div className={`max-w-[1500px] mx-auto w-full px-4 lg:px-20 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8 md:gap-12 relative z-10 ${isRecordAppOpen ? 'pt-8 md:pt-12' : ''} pb-16 md:pb-24`}>
        
        <main className="flex-1 min-w-0">
          {isRecordAppOpen ? (
            <RecordAppPage
              apps={apps}
              isAuthenticated={Boolean(adminToken)}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onAddApp={handleAddApp}
              onUploadIcon={handleUploadIcon}
              onDeleteApp={handleDeleteApp}
              onResetDefaults={handleResetDefaults}
              onSelectApp={handleGetApp}
              onBack={() => setIsRecordAppOpen(false)}
            />
          ) : selectedApp ? (
            <DownloadPage 
              app={selectedApp} 
              allApps={apps}
              onBack={() => setSelectedApp(null)} 
              onSelectApp={handleGetApp}
            />
          ) : (
            <>
              {/* Content Header */}
              <div className="mb-8 md:mb-14 flex flex-col gap-3 border-b border-white/5 pb-6">
                <div className="flex items-center gap-3">
                  <div className="h-6 md:h-10 w-1 bg-ios-cyan rounded-full"></div>
                  <h3 className="text-2xl md:text-5xl lg:text-6xl font-black text-white tracking-tighter uppercase leading-none text-glow">
                    {activeCategory === 'All' ? 'GLOBAL ARCHIVE' : activeCategory}
                  </h3>
                </div>
                <p className="text-white/30 text-[9px] md:text-[10px] uppercase font-bold tracking-[0.2em] ml-4">
                  RESOURCES: {filteredApps.length} Optimized Nodes Found
                </p>
              </div>

              {displayedApps.length > 0 ? (
                <>
                  {/* RESTORED: grid-cols-2 for mobile "side by side" layout */}
                  <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-6">
                    {displayedApps.map((app, index) => (
                      <React.Fragment key={app.id}>
                        <AppCard 
                          app={app} 
                          index={index} 
                          onGet={handleGetApp}
                        />
                        {/* Native Ad Slot */}
                        {index === 3 && <AdBanner type="in-grid" />}
                      </React.Fragment>
                    ))}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="mt-12 md:mt-20 flex items-center justify-center gap-3">
                      <button 
                        disabled={currentPage === 1}
                        onClick={() => handlePageChange(currentPage - 1)}
                        className="liquid-glass size-10 md:size-12 rounded-xl flex items-center justify-center disabled:opacity-20 hover:bg-white/10 transition-all active:scale-90"
                      >
                        <span className="material-symbols-outlined text-lg">chevron_left</span>
                      </button>
                      
                      <div className="liquid-glass flex items-center gap-1 p-1 rounded-xl border border-white/5">
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className={`h-8 min-w-[32px] md:min-w-[40px] px-2 rounded-lg text-[9px] md:text-[11px] font-black uppercase transition-all duration-300 ${
                              currentPage === page 
                                ? 'bg-white text-black shadow-md' 
                                : 'text-white/30 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                      </div>

                      <button 
                        disabled={currentPage === totalPages}
                        onClick={() => handlePageChange(currentPage + 1)}
                        className="liquid-glass size-10 md:size-12 rounded-xl flex items-center justify-center disabled:opacity-20 hover:bg-white/10 transition-all active:scale-90"
                      >
                        <span className="material-symbols-outlined text-lg">chevron_right</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-40 flex flex-col items-center gap-4 text-center opacity-20">
                   <span className="material-symbols-outlined text-6xl md:text-8xl">search_off</span>
                   <p className="text-sm md:text-xl font-black uppercase tracking-[0.4em]">NO PROTOCOLS IN RANGE</p>
                </div>
              )}
            </>
          )}
        </main>

        {/* Sidebar Sticky Ad */}
        <aside className="relative hidden lg:block">
          <div className="sticky top-28">
            <AdBanner type="vertical" />
          </div>
        </aside>
      </div>

      {/* Bottom Adaptive Banner Ad above Footer */}
      {!isRecordAppOpen && (
        <div className="max-w-[1500px] mx-auto w-full px-4 lg:px-20 pb-8 md:pb-12 relative z-10">
          <AdBanner type="footer" placement="footer" className="mx-auto" />
        </div>
      )}

      <div className={!isRecordAppOpen ? 'pb-20 lg:pb-0' : ''}>
        <Footer />
      </div>

      {/* Mobile Sticky Bottom Adaptive AdMob Banner */}
      {!isRecordAppOpen && <AdBanner type="mobile-anchor" placement="mobile-anchor" />}
    </div>
  );
}

export default App;
