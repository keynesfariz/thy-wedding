import { DeleteMedia, MediaUpload } from '@/components/media-upload';
import { PageHeader } from '@/components/saas-page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  groupByOrigin,
  type MediaOrigin,
  type Placement,
} from '@/lib/media/common';
import { formatFileSize } from '@ui-sdk/core/file-input';

import { storage } from '../storage';

type AssetRow = Awaited<ReturnType<typeof storage>>['assets'][number];

export default async function Media({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/media'>) {
  const { weddingId } = await params;
  const { assets, urls } = await storage(weddingId);
  const groups = groupByOrigin(assets);

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Wedding Media Library"
        description="Reuse images across sections. Each file counts once toward storage, and deleting removes it everywhere permanently."
      />

      <Tabs defaultValue="library">
        <TabsList variant="line" aria-label="Media library sections">
          <TabsTrigger value="library">
            Saved Images
            <Badge className="tabular-nums">{assets.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="upload">Upload Media</TabsTrigger>
        </TabsList>

        <TabsContent value="library" className="flex flex-col gap-6 pt-2">
          <h2 className="sr-only">Saved images ({assets.length})</h2>
          {groups.length === 0 ? (
            <Empty>
              <EmptyDescription>
                No saved images yet. Switch to Upload Media to add photos or a
                logo.
              </EmptyDescription>
            </Empty>
          ) : (
            groups.map((group) => (
              <OriginGroup
                key={group.origin}
                weddingId={weddingId}
                origin={group.origin}
                label={group.label}
                items={group.items}
                urls={urls}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="upload" className="pt-2">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Gallery Images</CardTitle>
              </CardHeader>
              <CardContent>
                <MediaUpload
                  category="gallery"
                  label="Upload images"
                  weddingId={weddingId}
                  multiple
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Wedding Logo</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-muted-foreground text-xs">
                  SVG up to 500 KB or PNG and WebP up to 5 MB.
                </p>
                <MediaUpload
                  category="logo"
                  label="Upload logo"
                  weddingId={weddingId}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}

function OriginGroup({
  weddingId,
  origin,
  label,
  items,
  urls,
}: {
  weddingId: string;
  origin: MediaOrigin;
  label: string;
  items: AssetRow[];
  urls: Record<string, string>;
}) {
  const isPrivate = origin === 'ai_reference';
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-medium">{label}</h2>
        <Badge variant="secondary" className="tabular-nums">
          {items.length}
        </Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((row, index) => (
          <AssetCard
            key={row.id}
            weddingId={weddingId}
            row={row}
            url={isPrivate ? undefined : urls[row.id]}
            label={isPrivate ? `private AI reference ${index + 1}` : row.label}
            isPrivate={isPrivate}
          />
        ))}
      </div>
    </section>
  );
}

function AssetCard({
  weddingId,
  row,
  url,
  label,
  isPrivate,
}: {
  weddingId: string;
  row: AssetRow;
  url?: string;
  label: string;
  isPrivate: boolean;
}) {
  const format = row.mime_type.slice(6).split('+')[0].toUpperCase();
  return (
    <article className="bg-card flex min-w-0 flex-col gap-3 rounded-xl border p-3 text-sm wrap-anywhere">
      {url && (
        <a href={url} target="_blank" rel="noopener">
          <picture>
            <img
              src={url}
              alt={'View ' + label}
              loading="lazy"
              className="bg-muted aspect-video w-full rounded-md object-contain"
            />
          </picture>
        </a>
      )}
      <h3 className="font-medium">
        {label} · {format} · {formatFileSize(row.size_bytes)}
      </h3>
      <div className="text-muted-foreground grow text-xs">
        {isPrivate ? (
          'Private · unavailable in sections'
        ) : (
          <Placements uses={row.uses} />
        )}
      </div>
      <DeleteMedia
        weddingId={weddingId}
        label={label}
        uses={isPrivate ? [] : row.uses}
        id={row.id}
      />
    </article>
  );
}

function Placements({ uses }: { uses: Placement[] }) {
  if (!uses.length) return <>Unused</>;
  return (
    <>
      <p>
        Used in {uses.length} {uses.length === 1 ? 'place' : 'places'}
      </p>
      <ul className="list-inside list-disc">
        {uses.map((use) => (
          <li key={use.id}>{use.label}</li>
        ))}
      </ul>
    </>
  );
}
