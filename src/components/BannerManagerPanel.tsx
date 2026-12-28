import React, { useState } from 'react';
import { PromoSlide, PROMO_SLIDES } from '../config/promoSlides';

interface BannerManagerPanelProps {
  banners: PromoSlide[];
  bannersFromCloud: boolean;
  isCloudOwner: boolean;
  adminToken: string | null;
  onUploadImage: (dataUrl: string) => Promise<{ ok: boolean; url?: string; key?: string; error?: string }>;
  onAddBanner: (input: Omit<PromoSlide, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  onDeleteBanner: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onSeedBanners: (slides: PromoSlide[]) => Promise<{ ok: boolean; count?: number; error?: string }>;
  onDeleteStorageObject: (key: string) => Promise<void>;
}

const BADGE_PRESETS = ['SPONSORED', 'FEATURED', 'NEW', 'HOT'];

const BannerManagerPanel: React.FC<BannerManagerPanelProps> = ({
  banners,
  bannersFromCloud,
  isCloudOwner,
  adminToken,
  onUploadImage,
  onAddBanner,
  onDeleteBanner,
  onSeedBanners,
  onDeleteStorageObject,
}) => {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [badge, setBadge] = useState('SPONSORED');
  const [href, setHref] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageStorageKey, setImageStorageKey] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [hint, setHint] = useState('');

