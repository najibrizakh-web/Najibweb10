import React, { useState, useMemo, useEffect } from 'react';
import { AppItem, Category } from '../types';
import { PromoSlide } from '../config/promoSlides';
import BannerManagerPanel from './BannerManagerPanel';
import {
  extractYouTubeVideoId,
  getYouTubePlayerUrl,
  normalizeYouTubeEmbedUrl,
} from '../lib/youtube';

interface RecordAppPageProps {
  apps: AppItem[];
  banners: PromoSlide[];
  bannersFromCloud: boolean;
  adminToken: string | null;
  isAuthenticated: boolean;
  isCloudOwner: boolean;
  cloudAuthBusy: boolean;
  firestoreHasApps: boolean;
  migrationCompleted: boolean;
  r2Configured: boolean | null;
  onVerifyCloudOwner: () => Promise<{ ok: boolean; error?: string }>;
  onSignOutCloud: () => Promise<void>;
  onLoginSuccess: (token: string) => void;
  onLogout: () => void;
  onAddApp: (newApp: Omit<AppItem, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  onUploadIcon: (dataUrl: string) => Promise<{ ok: boolean; url?: string; key?: string; error?: string }>;
  onUploadApk: (
    file: File,
    onProgress: (percent: number) => void,
    onStageChange?: (stage: string) => void
  ) => Promise<{
    ok: boolean;
    url?: string;
    key?: string;
    method?: 'direct-r2' | 'server-relay';
    error?: string;
  }>;
  onDeleteStorageObject: (key: string) => Promise<void>;
  onDeleteApp: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateApp: (id: string, updatedApp: Omit<AppItem, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAppVideo: (
    id: string,
    rawVideoInput: string
  ) => Promise<{ ok: boolean; tutorialVideoUrl?: string; error?: string }>;
  onAddBanner: (input: Omit<PromoSlide, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  onDeleteBanner: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onSeedBanners: (slides: PromoSlide[]) => Promise<{ ok: boolean; count?: number; error?: string }>;
  onMigrateToFirestore: () => Promise<{ ok: boolean; count?: number; error?: string }>;
  onResetDefaults: () => Promise<{ ok: boolean; error?: string }>;
  onSelectApp: (app: AppItem) => void;
  onBack: () => void;
}

const APP_CATEGORIES: Exclude<Category, 'All'>[] = ['AI', 'Security', 'Gaming', 'Earning', 'Iconic'];

const ICON_PRESETS = [
  'psychology',
  'shield_lock',
  'sports_esports',
  'currency_exchange',
  'auto_awesome',
  'rocket_launch',
  'terminal',
  'hub',
  'verified',
  'payments',
  'palette',
  'biotech',
  'cyclone',
  'window',
  'bolt',
  'cloud_download',
];

const GRADIENT_PRESETS = [
  { label: 'Cyber Blue', value: 'from-blue-600 to-cyan-400', iconColor: 'text-white' },
  { label: 'Purple Void', value: 'from-purple-800 to-indigo-950', iconColor: 'text-purple-200' },
  { label: 'Titanium Dark', value: 'from-slate-800 to-slate-950', iconColor: 'text-cyan-400' },
  { label: 'Emerald Earn', value: 'from-emerald-600 to-emerald-950', iconColor: 'text-emerald-200' },
  { label: 'Iconic Prism', value: 'from-blue-500 via-purple-500 to-pink-500', iconColor: 'text-white' },
  { label: 'Rose Quantum', value: 'from-rose-700 to-rose-950', iconColor: 'text-rose-200' },
  { label: 'Amber Forge', value: 'from-amber-500 to-orange-800', iconColor: 'text-white' },
  { label: 'Neon Wave', value: 'from-cyan-400 to-blue-600', iconColor: 'text-white' },
];

const RecordAppPage: React.FC<RecordAppPageProps> = ({
  apps,
  banners,
  bannersFromCloud,
  adminToken,
  isAuthenticated,
  isCloudOwner,
  cloudAuthBusy,
  firestoreHasApps,
  migrationCompleted,
  r2Configured,
  onVerifyCloudOwner,
  onSignOutCloud,
  onLoginSuccess,
  onLogout,
  onAddApp,
  onUploadIcon,
  onUploadApk,
  onDeleteStorageObject,
  onDeleteApp,
  onUpdateApp,
  onUpdateAppVideo,
  onAddBanner,
  onDeleteBanner,
  onSeedBanners,
  onMigrateToFirestore,
  onResetDefaults,
  onSelectApp,
  onBack,
}) => {
  // Login Gate State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [authConfigured, setAuthConfigured] = useState<boolean | null>(null);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);

  // Dashboard State
  const [activeTab, setActiveTab] = useState<'add' | 'banners' | 'manage'>('add');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cloudNotice, setCloudNotice] = useState('');
  const [migrating, setMigrating] = useState(false);
  const [manageMessage, setManageMessage] = useState('');
  const [manageError, setManageError] = useState('');

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Exclude<Category, 'All'>>('AI');
  const [version, setVersion] = useState('1.0.0');
  const [size, setSize] = useState('48 MB');
  const [downloads, setDownloads] = useState('1.0K');
  const [rating, setRating] = useState('4.9');
  const [icon, setIcon] = useState('psychology');
  const [iconImage, setIconImage] = useState<string>('');
  const [iconStorageKey, setIconStorageKey] = useState<string>('');
  const [iconFileName, setIconFileName] = useState<string>('');
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [gradientIndex, setGradientIndex] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [apkStorageKey, setApkStorageKey] = useState('');
  const [apkFileName, setApkFileName] = useState('');
  const [uploadingApk, setUploadingApk] = useState(false);
  const [apkProgress, setApkProgress] = useState(0);
  const [apkStage, setApkStage] = useState('');
  const [apkUploadMethod, setApkUploadMethod] = useState<'direct-r2' | 'server-relay' | null>(null);
  const [apkUploadError, setApkUploadError] = useState('');
  const [lastApkFile, setLastApkFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [tutorialVideoInput, setTutorialVideoInput] = useState('');
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [originalIconKey, setOriginalIconKey] = useState<string>('');
  const [originalApkKey, setOriginalApkKey] = useState<string>('');
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // AI Play Store Auto-Fill State
  const [playUrl, setPlayUrl] = useState('');
  const [aiPlayBusy, setAiPlayBusy] = useState(false);
  const [aiPlayError, setAiPlayError] = useState('');
  const [aiPlaySuccess, setAiPlaySuccess] = useState('');
  const [aiPlaySources, setAiPlaySources] = useState<Array<{ url: string; title?: string }>>([]);

  // Manage List State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<Category>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editingVideoInput, setEditingVideoInput] = useState('');
  const [savingVideoId, setSavingVideoId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Check whether server admin credentials are already configured
  useEffect(() => {
    if (isAuthenticated) return;
    let active = true;
    fetch('/api/admin/status')
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          if (active) {
            setBackendAvailable(false);
            setAuthConfigured(true);
          }
          return;
        }
        const data = await res.json();
        if (active) {
          setBackendAvailable(true);
          if (data && typeof data.configured === 'boolean') {
            setAuthConfigured(data.configured);
          }
        }
      })
      .catch(() => {
        if (active) {
          setBackendAvailable(false);
          setAuthConfigured(true);
        }
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const selectedGradient = GRADIENT_PRESETS[gradientIndex] || GRADIENT_PRESETS[0];

  const filteredManagedApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      const matchesCat = filterCategory === 'All' || app.category === filterCategory;
      const matchesQuery =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        (app.description || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [apps, searchQuery, filterCategory]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const isSetupMode = authConfigured === false;

    if (!username.trim() || !password) {
      setLoginError('Please enter both username and password.');
      return;
    }

    if (isSetupMode) {
      if (password.length < 8) {
        setLoginError('Choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setLoginError('Passwords do not match.');
        return;
      }
    }

    setLoggingIn(true);
    try {
      const endpoint = isSetupMode ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setBackendAvailable(false);
        setLoginError(
          'Password login requires the Express backend server (/api). On Cloudflare Pages or the APK, tap "Sign in with Google (Owner)" below.'
        );
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Invalid username or password.');
        return;
      }
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setAuthConfigured(true);
      setBackendAvailable(true);
      onLoginSuccess(data.token);
    } catch {
      setLoginError(
        'Unable to reach the login server. If you are on Cloudflare Pages or the APK, use "Sign in with Google (Owner)" below.'
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const resetFormFields = () => {
    setName('');
    setCategory('AI');
    setVersion('1.0.0');
    setSize('48 MB');
    setDownloads('1.0K');
    setRating('4.9');
    setIcon('psychology');
    setGradientIndex(0);
    setDescription('');
    setTutorialVideoInput('');
    setDownloadUrl('');
    setApkStorageKey('');
    setApkFileName('');
    setApkProgress(0);
    setApkStage('');
    setApkUploadMethod(null);
    setApkUploadError('');
    setLastApkFile(null);
    setIconImage('');
    setIconStorageKey('');
    setIconFileName('');
    setPlayUrl('');
    setAiPlaySuccess('');
    setAiPlayError('');
    setAiPlaySources([]);
    setEditingAppId(null);
    setOriginalIconKey('');
    setOriginalApkKey('');
  };

  const handleStartEditApp = (app: AppItem) => {
    setFormError('');
    setSuccessMsg('');
    setManageError('');
    setManageMessage('');
    setConfirmDeleteId(null);
    setEditingVideoId(null);
    setEditingVideoInput('');

    setEditingAppId(app.id);
    setName(app.name || '');
    const safeCat = APP_CATEGORIES.includes(app.category as Exclude<Category, 'All'>)
      ? (app.category as Exclude<Category, 'All'>)
      : 'AI';
    setCategory(safeCat);
    setVersion(app.version || '1.0.0');
    setSize(app.size || '32 MB');
    setDownloads(app.downloads || '1.0K');
    setRating(String(app.rating || 4.8));
    setIcon(app.icon || 'apps');
    setIconImage(app.iconImage || '');
    setIconStorageKey(app.iconStorageKey || '');
    setOriginalIconKey(app.iconStorageKey || '');
    setIconFileName(app.iconImage ? 'Current Icon' : '');
    const matchedGradientIdx = GRADIENT_PRESETS.findIndex((p) => p.value === app.gradient);
    setGradientIndex(matchedGradientIdx >= 0 ? matchedGradientIdx : 0);
    setDownloadUrl(app.downloadUrl || '');
    setApkStorageKey(app.apkStorageKey || '');
    setOriginalApkKey(app.apkStorageKey || '');
    setApkFileName(app.apkStorageKey ? 'Current APK File' : '');
    setApkProgress(0);
    setApkStage('');
    setApkUploadMethod(null);
    setApkUploadError('');
    setLastApkFile(null);
    setDescription(app.description || '');
    setTutorialVideoInput(app.tutorialVideoUrl || '');
    setPlayUrl('');
    setAiPlayError('');
    setAiPlaySuccess('');
    setAiPlaySources([]);

    setActiveTab('add');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    resetFormFields();
    setFormError('');
    setSuccessMsg('');
    setActiveTab('manage');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter an app name.');
      return;
    }

    const rawVideo = tutorialVideoInput.trim();
    const normalizedVideo = rawVideo ? normalizeYouTubeEmbedUrl(rawVideo) : null;
    if (rawVideo && !normalizedVideo) {
      setFormError('Invalid YouTube tutorial video. Paste a YouTube link or <iframe> embed code.');
      return;
    }

    const parsedRating = Math.min(5, Math.max(1, parseFloat(rating) || 4.8));
    const appPayload: Omit<AppItem, 'id'> = {
      name: trimmedName.toUpperCase(),
      category,
      rating: Number(parsedRating.toFixed(1)),
      downloads: downloads.trim() || '1.0K',
      icon: icon.trim() || 'apps',
      iconImage: iconImage || undefined,
      iconStorageKey: iconStorageKey || undefined,
      gradient: selectedGradient.value,
      iconColor: selectedGradient.iconColor,
      version: version.trim() || '1.0.0',
      size: size.trim() || '32 MB',
      description:
        description.trim() ||
        `${trimmedName} — curated ${category} protocol optimized for high-speed performance.`,
      downloadUrl: downloadUrl.trim() || undefined,
      apkStorageKey: apkStorageKey || undefined,
      tutorialVideoUrl: normalizedVideo || undefined,
    };

    setSubmitting(true);
    const result = editingAppId
      ? await onUpdateApp(editingAppId, appPayload)
      : await onAddApp(appPayload);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(
        result.error || (editingAppId ? 'Failed to save app changes.' : 'Failed to publish app.')
      );
      return;
    }

    const wasEditing = Boolean(editingAppId);
    resetFormFields();
    setSuccessMsg(
      wasEditing
        ? `"${trimmedName.toUpperCase()}" has been updated!`
        : `"${trimmedName.toUpperCase()}" has been published to ${category}!`
    );
  };

  const handleFetchPlayStore = async () => {
    setAiPlayError('');
    setAiPlaySuccess('');
    setAiPlaySources([]);

    if (!adminToken) {
      setAiPlayError(
        'AI Play Store lookup requires backend password login (open via AI Studio or your Node server with GEMINI_API_KEY).'
      );
      return;
    }

    const trimmed = playUrl.trim();
    if (!trimmed) {
      setAiPlayError('Paste a Google Play Store link first (https://play.google.com/store/apps/details?id=...).');
      return;
    }

    setAiPlayBusy(true);
    try {
      const res = await fetch('/api/ai/playstore-info', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ url: trimmed }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setAiPlayError('AI endpoint requires the Express backend server (/api).');
        return;
      }
      const payload = await res.json();
      if (!res.ok || !payload.data) {
        setAiPlayError(payload.error || 'Could not fetch app details from that Play Store link.');
        return;
      }

      const info = payload.data as {
        name?: string;
        category?: Exclude<Category, 'All'>;
        version?: string;
        size?: string;
        downloads?: string;
        rating?: number;
        description?: string;
        icon?: string;
        downloadUrl?: string;
      };

      if (info.name) setName(info.name);
      if (info.category && APP_CATEGORIES.includes(info.category)) setCategory(info.category);
      if (info.version) setVersion(info.version);
      if (info.size) setSize(info.size);
      if (info.downloads) setDownloads(info.downloads);
      if (typeof info.rating === 'number' && Number.isFinite(info.rating)) {
        setRating(info.rating.toFixed(1));
      }
      if (info.description) setDescription(info.description);
      if (info.icon) setIcon(info.icon);
      if (info.downloadUrl) {
        setDownloadUrl(info.downloadUrl);
        setApkStorageKey('');
        setApkFileName('');
      }
      if (Array.isArray(payload.sources)) {
        setAiPlaySources(payload.sources);
      }
      setAiPlaySuccess(
        `Filled details for "${info.name || 'app'}" from Google Search — review and tap Publish App!`
      );
    } catch {
      setAiPlayError('Network error while searching Play Store info with AI.');
    } finally {
      setAiPlayBusy(false);
    }
  };

  const handleIconFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFormError('');
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setFormError('Please select a PNG, JPG, WEBP, or GIF image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Icon image must be 5MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setFormError('Could not read the selected image file.');
        return;
      }
      setUploadingIcon(true);
      const uploaded = await onUploadIcon(dataUrl);
      setUploadingIcon(false);

      if (!uploaded.ok || !uploaded.url) {
        setFormError(uploaded.error || 'Failed to upload icon image.');
        return;
      }

      if (iconStorageKey && iconStorageKey !== originalIconKey) {
        void onDeleteStorageObject(iconStorageKey);
      }
      setIconImage(uploaded.url);
      setIconStorageKey(uploaded.key || '');
      setIconFileName(file.name);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runApkUpload = async (file: File) => {
    setFormError('');
    setApkUploadError('');
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setApkUploadError('Please select an Android .apk package file.');
      return;
    }
    if (file.size > 250 * 1024 * 1024) {
      setApkUploadError('APK file must be 250MB or smaller.');
      return;
    }

    setLastApkFile(file);
    setUploadingApk(true);
    setApkProgress(0);
    setApkStage('Preparing upload...');
    const uploaded = await onUploadApk(
      file,
      (pct) => setApkProgress(pct),
      (stage) => setApkStage(stage)
    );
    setUploadingApk(false);
    setApkStage('');

    if (!uploaded.ok || !uploaded.url) {
      setApkProgress(0);
      setApkUploadError(uploaded.error || 'Failed to upload APK file.');
      return;
    }

    if (apkStorageKey && apkStorageKey !== originalApkKey) {
      void onDeleteStorageObject(apkStorageKey);
    }
    setDownloadUrl(uploaded.url);
    setApkStorageKey(uploaded.key || '');
    setApkFileName(file.name);
    setApkUploadMethod(uploaded.method || null);
    setApkUploadError('');
    const sizeMb = Math.max(0.1, file.size / (1024 * 1024));
    setSize(sizeMb >= 10 ? `${Math.round(sizeMb)} MB` : `${sizeMb.toFixed(1)} MB`);
  };

  const handleApkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await runApkUpload(file);
  };

  const handleRemoveApk = () => {
    const keyToDelete = apkStorageKey;
    setApkStorageKey('');
    setApkFileName('');
    setApkProgress(0);
    setApkStage('');
    setApkUploadMethod(null);
    setApkUploadError('');
    setLastApkFile(null);
    setDownloadUrl('');
    if (keyToDelete && keyToDelete !== originalApkKey) {
      void onDeleteStorageObject(keyToDelete);
    }
  };

  const handleRemoveIcon = () => {
    const keyToDelete = iconStorageKey;
    setIconImage('');
    setIconStorageKey('');
    setIconFileName('');
    if (keyToDelete && keyToDelete !== originalIconKey) {
      void onDeleteStorageObject(keyToDelete);
    }
  };

  // Private Lock Screen when visitor is not authenticated
  if (!isAuthenticated) {
    return (
      <div className="w-full animate-entry">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-white/40 hover:text-white transition-colors mb-6 md:mb-10 uppercase font-black text-[9px] md:text-[10px] tracking-[0.3em] group"
        >
          <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">
            arrow_back
          </span>
          Return to Archive
        </button>

        <div className="max-w-md mx-auto liquid-glass rounded-[2rem] md:rounded-[2.5rem] p-6 sm:p-10 border border-white/15 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ios-cyan/50 to-transparent"></div>

          <div className="flex flex-col items-center text-center gap-3 mb-8">
            <div className="size-16 rounded-2xl bg-gradient-to-br from-ios-blue to-ios-cyan flex items-center justify-center shadow-[0_0_30px_rgba(0,229,255,0.25)] ring-1 ring-white/25">
              <span className="material-symbols-outlined text-3xl text-white">shield_lock</span>
            </div>
            <div className="inline-flex px-3 py-1 rounded-full bg-white/5 border border-white/10 mt-1">
              <span className="text-[9px] font-black uppercase tracking-[0.25em] text-ios-cyan">
                Private Owner Access
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tighter uppercase text-glow">
              {authConfigured === false ? 'Create Admin Access' : 'Record App Locked'}
            </h2>
            <p className="text-xs text-white/45 font-medium max-w-xs">
              {authConfigured === false
                ? 'One-time setup: choose your private admin username and password (min 8 characters) to lock this panel.'
                : 'This management panel is restricted to the site owner. Enter your admin credentials to add or remove apps.'}
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {loginError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs font-bold text-rose-200 flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                {loginError}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Username
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2 text-lg">
                  person
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none pl-10 pr-4 py-3 text-sm font-bold text-white placeholder:text-white/25"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Password
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2 text-lg">
                  key
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authConfigured === false ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authConfigured === false ? 'Min 8 characters' : 'Enter password'}
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none pl-10 pr-11 py-3 text-sm font-bold text-white placeholder:text-white/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <span className="material-symbols-outlined text-lg">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {authConfigured === false && (
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Confirm Password
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2 text-lg">
                    lock
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none pl-10 pr-4 py-3 text-sm font-bold text-white placeholder:text-white/25"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="mt-2 w-full bg-white text-black font-black py-3.5 rounded-2xl text-xs uppercase tracking-[0.25em] hover:bg-ios-cyan hover:scale-[1.01] active:scale-95 transition-all shadow-[0_10px_30px_rgba(255,255,255,0.18)] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg">
                {loggingIn ? 'hourglass_top' : 'lock_open'}
              </span>
              {loggingIn
                ? 'Verifying...'
                : authConfigured === false
                ? 'Save & Unlock Admin'
                : 'Unlock Record App'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10"></div>
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/35">
              Or Cloud Owner
            </span>
            <div className="h-px flex-1 bg-white/10"></div>
          </div>

          <button
            type="button"
            disabled={cloudAuthBusy}
            onClick={async () => {
              setLoginError('');
              const res = await onVerifyCloudOwner();
              if (!res.ok && res.error) {
                setLoginError(res.error);
              }
            }}
            className="w-full liquid-glass border border-ios-cyan/35 hover:border-ios-cyan/70 hover:bg-ios-cyan/10 text-white font-black py-3.5 rounded-2xl text-[11px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-lg text-ios-cyan">
              {cloudAuthBusy ? 'hourglass_top' : 'verified_user'}
            </span>
            {cloudAuthBusy ? 'Signing in...' : 'Sign in with Google (Owner)'}
          </button>

          {backendAvailable === false && (
            <p className="mt-3 text-center text-[10px] leading-relaxed text-amber-200/80 font-medium">
              Password login needs the Node backend server (/api). Use Google Sign-In above on Cloudflare Pages or the APK.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full animate-entry">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-10">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-white/40 hover:text-white transition-colors uppercase font-black text-[9px] md:text-[10px] tracking-[0.3em] group"
        >
          <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">
            arrow_back
          </span>
          Return to Archive
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-black uppercase tracking-[0.2em] text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-400"></span>
            Admin Unlocked
          </span>

          {isCloudOwner ? (
            <button
              type="button"
              onClick={async () => {
                setCloudNotice('');
                await onSignOutCloud();
              }}
              title="Signed in as verified Firestore owner (click to sign out)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-ios-cyan/15 border border-ios-cyan/40 text-[9px] font-black uppercase tracking-[0.2em] text-ios-cyan hover:bg-ios-cyan/25 transition-all"
            >
              <span className="material-symbols-outlined text-xs">cloud_done</span>
              Cloud Synced
            </button>
          ) : (
            <button
              type="button"
              disabled={cloudAuthBusy}
              onClick={async () => {
                setCloudNotice('');
                const res = await onVerifyCloudOwner();
                if (!res.ok && res.error) {
                  setCloudNotice(res.error);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-[9px] font-black uppercase tracking-[0.2em] text-amber-200 hover:bg-amber-500/25 transition-all disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-xs">
                {cloudAuthBusy ? 'hourglass_top' : 'cloud_upload'}
              </span>
              {cloudAuthBusy ? 'Verifying...' : 'Verify Cloud'}
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="liquid-glass px-3.5 py-1.5 rounded-full border border-white/15 hover:border-rose-400/50 text-[9px] font-black uppercase tracking-[0.2em] text-white/70 hover:text-rose-300 flex items-center gap-1.5 transition-all"
          >
            <span className="material-symbols-outlined text-sm">lock</span>
            Lock
          </button>
        </div>
      </div>

      {cloudNotice && (
        <div className="mb-6 rounded-xl bg-amber-500/15 border border-amber-400/35 px-4 py-3 text-xs font-bold text-amber-100 flex items-center gap-2">
          <span className="material-symbols-outlined text-base">info</span>
          {cloudNotice}
        </div>
      )}

      {/* Page Title */}
      <div className="mb-8 md:mb-12 flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-white/5 pb-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="h-6 md:h-10 w-1 bg-ios-cyan rounded-full"></div>
            <h2 className="text-2xl md:text-5xl font-black text-white tracking-tighter uppercase leading-none text-glow">
              RECORD APP
            </h2>
          </div>
          <p className="text-white/40 text-[10px] md:text-xs uppercase font-bold tracking-[0.2em] ml-4">
            APP REGISTRY: {apps.length} ACTIVE APPS IN MARKETPLACE
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="liquid-glass inline-flex flex-wrap p-1.5 rounded-2xl border border-white/10 self-start sm:self-auto gap-1">
          <button
            type="button"
            onClick={() => {
              if (editingAppId) {
                resetFormFields();
                setFormError('');
                setSuccessMsg('');
              }
              setActiveTab('add');
            }}
            className={`px-3.5 md:px-5 py-2.5 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-[0.15em] flex items-center gap-1.5 transition-all ${
              activeTab === 'add'
                ? 'bg-white text-black shadow-lg'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-base">
              {editingAppId ? 'edit' : 'add_circle'}
            </span>
            {editingAppId ? 'Edit App' : 'Add App'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (editingAppId) resetFormFields();
              setActiveTab('banners');
            }}
            className={`px-3.5 md:px-5 py-2.5 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-[0.15em] flex items-center gap-1.5 transition-all ${
              activeTab === 'banners'
                ? 'bg-white text-black shadow-lg'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-base">view_carousel</span>
            Banners ({banners.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (editingAppId) resetFormFields();
              setActiveTab('manage');
            }}
            className={`px-3.5 md:px-5 py-2.5 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-[0.15em] flex items-center gap-1.5 transition-all ${
              activeTab === 'manage'
                ? 'bg-white text-black shadow-lg'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-base">tune</span>
            Manage ({apps.length})
          </button>
        </div>
      </div>

      {activeTab === 'add' ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6 md:gap-8 items-start">
          {/* Upload / Record Form */}
          <form
            onSubmit={handleSubmit}
            className="liquid-glass rounded-[2rem] p-6 md:p-10 border border-white/15 flex flex-col gap-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4">
              <div>
                <h3 className="text-sm md:text-lg font-black uppercase tracking-tight text-white">
                  {editingAppId ? 'Edit Existing App' : 'Publish New App'}
                </h3>
                <p className="text-[10px] md:text-xs text-white/40 font-medium">
                  {editingAppId
                    ? 'Update any details, download link, description, icon, or tutorial video below and tap Save Changes.'
                    : 'Fill in the app details below to add it directly to your marketplace.'}
                </p>
              </div>
              {editingAppId ? (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-black uppercase tracking-wider text-white/80 hover:text-white flex items-center gap-1.5 transition-all shrink-0"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                  Cancel Edit
                </button>
              ) : (
                <span className="material-symbols-outlined text-2xl text-ios-cyan">upload_file</span>
              )}
            </div>

            {editingAppId && (
              <div className="rounded-xl bg-ios-cyan/10 border border-ios-cyan/35 px-4 py-2.5 text-xs font-bold text-ios-cyan flex items-center gap-2">
                <span className="material-symbols-outlined text-base shrink-0">edit_square</span>
                <span>Editing mode active for &ldquo;{name || 'App'}&rdquo;</span>
              </div>
            )}

            {formError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs font-bold text-rose-200 flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                {formError}
              </div>
            )}

            {successMsg && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-3 text-xs font-bold text-emerald-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-base text-emerald-300">
                    check_circle
                  </span>
                  {successMsg}
                </div>
                <button
                  type="button"
                  onClick={onBack}
                  className="text-[10px] font-black uppercase tracking-wider text-white underline underline-offset-4 hover:text-ios-cyan shrink-0"
                >
                  View in Store
                </button>
              </div>
            )}

            {/* AI Play Store Link Auto-Fill */}
            <div className="rounded-2xl bg-ios-cyan/[0.06] border border-ios-cyan/25 p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-lg text-ios-cyan">auto_awesome</span>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-white">
                    AI Play Store Auto-Fill
                  </h4>
                  <p className="text-[10px] text-white/50 font-medium">
                    Paste a Google Play link and AI will search live details (size MB, downloads, version, rating, description).
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={playUrl}
                  onChange={(e) => setPlayUrl(e.target.value)}
                  placeholder="https://play.google.com/store/apps/details?id=..."
                  className="flex-1 rounded-xl bg-black/30 border border-white/15 focus:border-ios-cyan/60 focus:outline-none px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-white/30"
                />
                <button
                  type="button"
                  disabled={aiPlayBusy}
                  onClick={handleFetchPlayStore}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-ios-blue to-ios-cyan text-white font-black text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 hover:scale-[1.01] active:scale-95 transition-all shrink-0 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-base">
                    {aiPlayBusy ? 'hourglass_top' : 'travel_explore'}
                  </span>
                  {aiPlayBusy ? 'Searching...' : 'Fetch with AI'}
                </button>
              </div>

              {aiPlayError && (
                <p className="text-[11px] font-bold text-rose-200 flex items-start gap-1.5">
                  <span className="material-symbols-outlined text-sm mt-0.5 shrink-0">error</span>
                  <span>{aiPlayError}</span>
                </p>
              )}

              {aiPlaySuccess && (
                <p className="text-[11px] font-bold text-emerald-200 flex items-start gap-1.5">
                  <span className="material-symbols-outlined text-sm mt-0.5 shrink-0 text-emerald-300">
                    check_circle
                  </span>
                  <span>{aiPlaySuccess}</span>
                </p>
              )}

              {aiPlaySources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                  <span className="text-[9px] font-black uppercase tracking-widest text-white/40 mr-1">
                    Sources:
                  </span>
                  {aiPlaySources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-bold text-ios-cyan hover:text-white underline underline-offset-2 truncate max-w-[200px]"
                    >
                      {src.title || src.url.replace(/^https?:\/\//, '')}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Name & Category */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  App Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. NOVA SHIELD"
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-sm font-bold text-white placeholder:text-white/25 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Category *
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {APP_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2.5 px-1 rounded-xl text-[9px] md:text-[10px] font-black uppercase tracking-wider border transition-all ${
                        category === cat
                          ? 'bg-ios-cyan text-black border-ios-cyan shadow-[0_0_15px_rgba(0,229,255,0.3)]'
                          : 'bg-white/5 text-white/60 border-white/10 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Specs Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Version
                </label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-3.5 py-2.5 text-xs font-bold text-white"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Size
                </label>
                <input
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="48 MB"
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-3.5 py-2.5 text-xs font-bold text-white"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Downloads
                </label>
                <input
                  type="text"
                  value={downloads}
                  onChange={(e) => setDownloads(e.target.value)}
                  placeholder="1.0K"
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-3.5 py-2.5 text-xs font-bold text-white"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Rating (1-5)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-3.5 py-2.5 text-xs font-bold text-white"
                />
              </div>
            </div>

            {/* Download URL + Optional Direct APK Upload */}
            <div className="flex flex-col gap-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Download Link (Optional)
              </label>
              <input
                type="url"
                value={downloadUrl}
                onChange={(e) => {
                  setDownloadUrl(e.target.value);
                  if (apkStorageKey) {
                    setApkStorageKey('');
                    setApkFileName('');
                    setApkProgress(0);
                  }
                }}
                placeholder="https://example.com/your-app-download"
                className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-xs font-bold text-white placeholder:text-white/25"
              />

              {/* Direct APK Upload (Cloudflare R2) */}
              <div className="rounded-2xl bg-white/[0.04] border border-dashed border-white/20 hover:border-ios-cyan/50 transition-colors p-4 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="size-12 rounded-xl bg-white/5 border border-white/15 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-2xl text-ios-cyan">
                        {apkStorageKey ? 'verified' : 'android'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase tracking-wider text-white truncate">
                        {apkStorageKey
                          ? apkFileName || 'APK Uploaded to R2'
                          : uploadingApk
                          ? `Uploading APK... ${apkProgress}%`
                          : 'Or Upload APK File Directly'}
                      </p>
                      <p className="text-[10px] text-white/40 font-medium mt-0.5">
                        {uploadingApk && apkStage
                          ? apkStage
                          : apkStorageKey
                          ? apkUploadMethod === 'server-relay'
                            ? 'Uploaded via secure server relay to Cloudflare R2'
                            : 'Uploaded directly to Cloudflare R2'
                          : r2Configured === false
                          ? 'Cloudflare R2 not configured yet — external link works now'
                          : 'Android .apk package • Max 250MB • Auto server relay if CORS blocks PUT'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label
                      className={`cursor-pointer bg-white/10 hover:bg-ios-cyan hover:text-black border border-white/15 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 ${
                        uploadingApk ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">
                        {uploadingApk ? 'hourglass_top' : 'upload_file'}
                      </span>
                      {uploadingApk ? `${apkProgress}%` : apkStorageKey ? 'Replace APK' : 'Upload APK'}
                      <input
                        type="file"
                        accept=".apk,application/vnd.android.package-archive"
                        onChange={handleApkFileChange}
                        disabled={uploadingApk}
                        className="hidden"
                      />
                    </label>

                    {apkStorageKey && (
                      <button
                        type="button"
                        onClick={handleRemoveApk}
                        className="px-3 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-[10px] font-black uppercase tracking-wider text-rose-200 transition-colors"
                        title="Remove uploaded APK"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {uploadingApk && (
                  <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-ios-blue via-ios-cyan to-white transition-all duration-200 rounded-full"
                      style={{ width: `${apkProgress}%` }}
                    />
                  </div>
                )}

                {apkUploadError && !uploadingApk && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-3 text-[11px] font-bold text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="material-symbols-outlined text-base shrink-0 mt-0.5">error</span>
                      <span className="break-words">{apkUploadError}</span>
                    </div>
                    {lastApkFile && (
                      <button
                        type="button"
                        onClick={() => void runApkUpload(lastApkFile)}
                        className="px-3.5 py-2 rounded-xl bg-white text-black hover:bg-ios-cyan text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors self-start sm:self-center"
                      >
                        <span className="material-symbols-outlined text-sm">refresh</span>
                        Retry
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* App Icon File Upload + Presets */}
            <div className="flex flex-col gap-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                App Icon (File Upload or Preset)
              </label>

              <div className="rounded-2xl bg-white/[0.04] border border-dashed border-white/20 hover:border-ios-cyan/50 transition-colors p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`size-14 rounded-2xl overflow-hidden bg-gradient-to-br ${selectedGradient.value} flex items-center justify-center shrink-0 ring-1 ring-white/20`}
                  >
                    {iconImage ? (
                      <img src={iconImage} alt="Uploaded icon preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className={`material-symbols-outlined text-2xl ${selectedGradient.iconColor}`}>
                        {icon || 'apps'}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-wider text-white truncate">
                      {iconImage ? iconFileName || 'Custom Icon Uploaded' : 'Upload Custom App Icon'}
                    </p>
                    <p className="text-[10px] text-white/40 font-medium mt-0.5">
                      PNG, JPG, WEBP, or GIF • Max 5MB
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="cursor-pointer bg-white text-black hover:bg-ios-cyan px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95">
                    <span className="material-symbols-outlined text-base">
                      {uploadingIcon ? 'hourglass_top' : 'upload'}
                    </span>
                    {uploadingIcon ? 'Uploading...' : iconImage ? 'Change File' : 'File Upload'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleIconFileChange}
                      disabled={uploadingIcon}
                      className="hidden"
                    />
                  </label>

                  {iconImage && (
                    <button
                      type="button"
                      onClick={handleRemoveIcon}
                      className="px-3 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-[10px] font-black uppercase tracking-wider text-rose-200 transition-colors"
                      title="Remove uploaded image"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Icon Presets & Gradient Pickers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                    Or Pick Icon Preset
                  </label>
                  <input
                    type="text"
                    value={icon}
                    onChange={(e) => {
                      setIcon(e.target.value);
                      if (iconImage) {
                        setIconImage('');
                        setIconFileName('');
                      }
                    }}
                    placeholder="Material icon name"
                    className="w-36 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 text-[10px] font-bold text-white/80 focus:border-ios-cyan/60 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-8 gap-2">
                  {ICON_PRESETS.map((presetIcon) => (
                    <button
                      key={presetIcon}
                      type="button"
                      onClick={() => {
                        setIcon(presetIcon);
                        setIconImage('');
                        setIconFileName('');
                      }}
                      className={`aspect-square rounded-xl flex items-center justify-center border transition-all ${
                        !iconImage && icon === presetIcon
                          ? 'bg-white text-black border-white scale-105'
                          : 'bg-white/5 text-white/60 border-white/10 hover:text-white hover:bg-white/10'
                      }`}
                      title={presetIcon}
                    >
                      <span className="material-symbols-outlined text-lg">{presetIcon}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                  Card Theme Gradient
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {GRADIENT_PRESETS.map((preset, idx) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setGradientIndex(idx)}
                      className={`h-11 rounded-xl bg-gradient-to-br ${preset.value} border transition-all flex items-center justify-center ${
                        gradientIndex === idx
                          ? 'border-white ring-2 ring-ios-cyan/60 scale-105'
                          : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                      title={preset.label}
                    >
                      {gradientIndex === idx && (
                        <span className="material-symbols-outlined text-white text-base drop-shadow">
                          check
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* YouTube Tutorial Video (Link or Embed Code) */}
            {(() => {
              const rawTrimmed = tutorialVideoInput.trim();
              const parsedVideoId = rawTrimmed ? extractYouTubeVideoId(rawTrimmed) : null;
              return (
                <div className="rounded-2xl bg-rose-500/[0.05] border border-white/15 focus-within:border-rose-400/50 transition-colors p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-9 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-xl text-rose-400">
                          play_circle
                        </span>
                      </div>
                      <div className="min-w-0">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white block">
                          YouTube Tutorial Video (Optional)
                        </label>
                        <p className="text-[10px] text-white/45 font-medium">
                          Paste a YouTube link or full &lt;iframe&gt; embed code — converts automatically into a playable video.
                        </p>
                      </div>
                    </div>
                    {rawTrimmed && (
                      <button
                        type="button"
                        onClick={() => setTutorialVideoInput('')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[9px] font-black uppercase tracking-wider text-white/70 hover:text-white shrink-0 transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={2}
                    value={tutorialVideoInput}
                    onChange={(e) => setTutorialVideoInput(e.target.value)}
                    placeholder='https://youtu.be/... or <iframe src="https://www.youtube.com/embed/..."></iframe>'
                    className="w-full rounded-xl bg-black/30 border border-white/10 focus:border-rose-400/60 focus:outline-none px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-white/25 resize-none"
                  />

                  {rawTrimmed && !parsedVideoId && (
                    <p className="text-[11px] font-bold text-rose-200 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm shrink-0">error</span>
                      Could not find a valid YouTube video. Paste a youtube.com, youtu.be, Shorts link, or YouTube &lt;iframe&gt; embed code.
                    </p>
                  )}

                  {parsedVideoId && (
                    <div className="flex flex-col gap-2">
                      <p className="text-[10px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm">check_circle</span>
                        Converted to YouTube Player Preview
                      </p>
                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-white/15 bg-black">
                        <iframe
                          src={getYouTubePlayerUrl(parsedVideoId)}
                          title="YouTube tutorial video preview"
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          referrerPolicy="strict-origin-when-cross-origin"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Description */}
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what this app does and its key features..."
                className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-sm font-medium text-white placeholder:text-white/25 resize-none"
              />
            </div>

            {/* Submit */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={submitting}
                className="bg-white text-black font-black px-8 md:px-10 py-4 rounded-2xl text-[10px] md:text-xs uppercase tracking-[0.25em] hover:bg-ios-cyan hover:scale-[1.02] active:scale-95 transition-all shadow-[0_10px_30px_rgba(255,255,255,0.2)] flex items-center gap-2 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-lg">
                  {submitting ? 'hourglass_top' : editingAppId ? 'save' : 'publish'}
                </span>
                {submitting
                  ? editingAppId
                    ? 'Saving...'
                    : 'Publishing...'
                  : editingAppId
                  ? 'Save Changes'
                  : 'Publish App'}
              </button>
              <button
                type="button"
                onClick={editingAppId ? handleCancelEdit : () => setActiveTab('manage')}
                className="liquid-glass px-6 py-4 rounded-2xl text-[10px] md:text-xs font-black uppercase tracking-[0.2em] text-white/70 hover:text-white border border-white/10 transition-all"
              >
                {editingAppId ? 'Cancel Edit' : 'Manage Existing Apps'}
              </button>
            </div>
          </form>

          {/* Live Preview Card */}
          <div className="flex flex-col gap-4 xl:sticky xl:top-28">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 text-center">
              Live Card Preview
            </p>
            <div className="liquid-glass rounded-[2rem] p-6 flex flex-col items-center text-center gap-6 border border-white/15 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-[30%] bg-gradient-to-b from-white/10 to-transparent pointer-events-none opacity-20"></div>
              <div
                className={`size-28 rounded-[2rem] overflow-hidden bg-gradient-to-br ${selectedGradient.value} flex items-center justify-center relative shadow-lg ring-1 ring-white/20`}
              >
                {iconImage ? (
                  <img
                    src={iconImage}
                    alt={name || 'App icon preview'}
                    className="w-full h-full object-cover select-none"
                  />
                ) : (
                  <span
                    className={`material-symbols-outlined text-5xl ${selectedGradient.iconColor} drop-shadow-md select-none`}
                  >
                    {icon || 'apps'}
                  </span>
                )}
                <div className="absolute inset-0 bg-gradient-to-tr from-black/30 via-transparent to-white/30 opacity-40 pointer-events-none"></div>
              </div>
              <div className="flex flex-col items-center gap-2 w-full">
                <h4 className="text-white font-black text-lg leading-tight tracking-tight text-glow line-clamp-1">
                  {(name.trim() || 'YOUR APP NAME').toUpperCase()}
                </h4>
                <div className="inline-flex px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10">
                  <span className="text-white/50 text-[9px] font-black uppercase tracking-widest">
                    {category}
                  </span>
                </div>
                <span className="text-white/30 text-[9px] font-black uppercase tracking-[0.25em] mt-1">
                  {downloads || '1.0K'} SYNCED • {version || '1.0.0'}
                </span>
                {extractYouTubeVideoId(tutorialVideoInput) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/35 text-[9px] font-black uppercase tracking-widest text-rose-200 mt-1">
                    <span className="material-symbols-outlined text-xs">play_circle</span>
                    Video Tutorial
                  </span>
                )}
              </div>
              <div className="bg-white/5 text-white font-black py-3 w-full rounded-xl flex items-center justify-center gap-2 text-xs uppercase tracking-[0.2em] border border-white/10">
                GET
                <span className="material-symbols-outlined text-base">download</span>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'banners' ? (
        <BannerManagerPanel
          banners={banners}
          bannersFromCloud={bannersFromCloud}
          isCloudOwner={isCloudOwner}
          adminToken={adminToken}
          onUploadImage={onUploadIcon}
          onAddBanner={onAddBanner}
          onDeleteBanner={onDeleteBanner}
          onSeedBanners={onSeedBanners}
          onDeleteStorageObject={onDeleteStorageObject}
        />
      ) : (
        /* Manage / Remove Apps Panel */
        <div className="liquid-glass rounded-[2rem] p-5 md:p-8 border border-white/15 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-5">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2 text-lg">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search apps to manage or remove..."
                className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none pl-10 pr-4 py-2.5 text-xs font-bold text-white placeholder:text-white/30"
              />
            </div>

            {/* Actions: One-Time Cloud Migration & Reset Defaults */}
            <div className="flex flex-wrap items-center gap-2 self-end md:self-auto">
              {!firestoreHasApps && !migrationCompleted && (
                <button
                  type="button"
                  disabled={migrating}
                  onClick={async () => {
                    setManageError('');
                    setManageMessage('');
                    setMigrating(true);
                    const result = await onMigrateToFirestore();
                    setMigrating(false);
                    if (!result.ok) {
                      setManageError(result.error || 'Failed to sync apps to Firestore.');
                      return;
                    }
                    setManageMessage(
                      `Synced ${result.count ?? 0} existing apps to permanent Firestore storage.`
                    );
                  }}
                  className="px-3.5 py-2 rounded-xl bg-ios-cyan/15 hover:bg-ios-cyan/25 border border-ios-cyan/40 text-[10px] font-black uppercase tracking-wider text-ios-cyan transition-all flex items-center gap-1.5 disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-sm">
                    {migrating ? 'hourglass_top' : 'cloud_sync'}
                  </span>
                  {migrating ? 'Syncing...' : 'Sync Apps to Cloud'}
                </button>
              )}

              {!firestoreHasApps &&
                (!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-black uppercase tracking-wider text-white/50 hover:text-white transition-all flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-sm">restart_alt</span>
                    Restore Defaults
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setManageError('');
                        const res = await onResetDefaults();
                        if (!res.ok && res.error) setManageError(res.error);
                        setConfirmReset(false);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-ios-cyan text-black text-[10px] font-black uppercase tracking-wider"
                    >
                      Confirm Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-2 rounded-xl bg-white/10 text-white text-[10px] font-black uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
            </div>
          </div>

          {manageError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs font-bold text-rose-200 flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              {manageError}
            </div>
          )}

          {manageMessage && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-3 text-xs font-bold text-emerald-200 flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-emerald-300">check_circle</span>
              {manageMessage}
            </div>
          )}

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(['All', ...APP_CATEGORIES] as Category[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-all ${
                  filterCategory === cat
                    ? 'bg-white text-black border-white'
                    : 'bg-white/5 text-white/50 border-white/10 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Apps List */}
          {filteredManagedApps.length > 0 ? (
            <div className="flex flex-col gap-3">
              {filteredManagedApps.map((app) => {
                const isEditingVideo = editingVideoId === app.id;
                const editVideoId = isEditingVideo ? extractYouTubeVideoId(editingVideoInput) : null;
                const hasVideo = Boolean(extractYouTubeVideoId(app.tutorialVideoUrl));

                return (
                  <div
                    key={app.id}
                    className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 p-3.5 md:p-4 flex flex-col gap-3.5 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`size-12 md:size-14 rounded-xl overflow-hidden bg-gradient-to-br ${app.gradient} flex items-center justify-center shrink-0 ring-1 ring-white/20`}
                        >
                          {app.iconImage ? (
                            <img src={app.iconImage} alt={app.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className={`material-symbols-outlined text-2xl ${app.iconColor}`}>
                              {app.icon}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm md:text-base font-black text-white tracking-tight truncate">
                              {app.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-black uppercase tracking-widest text-ios-cyan">
                              {app.category}
                            </span>
                            {hasVideo && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-[9px] font-black uppercase tracking-widest text-rose-200">
                                <span className="material-symbols-outlined text-xs">play_circle</span>
                                Video
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] md:text-xs text-white/40 font-medium truncate mt-0.5">
                            v{app.version || '1.0.0'} • {app.size || '24 MB'} • {app.downloads} downloads
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditApp(app)}
                          className="px-3 py-2 rounded-xl bg-ios-cyan/15 hover:bg-ios-cyan/25 border border-ios-cyan/40 text-[10px] font-black uppercase tracking-wider text-ios-cyan flex items-center gap-1.5 transition-all"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingVideo) {
                              setEditingVideoId(null);
                              setEditingVideoInput('');
                            } else {
                              setEditingVideoId(app.id);
                              setEditingVideoInput(app.tutorialVideoUrl || '');
                              setConfirmDeleteId(null);
                              setManageError('');
                              setManageMessage('');
                            }
                          }}
                          className={`px-3 py-2 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                            isEditingVideo
                              ? 'bg-rose-500 text-white border-rose-400'
                              : 'bg-rose-500/10 hover:bg-rose-500/25 border-rose-400/30 text-rose-200'
                          }`}
                        >
                          <span className="material-symbols-outlined text-sm">play_circle</span>
                          {hasVideo ? 'Edit Video' : 'Add Video'}
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectApp(app)}
                          className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-black uppercase tracking-wider text-white/70 hover:text-white flex items-center gap-1.5 transition-all"
                        >
                          <span className="material-symbols-outlined text-sm">open_in_new</span>
                          View
                        </button>

                        {confirmDeleteId === app.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === app.id}
                              onClick={async () => {
                                setManageError('');
                                setBusyId(app.id);
                                const res = await onDeleteApp(app.id);
                                setBusyId(null);
                                setConfirmDeleteId(null);
                                if (!res.ok && res.error) {
                                  setManageError(res.error);
                                }
                              }}
                              className="px-3 py-2 rounded-xl bg-rose-500 text-white text-[10px] font-black uppercase tracking-wider hover:bg-rose-600 transition-colors disabled:opacity-60"
                            >
                              {busyId === app.id ? 'Removing...' : 'Confirm Remove'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-2 rounded-xl bg-white/10 text-white/70 text-[10px] font-black uppercase tracking-wider hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(app.id)}
                            className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/30 text-[10px] font-black uppercase tracking-wider text-rose-300 flex items-center gap-1.5 transition-all"
                          >
                            <span className="material-symbols-outlined text-sm">delete</span>
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditingVideo && (
                      <div className="rounded-xl bg-black/35 border border-rose-400/25 p-3.5 flex flex-col gap-3">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60">
                          Paste YouTube Link or &lt;iframe&gt; Embed Code
                        </label>
                        <textarea
                          rows={2}
                          value={editingVideoInput}
                          onChange={(e) => setEditingVideoInput(e.target.value)}
                          placeholder='https://youtu.be/... or <iframe src="https://www.youtube.com/embed/..."></iframe>'
                          className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-rose-400/60 focus:outline-none px-3 py-2 text-xs font-bold text-white placeholder:text-white/25 resize-none"
                        />

                        {editingVideoInput.trim() && !editVideoId && (
                          <p className="text-[11px] font-bold text-rose-200 flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-sm">error</span>
                            Invalid YouTube link or embed code.
                          </p>
                        )}

                        {editVideoId && (
                          <div className="aspect-video w-full max-w-md rounded-xl overflow-hidden border border-white/15 bg-black">
                            <iframe
                              src={getYouTubePlayerUrl(editVideoId)}
                              title={`${app.name} tutorial preview`}
                              className="w-full h-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={
                              savingVideoId === app.id ||
                              (Boolean(editingVideoInput.trim()) && !editVideoId)
                            }
                            onClick={async () => {
                              setManageError('');
                              setManageMessage('');
                              setSavingVideoId(app.id);
                              const res = await onUpdateAppVideo(app.id, editingVideoInput);
                              setSavingVideoId(null);
                              if (!res.ok) {
                                setManageError(res.error || 'Failed to save tutorial video.');
                                return;
                              }
                              setEditingVideoId(null);
                              setEditingVideoInput('');
                              setManageMessage(
                                res.tutorialVideoUrl
                                  ? `Tutorial video saved for "${app.name}".`
                                  : `Tutorial video removed from "${app.name}".`
                              );
                            }}
                            className="px-4 py-2 rounded-xl bg-white text-black hover:bg-ios-cyan text-[10px] font-black uppercase tracking-wider transition-colors disabled:opacity-50"
                          >
                            {savingVideoId === app.id
                              ? 'Saving...'
                              : editingVideoInput.trim()
                              ? 'Save Video'
                              : 'Remove Video'}
                          </button>

                          {hasVideo && (
                            <button
                              type="button"
                              disabled={savingVideoId === app.id}
                              onClick={async () => {
                                setManageError('');
                                setManageMessage('');
                                setSavingVideoId(app.id);
                                const res = await onUpdateAppVideo(app.id, '');
                                setSavingVideoId(null);
                                if (!res.ok) {
                                  setManageError(res.error || 'Failed to remove tutorial video.');
                                  return;
                                }
                                setEditingVideoId(null);
                                setEditingVideoInput('');
                                setManageMessage(`Tutorial video removed from "${app.name}".`);
                              }}
                              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-[10px] font-black uppercase tracking-wider text-rose-200 disabled:opacity-50"
                            >
                              Clear Video
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setEditingVideoId(null);
                              setEditingVideoInput('');
                            }}
                            className="px-3.5 py-2 rounded-xl bg-white/10 text-white/70 hover:text-white text-[10px] font-black uppercase tracking-wider"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-16 text-center flex flex-col items-center gap-3 text-white/30">
              <span className="material-symbols-outlined text-5xl">inventory_2</span>
              <p className="text-xs font-black uppercase tracking-[0.3em]">No matching apps found</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RecordAppPage;
