'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import type { LibraryImage, MediaCategory } from '@/lib/media/common';

export function toLibraryImage(
  asset: { id: string; url: string },
  file: File,
  category: MediaCategory,
): LibraryImage {
  return {
    id: asset.id,
    url: asset.url,
    label: file.name || category.replaceAll('_', ' '),
    category,
    mime_type: file.type || 'image/webp',
    uses: [],
  };
}

const Storage = createContext<{
  full: boolean;
  images: LibraryImage[];
  removed: Set<string>;
  rememberUpload: (image: LibraryImage) => void;
}>({
  full: false,
  images: [],
  removed: new Set(),
  rememberUpload: () => {},
});

export function useStorage() {
  return useContext(Storage);
}

export function StorageProvider({
  full,
  images,
  children,
}: {
  full: boolean;
  images: LibraryImage[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [previous, remember] = useState(images);
  const [removed, setRemoved] = useState(new Set<string>());
  const [uploaded, setUploaded] = useState<LibraryImage[]>([]);

  if (previous !== images) {
    remember(images);
    const current = new Set(images.map((image) => image.id));
    const missing = previous.filter((image) => !current.has(image.id));
    if (missing.length)
      setRemoved(new Set([...removed, ...missing.map((image) => image.id)]));
    setUploaded((prev) => prev.filter((item) => !current.has(item.id)));
  }

  const rememberUpload = useCallback((image: LibraryImage) => {
    setUploaded((prev) =>
      prev.some((item) => item.id === image.id) ? prev : [...prev, image],
    );
  }, []);

  const mergedImages = useMemo(
    () => (uploaded.length ? [...images, ...uploaded] : images),
    [images, uploaded],
  );

  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener('media-change', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('media-change', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [router]);

  return (
    <Storage value={{ full, images: mergedImages, removed, rememberUpload }}>
      {children}
    </Storage>
  );
}

// Next keeps inactive editors mounted. Reconcile only assets removed from the
// library so a refresh cannot wipe other drafts or a just-uploaded image.
export function useMediaDraft<T>(
  initial: T | (() => T),
  prune: (value: T, removed: Set<string>) => T,
) {
  const { removed } = useContext(Storage);
  const [previous, remember] = useState(removed);
  const [value, set] = useState(initial);
  if (previous !== removed) {
    remember(removed);
    set((current) => prune(current, removed));
  }
  return [value, set] as const;
}

// Cover and Settings edit the same column. Undefined follows the saved value,
// while null is an explicit detach that must be submitted.
export function useSharingImage(saved: string | null) {
  const [draft, select] = useMediaDraft<string | null | undefined>(
    undefined,
    (id, removed) => (id && removed.has(id) ? undefined : id),
  );
  if (draft === saved) select(undefined);
  return {
    id: draft === undefined ? saved : draft,
    select,
    changes: draft === undefined ? {} : { og_image_media_id: draft },
  };
}

export function usePhoto(initial: string | null) {
  return useMediaDraft(initial, (id, removed) =>
    id && removed.has(id) ? null : id,
  );
}

export function prunePortraits<T extends { photo_media_id?: string | null }>(
  rows: T[],
  removed: Set<string>,
) {
  return rows.map((row) =>
    row.photo_media_id && removed.has(row.photo_media_id)
      ? { ...row, photo_media_id: null }
      : row,
  );
}
