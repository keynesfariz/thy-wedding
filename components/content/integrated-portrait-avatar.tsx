'use client';

import { useLayoutEffect, useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { MediaPickerDialog } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import type { MediaCategory } from '@/lib/media/common';
import type { Media } from './fields';

type IntegratedPortraitAvatarProps = {
  media: Media;
  value?: string | null;
  category: MediaCategory;
  label: string;
  alt?: string;
  disabled?: boolean;
  className?: string;
  onChange: (mediaId: string | null) => void;
};

function PortraitAvatarContent({
  hasPhoto,
  url,
  altText,
}: {
  hasPhoto: boolean;
  url?: string;
  altText: string;
}) {
  if (url) {
    return (
      <picture className="size-full">
        <img src={url} alt={altText} className="size-full object-cover" />
      </picture>
    );
  }
  if (hasPhoto) {
    return (
      <span className="px-2 text-center text-xs font-medium">Selected</span>
    );
  }
  return (
    <span className="flex flex-col items-center justify-center gap-1 px-2 text-center">
      <ImagePlus className="size-5" aria-hidden="true" />
      <span className="text-xs/tight font-medium">Add photo</span>
    </span>
  );
}

export function IntegratedPortraitAvatar({
  media,
  value,
  category,
  label,
  alt,
  disabled = false,
  className,
  onChange,
}: IntegratedPortraitAvatarProps) {
  const [open, setOpen] = useState(false);
  const { images } = useStorage();

  useLayoutEffect(() => () => setOpen(false), []);

  const hasPhoto = Boolean(value);
  const url = value
    ? (media.urls[value] ?? images.find((image) => image.id === value)?.url)
    : undefined;
  const actionLabel = hasPhoto
    ? `Replace ${label}`
    : `Choose or upload ${label}`;
  const removeLabel = `Remove ${label}`;
  const altText = alt?.trim() || label;

  return (
    <>
      <div className="relative inline-flex shrink-0">
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          onClick={() => setOpen(true)}
          aria-label={actionLabel}
          title={actionLabel}
          data-has-photo={hasPhoto}
          className={cn(
            'group bg-muted text-muted-foreground hover:border-primary/60 hover:bg-muted relative size-24 overflow-hidden rounded-full border-2 p-0 whitespace-normal transition-colors',
            hasPhoto
              ? 'border-border border-solid'
              : 'border-border border-dashed',
            className,
          )}>
          <PortraitAvatarContent
            hasPhoto={hasPhoto}
            url={url}
            altText={altText}
          />
          <span
            aria-hidden="true"
            className="bg-foreground/45 text-background pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Camera className="size-5" />
          </span>
        </Button>

        {hasPhoto && (
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            disabled={disabled}
            onClick={() => onChange(null)}
            aria-label={removeLabel}
            title={removeLabel}
            className="bg-background text-muted-foreground hover:text-destructive absolute -top-0.5 -right-0.5 rounded-full shadow-xs">
            <X aria-hidden="true" />
          </Button>
        )}
      </div>

      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        title={`Select ${label}`}
        weddingId={media.weddingId}
        category={category}
        exclude={value ? [value] : []}
        onConfirm={(selected) => {
          if (selected[0]) onChange(selected[0].id);
        }}
      />
    </>
  );
}
