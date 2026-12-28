-- =============================================================================
-- Row Level Security Policy Matrix (ADR 0002, Spec #10 §4, Slice 1.4 #30)
--
-- Rules enforced across every policy:
--   1. Explicit TO anon / TO authenticated clauses (never implicit PUBLIC).
--   2. Every auth.* and private.* call wrapped in (SELECT ...) for initPlan caching.
--   3. Every UPDATE policy supplies both USING and WITH CHECK.
--   4. Single permissive policy per (table, role, command) to avoid
--      multiple_permissive_policies performance warnings.
--   5. Zero anon policies on all 21 sensitive tables; anon SELECT strictly on
--      public.pricing_catalog WHERE is_active = true.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. public.profiles
-- -----------------------------------------------------------------------------
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT private.shares_wedding_with(id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "profiles_update_authenticated"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    id = (SELECT auth.uid())
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 2. public.weddings
-- -----------------------------------------------------------------------------
CREATE POLICY "weddings_select_authenticated"
  ON public.weddings FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "weddings_insert_authenticated"
  ON public.weddings FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "weddings_update_authenticated"
  ON public.weddings FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "weddings_delete_authenticated"
  ON public.weddings FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_owner(id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 3. public.wedding_collaborators
-- -----------------------------------------------------------------------------
CREATE POLICY "wedding_collaborators_select_authenticated"
  ON public.wedding_collaborators FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_collaborators_insert_authenticated"
  ON public.wedding_collaborators FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_collaborators_update_authenticated"
  ON public.wedding_collaborators FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_collaborators_delete_authenticated"
  ON public.wedding_collaborators FOR DELETE
  TO authenticated
  USING (
    (
      role = 'editor'
      AND (
        (SELECT private.is_wedding_owner(wedding_id))
        OR user_id = (SELECT auth.uid())
      )
    )
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 4. public.wedding_invites
-- -----------------------------------------------------------------------------
CREATE POLICY "wedding_invites_select_authenticated"
  ON public.wedding_invites FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_owner(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_invites_insert_authenticated"
  ON public.wedding_invites FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_owner(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_invites_update_authenticated"
  ON public.wedding_invites FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_owner(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_owner(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_invites_delete_authenticated"
  ON public.wedding_invites FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 5. public.wedding_features
-- -----------------------------------------------------------------------------
CREATE POLICY "wedding_features_select_authenticated"
  ON public.wedding_features FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_features_insert_authenticated"
  ON public.wedding_features FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_features_update_authenticated"
  ON public.wedding_features FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_features_delete_authenticated"
  ON public.wedding_features FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 6. public.occasions
-- -----------------------------------------------------------------------------
CREATE POLICY "occasions_select_authenticated"
  ON public.occasions FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "occasions_insert_authenticated"
  ON public.occasions FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "occasions_update_authenticated"
  ON public.occasions FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "occasions_delete_authenticated"
  ON public.occasions FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 7. public.occasion_meal_options
-- -----------------------------------------------------------------------------
CREATE POLICY "occasion_meal_options_select_authenticated"
  ON public.occasion_meal_options FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "occasion_meal_options_insert_authenticated"
  ON public.occasion_meal_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "occasion_meal_options_update_authenticated"
  ON public.occasion_meal_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "occasion_meal_options_delete_authenticated"
  ON public.occasion_meal_options FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 8. public.faqs
-- -----------------------------------------------------------------------------
CREATE POLICY "faqs_select_authenticated"
  ON public.faqs FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "faqs_insert_authenticated"
  ON public.faqs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "faqs_update_authenticated"
  ON public.faqs FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "faqs_delete_authenticated"
  ON public.faqs FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 9. public.guests
-- -----------------------------------------------------------------------------
CREATE POLICY "guests_select_authenticated"
  ON public.guests FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "guests_insert_authenticated"
  ON public.guests FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "guests_update_authenticated"
  ON public.guests FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "guests_delete_authenticated"
  ON public.guests FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 10. public.guest_occasion_rsvps
-- -----------------------------------------------------------------------------
CREATE POLICY "guest_occasion_rsvps_select_authenticated"
  ON public.guest_occasion_rsvps FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "guest_occasion_rsvps_insert_authenticated"
  ON public.guest_occasion_rsvps FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "guest_occasion_rsvps_update_authenticated"
  ON public.guest_occasion_rsvps FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "guest_occasion_rsvps_delete_authenticated"
  ON public.guest_occasion_rsvps FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 11. public.rsvp_meal_selections
-- -----------------------------------------------------------------------------
CREATE POLICY "rsvp_meal_selections_select_authenticated"
  ON public.rsvp_meal_selections FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "rsvp_meal_selections_insert_authenticated"
  ON public.rsvp_meal_selections FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "rsvp_meal_selections_update_authenticated"
  ON public.rsvp_meal_selections FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "rsvp_meal_selections_delete_authenticated"
  ON public.rsvp_meal_selections FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 12. public.wishes
-- -----------------------------------------------------------------------------
CREATE POLICY "wishes_select_authenticated"
  ON public.wishes FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wishes_insert_authenticated"
  ON public.wishes FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "wishes_update_authenticated"
  ON public.wishes FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wishes_delete_authenticated"
  ON public.wishes FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 13. public.media_assets
-- -----------------------------------------------------------------------------
CREATE POLICY "media_assets_select_authenticated"
  ON public.media_assets FOR SELECT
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

CREATE POLICY "media_assets_insert_authenticated"
  ON public.media_assets FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  );

CREATE POLICY "media_assets_update_authenticated"
  ON public.media_assets FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  );

CREATE POLICY "media_assets_delete_authenticated"
  ON public.media_assets FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
    AND bucket_id = 'wedding-media' AND category <> 'ai_reference'
  );

-- -----------------------------------------------------------------------------
-- 14. public.designs
-- -----------------------------------------------------------------------------
CREATE POLICY "designs_select_authenticated"
  ON public.designs FOR SELECT
  TO authenticated
  USING (
    (
      kind = 'community'
      AND wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "designs_insert_authenticated"
  ON public.designs FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      kind = 'community'
      AND wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
      AND exclusive_billing_status IN ('none', 'unpaid')
      AND remix_count = 0
      AND studio_published = false
      AND studio_published_version_id IS NULL
      AND studio_price_idr = 0
      AND (
        (tier = 'open' AND showcase_in_gallery = false)
        OR (SELECT private.is_wedding_owner(wedding_id))
      )
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "designs_update_authenticated"
  ON public.designs FOR UPDATE
  TO authenticated
  USING (
    (
      kind = 'community'
      AND wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (
      kind = 'community'
      AND wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "designs_delete_authenticated"
  ON public.designs FOR DELETE
  TO authenticated
  USING (
    (
      kind = 'community'
      AND wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 15. public.design_versions (append-only immutable snapshots; writes strictly
--     server-mediated via service_role through the CSS AST sanitizer per ADR 0001)
-- -----------------------------------------------------------------------------
CREATE POLICY "design_versions_select_authenticated"
  ON public.design_versions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.designs d
      WHERE d.id = design_id
        AND d.kind = 'community'
        AND d.wedding_id IS NOT NULL
        AND (SELECT private.is_wedding_member(d.wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 16. public.generation_runs
-- -----------------------------------------------------------------------------
CREATE POLICY "generation_runs_select_authenticated"
  ON public.generation_runs FOR SELECT
  TO authenticated
  USING (
    (
      wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "generation_runs_insert_authenticated"
  ON public.generation_runs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "generation_runs_update_authenticated"
  ON public.generation_runs FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "generation_runs_delete_authenticated"
  ON public.generation_runs FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 17. public.pricing_catalog (ONLY table readable by anon; active rows only)
-- -----------------------------------------------------------------------------
CREATE POLICY "pricing_catalog_select_anon"
  ON public.pricing_catalog FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY "pricing_catalog_select_authenticated"
  ON public.pricing_catalog FOR SELECT
  TO authenticated
  USING (
    is_active = true
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "pricing_catalog_insert_authenticated"
  ON public.pricing_catalog FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "pricing_catalog_update_authenticated"
  ON public.pricing_catalog FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "pricing_catalog_delete_authenticated"
  ON public.pricing_catalog FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 18. public.billing_orders
-- -----------------------------------------------------------------------------
CREATE POLICY "billing_orders_select_authenticated"
  ON public.billing_orders FOR SELECT
  TO authenticated
  USING (
    (
      wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR buyer_user_id = (SELECT auth.uid())
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "billing_orders_insert_authenticated"
  ON public.billing_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      status IN ('draft', 'pending_verification')
      AND paid_at IS NULL
      AND (
        (
          wedding_id IS NOT NULL
          AND order_kind IN ('initial_publish', 'delta_upgrade')
          AND (SELECT private.is_wedding_owner(wedding_id))
        )
        OR (
          wedding_id IS NULL
          AND order_kind = 'credit_topup'
          AND buyer_user_id = (SELECT auth.uid())
        )
      )
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "billing_orders_update_authenticated"
  ON public.billing_orders FOR UPDATE
  TO authenticated
  USING (
    (
      status IN ('draft', 'pending_verification')
      AND (
        (
          wedding_id IS NOT NULL
          AND order_kind IN ('initial_publish', 'delta_upgrade')
          AND (SELECT private.is_wedding_owner(wedding_id))
        )
        OR (
          wedding_id IS NULL
          AND buyer_user_id = (SELECT auth.uid())
        )
      )
    )
    OR (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (
      status IN ('draft', 'pending_verification', 'cancelled')
      AND paid_at IS NULL
      AND (
        (
          wedding_id IS NOT NULL
          AND order_kind IN ('initial_publish', 'delta_upgrade')
          AND (SELECT private.is_wedding_owner(wedding_id))
        )
        OR (
          wedding_id IS NULL
          AND order_kind = 'credit_topup'
          AND buyer_user_id = (SELECT auth.uid())
        )
      )
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "billing_orders_delete_authenticated"
  ON public.billing_orders FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 19. public.billing_order_items
-- -----------------------------------------------------------------------------
CREATE POLICY "billing_order_items_select_authenticated"
  ON public.billing_order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.billing_orders bo
      WHERE bo.id = billing_order_id
        AND (
          (
            bo.wedding_id IS NOT NULL
            AND (SELECT private.is_wedding_member(bo.wedding_id))
          )
          OR bo.buyer_user_id = (SELECT auth.uid())
        )
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "billing_order_items_insert_authenticated"
  ON public.billing_order_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.billing_orders bo
      WHERE bo.id = billing_order_id
        AND bo.status IN ('draft', 'pending_verification')
        AND (
          (
            bo.wedding_id IS NOT NULL
            AND (SELECT private.is_wedding_owner(bo.wedding_id))
          )
          OR (
            bo.wedding_id IS NULL
            AND bo.buyer_user_id = (SELECT auth.uid())
          )
        )
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "billing_order_items_update_authenticated"
  ON public.billing_order_items FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "billing_order_items_delete_authenticated"
  ON public.billing_order_items FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 20. public.payment_histories (Owner-only read; SaaS Admin full access)
-- -----------------------------------------------------------------------------
CREATE POLICY "payment_histories_select_authenticated"
  ON public.payment_histories FOR SELECT
  TO authenticated
  USING (
    (
      wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_owner(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "payment_histories_insert_authenticated"
  ON public.payment_histories FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "payment_histories_update_authenticated"
  ON public.payment_histories FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "payment_histories_delete_authenticated"
  ON public.payment_histories FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 21. public.wedding_design_entitlements
-- -----------------------------------------------------------------------------
CREATE POLICY "wedding_design_entitlements_select_authenticated"
  ON public.wedding_design_entitlements FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_wedding_member(wedding_id))
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_design_entitlements_insert_authenticated"
  ON public.wedding_design_entitlements FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      billing_status = 'pending_verification'
      AND unlocked_at IS NULL
      AND (SELECT private.is_wedding_owner(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_design_entitlements_update_authenticated"
  ON public.wedding_design_entitlements FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  )
  WITH CHECK (
    (SELECT private.is_saas_admin())
  );

CREATE POLICY "wedding_design_entitlements_delete_authenticated"
  ON public.wedding_design_entitlements FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- 22. public.ai_credit_transactions (append-only server ledger)
-- -----------------------------------------------------------------------------
CREATE POLICY "ai_credit_transactions_select_authenticated"
  ON public.ai_credit_transactions FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (
      wedding_id IS NOT NULL
      AND (SELECT private.is_wedding_member(wedding_id))
    )
    OR (SELECT private.is_saas_admin())
  );

-- -----------------------------------------------------------------------------
-- Storage: public SELECT strictly on wedding-media; zero client write policies
-- and zero direct SELECT on private design-references bucket.
-- -----------------------------------------------------------------------------
CREATE POLICY "wedding_media_public_select"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'wedding-media');
