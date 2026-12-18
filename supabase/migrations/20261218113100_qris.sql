-- The old object leaves quota in the same commit as the new reference.
-- The sweeper retries physical cleanup independently of the browser.
CREATE FUNCTION private.retire_qris() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.media_assets SET status='expired'
    WHERE wedding_id=NEW.id AND category='qris' AND status='ready'
      AND id::text=OLD.gifts_config->>'qris_media_id';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.retire_qris() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER trg_retire_qris AFTER UPDATE OF gifts_config ON public.weddings
  FOR EACH ROW WHEN (OLD.gifts_config->>'qris_media_id' IS DISTINCT FROM NEW.gifts_config->>'qris_media_id')
  EXECUTE FUNCTION private.retire_qris();
