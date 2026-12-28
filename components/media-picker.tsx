'use client';
import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
} from '@ui-sdk/react/file-input';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CheckIcon, ImagesIcon, UploadIcon } from 'lucide-react';
import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { uploadMedia } from '@/lib/media/client';
import {
  compatible,
  groupByOrigin,
  maxRaster,
  raster,
  type LibraryImage,
  type MediaCategory,
} from '@/lib/media/common';
import { toLibraryImage, useStorage } from './media-storage';

type MediaPickerPanelProps = {
  weddingId: string;
  category: MediaCategory;
  images?: LibraryImage[];
  exclude?: string[];
  multiple?: boolean;
  maxSelect?: number;
  full?: boolean;
  backLabel?: string;
  onConfirm: (selected: LibraryImage[]) => void;
  onCancel: () => void;
};

function selectionLabel(count: number, multiple?: boolean, maxSelect?: number) {
  if (multiple && maxSelect !== undefined) {
    const unit = maxSelect === 1 ? 'slot' : 'slots';
    if (count === 0) return `${maxSelect} ${unit} remaining`;
    return `${count} of ${maxSelect} ${unit} selected`;
  }
  if (count === 0) return multiple ? 'Select images' : 'Select an image';
  return `${count} selected`;
}

function PickerTile({
  image,
  selected,
  disabled,
  onToggle,
}: {
  image: LibraryImage;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const usesText = image.uses.map((use) => use.label).join(' · ') || 'Unused';
  return (
    <Button
      type="button"
      variant="thumbnail"
      aria-pressed={selected}
      aria-label={`${image.label} ${usesText}`}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'relative h-auto min-w-0 flex-col items-start gap-1.5 rounded-xl border p-2 text-left text-xs wrap-anywhere whitespace-normal',
        selected
          ? 'border-primary ring-primary/30 ring-2'
          : 'border-border hover:border-foreground/30',
      )}>
      {selected && (
        <span
          aria-hidden="true"
          className="bg-primary text-primary-foreground absolute top-3 right-3 inline-flex size-5 items-center justify-center rounded-full shadow-xs">
          <CheckIcon className="size-3.5" />
        </span>
      )}
      <picture className="w-full">
        <img
          src={image.url}
          loading="lazy"
          className="bg-muted aspect-square w-full rounded-md object-contain"
          alt=""
        />
      </picture>
      <span className="w-full truncate font-medium">{image.label}</span>
      <span className="text-muted-foreground w-full truncate font-normal">
        {usesText}
      </span>
    </Button>
  );
}

