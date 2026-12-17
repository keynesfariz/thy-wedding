CREATE POLICY "ai_credit_transactions_select_authenticated" ON "public"."ai_credit_transactions"
  FOR SELECT
  TO "authenticated"
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR ((wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(ai_credit_transactions.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "billing_order_items_delete_authenticated" ON "public"."billing_order_items"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "billing_order_items_insert_authenticated" ON "public"."billing_order_items"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((EXISTS ( SELECT 1
   FROM public.billing_orders bo
  WHERE ((bo.id = billing_order_items.billing_order_id) AND (bo.status = ANY (ARRAY['draft'::text, 'pending_verification'::text])) AND (((bo.wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_owner(bo.wedding_id) AS is_wedding_owner)) OR ((bo.wedding_id IS NULL) AND (bo.buyer_user_id = ( SELECT auth.uid() AS uid))))))) OR
    ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "billing_order_items_select_authenticated" ON "public"."billing_order_items"
  FOR SELECT
  TO "authenticated"
  USING (((EXISTS ( SELECT 1
   FROM public.billing_orders bo
  WHERE ((bo.id = billing_order_items.billing_order_id) AND (((bo.wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(bo.wedding_id) AS is_wedding_member)) OR (bo.buyer_user_id = ( SELECT auth.uid() AS uid)))))) OR
    ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "billing_order_items_update_authenticated" ON "public"."billing_order_items"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "billing_orders_delete_authenticated" ON "public"."billing_orders"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "billing_orders_insert_authenticated" ON "public"."billing_orders"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((((status = ANY (ARRAY['draft'::text, 'pending_verification'::text])) AND (paid_at IS NULL) AND (((wedding_id IS
    NOT NULL) AND (order_kind = ANY (ARRAY['initial_publish'::text, 'delta_upgrade'::text])) AND ( SELECT private.is_wedding_owner(billing_orders.wedding_id) AS is_wedding_owner))
    OR ((wedding_id IS NULL) AND (order_kind = 'credit_topup'::text) AND (buyer_user_id = ( SELECT auth.uid() AS uid))))) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "billing_orders_select_authenticated" ON "public"."billing_orders"
  FOR SELECT
  TO "authenticated"
  USING ((((wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(billing_orders.wedding_id) AS is_wedding_member)) OR (buyer_user_id = ( SELECT auth.uid() AS uid)) OR
    ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "billing_orders_update_authenticated" ON "public"."billing_orders"
  FOR UPDATE
  TO "authenticated"
  USING ((((status = ANY (ARRAY['draft'::text, 'pending_verification'::text])) AND (((wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_owner(billing_orders.wedding_id) AS is_wedding_owner)) OR ((wedding_id IS NULL) AND (buyer_user_id = ( SELECT auth.uid() AS uid)))))
    OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((((status = ANY (ARRAY['draft'::text, 'pending_verification'::text, 'cancelled'::text])) AND (paid_at IS NULL) AND (((wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_owner(billing_orders.wedding_id) AS is_wedding_owner)) OR
    ((wedding_id IS NULL) AND (order_kind = 'credit_topup'::text) AND (buyer_user_id = ( SELECT auth.uid() AS uid))))) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "design_versions_insert_authenticated" ON "public"."design_versions"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((EXISTS ( SELECT 1
   FROM public.designs d
  WHERE ((d.id = design_versions.design_id) AND (d.kind = 'community'::text) AND (d.wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(d.wedding_id) AS is_wedding_member)))) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "design_versions_select_authenticated" ON "public"."design_versions"
  FOR SELECT
  TO "authenticated"
  USING (((EXISTS ( SELECT 1
   FROM public.designs d
  WHERE ((d.id = design_versions.design_id) AND (d.kind = 'community'::text) AND (d.wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(d.wedding_id) AS is_wedding_member)))) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "designs_delete_authenticated" ON "public"."designs"
  FOR DELETE
  TO "authenticated"
  USING ((((kind = 'community'::text) AND (wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(designs.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "designs_insert_authenticated" ON "public"."designs"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((((kind = 'community'::text) AND (wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(designs.wedding_id) AS is_wedding_member) AND (exclusive_billing_status = ANY (ARRAY['none'::text, 'unpaid'::text])) AND
    (remix_count = 0) AND (studio_published = false) AND (studio_price_idr = 0) AND
    (((tier = 'open'::text) AND (showcase_in_gallery = false)) OR ( SELECT private.is_wedding_owner(designs.wedding_id) AS is_wedding_owner))) OR
    ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "designs_select_authenticated" ON "public"."designs"
  FOR SELECT
  TO "authenticated"
  USING ((((kind = 'community'::text) AND (wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(designs.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "designs_update_authenticated" ON "public"."designs"
  FOR UPDATE
  TO "authenticated"
  USING ((((kind = 'community'::text) AND (wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(designs.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((((kind = 'community'::text) AND (wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(designs.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "faqs_delete_authenticated" ON "public"."faqs"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(faqs.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "faqs_insert_authenticated" ON "public"."faqs"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_member(faqs.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "faqs_select_authenticated" ON "public"."faqs"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(faqs.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "faqs_update_authenticated" ON "public"."faqs"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(faqs.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(faqs.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "generation_runs_delete_authenticated" ON "public"."generation_runs"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "generation_runs_insert_authenticated" ON "public"."generation_runs"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "generation_runs_select_authenticated" ON "public"."generation_runs"
  FOR SELECT
  TO "authenticated"
  USING ((((wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_member(generation_runs.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "generation_runs_update_authenticated" ON "public"."generation_runs"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "guest_occasion_rsvps_delete_authenticated" ON "public"."guest_occasion_rsvps"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(guest_occasion_rsvps.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guest_occasion_rsvps_insert_authenticated" ON "public"."guest_occasion_rsvps"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_member(guest_occasion_rsvps.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guest_occasion_rsvps_select_authenticated" ON "public"."guest_occasion_rsvps"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(guest_occasion_rsvps.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guest_occasion_rsvps_update_authenticated" ON "public"."guest_occasion_rsvps"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(guest_occasion_rsvps.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(guest_occasion_rsvps.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guests_delete_authenticated" ON "public"."guests"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(guests.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guests_insert_authenticated" ON "public"."guests"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_member(guests.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guests_select_authenticated" ON "public"."guests"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(guests.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "guests_update_authenticated" ON "public"."guests"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(guests.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(guests.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "media_assets_delete_authenticated" ON "public"."media_assets"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "media_assets_insert_authenticated" ON "public"."media_assets"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "media_assets_select_authenticated" ON "public"."media_assets"
  FOR SELECT
  TO "authenticated"
  USING ((((wedding_id IS NOT NULL) AND ( SELECT private.is_wedding_member(media_assets.wedding_id) AS is_wedding_member)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "media_assets_update_authenticated" ON "public"."media_assets"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "occasion_meal_options_delete_authenticated" ON "public"."occasion_meal_options"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(occasion_meal_options.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasion_meal_options_insert_authenticated" ON "public"."occasion_meal_options"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_member(occasion_meal_options.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasion_meal_options_select_authenticated" ON "public"."occasion_meal_options"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(occasion_meal_options.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasion_meal_options_update_authenticated" ON "public"."occasion_meal_options"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(occasion_meal_options.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(occasion_meal_options.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasions_delete_authenticated" ON "public"."occasions"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(occasions.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasions_insert_authenticated" ON "public"."occasions"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_member(occasions.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasions_select_authenticated" ON "public"."occasions"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(occasions.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "occasions_update_authenticated" ON "public"."occasions"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(occasions.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(occasions.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "payment_histories_delete_authenticated" ON "public"."payment_histories"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "payment_histories_insert_authenticated" ON "public"."payment_histories"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "payment_histories_select_authenticated" ON "public"."payment_histories"
  FOR SELECT
  TO "authenticated"
  USING ((((wedding_id IS
    NOT NULL) AND ( SELECT private.is_wedding_owner(payment_histories.wedding_id) AS is_wedding_owner)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "payment_histories_update_authenticated" ON "public"."payment_histories"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "pricing_catalog_delete_authenticated" ON "public"."pricing_catalog"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "pricing_catalog_insert_authenticated" ON "public"."pricing_catalog"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "pricing_catalog_select_anon" ON "public"."pricing_catalog"
  FOR SELECT
  TO "anon"
  USING ((is_active = true));

CREATE POLICY "pricing_catalog_select_authenticated" ON "public"."pricing_catalog"
  FOR SELECT
  TO "authenticated"
  USING (((is_active = true) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "pricing_catalog_update_authenticated" ON "public"."pricing_catalog"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "profiles_select_authenticated" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.shares_wedding_with(profiles.id) AS shares_wedding_with) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "profiles_update_authenticated" ON "public"."profiles"
  FOR UPDATE
  TO "authenticated"
  USING (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "rsvp_meal_selections_delete_authenticated" ON "public"."rsvp_meal_selections"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(rsvp_meal_selections.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "rsvp_meal_selections_insert_authenticated" ON "public"."rsvp_meal_selections"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_member(rsvp_meal_selections.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "rsvp_meal_selections_select_authenticated" ON "public"."rsvp_meal_selections"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(rsvp_meal_selections.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "rsvp_meal_selections_update_authenticated" ON "public"."rsvp_meal_selections"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(rsvp_meal_selections.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(rsvp_meal_selections.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_collaborators_delete_authenticated" ON "public"."wedding_collaborators"
  FOR DELETE
  TO "authenticated"
  USING
    ((((ROLE = 'editor'::text) AND (( SELECT private.is_wedding_owner(wedding_collaborators.wedding_id) AS is_wedding_owner) OR (user_id = ( SELECT auth.uid() AS uid)))) OR (
    SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_collaborators_insert_authenticated" ON "public"."wedding_collaborators"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_collaborators_select_authenticated" ON "public"."wedding_collaborators"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wedding_collaborators.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_collaborators_update_authenticated" ON "public"."wedding_collaborators"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_design_entitlements_delete_authenticated" ON "public"."wedding_design_entitlements"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_design_entitlements_insert_authenticated" ON "public"."wedding_design_entitlements"
  FOR INSERT
  TO "authenticated"
  WITH
    CHECK
    ((((billing_status = 'pending_verification'::text) AND (unlocked_at IS NULL) AND ( SELECT private.is_wedding_owner(wedding_design_entitlements.wedding_id) AS is_wedding_owner))
    OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_design_entitlements_select_authenticated" ON "public"."wedding_design_entitlements"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wedding_design_entitlements.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_design_entitlements_update_authenticated" ON "public"."wedding_design_entitlements"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin))
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_features_delete_authenticated" ON "public"."wedding_features"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_features_insert_authenticated" ON "public"."wedding_features"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_features_select_authenticated" ON "public"."wedding_features"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wedding_features.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_features_update_authenticated" ON "public"."wedding_features"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wedding_features.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(wedding_features.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_invites_delete_authenticated" ON "public"."wedding_invites"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wedding_invites_insert_authenticated" ON "public"."wedding_invites"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.is_wedding_owner(wedding_invites.wedding_id) AS is_wedding_owner) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_invites_select_authenticated" ON "public"."wedding_invites"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_owner(wedding_invites.wedding_id) AS is_wedding_owner) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_invites_update_authenticated" ON "public"."wedding_invites"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_owner(wedding_invites.wedding_id) AS is_wedding_owner) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_owner(wedding_invites.wedding_id) AS is_wedding_owner) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "weddings_delete_authenticated" ON "public"."weddings"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_owner(weddings.id) AS is_wedding_owner) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "weddings_insert_authenticated" ON "public"."weddings"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "weddings_select_authenticated" ON "public"."weddings"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(weddings.id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "weddings_update_authenticated" ON "public"."weddings"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(weddings.id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(weddings.id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wishes_delete_authenticated" ON "public"."wishes"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wishes.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wishes_insert_authenticated" ON "public"."wishes"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.is_saas_admin() AS is_saas_admin));

CREATE POLICY "wishes_select_authenticated" ON "public"."wishes"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wishes.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wishes_update_authenticated" ON "public"."wishes"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT private.is_wedding_member(wishes.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)))
  WITH CHECK ((( SELECT private.is_wedding_member(wishes.wedding_id) AS is_wedding_member) OR ( SELECT private.is_saas_admin() AS is_saas_admin)));

CREATE POLICY "wedding_media_public_select" ON "storage"."objects"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((bucket_id = 'wedding-media'::text));
