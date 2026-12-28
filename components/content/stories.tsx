'use client';
import {
  usePhoto,
  useSharingImage,
  useMediaDraft,
  prunePortraits,
} from '@/components/media-upload';
import { useState } from 'react';
import type { z } from 'zod';
import { partners, entourage, loveStory, quote } from '@/lib/content/schema';
import { saveContent } from '@/lib/content/actions';
import { ReorderList } from '@/components/reorder-list';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { Photo, TextField, Toggle, Save, type Media } from './fields';
import type { Tables } from '@/lib/supabase/database.types';

type Partner = z.infer<typeof partners>[number];
type Member = z.infer<typeof entourage>[number];
type Milestone = z.infer<typeof loveStory>[number];

function Couple({ initial, media }: { initial: Partner[]; media: Media }) {
  const [rows, setRows] = useMediaDraft(initial, prunePortraits);
  return (
    <>
      <datalist id="roles">
        {['Bride', 'Groom', 'Partner', 'Mempelai Wanita', 'Mempelai Pria'].map(
          (role) => (
            <option key={role} value={role} />
          ),
        )}
      </datalist>
      <div className="grid gap-6 lg:grid-cols-2">
        {rows.map((item, index) => {
          const name = 'Partner ' + (index + 1);
          const update = (fields: Partial<Partner>) =>
            setRows((prev) =>
              prev.map((row, i) => (i === index ? { ...row, ...fields } : row)),
            );
          return (
            <FieldGroup className="min-w-0 gap-4" key={name}>
              <TextField
                label={name + ' full name'}
                value={item.full_name}
                onChange={(full_name) => update({ full_name })}
              />
              <TextField
                label={name + ' nickname'}
                value={item.nickname}
                onChange={(nickname) => update({ nickname })}
              />
              <TextField
                label={name + ' role'}
                list="roles"
                value={item.role_label}
                onChange={(role_label) => update({ role_label })}
              />
              <TextField
                label="Social handle (optional)"
                value={item.social_handle}
                onChange={(social_handle) => update({ social_handle })}
              />
              <TextField
                label="Parent attribution (optional)"
                value={item.parent_attribution}
                onChange={(parent_attribution) =>
                  update({ parent_attribution })
                }
              />
              <Photo
                media={media}
                category="partner"
                label={name + ' portrait'}
                id={item.photo_media_id}
                onChange={(photo_media_id) => {
                  update({ photo_media_id });
                }}
              />
            </FieldGroup>
          );
        })}
      </div>
      <Save
        label="Partners"
        submit={() => saveContent(media.weddingId, { partners: rows })}
      />
    </>
  );
}

type Entry = Member | Milestone;
function Entries({
  media,
  initial,
  story,
}: {
  media: Media;
  initial: Entry[];
  story: boolean;
}) {
  const [items, setItems] = useMediaDraft(initial, prunePortraits);
  const noun = story ? 'milestone' : 'member';
  const column = story ? 'love_story_items' : 'entourage';
  function add() {
    const id = crypto.randomUUID();
    setItems([
      ...items,
      story
        ? { id, date_label: '', title: '', story: '' }
        : { id, name: '', role: '' },
    ]);
  }
  return (
    <>
      <ReorderList
        title={story ? 'Love story milestones' : 'Entourage members'}
        items={items}
        label={(item) =>
          ('name' in item ? item.name : item.title) || 'New ' + noun
        }
        onChange={setItems}>
        {(item) => {
          const update = (fields: Partial<Entry>) =>
            setItems((prev) =>
              prev.map((row) =>
                row.id === item.id ? { ...row, ...fields } : row,
              ),
            );
          return (
            <FieldGroup className="gap-4">
              {'name' in item ? (
                <>
                  <TextField
                    label="Name"
                    value={item.name}
                    onChange={(name) => update({ name })}
                  />
                  <TextField
                    label="Role"
                    value={item.role}
                    onChange={(role) => update({ role })}
                  />
                </>
              ) : (
                <>
                  <TextField
                    label="Date label"
                    value={item.date_label}
                    onChange={(date_label) => update({ date_label })}
                  />
                  <TextField
                    label="Title"
                    value={item.title}
                    onChange={(title) => update({ title })}
                  />
                  <TextField
                    label="Story"
                    multiline
                    value={item.story}
                    onChange={(text) => update({ story: text })}
                  />
                </>
              )}
              <Photo
                media={media}
                category={story ? 'love_story' : 'entourage'}
                label={noun + ' photo'}
                id={item.photo_media_id}
                onChange={(photo_media_id) => {
                  update({ photo_media_id });
                }}
              />
              <Button
                variant="outline"
                onClick={() =>
                  setItems(items.filter((row) => row.id !== item.id))
                }>
                Remove {noun}
              </Button>
            </FieldGroup>
          );
        }}
      </ReorderList>
      <Button variant="outline" onClick={add}>
        Add {noun}
      </Button>
      <Save
        label={story ? 'Milestones' : 'Entourage members'}
        submit={() => saveContent(media.weddingId, { [column]: items })}
      />
    </>
  );
}

