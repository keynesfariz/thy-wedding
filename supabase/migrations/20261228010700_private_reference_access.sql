-- Private references require membership or Studio access and server-verified writes.
ALTER POLICY "media_assets_select_authenticated"
  ON public.media_assets
  TO authenticated
  USING (
    (
      wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (
      (SELECT private.is_saas_admin())
      AND (wedding_id IS NULL OR bucket_id <> 'design-references')
    )
  );

ALTER POLICY "media_assets_insert_authenticated"
  ON public.media_assets
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  );

ALTER POLICY "media_assets_update_authenticated"
  ON public.media_assets
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  );

ALTER POLICY "media_assets_delete_authenticated"
  ON public.media_assets
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  );
