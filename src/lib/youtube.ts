const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
]);

function extractCandidateUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // If user pasted an HTML <iframe> embed code, extract ONLY the src attribute value safely (no raw HTML rendering)
  if (trimmed.includes('<')) {
    const srcMatch = /\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(trimmed);
    if (!srcMatch) return null;
    const rawSrc = (srcMatch[1] || srcMatch[2] || srcMatch[3] || '').trim();
    if (!rawSrc) return null;
    return rawSrc.startsWith('//') ? `https:${rawSrc}` : rawSrc;
  }

  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  return trimmed;
}

/**
 * Extracts a validated 11-character YouTube video ID from a normal YouTube link,
 * short youtu.be link, Shorts/Live URL, direct /embed/ URL, or pasted <iframe> embed code.
 */
export function extractYouTubeVideoId(rawInput: string | undefined | null): string | null {
  if (!rawInput) return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Allow direct 11-char ID if someone pastes only the ID
  if (YOUTUBE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  const candidate = extractCandidateUrl(trimmed);
  if (!candidate) return null;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let videoId: string | null = null;
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    videoId = segments[0] || null;
  } else if (parsed.pathname === '/watch') {
    videoId = parsed.searchParams.get('v');
  } else if (
    segments.length >= 2 &&
    (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live' || segments[0] === 'v')
  ) {
    videoId = segments[1];
  } else {
    videoId = parsed.searchParams.get('v');
  }

  if (!videoId || !YOUTUBE_ID_RE.test(videoId)) {
    return null;
  }

  return videoId;
}

/**
 * Returns the canonical URL stored in Firestore (strictly validated by firestore.rules).
 */
export function normalizeYouTubeEmbedUrl(rawInput: string | undefined | null): string | null {
  const id = extractYouTubeVideoId(rawInput);
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}`;
}

/**
 * Returns the iframe src URL with clean player options.
 */
export function getYouTubePlayerUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`;
}

export function getYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}
