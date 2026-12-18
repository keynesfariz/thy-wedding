-- Group D: Media Assets & Storage Buckets

CREATE TABLE public.media_assets (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid REFERENCES public.weddings (id) ON DELETE CASCADE,
  uploaded_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  bucket_id text NOT NULL CHECK (bucket_id IN ('wedding-media', 'design-references')),
  storage_path text NOT NULL UNIQUE,
  category text NOT NULL CHECK (
    category IN (
      'hero', 'page_banner',
      'og_image',
      'logo',
      'partner',
      'entourage',
      'love_story',
      'gallery',
      'qris',
      'wishlist',
      'dress_code',
      'ai_reference'
    )
  ),
  mime_type text NOT NULL CHECK (
    mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/svg+xml')
  ),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    mime_type <> 'image/svg+xml'
    OR (category = 'logo' AND bucket_id = 'wedding-media' AND size_bytes <= 512000)
  )
);

CREATE INDEX media_assets_wedding_status_idx
  ON public.media_assets (wedding_id, status);

CREATE INDEX media_assets_uploaded_by_idx
  ON public.media_assets (uploaded_by);

CREATE INDEX media_assets_pending_created_at_idx
  ON public.media_assets (created_at)
  WHERE status = 'pending';

-- Storage buckets: wedding-media (public, 5 MB, raster + sanitized SVG logos)
-- and design-references (private, 5 MB, raster only).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'wedding-media',
    'wedding-media',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
  ),
  (
    'design-references',
    'design-references',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