  const [uploading, setUploading] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WEBP, GIF).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image size must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setPreviewDataUrl(dataUrl);
      setFileName(file.name);

      // Upload to R2/server storage when backend password session is active
      if (adminToken) {
        setUploading(true);
        const res = await onUploadImage(dataUrl);
        setUploading(false);
        if (res.ok && res.url) {
          setImageUrl(res.url);
          setImageStorageKey(res.key || '');
        } else {
          setErrorMsg(
            res.error ||
              'Could not upload image to R2. You can still generate AI copy below and paste a hosted image URL.'
          );
        }
      } else {
        setErrorMsg(
          'To store uploaded images in R2 automatically, unlock with Admin password on your backend server — or paste a public https:// image URL below.'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateWithAI = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (!adminToken) {
      setErrorMsg(
        'AI Banner Assistant requires backend password login (open via AI Studio or your Node server with GEMINI_API_KEY).'
      );
      return;
    }

    if (!previewDataUrl && !imageUrl.trim()) {
      setErrorMsg('Upload a product photo first, then tap Generate with AI.');
      return;
    }

    setAiBusy(true);
    try {
      const res = await fetch('/api/ai/banner-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          dataUrl: previewDataUrl || undefined,
          imageUrl: !previewDataUrl ? imageUrl.trim() : undefined,
          hint: hint.trim() || undefined,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setErrorMsg('AI endpoint requires the Express backend server (/api).');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'AI could not generate banner copy.');
        return;
      }
      if (data.title) setTitle(data.title);
      if (data.subtitle) setSubtitle(data.subtitle);
      if (data.badge) setBadge(data.badge);
      setSuccessMsg('AI generated a title, subtitle, and badge from your photo!');
    } catch {
      setErrorMsg('Network error while calling AI Banner Assistant.');
    } finally {
      setAiBusy(false);
    }
  };

  const handlePublishBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!isCloudOwner) {
      setErrorMsg('Click "Verify Cloud" at the top to sign in with your owner Google account before saving banners.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Enter a title or tap Generate with AI first.');
      return;
    }
    if (!imageUrl.trim()) {
      setErrorMsg('Please upload a product image (to R2/server) or paste an https:// image URL.');
      return;
    }

    setSubmitting(true);
    const res = await onAddBanner({
      title: title.trim(),
      subtitle: subtitle.trim(),
      badge: badge.trim().toUpperCase() || 'SPONSORED',
      image: imageUrl.trim(),
      imageStorageKey: imageStorageKey || undefined,
      href: href.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to save banner.');
      return;
    }

    setTitle('');
    setSubtitle('');
    setBadge('SPONSORED');
    setHref('');
    setImageUrl('');
    setImageStorageKey('');
    setPreviewDataUrl('');
    setFileName('');
    setHint('');
    setSuccessMsg('Banner added to the live 10-second auto-scrolling stack!');
  };

  const handleRemove = async (slide: PromoSlide) => {
    setErrorMsg('');
    setSuccessMsg('');
    setBusyId(slide.id);
    const res = await onDeleteBanner(slide.id);
    if (res.ok && slide.imageStorageKey) {
      await onDeleteStorageObject(slide.imageStorageKey);
    }
    setBusyId(null);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    } else {
      setSuccessMsg(`Removed "${slide.title}" from the banner stack.`);
    }
  };

  const handleSeedStarters = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setSeeding(true);
    const res = await onSeedBanners(PROMO_SLIDES);
    setSeeding(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not save starter slides.');
      return;
    }
    setSuccessMsg(`Saved ${res.count || PROMO_SLIDES.length} starter slides to Firestore! You can now add or remove any slide.`);
  };

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      {/* Add New Banner Form */}
      <form
        onSubmit={handlePublishBanner}
        className="liquid-glass rounded-[2rem] p-6 md:p-10 border border-white/15 flex flex-col gap-6"
      >
        <div className="flex items-center justify-between border-b border-white/5 pb-4 gap-3">
          <div>
            <h3 className="text-sm md:text-lg font-black uppercase tracking-tight text-white">
              Add Promo Banner (Unlimited Stack)
            </h3>
            <p className="text-[10px] md:text-xs text-white/45 font-medium">
              Upload a product photo and let AI write the headline & description automatically.
            </p>
          </div>
          <span className="material-symbols-outlined text-2xl text-ios-cyan">view_carousel</span>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs font-bold text-rose-200 flex items-center gap-2">
            <span className="material-symbols-outlined text-base shrink-0">error</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-3 text-xs font-bold text-emerald-200 flex items-center gap-2">
            <span className="material-symbols-outlined text-base shrink-0 text-emerald-300">
              check_circle
            </span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* Photo Upload + AI Generator */}
        <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-5 items-start">
          <label className="cursor-pointer group">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleImageFileChange}
            />
            <div className="aspect-square w-full max-w-[180px] rounded-2xl border-2 border-dashed border-white/20 group-hover:border-ios-cyan/60 bg-white/5 flex flex-col items-center justify-center overflow-hidden relative transition-all">
              {previewDataUrl || imageUrl ? (
                <img
                  src={previewDataUrl || imageUrl}
                  alt="Banner preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-white/95"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-white/40 group-hover:text-ios-cyan transition-colors px-3 text-center">
                  <span className="material-symbols-outlined text-3xl">add_photo_alternate</span>
                  <span className="text-[10px] font-black uppercase tracking-[0.15em]">
                    Tap to Upload Photo
                  </span>
                </div>
              )}
              {uploading && (
                <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-[10px] font-black uppercase tracking-widest text-ios-cyan">
                  Uploading...
                </div>
              )}
            </div>
            {fileName && (
              <p className="text-[10px] text-white/40 mt-2 truncate max-w-[180px]">{fileName}</p>
            )}
          </label>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Image URL (Auto-filled on upload or paste https:// link)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/product.jpg"
                className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-xs font-bold text-white placeholder:text-white/25"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                Optional AI Hint (e.g. "Leather bag" or "Promo offer")
              </label>
              <input
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder="Leave blank to let AI inspect the image automatically"
                className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-xs font-bold text-white placeholder:text-white/25"
              />
            </div>

            <button
              type="button"
              disabled={aiBusy || uploading}
              onClick={handleGenerateWithAI}
              className="w-full sm:w-fit px-5 py-3 rounded-xl bg-gradient-to-r from-ios-blue to-ios-cyan text-white font-black text-[11px] uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-95 transition-all shadow-[0_8px_24px_rgba(0,229,255,0.25)] disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-lg">
                {aiBusy ? 'hourglass_top' : 'auto_awesome'}
              </span>
              {aiBusy ? 'AI Writing Copy...' : 'Generate Title & Copy with AI'}
            </button>
          </div>
        </div>

        {/* Title, Subtitle, Badge, Link */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
              Banner Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Classic Monogram Bag Set"
              className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-sm font-bold text-white placeholder:text-white/25"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
              Badge Label
            </label>
            <div className="flex gap-1.5 flex-wrap">
              {BADGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBadge(preset)}
                  className={`px-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all ${
                    badge.toUpperCase() === preset
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
              Subtitle / Description
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short description line below the title"
              className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-sm font-bold text-white placeholder:text-white/25"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
              Optional Click Link (WhatsApp / Store / Website)
            </label>
            <input
              type="url"
              value={href}
              onChange={(e) => setHref(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl bg-white/5 border border-white/10 focus:border-ios-cyan/60 focus:outline-none px-4 py-3 text-sm font-bold text-white placeholder:text-white/25"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || uploading}
          className="w-full bg-white text-black font-black py-3.5 rounded-2xl text-xs uppercase tracking-[0.25em] hover:bg-ios-cyan transition-all flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-lg">
            {submitting ? 'hourglass_top' : 'add_to_photos'}
          </span>
          {submitting ? 'Saving Banner...' : 'Save to Banner Stack'}
        </button>
      </form>

      {/* Active Banners List */}
      <div className="liquid-glass rounded-[2rem] p-6 md:p-8 border border-white/15 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4">
          <div>
            <h3 className="text-sm md:text-lg font-black uppercase tracking-tight text-white">
              Active Slides ({banners.length})
            </h3>
            <p className="text-[10px] md:text-xs text-white/45 font-medium">
              {bannersFromCloud
                ? 'Synced live from Firestore — auto-rotates every 10 seconds.'
                : 'Showing built-in starter slides. Save them to Firestore to add/remove freely.'}
            </p>
          </div>

          {!bannersFromCloud && (
            <button
              type="button"
              disabled={seeding || !isCloudOwner}
              onClick={handleSeedStarters}
              className="px-4 py-2 rounded-xl bg-ios-cyan/15 border border-ios-cyan/40 text-[10px] font-black uppercase tracking-wider text-ios-cyan hover:bg-ios-cyan/25 transition-all disabled:opacity-50"
            >
              {seeding ? 'Saving...' : 'Save 3 Starter Slides to Cloud'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {banners.map((slide) => (
            <div
              key={slide.id}
              className="rounded-2xl bg-white/5 border border-white/10 p-3.5 flex items-center gap-3.5"
            >
              <img
                src={slide.image}
                alt={slide.title}
                referrerPolicy="no-referrer"
                className="size-16 rounded-xl object-contain bg-white/95 border border-white/20 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="inline-block px-2 py-0.5 rounded-full bg-ios-cyan/15 text-[8px] font-black uppercase tracking-widest text-ios-cyan mb-1">
                  {slide.badge || 'SPONSORED'}
                </span>
                <h4 className="text-xs sm:text-sm font-black text-white truncate">{slide.title}</h4>
                <p className="text-[10px] text-white/50 truncate">{slide.subtitle}</p>
              </div>
              {bannersFromCloud && (
                <button
                  type="button"
                  disabled={busyId === slide.id}
                  onClick={() => handleRemove(slide)}
                  className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-[10px] font-black uppercase tracking-wider text-rose-300 shrink-0 disabled:opacity-50"
                >
                  {busyId === slide.id ? '...' : 'Remove'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BannerManagerPanel;
