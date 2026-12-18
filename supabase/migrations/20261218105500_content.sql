CREATE OR REPLACE FUNCTION public.reorder_home(p_wedding_id uuid, p_keys text[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  changed integer;
BEGIN
  IF cardinality(p_keys) IS DISTINCT FROM 8 OR NOT p_keys @>
    ARRAY['couple_intro','entourage','countdown','occasions','love_story','photo_gallery','video_embed','wishes']
  THEN
    RAISE EXCEPTION 'Invalid Home order';
  END IF;

  UPDATE public.wedding_features
  SET sort_order = array_position(
    ARRAY['opening_cover','hero'] || p_keys || ARRAY['footer','smart_rsvp','cash_fund_registry','faq'],
    feature_key
  ) - 1
  WHERE wedding_id = p_wedding_id;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 14 THEN
    RAISE EXCEPTION 'Wedding features unavailable';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_home(uuid,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reorder_home(uuid,text[]) TO authenticated;

CREATE OR REPLACE FUNCTION private.sync_opening_cover()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  UPDATE public.wedding_features SET enabled = NEW.opening_cover_enabled
    WHERE wedding_id = NEW.id AND feature_key = 'opening_cover';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.sync_opening_cover() FROM PUBLIC,anon;
CREATE TRIGGER trg_sync_opening_cover
  AFTER UPDATE OF opening_cover_enabled ON public.weddings
  FOR EACH ROW EXECUTE FUNCTION private.sync_opening_cover();
