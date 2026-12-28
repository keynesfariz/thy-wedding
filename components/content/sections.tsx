'use client';
import { useId, useState, useTransition } from 'react';
import type { z } from 'zod';
import { gallery, gifts } from '@/lib/content/schema';
import { video } from '@/lib/content/video';
import { saveContent } from '@/lib/content/actions';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { ReorderList } from '@/components/reorder-list';
import { Section } from './stories';
import { Save, TextField, type Media } from './fields';
import { Gallery } from './gallery';
import { Gifts } from './gifts';
import { FAQ, type FaqItem, type FaqOccasion } from './faqs';
import type { Tables } from '@/lib/supabase/database.types';

function Choice({
  label,
  value,
  children,
  onChange,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="max-w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}>
        {children}
      </NativeSelect>
    </Field>
  );
}

function Video({
  initial,
  weddingId,
}: {
  initial: z.infer<typeof video>;
  weddingId: string;
}) {
  const defaults = initial ?? { url: '', placement: 'section' };
  const [url, setUrl] = useState(defaults.url);
  const [placement, setPlacement] = useState<string>(defaults.placement);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState('');

  function run(action: () => Promise<string | null>, success: string) {
    start(async () => {
      setStatus('');
      try {
        setStatus((await action()) ?? success);
      } catch {
        setStatus('Something went wrong. Refresh to check your changes.');
      }
    });
  }

  return (
    <>
      <TextField label="Video URL" value={url} onChange={setUrl} />
      <Choice label="Placement" value={placement} onChange={setPlacement}>
        <NativeSelectOption value="hero">Hero</NativeSelectOption>
        <NativeSelectOption value="section">Section</NativeSelectOption>
        <NativeSelectOption value="both">Both</NativeSelectOption>
      </Choice>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          disabled={pending}
          className="h-auto min-h-10 max-w-full whitespace-normal"
          onClick={() =>
            run(async () => {
              const trimmed = url.trim();
              const result = video.safeParse(
                trimmed ? { url: trimmed, placement } : null,
              );
              if (!result.success)
                return 'Enter an HTTPS link to a YouTube or Vimeo video.';
              const error = await saveContent(weddingId, {
                video_embed: result.data,
              });
              if (!error) setUrl(result.data?.url ?? '');
              return error;
            }, 'Video saved')
          }>
          {pending ? 'Saving…' : 'Save Video'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const error = await saveContent(weddingId, {
                video_embed: null,
              });
              if (!error) setUrl('');
              return error;
            }, 'Video cleared')
          }>
          Clear video
        </Button>
        <span role="status">{status}</span>
      </div>
    </>
  );
}
type Scope = {
  questions: FaqItem[];
  occasions: FaqOccasion[];
};

export function PhotoGallerySection({
  galleryItems,
  media,
}: {
  galleryItems: Tables<'weddings'>['gallery_items'];
  media: Media;
}) {
  return (
    <Section title="Photo Gallery" result={gallery.safeParse(galleryItems)}>
      {(initial) => <Gallery media={media} initial={initial} />}
    </Section>
  );
}

export function VideoEmbedSection({
  videoEmbed,
  weddingId,
}: {
  videoEmbed: Tables<'weddings'>['video_embed'];
  weddingId: string;
}) {
  return (
    <Section
      title="Video Cover · YouTube or Vimeo"
      result={video.safeParse(videoEmbed)}>
      {(initial) => <Video weddingId={weddingId} initial={initial} />}
    </Section>
  );
}

export function GiftsSection({
  giftsConfig,
  media,
}: {
  giftsConfig: Tables<'weddings'>['gifts_config'];
  media: Media;
}) {
  return (
    <Section
      title="Cash Fund & Gift Registry"
      result={gifts.safeParse(giftsConfig)}>
      {(initial) => <Gifts media={media} initial={initial} />}
    </Section>
  );
}

export function FaqSection({
  weddingId,
  questions,
  occasions,
}: Scope & { weddingId: string }) {
  return (
    <Section title="FAQ" result={{ success: true, data: questions }}>
      {(initial) => (
        <FAQ weddingId={weddingId} questions={initial} occasions={occasions} />
      )}
    </Section>
  );
}
export function Sections({
  data,
  media,
  questions,
  occasions,
}: Scope & {
  media: Media;
  data: Pick<
    Tables<'weddings'>,
    'gallery_items' | 'video_embed' | 'gifts_config'
  >;
}) {
  return (
    <>
      <PhotoGallerySection galleryItems={data.gallery_items} media={media} />
      <VideoEmbedSection
        videoEmbed={data.video_embed}
        weddingId={media.weddingId}
      />
      <GiftsSection giftsConfig={data.gifts_config} media={media} />
      <FaqSection
        weddingId={media.weddingId}
        questions={questions}
        occasions={occasions}
      />
    </>
  );
}
