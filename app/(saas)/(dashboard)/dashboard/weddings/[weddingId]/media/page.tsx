import type { Placement } from '@/lib/media/common';
import { formatFileSize } from '@ui-sdk/core/file-input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';

import { storage } from '../storage';

export default async function Media({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/media'>) {
  const { weddingId } = await params;
  const { assets, urls } = await storage(weddingId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Wedding Media Library</h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p>
          Reuse images across sections. Each file counts once toward storage.
          Detach an image in its section to keep it here. Deleting it removes it
          everywhere permanently.
        </p>
        <MediaUpload
          category="gallery"
          label="Upload images"
          weddingId={weddingId}
          multiple
        />
        <p>Wedding logo · SVG up to 500 KB or PNG and WebP up to 5 MB</p>
        <MediaUpload
          category="logo"
          label="Upload logo"
          weddingId={weddingId}
        />
        <h2>Saved images ({assets.length})</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {assets.map((row, index) => {
            const url = urls[row.id];
            const label = url
              ? row.label
              : 'private AI reference ' + (index + 1);
            const { uses } = row;
            return (
              <article
                key={row.id}
                className="flex min-w-0 flex-col gap-3 border p-3 text-sm wrap-anywhere">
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
                  {label} · {row.mime_type.slice(6).split('+')[0].toUpperCase()}{' '}
                  · {formatFileSize(row.size_bytes)}
                </h3>
                <div className="text-muted-foreground grow">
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
      </CardContent>
    </Card>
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
