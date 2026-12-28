import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { PromoSlide } from '../config/promoSlides';
import { auth, db, handleFirestoreError, OperationType, OWNER_EMAIL } from './firebase';

const SAFE_BANNER_IMAGE_RE = /^(https?:\/\/.+|\/uploads\/[A-Za-z0-9._-]+|\/assets\/[A-Za-z0-9._/-]+)$/i;
const SAFE_HTTP_URL_RE = /^https?:\/\/.+/i;
const SAFE_ICON_KEY_RE = /^icons\/[A-Za-z0-9._-]+$/;

function assertVerifiedOwnerUid(): string {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== OWNER_EMAIL) {
    throw new Error('Please sign in with your verified owner Google account first.');
  }
  return user.uid;
}

function makeBannerId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `banner-${Date.now()}-${rand}`;
}

function buildBannerDoc(
  input: Omit<PromoSlide, 'id'>,
  id: string,
  ownerUid: string,
  sortOrder: number
): Record<string, unknown> {
  const title = input.title.trim().slice(0, 120);
  if (!title) {
    throw new Error('Banner title is required.');
  }

  const image = input.image.trim();
  if (!image || image.length > 1000 || image.includes('..') || !SAFE_BANNER_IMAGE_RE.test(image)) {
    throw new Error('Please upload an image or provide a valid https:// image URL.');
  }

  const payload: Record<string, unknown> = {
    id,
    title,
    subtitle: (input.subtitle || '').trim().slice(0, 300),
    badge: (input.badge?.trim() || 'SPONSORED').slice(0, 30).toUpperCase(),
    image,
    sortOrder,
    createdBy: ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const storageKey = input.imageStorageKey?.trim();
  if (
    storageKey &&
    storageKey.length <= 200 &&
    !storageKey.includes('..') &&
    SAFE_ICON_KEY_RE.test(storageKey)
  ) {
    payload.imageStorageKey = storageKey;
  }

  const href = input.href?.trim();
  if (href) {
    if (href.length > 1000 || !SAFE_HTTP_URL_RE.test(href)) {
      throw new Error('Destination link must start with https:// or http://');
    }
    payload.href = href;
  }

  return payload;
}

export async function fetchBannersFromFirestore(): Promise<PromoSlide[]> {
  try {
    const q = query(collection(db, 'promo_banners'), orderBy('sortOrder', 'desc'), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: String(data.id || docSnap.id),
        title: String(data.title || ''),
        subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
        badge: typeof data.badge === 'string' ? data.badge : 'SPONSORED',
        image: String(data.image || ''),
        imageStorageKey: typeof data.imageStorageKey === 'string' ? data.imageStorageKey : undefined,
        href: typeof data.href === 'string' ? data.href : undefined,
        sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'promo_banners');
  }
}

export async function createBannerInFirestore(input: Omit<PromoSlide, 'id'>): Promise<PromoSlide> {
  const ownerUid = assertVerifiedOwnerUid();
  const id = makeBannerId();
  const sortOrder = Date.now();
  const docData = buildBannerDoc(input, id, ownerUid, sortOrder);

  try {
    await setDoc(doc(db, 'promo_banners', id), docData);
    return {
      id,
      title: String(docData.title),
      subtitle: String(docData.subtitle || ''),
      badge: String(docData.badge || 'SPONSORED'),
      image: String(docData.image),
      imageStorageKey: docData.imageStorageKey as string | undefined,
      href: docData.href as string | undefined,
      sortOrder,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `promo_banners/${id}`);
  }
}

export async function deleteBannerFromFirestore(id: string): Promise<void> {
  assertVerifiedOwnerUid();
  try {
    await deleteDoc(doc(db, 'promo_banners', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promo_banners/${id}`);
  }
}

export async function seedStarterBannersInFirestore(slides: PromoSlide[]): Promise<number> {
  const ownerUid = assertVerifiedOwnerUid();
  const batch = writeBatch(db);
  const baseOrder = Date.now() - slides.length;
  let count = 0;

  slides.forEach((slide, index) => {
    const id = slide.id.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 120) || makeBannerId();
    const sortOrder = baseOrder + (slides.length - index);
    const docData = buildBannerDoc(
      {
        title: slide.title,
        subtitle: slide.subtitle,
        badge: slide.badge,
        image: slide.image,
        href: slide.href,
      },
      id,
      ownerUid,
      sortOrder
    );
    batch.set(doc(db, 'promo_banners', id), docData);
    count += 1;
  });

  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'promo_banners');
  }
}
