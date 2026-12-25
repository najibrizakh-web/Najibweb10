import React, { useState, useMemo } from 'react';
import { AppItem, Category } from '../types';

interface RecordAppPageProps {
  apps: AppItem[];
  isAuthenticated: boolean;
  onLoginSuccess: (token: string) => void;
  onLogout: () => void;
  onAddApp: (newApp: Omit<AppItem, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  onUploadIcon: (dataUrl: string) => Promise<{ ok: boolean; url?: string; error?: string }>;
  onDeleteApp: (id: string) => Promise<{ ok: boolean; error?: string }>;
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
  isAuthenticated,
  onLoginSuccess,
  onLogout,
  onAddApp,
  onUploadIcon,
  onDeleteApp,
  onResetDefaults,
  onSelectApp,
  onBack,
}) => {
  // Login Gate State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard State
  const [activeTab, setActiveTab] = useState<'add' | 'manage'>('add');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Exclude<Category, 'All'>>('AI');
  const [version, setVersion] = useState('1.0.0');
  const [size, setSize] = useState('48 MB');
  const [downloads, setDownloads] = useState('1.0K');
  const [rating, setRating] = useState('4.9');
  const [icon, setIcon] = useState('psychology');
  const [iconImage, setIconImage] = useState<string>('');
  const [iconFileName, setIconFileName] = useState<string>('');
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [gradientIndex, setGradientIndex] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Manage List State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<Category>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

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

    if (!username.trim() || !password) {
      setLoginError('Please enter both username and password.');
      return;
    }

    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Invalid username or password.');
        return;
      }
      setUsername('');
      setPassword('');
      onLoginSuccess(data.token);
    } catch {
      setLoginError('Unable to verify credentials. Please try again.');
    } finally {
      setLoggingIn(false);
    }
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

    const parsedRating = Math.min(5, Math.max(1, parseFloat(rating) || 4.8));

    setSubmitting(true);
    const result = await onAddApp({
      name: trimmedName.toUpperCase(),
      category,
      rating: Number(parsedRating.toFixed(1)),
      downloads: downloads.trim() || '1.0K',
      icon: icon.trim() || 'apps',
      iconImage: iconImage || undefined,
      gradient: selectedGradient.value,
      iconColor: selectedGradient.iconColor,
      version: version.trim() || '1.0.0',
      size: size.trim() || '32 MB',
      description:
        description.trim() ||
        `${trimmedName} — curated ${category} protocol optimized for high-speed performance.`,
      downloadUrl: downloadUrl.trim() || undefined,
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || 'Failed to publish app.');
      return;
    }

    setSuccessMsg(`"${trimmedName.toUpperCase()}" has been published to ${category}!`);
    setName('');
    setDescription('');
    setDownloadUrl('');
    setIconImage('');
    setIconFileName('');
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

      setIconImage(uploaded.url);
      setIconFileName(file.name);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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
              Record App Locked
            </h2>
            <p className="text-xs text-white/45 font-medium max-w-xs">
              This management panel is restricted to the site owner. Enter your admin credentials to add or remove apps.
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
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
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

            <button
              type="submit"
              disabled={loggingIn}
              className="mt-2 w-full bg-white text-black font-black py-3.5 rounded-2xl text-xs uppercase tracking-[0.25em] hover:bg-ios-cyan hover:scale-[1.01] active:scale-95 transition-all shadow-[0_10px_30px_rgba(255,255,255,0.18)] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg">
                {loggingIn ? 'hourglass_top' : 'lock_open'}
              </span>
              {loggingIn ? 'Verifying...' : 'Unlock Record App'}
            </button>
          </form>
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

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-black uppercase tracking-[0.2em] text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-400"></span>
            Admin Unlocked
          </span>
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
        <div className="liquid-glass inline-flex p-1.5 rounded-2xl border border-white/10 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('add')}
            className={`px-4 md:px-6 py-2.5 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-[0.15em] flex items-center gap-2 transition-all ${
              activeTab === 'add'
                ? 'bg-white text-black shadow-lg'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-base">add_circle</span>
            Add App
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`px-4 md:px-6 py-2.5 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-[0.15em] flex items-center gap-2 transition-all ${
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
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div>
                <h3 className="text-sm md:text-lg font-black uppercase tracking-tight text-white">
                  Publish New App
                </h3>
                <p className="text-[10px] md:text-xs text-white/40 font-medium">
                  Fill in the app details below to add it directly to your marketplace.
                </p>
              </div>
              <span className="material-symbols-outlined text-2xl text-ios-cyan">upload_file</span>
            </div>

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

            {/* Download URL */}
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Download Link (Optional)
              </label>
              <input
                type="url"
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(e.target.value)}
                placeholder="https://example.com/your-app-download"
                className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-xs font-bold text-white placeholder:text-white/25"
              />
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
                      onClick={() => {
                        setIconImage('');
                        setIconFileName('');
                      }}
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
                  {submitting ? 'hourglass_top' : 'publish'}
                </span>
                {submitting ? 'Publishing...' : 'Publish App'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className="liquid-glass px-6 py-4 rounded-2xl text-[10px] md:text-xs font-black uppercase tracking-[0.2em] text-white/70 hover:text-white border border-white/10 transition-all"
              >
                Manage Existing Apps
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
              </div>
              <div className="bg-white/5 text-white font-black py-3 w-full rounded-xl flex items-center justify-center gap-2 text-xs uppercase tracking-[0.2em] border border-white/10">
                GET
                <span className="material-symbols-outlined text-base">download</span>
              </div>
            </div>
          </div>
        </div>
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

            {/* Reset Defaults */}
            <div className="flex items-center gap-2 self-end md:self-auto">
              {!confirmReset ? (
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
                      await onResetDefaults();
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
              )}
            </div>
          </div>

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
              {filteredManagedApps.map((app) => (
                <div
                  key={app.id}
                  className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 p-3.5 md:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
                >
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
                      </div>
                      <p className="text-[10px] md:text-xs text-white/40 font-medium truncate mt-0.5">
                        v{app.version || '1.0.0'} • {app.size || '24 MB'} • {app.downloads} downloads
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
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
                            setBusyId(app.id);
                            await onDeleteApp(app.id);
                            setBusyId(null);
                            setConfirmDeleteId(null);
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
              ))}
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
