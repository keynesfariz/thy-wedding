import { formatFileSize } from '@ui-sdk/core/file-input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { storage } from '../storage';

export default async function Media({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/media'>) {
  const { weddingId } = await params;
  const { assets } = await storage(weddingId);
  const client = await createSupabaseServerClient();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Wedding media</h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p>Wedding logo · SVG up to 500 KB or PNG and WebP up to 5 MB</p>
        <MediaUpload
          category="logo"
          label="Upload logo"
          weddingId={weddingId}
        />
        <h2>Saved images ({assets.length})</h2>
        {assets.map((row) => {
          const label = row.category.replaceAll('_', ' ');
          return (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
              {row.bucket_id === 'wedding-media' ? (
                <a
                  className="underline"
                  href={
                    client.storage
                      .from(row.bucket_id)
                      .getPublicUrl(row.storage_path).data.publicUrl
                  }
                  target="_blank"
                  rel="noopener">
                  {label}
                </a>
              ) : (
                label
              )}
              <span>{formatFileSize(row.size_bytes)}</span>
              <DeleteMedia weddingId={weddingId} label={label} id={row.id} />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
