'use client';
import { useState } from 'react';
import { ImagesIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { compatible, type LibraryImage } from '@/lib/media/common';

export function MediaPicker({
  images,
  category,
  label,
  exclude = [],
  choose,
  disabled,
}: {
  images: LibraryImage[];
  category: string;
  label: string;
  exclude?: string[];
  choose: (image: LibraryImage) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const available = open
    ? images.filter(
        (image) => compatible(image, category) && !exclude.includes(image.id),
      )
    : [];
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
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-9">
          <DialogTitle>Wedding Media Library</DialogTitle>
          <DialogDescription>
            Choose an existing image without using more storage.
          </DialogDescription>
        </DialogHeader>
        {available.length === 0 && (
          <p>No compatible images available. Upload an image first.</p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {available.map((image) => (
            <Button
              type="button"
              key={image.id}
              variant="outline"
              className="h-auto min-w-0 flex-col items-start p-2 text-left tracking-normal wrap-anywhere whitespace-normal normal-case"
              onClick={() => {
                choose(image);
                setOpen(false);
              }}>
              <picture className="w-full">
                <img
                  src={image.url}
                  loading="lazy"
                  className="bg-muted aspect-square w-full object-contain"
                  alt=""
                />
              </picture>
              <span>{image.label}</span>
              <span className="text-muted-foreground font-normal">
                {image.uses.join(' · ') || 'Unused'}
              </span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