function SavedImagesGrid({
  images,
  selectedIds,
  limitReached,
  onToggle,
}: {
  images: LibraryImage[];
  selectedIds: Set<string>;
  limitReached: boolean;
  onToggle: (id: string) => void;
}) {
  const groups = useMemo(() => groupByOrigin(images), [images]);
  if (groups.length === 0) {
    return (
      <Empty>
        <EmptyDescription>
          No compatible images available. Switch to Upload to add one.
        </EmptyDescription>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.origin} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{group.label}</h3>
            <Badge variant="secondary" className="tabular-nums">
              {group.items.length}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {group.items.map((image) => {
              const selected = selectedIds.has(image.id);
              return (
                <PickerTile
                  key={image.id}
                  image={image}
                  selected={selected}
                  disabled={!selected && limitReached}
                  onToggle={() => onToggle(image.id)}
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function PickerUploadTab({
  weddingId,
  category,
  multiple,
  full,
  onUploaded,
  onUploadComplete,
}: {
  weddingId: string;
  category: MediaCategory;
  multiple?: boolean;
  full: boolean;
  onUploaded: (image: LibraryImage) => void;
  onUploadComplete?: () => void;
}) {
  const { rememberUpload } = useStorage();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Drop files here or choose from device');

  async function handleFiles(files: readonly File[]) {
    setBusy(true);
    let uploadedCount = 0;
    try {
      for (const [index, file] of files.entries()) {
        const progress = (percent: number) =>
          setStatus(`Uploading ${index + 1} of ${files.length} · ${percent}%`);
        progress(0);
        const uploaded = await uploadMedia(
          { weddingId },
          category,
          file,
          progress,
        );
        const image = toLibraryImage(uploaded, file, category);
        rememberUpload(image);
        onUploaded(image);
        uploadedCount += 1;
        window.dispatchEvent(new Event('media-change'));
        if (!uploaded.remaining_bytes) {
          setStatus('Storage full');
          return;
        }
      }
      setStatus('Upload complete');
      if (uploadedCount > 0) onUploadComplete?.();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  const accept =
    category === 'logo'
      ? ['image/svg+xml', 'image/webp', 'image/png']
      : [...raster];
  const hint =
    category === 'logo'
      ? 'SVG up to 500 KB, or PNG and WebP up to 5 MB.'
      : 'JPG, PNG, or WebP up to 5 MB.';
  const rejectMessage =
    category === 'logo'
      ? 'Use SVG up to 500 KB, or PNG and WebP up to 5 MB.'
      : 'Use JPG, PNG, or WebP up to 5 MB.';
  const triggerLabel =
    category === 'logo'
      ? 'Upload logo'
      : multiple
        ? 'Upload images'
        : 'Upload image';

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">{hint}</p>
      <FileInput
        value={[]}
        disabled={busy || full}
        accept={accept}
        multiple={multiple}
        maxSize={maxRaster}
        onValueChange={handleFiles}
        onReject={() => setStatus(rejectMessage)}>
        <FileInputDropzone className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-center">
          <FileInputTrigger
            render={
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-10 max-w-full whitespace-normal"
              />
            }>
            <UploadIcon data-icon="inline-start" />
            {triggerLabel}
          </FileInputTrigger>
          <span role="status" className="text-muted-foreground text-sm">
            {full
              ? 'Storage full. Reuse a saved image or delete unused files in Media Library.'
              : status}
          </span>
        </FileInputDropzone>
      </FileInput>
    </div>
  );
}

export function MediaPickerPanel({
  weddingId,
  category,
  images: providedImages,
  exclude = [],
  multiple = false,
  maxSelect,
  full: providedFull,
  backLabel = 'Cancel',
  onConfirm,
  onCancel,
}: MediaPickerPanelProps) {
  const storage = useStorage();
  const full = providedFull ?? storage.full;
  const sourceImages = providedImages ?? storage.images;

  const [tab, setTab] = useState('saved');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [recent, setRecent] = useState<LibraryImage[]>([]);

  const available = useMemo(() => {
    const excluded = new Set(exclude);
    const seen = new Set<string>();
    const combined = [...recent, ...sourceImages];
    return combined.filter((image) => {
      if (seen.has(image.id) || excluded.has(image.id)) return false;
      seen.add(image.id);
      return compatible(image, category);
    });
  }, [sourceImages, recent, exclude, category]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const limitReached = Boolean(
    multiple && maxSelect && selectedIds.length >= maxSelect,
  );

  function toggle(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (!multiple) return [id];
      if (maxSelect && prev.length >= maxSelect) return prev;
      return [...prev, id];
    });
  }

  function handleUploaded(image: LibraryImage) {
    setRecent((prev) => [image, ...prev.filter((i) => i.id !== image.id)]);
    setSelectedIds((prev) => {
      if (!multiple) return [image.id];
      if (maxSelect && prev.length >= maxSelect) return prev;
      return prev.includes(image.id) ? prev : [...prev, image.id];
    });
  }

  function confirmSelection() {
    const byId = new Map(available.map((image) => [image.id, image]));
    const chosen = selectedIds
      .map((id) => byId.get(id))
      .filter((image): image is LibraryImage => Boolean(image));
    if (chosen.length) onConfirm(chosen);
  }

  const confirmText =
    selectedIds.length > 1 ? `Use ${selectedIds.length} images` : 'Use image';

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={tab}
        onValueChange={(next) => {
          if (next) setTab(next);
        }}>
        <TabsList aria-label="Image source">
          <TabsTrigger value="saved">
            Saved Images
            <Badge variant="secondary" className="tabular-nums">
              {available.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="upload">Upload</TabsTrigger>
        </TabsList>

        <TabsContent value="saved" className="pt-2">
          <SavedImagesGrid
            images={available}
            selectedIds={selectedSet}
            limitReached={limitReached}
            onToggle={toggle}
          />
        </TabsContent>

        <TabsContent value="upload" className="pt-2">
          <PickerUploadTab
            weddingId={weddingId}
            category={category}
            multiple={multiple}
            full={full}
            onUploaded={handleUploaded}
            onUploadComplete={() => setTab('saved')}
          />
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <span role="status" className="text-muted-foreground text-sm">
          {selectionLabel(selectedIds.length, multiple, maxSelect)}
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            {backLabel}
          </Button>
          <Button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={confirmSelection}>
            {confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function MediaPickerDialog({
  open,
  onOpenChange,
  title,
  description = 'Choose a saved image without using more storage, or upload a new file.',
  ...panelProps
}: Omit<MediaPickerPanelProps, 'onCancel'> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
}) {
  const onOpenChangeRef = useRef(onOpenChange);
  useLayoutEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });
  useLayoutEffect(() => () => onOpenChangeRef.current(false), []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-dvh overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-9">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {open && (
          <MediaPickerPanel
            {...panelProps}
            onCancel={() => onOpenChange(false)}
            onConfirm={(selected) => {
              panelProps.onConfirm(selected);
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MediaPicker({
  weddingId = '',
  images,
  category,
  label,
  exclude = [],
  choose,
  disabled,
}: {
  weddingId?: string;
  images: LibraryImage[];
  category: MediaCategory;
  label: string;
  exclude?: string[];
  choose: (image: LibraryImage) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            disabled={disabled}
            type="button"
            variant="secondary"
            className="h-auto min-h-10 max-w-full whitespace-normal"
            aria-label={
              'Choose ' + label.replace(/^Upload /, '') + ' from library'
            }
          />
        }>
        <ImagesIcon data-icon="inline-start" /> Choose from library
      </DialogTrigger>
      <DialogContent className="max-h-dvh overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-9">
          <DialogTitle>Wedding Media Library</DialogTitle>
          <DialogDescription>
            Choose an existing image without using more storage.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <MediaPickerPanel
            weddingId={weddingId}
            category={category}
            images={images}
            exclude={exclude}
            onCancel={() => setOpen(false)}
            onConfirm={(selected) => {
              if (selected[0]) choose(selected[0]);
              setOpen(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
