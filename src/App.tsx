import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { APPS } from './constants';
import { Category, AppItem } from './types';
import { auth, googleProvider, OWNER_EMAIL } from './lib/firebase';
import {
  checkMigrationStatus,
  createAppInFirestore,
  deleteAppFromFirestore,
  fetchAppsFromFirestore,
  migrateAppsToFirestore,
  updateAppTutorialVideoInFirestore,
} from './lib/appsRepository';
import {
  createBannerInFirestore,
  deleteBannerFromFirestore,
  fetchBannersFromFirestore,
  seedStarterBannersInFirestore,
} from './lib/bannersRepository';
import { PROMO_SLIDES, PromoSlide } from './config/promoSlides';
import Navbar from './components/Navbar';
import AppCard from './components/AppCard';
import AdBanner from './components/AdBanner';
import DownloadPage from './components/DownloadPage';
import Header from './components/Header';
import RecordAppPage from './components/RecordAppPage';
import OfflineIndicator from './components/OfflineIndicator';
import SearchAndPromo from './components/SearchAndPromo';

const APPS_PER_PAGE = 12;

function extractFriendlyError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Cloud write denied. Click "Verify Cloud" and sign in with your owner Google account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  if (err.message.includes('auth/unauthorized-domain')) {
    return `Add this domain (${window.location.hostname}) in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  return err.message || fallback;
}

function App() {
  const [apps, setApps] = useState<AppItem[]>(APPS);
  const [banners, setBanners] = useState<PromoSlide[]>(PROMO_SLIDES);
  const [bannersFromCloud, setBannersFromCloud] = useState(false);
  const [firestoreHasApps, setFirestoreHasApps] = useState(false);
  const [migrationCompleted, setMigrationCompleted] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [transparencyMode, setTransparencyMode] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedApp, setSelectedApp] = useState<AppItem | null>(null);
  const [isRecordAppOpen, setIsRecordAppOpen] = useState(false);
  // Keep Express admin Bearer token strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  // Firebase Google owner verification state (required for Firestore security rules writes)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudAuthBusy, setCloudAuthBusy] = useState(false);
  const [r2Configured, setR2Configured] = useState<boolean | null>(null);

  const isCloudOwner = Boolean(
    cloudUser && cloudUser.emailVerified && cloudUser.email === OWNER_EMAIL
  );
  const isAdminUnlocked = Boolean(adminToken || isCloudOwner);

  // Track Firebase owner authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
    });
    return unsubscribe;
  }, []);

  // Check backend health for R2 availability (no secrets returned)
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.storage) {
          setR2Configured(Boolean(data.storage.r2Configured));
        }
      })
      .catch(() => {
        if (active) setR2Configured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Check one-time migration sentinel once owner is verified
  useEffect(() => {
    if (!isCloudOwner) return;
    let active = true;
    checkMigrationStatus().then((status) => {
      if (active) {
        setMigrationCompleted(status.completed);
      }
    });
    return () => {
      active = false;
    };
  }, [isCloudOwner]);

  const loadCatalog = useCallback(async () => {
    try {
      const cloudApps = await fetchAppsFromFirestore();
      if (cloudApps.length > 0) {
        setApps(cloudApps);
        setFirestoreHasApps(true);
        return;
      }
      setFirestoreHasApps(false);
    } catch {
      setFirestoreHasApps(false);
    }

    // Storefront fallback while Firestore is still empty before one-time migration
    try {
      const res = await fetch('/api/apps');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (Array.isArray(data.apps) && data.apps.length > 0) {
          setApps(data.apps);
          return;
        }
      }
    } catch {
      // Keep bundled APPS
    }
    setApps(APPS);
  }, []);

  const loadBanners = useCallback(async () => {
    try {
      const cloudBanners = await fetchBannersFromFirestore();
      if (cloudBanners.length > 0) {
        setBanners(cloudBanners);
        setBannersFromCloud(true);
        return;
      }
      setBannersFromCloud(false);
    } catch {
      setBannersFromCloud(false);
    }
    setBanners(PROMO_SLIDES);
  }, []);

  useEffect(() => {
    void loadCatalog();
    void loadBanners();
  }, [loadCatalog, loadBanners]);

  // Verify active in-memory admin session if present
  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((res) => {
        if (active && !res.ok) {
          setAdminToken(null);
        }
      })
      .catch(() => {
        // ignore transient network error
      });
    return () => {
      active = false;
    };
  }, [adminToken]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      const matchesCategory = activeCategory === 'All' || app.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        (app.description || '').toLowerCase().includes(q)
      );
    });
  }, [apps, activeCategory, searchQuery]);

  const totalPages = Math.ceil(filteredApps.length / APPS_PER_PAGE);

  const displayedApps = useMemo(() => {
    const startIndex = (currentPage - 1) * APPS_PER_PAGE;
    return filteredApps.slice(startIndex, startIndex + APPS_PER_PAGE);
  }, [filteredApps, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery]);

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
    setIsRecordAppOpen((prev) => !prev);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = () => {
    setSelectedApp(null);
    setIsRecordAppOpen(false);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCategoryChange = (category: Category) => {
    setActiveCategory(category);
    setSelectedApp(null);
    setIsRecordAppOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = (token: string) => {
    setAdminToken(token);
  };

  const handleLogout = () => {
    setAdminToken(null);
    void signOut(auth).catch(() => undefined);
  };

  const handleVerifyCloudOwner = async (): Promise<{ ok: boolean; error?: string }> => {
    setCloudAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified || cred.user.email !== OWNER_EMAIL) {
        await signOut(auth);
        return {
          ok: false,
          error: `Please sign in with the verified owner account (${OWNER_EMAIL}).`,
        };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: extractFriendlyError(err, 'Google verification was cancelled or failed.'),
      };
    } finally {
      setCloudAuthBusy(false);
    }
  };

  const handleSignOutCloud = async () => {
    await signOut(auth).catch(() => undefined);
  };

  const handleAddApp = async (newApp: Omit<AppItem, 'id'>): Promise<{ ok: boolean; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above to authenticate your owner Google account before publishing to Firestore.',
      };
    }
    try {
      const created = await createAppInFirestore(newApp);
      setApps((prev) => (firestoreHasApps ? [created, ...prev] : [created, ...prev]));
      setFirestoreHasApps(true);
      setCurrentPage(1);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractFriendlyError(err, 'Failed to publish app to Firestore.') };
    }
  };

  const handleUploadIcon = async (
    dataUrl: string
  ): Promise<{ ok: boolean; url?: string; key?: string; error?: string }> => {
    if (!adminToken) {
      return {
        ok: false,
        error:
          'Icon upload to R2 requires backend password login (AI Studio or your Node server). You can continue with a preset gradient icon or paste an image URL.',
      };
    }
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
      return { ok: true, url: data.url, key: typeof data.key === 'string' ? data.key : undefined };
    } catch {
      return { ok: false, error: 'Network error while uploading icon' };
    }
  };

  const uploadApkViaServerMultipart = async (
    file: File,
    onProgress: (percent: number) => void,
    onStageChange?: (stage: string) => void
  ): Promise<{ ok: boolean; url?: string; key?: string; status?: number; error?: string }> => {
    let activeUploadId = '';
    let activeKey = '';
    const abortMultipart = async () => {
      if (!activeUploadId || !activeKey || !adminToken) return;
      await fetch('/api/upload-apk/multipart/abort', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ uploadId: activeUploadId, key: activeKey }),
      }).catch(() => undefined);
    };

    try {
      onStageChange?.('Starting secure server relay upload...');
      const startRes = await fetch('/api/upload-apk/multipart/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ fileName: file.name, sizeBytes: file.size }),
      });
      const startData = await startRes.json().catch(() => ({}));
      if (startRes.status === 401) {
        handleLogout();
        return { ok: false, status: 401, error: 'Session expired. Please sign in again.' };
      }
      if (!startRes.ok || !startData.uploadId || !startData.key || !startData.publicUrl) {
        return {
          ok: false,
          status: startRes.status,
          error: startData.error || `Server relay start failed (HTTP ${startRes.status}).`,
        };
      }

      activeUploadId = startData.uploadId;
      activeKey = startData.key;
      const partSize =
        Number.isFinite(Number(startData.partSize)) && Number(startData.partSize) >= 5 * 1024 * 1024
          ? Number(startData.partSize)
          : 8 * 1024 * 1024;
      const totalParts = Math.ceil(file.size / partSize);
      const completedParts: Array<{ partNumber: number; etag: string }> = [];

      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const start = (partNumber - 1) * partSize;
        const end = Math.min(file.size, start + partSize);
        const chunk = file.slice(start, end);
        onStageChange?.(`Uploading via server relay (part ${partNumber}/${totalParts})...`);

        const partUrl =
          `/api/upload-apk/multipart/part?uploadId=${encodeURIComponent(activeUploadId)}` +
          `&key=${encodeURIComponent(activeKey)}&partNumber=${partNumber}`;

        const partResult = await new Promise<{ etag: string }>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', partUrl, true);
          xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
          xhr.setRequestHeader('Content-Type', 'application/octet-stream');
          xhr.timeout = 180000;
          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable) {
              const overall = start + evt.loaded;
              onProgress(Math.min(99, Math.round((overall / file.size) * 100)));
            }
          };
          xhr.onload = () => {
            let parsed: { etag?: string; error?: string } = {};
            try {
              parsed = JSON.parse(xhr.responseText || '{}');
            } catch {
              // ignore non-JSON body
            }
            if (xhr.status === 401) {
              handleLogout();
              reject({ status: 401, message: 'Session expired. Please sign in again.' });
              return;
            }
            if (xhr.status >= 200 && xhr.status < 300 && parsed.etag) {
              resolve({ etag: parsed.etag });
            } else {
              reject({
                status: xhr.status,
                message: parsed.error || `Part ${partNumber} rejected (HTTP ${xhr.status}).`,
              });
            }
          };
          xhr.onerror = () => {
            reject({ status: 0, message: `Network error uploading part ${partNumber}.` });
          };
          xhr.ontimeout = () => {
            reject({ status: 408, message: `Timed out uploading part ${partNumber}.` });
          };
          xhr.send(chunk);
        });

        completedParts.push({ partNumber, etag: partResult.etag });
      }

      onStageChange?.('Finalizing APK in Cloudflare R2...');
      const completeRes = await fetch('/api/upload-apk/multipart/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          uploadId: activeUploadId,
          key: activeKey,
          parts: completedParts,
        }),
      });
      const completeData = await completeRes.json().catch(() => ({}));
      if (!completeRes.ok || !completeData.url) {
        await abortMultipart();
        return {
          ok: false,
          status: completeRes.status,
          error: completeData.error || `Failed to finalize upload (HTTP ${completeRes.status}).`,
        };
      }

      onProgress(100);
      return { ok: true, url: completeData.url, key: completeData.key || activeKey };
    } catch (err) {
      await abortMultipart();
      const e = err as { status?: number; message?: string };
      return {
        ok: false,
        status: typeof e?.status === 'number' ? e.status : undefined,
        error:
          e?.message ||
          (err instanceof Error ? err.message : 'Network error during server relay upload.'),
      };
    }
  };

  const handleUploadApk = async (
    file: File,
    onProgress: (percent: number) => void,
    onStageChange?: (stage: string) => void
  ): Promise<{
    ok: boolean;
    url?: string;
    key?: string;
    method?: 'direct-r2' | 'server-relay';
    error?: string;
  }> => {
    if (!adminToken) {
      return {
        ok: false,
        error:
          'Direct R2 APK upload requires backend password login (AI Studio or your Node server). You can still paste an external APK download URL below.',
      };
    }
    if (!file.name.toLowerCase().endsWith('.apk')) {
      return { ok: false, error: 'Please select a valid .apk file.' };
    }
    if (file.size <= 0 || file.size > 250 * 1024 * 1024) {
      return { ok: false, error: 'APK file size must be between 1 byte and 250 MB.' };
    }

    let directFailureDetail = '';

    // Attempt 1: Direct presigned PUT to Cloudflare R2 (fast path, minimal exact signed headers)
    try {
      onStageChange?.('Preparing direct R2 upload...');
      const res = await fetch('/api/upload-apk-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          fileName: file.name,
          sizeBytes: file.size,
          contentType: 'application/octet-stream',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleLogout();
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }

      if (!res.ok || !data.uploadUrl || !data.publicUrl || !data.key) {
        directFailureDetail = `Presigned URL error (HTTP ${res.status}): ${data.error || 'Missing uploadUrl'}`;
      } else {
        let parsedUrl: URL | null = null;
        try {
          parsedUrl = new URL(data.uploadUrl);
        } catch {
          parsedUrl = null;
        }

        if (!parsedUrl || (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:')) {
          directFailureDetail = 'Presigned URL was malformed.';
        } else {
          const signedContentType =
            typeof data.contentType === 'string' && data.contentType.trim()
              ? data.contentType.trim()
              : 'application/octet-stream';

          onStageChange?.('Uploading directly to Cloudflare R2...');
          const directOk = await new Promise<{ ok: true } | { ok: false; detail: string }>((resolve) => {
            const xhr = new XMLHttpRequest();
            xhr.open('PUT', data.uploadUrl, true);
            // Send ONLY the exact Content-Type header that was signed — no extra unsigned headers
            xhr.setRequestHeader('Content-Type', signedContentType);
            xhr.timeout = 180000;
            xhr.upload.onprogress = (evt) => {
              if (evt.lengthComputable) {
                onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
              }
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                onProgress(100);
                resolve({ ok: true });
                return;
              }
              const xmlCode = /<Code>([^<]+)<\/Code>/.exec(xhr.responseText || '')?.[1];
              const reason = xmlCode ? `${xmlCode}` : xhr.statusText || 'Rejected by storage';
              resolve({
                ok: false,
                detail: `Direct R2 PUT rejected (HTTP ${xhr.status}: ${reason})`,
              });
            };
            xhr.onerror = () => {
              resolve({
                ok: false,
                detail: 'Direct R2 PUT blocked (CORS/network error, HTTP 0)',
              });
            };
            xhr.ontimeout = () => {
              resolve({
                ok: false,
                detail: 'Direct R2 PUT timed out',
              });
            };
            xhr.send(file);
          });

          if (directOk.ok) {
            return { ok: true, url: data.publicUrl, key: data.key, method: 'direct-r2' };
          }
          directFailureDetail = directOk.detail;
        }
      }
    } catch (err) {
      directFailureDetail = `Direct R2 request failed (${err instanceof Error ? err.message : 'network error'})`;
    }

    // Attempt 2: Automatic fallback via backend multipart relay (bypasses iframe CORS & 32MB body limits)
    onProgress(0);
    onStageChange?.('Direct upload unavailable — retrying via secure server relay...');
    const fallback = await uploadApkViaServerMultipart(file, onProgress, onStageChange);
    if (fallback.ok && fallback.url && fallback.key) {
      return { ok: true, url: fallback.url, key: fallback.key, method: 'server-relay' };
    }

    const fallbackStatus = fallback.status ? ` (HTTP ${fallback.status})` : '';
    return {
      ok: false,
      error: `${directFailureDetail}. Server relay fallback also failed${fallbackStatus}: ${
        fallback.error || 'Unknown upload error'
      }.`,
    };
  };

  const handleDeleteStorageObject = async (key: string): Promise<void> => {
    if (!adminToken || !key) return;
    try {
      await fetch('/api/storage/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ key }),
      });
    } catch {
      // Non-fatal cleanup attempt
    }
  };

  const handleDeleteApp = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above to authenticate your owner Google account before removing apps.',
      };
    }
    const target = apps.find((item) => item.id === id);
    try {
      await deleteAppFromFirestore(id);
      if (target?.iconStorageKey) {
        await handleDeleteStorageObject(target.iconStorageKey);
      }
      if (target?.apkStorageKey) {
        await handleDeleteStorageObject(target.apkStorageKey);
      }
      setApps((prev) => prev.filter((item) => item.id !== id));
      if (selectedApp?.id === id) {
        setSelectedApp(null);
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractFriendlyError(err, 'Failed to remove app from Firestore.') };
    }
  };

  const handleUpdateAppVideo = async (
    id: string,
    rawVideoInput: string
  ): Promise<{ ok: boolean; tutorialVideoUrl?: string; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above to authenticate your owner Google account before updating tutorial videos.',
      };
    }
    try {
      const tutorialVideoUrl = await updateAppTutorialVideoInFirestore(id, rawVideoInput);
      setApps((prev) =>
        prev.map((item) => (item.id === id ? { ...item, tutorialVideoUrl } : item))
      );
      setSelectedApp((prev) =>
        prev && prev.id === id ? { ...prev, tutorialVideoUrl } : prev
      );
      return { ok: true, tutorialVideoUrl };
    } catch (err) {
      return {
        ok: false,
        error: extractFriendlyError(err, 'Failed to update tutorial video in Firestore.'),
      };
    }
  };

  const handleAddBanner = async (
    input: Omit<PromoSlide, 'id'>
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above to sign in with your owner Google account before saving banners.',
      };
    }
    try {
      const created = await createBannerInFirestore(input);
      setBanners((prev) => (bannersFromCloud ? [created, ...prev] : [created]));
      setBannersFromCloud(true);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractFriendlyError(err, 'Failed to save banner to Firestore.') };
    }
  };

  const handleDeleteBanner = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above to sign in with your owner Google account before removing banners.',
      };
    }
    try {
      await deleteBannerFromFirestore(id);
      setBanners((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (next.length === 0) {
          setBannersFromCloud(false);
          return PROMO_SLIDES;
        }
        return next;
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractFriendlyError(err, 'Failed to remove banner from Firestore.') };
    }
  };

  const handleSeedBanners = async (
    slides: PromoSlide[]
  ): Promise<{ ok: boolean; count?: number; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above before saving starter slides to Firestore.',
      };
    }
    try {
      const count = await seedStarterBannersInFirestore(slides);
      await loadBanners();
      return { ok: true, count };
    } catch (err) {
      return { ok: false, error: extractFriendlyError(err, 'Failed to save starter banners to Firestore.') };
    }
  };

  const handleMigrateToFirestore = async (): Promise<{ ok: boolean; count?: number; error?: string }> => {
    if (!isCloudOwner) {
      return {
        ok: false,
        error: 'Click "Verify Cloud" above before migrating existing apps to Firestore.',
      };
    }
    try {
      let source = apps;
      try {
        const res = await fetch('/api/apps');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.apps) && data.apps.length > 0) {
            source = data.apps;
          }
        }
      } catch {
        // Use currently loaded list
      }
      const migratedCount = await migrateAppsToFirestore(source);
      setMigrationCompleted(true);
      await loadCatalog();
      return { ok: true, count: migratedCount };
    } catch (err) {
      return {
        ok: false,
        error: extractFriendlyError(err, 'Failed to migrate apps to Firestore.'),
      };
    }
  };

  const handleResetDefaults = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) {
      return {
        ok: false,
        error: 'Restoring local defaults requires backend password login (AI Studio or your Node server).',
      };
    }
    if (firestoreHasApps) {
      return {
        ok: false,
        error:
          'Cloud catalog is active in Firestore. Delete individual apps from the list to avoid overwriting permanent cloud records.',
      };
    }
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
        isAdminAuthenticated={isAdminUnlocked}
        onGoHome={handleGoHome}
      />

      {/* Search Bar & Trending/Sponsored Promo Card Box (replaces old top category menu) */}
      {!selectedApp && !isRecordAppOpen && (
        <div className="w-full relative z-30 pt-4 pb-6 md:pt-7 md:pb-10">
          <SearchAndPromo
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            slides={banners}
          />
        </div>
      )}

      {/* Keep header AdBanner on Download detail page */}
      {selectedApp && !isRecordAppOpen && (
        <div className="max-w-[1500px] mx-auto w-full px-4 lg:px-20 pt-4 pb-6 md:pt-6 md:pb-10 z-10">
          <AdBanner type="header" placement="header" className="mx-auto" />
        </div>
      )}

      {/* Main Layout Grid */}
      <div className={`max-w-[1500px] mx-auto w-full px-4 lg:px-20 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8 md:gap-12 relative z-10 ${isRecordAppOpen ? 'pt-8 md:pt-12' : ''} pb-12 md:pb-20`}>
        
        <main className="flex-1 min-w-0">
          {isRecordAppOpen ? (
            <RecordAppPage
              apps={apps}
              banners={banners}
              bannersFromCloud={bannersFromCloud}
              adminToken={adminToken}
              isAuthenticated={isAdminUnlocked}
              isCloudOwner={isCloudOwner}
              cloudAuthBusy={cloudAuthBusy}
              firestoreHasApps={firestoreHasApps}
              migrationCompleted={migrationCompleted}
              r2Configured={r2Configured}
              onVerifyCloudOwner={handleVerifyCloudOwner}
              onSignOutCloud={handleSignOutCloud}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onAddApp={handleAddApp}
              onUploadIcon={handleUploadIcon}
              onUploadApk={handleUploadApk}
              onDeleteStorageObject={handleDeleteStorageObject}
              onDeleteApp={handleDeleteApp}
              onUpdateAppVideo={handleUpdateAppVideo}
              onAddBanner={handleAddBanner}
              onDeleteBanner={handleDeleteBanner}
              onSeedBanners={handleSeedBanners}
              onMigrateToFirestore={handleMigrateToFirestore}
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
                  <h3 className="text-2xl md:text-5xl lg:text-6xl font-black text-white tracking-tighter uppercase leading-none text-glow break-words">
                    {searchQuery.trim()
                      ? `SEARCH: ${searchQuery.trim()}`
                      : activeCategory === 'All'
                      ? 'GLOBAL ARCHIVE'
                      : activeCategory}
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

      {/* Bottom Adaptive Banner Ad above bottom navigation */}
      {!isRecordAppOpen && (
        <div className="max-w-[1500px] mx-auto w-full px-4 lg:px-20 pb-[calc(174px+env(safe-area-inset-bottom))] lg:pb-[96px] relative z-10">
          <AdBanner type="footer" placement="footer" className="mx-auto" />
        </div>
      )}

      {isRecordAppOpen && <div className="h-[88px]" />}

      {/* Mobile Sticky Bottom Adaptive AdMob Banner above bottom navigation */}
      {!isRecordAppOpen && <AdBanner type="mobile-anchor" placement="mobile-anchor" />}

      {/* Fixed Bottom App Categories Navigation */}
      <Navbar
        activeCategory={activeCategory}
        onCategoryChange={handleCategoryChange}
      />

      <OfflineIndicator />
    </div>
  );
}

export default App;
