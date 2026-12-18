'use client';
import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
} from '@ui-sdk/react/file-input';
import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { deleteMedia, uploadMedia } from '@/lib/media/client';
import { raster, maxRaster } from '@/lib/media/common';

const Full = createContext(false);
export function StorageProvider({
  full,
  children,
}: {
  full: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener('media-change', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('media-change', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [router]);
  return <Full value={full}>{children}</Full>;
}
type Props = {
  weddingId: string;
  category: Parameters<typeof uploadMedia>[1];
  label: string;
  multiple?: boolean;
  onUploaded?: (asset: Awaited<ReturnType<typeof uploadMedia>>) => void;
};
export function MediaUpload({
  weddingId,
  category,
  label,
  multiple,
  onUploaded = () => {},
}: Props) {
  const full = useContext(Full);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Drop files here');
  async function upload(files: readonly File[]) {
    setBusy(true);
    try {
      for (const [index, file] of files.entries()) {
        const progress = (percent: number) =>
          setMessage(
            'Uploading ' +
              (index + 1) +
              ' of ' +
              files.length +
              ' · ' +
              percent +
              '%',
          );
        progress(0);
        const asset = await uploadMedia(weddingId, category, file, progress);
        onUploaded(asset);
        window.dispatchEvent(new Event('media-change'));
        if (!asset.remaining_bytes) {
          setMessage('Storage full');
          return;
        }
      }
      setMessage('Upload complete');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <FileInput
      value={[]}
      disabled={busy || full}
      accept={
        category === 'logo'
          ? ['image/svg+xml', 'image/webp', 'image/png']
          : [...raster]
      }
      multiple={multiple}
      maxSize={maxRaster}
      onValueChange={upload}
      onReject={() =>
        setMessage('Check image format and size (5 MB maximum).')
      }>
      <FileInputDropzone className="flex flex-wrap items-center gap-3 border border-dashed p-4">
        <FileInputTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-10 max-w-full whitespace-normal"
            />
          }>
          {label}
        </FileInputTrigger>
        <span role="status" className="text-muted-foreground text-sm">
          {full ? 'Storage full' : message}
        </span>
      </FileInputDropzone>
    </FileInput>
  );
}

export function DeleteMedia({
  weddingId,
  id,
  label,
  onDeleted,
}: {
  weddingId: string;
  id: string;
  label: string;
  onDeleted?: () => void;
}) {
  const [error, setError] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        type="button"
        className="h-auto min-h-9 max-w-full whitespace-normal"
        onClick={async () => {
          if (!confirm('Delete this image from your wedding?')) return;
          try {
            await deleteMedia(weddingId, id);
            onDeleted?.();
          } catch {
            setError(true);
          }
        }}>
        Delete {label}
      </Button>
      {error && <span role="alert">Deletion failed</span>}
    </>
  );
}
