import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AppItem, Category } from '../types';
import { auth, db, handleFirestoreError, OperationType, OWNER_EMAIL } from './firebase';
import { normalizeYouTubeEmbedUrl } from './youtube';

const VALID_CATEGORIES = new Set<Exclude<Category, 'All'>>([
  'AI',
  'Security',
  'Gaming',
  'Earning',
  'Iconic',
]);

const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,120}$/;
const SAFE_HTTP_URL_RE = /^https?:\/\/.+/i;
const SAFE_ICON_URL_RE = /^(https?:\/\/.+|\/uploads\/[A-Za-z0-9._-]+)$/i;
const SAFE_ICON_KEY_RE = /^icons\/[A-Za-z0-9._-]+$/;
const SAFE_APK_KEY_RE = /^apks\/[A-Za-z0-9._-]+$/;

export interface MigrationStatus {
  completed: boolean;
  migratedCount: number;
}

export function isValidSafeUrl(url: string | undefined): url is string {
  if (!url) return false;
  return SAFE_HTTP_URL_RE.test(url.trim());
}

function assertVerifiedOwnerUid(): string {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== OWNER_EMAIL) {
    throw new Error('Please click "Verify Cloud" and sign in with your owner Google account first.');
  }
  return user.uid;
}

function makeDocId(prefix = 'app'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${Date.now()}-${rand}`;
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 120);
  if (!SAFE_ID_RE.test(cleaned)) {
    return makeDocId('legacy');
  }
  return cleaned;
}

function buildFirestoreAppDoc(
  input: Omit<AppItem, 'id'>,
  id: string,
  ownerUid: string,
  sortOrder: number
): Record<string, unknown> {
  const category = VALID_CATEGORIES.has(input.category as Exclude<Category, 'All'>)
    ? input.category
    : 'AI';

  const name = input.name.trim().slice(0, 100);
  if (!name) {
    throw new Error('App name is required.');
  }

  const rating = Math.min(5, Math.max(1, Number(input.rating) || 4.8));
  const payload: Record<string, unknown> = {
    id,
    name: name.toUpperCase(),
    category,
    rating: Number(rating.toFixed(1)),
    downloads: (input.downloads?.trim() || '1.0K').slice(0, 40),
    icon: (input.icon?.trim() || 'apps').slice(0, 60),
    gradient: (input.gradient?.trim() || 'from-blue-600 to-cyan-400').slice(0, 120),
    iconColor: (input.iconColor?.trim() || 'text-white').slice(0, 80),
    version: (input.version?.trim() || '1.0.0').slice(0, 40),
    size: (input.size?.trim() || '32 MB').slice(0, 40),
    description: (
      input.description?.trim() ||
      `${name} — curated ${category} protocol optimized for high-speed performance.`
    ).slice(0, 1500),
    sortOrder,
    createdBy: ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const iconImage = input.iconImage?.trim();
  if (iconImage && iconImage.length <= 1000 && !iconImage.includes('..') && SAFE_ICON_URL_RE.test(iconImage)) {
    payload.iconImage = iconImage;
  }

  const iconStorageKey = input.iconStorageKey?.trim();
  if (
    iconStorageKey &&
    iconStorageKey.length <= 200 &&
    !iconStorageKey.includes('..') &&
    SAFE_ICON_KEY_RE.test(iconStorageKey)
  ) {
    payload.iconStorageKey = iconStorageKey;
  }

  const downloadUrl = input.downloadUrl?.trim();
  if (downloadUrl && downloadUrl.length <= 1000 && SAFE_HTTP_URL_RE.test(downloadUrl)) {
    payload.downloadUrl = downloadUrl;
  } else if (downloadUrl) {
    throw new Error('Download link must start with https:// or http://');
  }

  const apkStorageKey = input.apkStorageKey?.trim();
  if (
    apkStorageKey &&
    apkStorageKey.length <= 200 &&
    !apkStorageKey.includes('..') &&
    SAFE_APK_KEY_RE.test(apkStorageKey)
  ) {
    payload.apkStorageKey = apkStorageKey;
  }

  const rawTutorialVideo = input.tutorialVideoUrl?.trim();
  if (rawTutorialVideo) {
    const normalizedVideo = normalizeYouTubeEmbedUrl(rawTutorialVideo);
    if (!normalizedVideo) {
      throw new Error('Please paste a valid YouTube link or iframe embed code.');
    }
    payload.tutorialVideoUrl = normalizedVideo;
  }

  return payload;
}

export async function fetchAppsFromFirestore(): Promise<AppItem[]> {
  try {
    const q = query(collection(db, 'apps'), orderBy('sortOrder', 'desc'), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: String(data.id || docSnap.id),
        name: String(data.name || ''),
        category: (data.category || 'AI') as Category,
        rating: Number(data.rating) || 4.8,
        downloads: String(data.downloads || '1.0K'),
        icon: String(data.icon || 'apps'),
        iconImage: typeof data.iconImage === 'string' ? data.iconImage : undefined,
        iconStorageKey: typeof data.iconStorageKey === 'string' ? data.iconStorageKey : undefined,
        gradient: String(data.gradient || 'from-blue-600 to-cyan-400'),
        iconColor: String(data.iconColor || 'text-white'),
        version: typeof data.version === 'string' ? data.version : '1.0.0',
        size: typeof data.size === 'string' ? data.size : '32 MB',
        description: typeof data.description === 'string' ? data.description : undefined,
        downloadUrl: typeof data.downloadUrl === 'string' ? data.downloadUrl : undefined,
        apkStorageKey: typeof data.apkStorageKey === 'string' ? data.apkStorageKey : undefined,
        tutorialVideoUrl: typeof data.tutorialVideoUrl === 'string' ? data.tutorialVideoUrl : undefined,
        sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'apps');
  }
}

export async function createAppInFirestore(input: Omit<AppItem, 'id'>): Promise<AppItem> {
  const ownerUid = assertVerifiedOwnerUid();
  const id = makeDocId('custom');
  const sortOrder = Date.now();
  const docData = buildFirestoreAppDoc(input, id, ownerUid, sortOrder);

  try {
    await setDoc(doc(db, 'apps', id), docData);
    return {
      ...input,
      id,
      name: String(docData.name),
      category: docData.category as Category,
      rating: Number(docData.rating),
      downloads: String(docData.downloads),
      icon: String(docData.icon),
      iconImage: docData.iconImage as string | undefined,
      iconStorageKey: docData.iconStorageKey as string | undefined,
      gradient: String(docData.gradient),
      iconColor: String(docData.iconColor),
      version: docData.version as string | undefined,
      size: docData.size as string | undefined,
      description: docData.description as string | undefined,
      downloadUrl: docData.downloadUrl as string | undefined,
      apkStorageKey: docData.apkStorageKey as string | undefined,
      tutorialVideoUrl: docData.tutorialVideoUrl as string | undefined,
      sortOrder,
      createdBy: ownerUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `apps/${id}`);
  }
}

export async function deleteAppFromFirestore(id: string): Promise<void> {
  assertVerifiedOwnerUid();
  try {
    await deleteDoc(doc(db, 'apps', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `apps/${id}`);
  }
}

export async function updateAppTutorialVideoInFirestore(
  id: string,
  rawVideoInput: string
): Promise<string | undefined> {
  assertVerifiedOwnerUid();
  const trimmed = rawVideoInput.trim();
  const normalized = trimmed ? normalizeYouTubeEmbedUrl(trimmed) : null;
  if (trimmed && !normalized) {
    throw new Error('Please paste a valid YouTube link or iframe embed code.');
  }

  try {
    await updateDoc(doc(db, 'apps', id), {
      tutorialVideoUrl: normalized ?? deleteField(),
      updatedAt: serverTimestamp(),
    });
    return normalized ?? undefined;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `apps/${id}`);
  }
}

export async function updateAppInFirestore(
  id: string,
  input: Omit<AppItem, 'id'>
): Promise<Partial<AppItem>> {
  assertVerifiedOwnerUid();

  const category = VALID_CATEGORIES.has(input.category as Exclude<Category, 'All'>)
    ? input.category
    : 'AI';

  const name = input.name.trim().slice(0, 100);
  if (!name) {
    throw new Error('App name is required.');
  }

  const rating = Math.min(5, Math.max(1, Number(input.rating) || 4.8));
  const updateData: Record<string, unknown> = {
    name: name.toUpperCase(),
    category,
    rating: Number(rating.toFixed(1)),
    downloads: (input.downloads?.trim() || '1.0K').slice(0, 40),
    icon: (input.icon?.trim() || 'apps').slice(0, 60),
    gradient: (input.gradient?.trim() || 'from-blue-600 to-cyan-400').slice(0, 120),
    iconColor: (input.iconColor?.trim() || 'text-white').slice(0, 80),
    version: (input.version?.trim() || '1.0.0').slice(0, 40),
    size: (input.size?.trim() || '32 MB').slice(0, 40),
    description: (
      input.description?.trim() ||
      `${name} — curated ${category} protocol optimized for high-speed performance.`
    ).slice(0, 1500),
    updatedAt: serverTimestamp(),
  };

  const returnedPatch: Partial<AppItem> = {
    name: updateData.name as string,
    category,
    rating: updateData.rating as number,
    downloads: updateData.downloads as string,
    icon: updateData.icon as string,
    gradient: updateData.gradient as string,
    iconColor: updateData.iconColor as string,
    version: updateData.version as string,
    size: updateData.size as string,
    description: updateData.description as string,
  };

  const iconImage = input.iconImage?.trim();
  if (iconImage) {
    if (iconImage.length > 1000 || iconImage.includes('..') || !SAFE_ICON_URL_RE.test(iconImage)) {
      throw new Error('Icon image URL must start with https:// or /uploads/');
    }
    updateData.iconImage = iconImage;
    returnedPatch.iconImage = iconImage;
  } else {
    updateData.iconImage = deleteField();
    returnedPatch.iconImage = undefined;
  }

  const iconStorageKey = input.iconStorageKey?.trim();
  if (
    iconStorageKey &&
    iconStorageKey.length <= 200 &&
    !iconStorageKey.includes('..') &&
    SAFE_ICON_KEY_RE.test(iconStorageKey)
  ) {
    updateData.iconStorageKey = iconStorageKey;
    returnedPatch.iconStorageKey = iconStorageKey;
  } else {
    updateData.iconStorageKey = deleteField();
    returnedPatch.iconStorageKey = undefined;
  }

  const downloadUrl = input.downloadUrl?.trim();
  if (downloadUrl) {
    if (downloadUrl.length > 1000 || !SAFE_HTTP_URL_RE.test(downloadUrl)) {
      throw new Error('Download link must start with https:// or http://');
    }
    updateData.downloadUrl = downloadUrl;
    returnedPatch.downloadUrl = downloadUrl;
  } else {
    updateData.downloadUrl = deleteField();
    returnedPatch.downloadUrl = undefined;
  }

  const apkStorageKey = input.apkStorageKey?.trim();
  if (
    apkStorageKey &&
    apkStorageKey.length <= 200 &&
    !apkStorageKey.includes('..') &&
    SAFE_APK_KEY_RE.test(apkStorageKey)
  ) {
    updateData.apkStorageKey = apkStorageKey;
    returnedPatch.apkStorageKey = apkStorageKey;
  } else {
    updateData.apkStorageKey = deleteField();
    returnedPatch.apkStorageKey = undefined;
  }

  const rawTutorialVideo = input.tutorialVideoUrl?.trim();
  if (rawTutorialVideo) {
    const normalizedVideo = normalizeYouTubeEmbedUrl(rawTutorialVideo);
    if (!normalizedVideo) {
      throw new Error('Please paste a valid YouTube link or iframe embed code.');
    }
    updateData.tutorialVideoUrl = normalizedVideo;
    returnedPatch.tutorialVideoUrl = normalizedVideo;
  } else {
    updateData.tutorialVideoUrl = deleteField();
    returnedPatch.tutorialVideoUrl = undefined;
  }

  try {
    await updateDoc(doc(db, 'apps', id), updateData);
    return returnedPatch;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `apps/${id}`);
  }
}

export async function checkMigrationStatus(): Promise<MigrationStatus> {
  try {
    const snap = await getDoc(doc(db, 'system_config', 'migration_meta'));
    if (!snap.exists()) {
      return { completed: false, migratedCount: 0 };
    }
    const data = snap.data();
    return {
      completed: data.completed === true,
      migratedCount: Number(data.migratedCount) || 0,
    };
  } catch {
    return { completed: false, migratedCount: 0 };
  }
}

export async function migrateAppsToFirestore(sourceApps: AppItem[]): Promise<number> {
  const ownerUid = assertVerifiedOwnerUid();

  // Check one-time sentinel so we never overwrite an already migrated catalog
  const metaRef = doc(db, 'system_config', 'migration_meta');
  const metaSnap = await getDoc(metaRef).catch(() => null);
  if (metaSnap && metaSnap.exists() && metaSnap.data().completed === true) {
    return 0;
  }

  const batch = writeBatch(db);
  const baseOrder = Date.now() - sourceApps.length;
  let count = 0;

  sourceApps.slice(0, 100).forEach((item, index) => {
    const id = sanitizeDocId(item.id || makeDocId('legacy'));
    // Reverse index so the first item in sourceApps stays first under descending sortOrder
    const sortOrder = baseOrder + (sourceApps.length - index);
    const docData = buildFirestoreAppDoc(
      {
        name: item.name,
        category: item.category,
        rating: item.rating,
        downloads: item.downloads,
        icon: item.icon,
        iconImage: item.iconImage,
        iconStorageKey: item.iconStorageKey,
        gradient: item.gradient,
        iconColor: item.iconColor,
        version: item.version,
        size: item.size,
        description: item.description,
        downloadUrl: item.downloadUrl,
        apkStorageKey: item.apkStorageKey,
        tutorialVideoUrl: item.tutorialVideoUrl,
      },
      id,
      ownerUid,
      sortOrder
    );
    batch.set(doc(db, 'apps', id), docData);
    count += 1;
  });

  batch.set(metaRef, {
    completed: true,
    migratedCount: count,
    migratedBy: ownerUid,
    migratedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_config/migration_meta');
  }
}
