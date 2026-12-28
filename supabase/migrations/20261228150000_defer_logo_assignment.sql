-- Separate logo upload confirmation from active Wedding logo placement.
-- Confirmed uploads enter the library and count toward the 50 MB quota
-- immediately, while weddings.logo_media_id changes only on editor save.
CREATE OR REPLACE FUNCTION public.confirm_media_upload(
  p_asset_id uuid,
  p_actual_size_bytes bigint,
  p_actual_mime_type text
)
RETURNS TABLE(
  asset_id uuid,
  bucket_id text,
  storage_path text,
  size_bytes bigint,
  mime_type text,
  used_bytes bigint,
  remaining_bytes bigint
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE w uuid; a public.media_assets;
BEGIN
  SELECT id INTO w FROM public.weddings
    WHERE id=(SELECT wedding_id FROM public.media_assets WHERE id=p_asset_id) FOR UPDATE;
  PERFORM public.expire_stale_pending_media(w);
  UPDATE public.media_assets SET status='ready',size_bytes=p_actual_size_bytes,mime_type=p_actual_mime_type
  WHERE id=p_asset_id AND wedding_id=w AND status='pending' RETURNING * INTO a;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid reservation'; END IF;
  used_bytes := private.media_usage(w);
  remaining_bytes := 52428800-used_bytes;
  IF remaining_bytes < 0 THEN RAISE EXCEPTION 'Storage full'; END IF;
  RETURN QUERY SELECT a.id,a.bucket_id,a.storage_path,a.size_bytes,a.mime_type,used_bytes,remaining_bytes;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_media_upload(uuid,bigint,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_media_upload(uuid,bigint,text)
  TO service_role;