type CoverData = Pick<
  Tables<'weddings'>,
  | 'logo_media_id'
  | 'hero_media_id'
  | 'og_image_media_id'
  | 'logo_adapt_monochrome'
>;
function Cover({
  data,
  media,
  initial,
}: {
  data: CoverData;
  media: Media;
  initial: z.infer<typeof quote>;
}) {
  const [logoError, setLogoError] = useState<string | null>(null);
  async function changeLogo(logo_media_id: string | null) {
    try {
      setLogoError(await saveContent(media.weddingId, { logo_media_id }));
    } catch {
      setLogoError('Unable to change logo. Refresh and try again.');
    }
  }
  const [hero, setHero] = usePhoto(data.hero_media_id);
  const preview = useSharingImage(data.og_image_media_id);
  const [adapt, setAdapt] = useState(data.logo_adapt_monochrome);
  const [text, setText] = useState(initial?.text ?? '');
  const [attribution, setAttribution] = useState(initial?.attribution);
  function save() {
    return saveContent(media.weddingId, {
      hero_media_id: hero,
      ...preview.changes,
      logo_adapt_monochrome: adapt,
      quote: text || attribution ? { text, attribution } : null,
    });
  }
  return (
    <FieldGroup className="gap-4">
      <Photo
        media={media}
        category="hero"
        label="hero photo"
        id={hero}
        onChange={setHero}
      />
      <Photo
        media={media}
        category="og_image"
        label="social preview"
        id={preview.id}
        onChange={preview.select}
      />
      <Photo
        media={media}
        category="logo"
        label="logo"
        id={data.logo_media_id}
        onChange={changeLogo}
      />
      {logoError && <p role="alert">{logoError}</p>}
      <Toggle
        label="Adapt monochrome logo to theme color"
        checked={adapt}
        onChange={setAdapt}
      />
      <TextField multiline label="Quote" value={text} onChange={setText} />
      <TextField
        label="Attribution (optional)"
        value={attribution}
        onChange={setAttribution}
      />
      <Save label="Cover & quote" submit={save} />
    </FieldGroup>
  );
}
export function Section<T>({
  title,
  result,
  children,
}: {
  title: string;
  result: z.ZodSafeParseResult<T>;
  children: (value: T) => React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {result.success ? (
          children(result.data)
        ) : (
          <p role="alert">
            Could not load this section. Your existing data is unchanged.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
type Content = CoverData &
  Pick<
    Tables<'weddings'>,
    'partners' | 'entourage' | 'quote' | 'love_story_items'
  >;
export function HeroBrandingSection({
  data,
  media,
}: {
  data: CoverData & Pick<Tables<'weddings'>, 'quote'>;
  media: Media;
}) {
  return (
    <Section
      title="Hero, Wedding Logo & quote"
      result={quote.safeParse(data.quote)}>
      {(initial) => <Cover data={data} initial={initial} media={media} />}
    </Section>
  );
}

export function PartnersSection({
  partners: raw,
  media,
}: {
  partners: Tables<'weddings'>['partners'];
  media: Media;
}) {
  const couple =
    Array.isArray(raw) && raw.length === 0
      ? [
          { full_name: '', nickname: '', role_label: 'Partner' },
          { full_name: '', nickname: '', role_label: 'Partner' },
        ]
      : null;
  return (
    <Section
      title="Partners"
      result={
        couple ? { success: true, data: couple } : partners.safeParse(raw)
      }>
      {(initial) => <Couple initial={initial} media={media} />}
    </Section>
  );
}

export function EntourageSection({
  entourage: raw,
  media,
}: {
  entourage: Tables<'weddings'>['entourage'];
  media: Media;
}) {
  return (
    <Section title="Entourage" result={entourage.safeParse(raw)}>
      {(initial) => <Entries initial={initial} media={media} story={false} />}
    </Section>
  );
}

export function LoveStorySection({
  items,
  media,
  title,
}: {
  items: Tables<'weddings'>['love_story_items'];
  media: Media;
  title: string;
}) {
  return (
    <Section title={title} result={loveStory.safeParse(items)}>
      {(initial) => <Entries initial={initial} media={media} story />}
    </Section>
  );
}

export function Stories({
  data,
  media,
  storyTitle,
}: {
  data: Content;
  media: Media;
  storyTitle: string;
}) {
  return (
    <>
      <HeroBrandingSection data={data} media={media} />
      <PartnersSection partners={data.partners} media={media} />
      <EntourageSection entourage={data.entourage} media={media} />
      <LoveStorySection
        items={data.love_story_items}
        media={media}
        title={storyTitle}
      />
    </>
  );
}
