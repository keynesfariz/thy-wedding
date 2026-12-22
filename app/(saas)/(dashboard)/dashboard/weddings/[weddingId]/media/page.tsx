import type { Placement } from '@/lib/media/common';
import { formatFileSize } from '@ui-sdk/core/file-input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';

import { storage } from '../storage';

export default async function Media({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/media'>) {
  const { weddingId } = await params;
  const { assets, urls } = await storage(weddingId);

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Wedding Media Library"
        description="Reuse images across sections. Each file counts once toward storage, and deleting removes it everywhere permanently."
      />

      <Tabs defaultValue="library">
        <TabsList aria-label="Media library sections">
          <TabsTrigger value="library">
            Saved Images
            <Badge variant="secondary" className="tabular-nums">
              {assets.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="upload">Upload Media</TabsTrigger>
        </TabsList>

        <TabsContent value="library">
          <h2 className="sr-only">Saved images ({assets.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {assets.map((row, index) => {
              const url = urls[row.id];
              const label = url
                ? row.label
                : 'private AI reference ' + (index + 1);
              const { uses } = row;
              return (
                <article
                  key={row.id}
                  className="bg-card flex min-w-0 flex-col gap-3 border p-3 text-sm wrap-anywhere">
                  {url && (
                    <a href={url} target="_blank" rel="noopener">
                      <picture>
                        <img
                          src={url}
                          alt={'View ' + label}
                          loading="lazy"
                          className="bg-muted aspect-video w-full object-contain"
                        />
                      </picture>
                    </a>
                  )}
                  <h3 className="font-medium">
                    {label} ·{' '}
                    {row.mime_type.slice(6).split('+')[0].toUpperCase()} ·{' '}
                    {formatFileSize(row.size_bytes)}
                  </h3>
                  <div className="text-muted-foreground grow text-xs">
                    {url ? (
                      <Placements uses={uses} />
                    ) : (
                      'Private · unavailable in sections'
                    )}
                  </div>
                  <DeleteMedia
                    weddingId={weddingId}
                    label={label}
                    uses={uses}
                    id={row.id}
                  />
                </article>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="upload">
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
