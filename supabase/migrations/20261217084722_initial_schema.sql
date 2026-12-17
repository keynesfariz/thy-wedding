SET local check_function_bodies = off;

CREATE SCHEMA "private";

CREATE TABLE "public"."ai_credit_transactions" (
  "bucket"              text                     NOT NULL,
  "wedding_id"          uuid,
  "user_id"             uuid,
  "delta"               integer                  NOT NULL,
  "reason"              text                     NOT NULL,
  "generation_run_id"   uuid,
  "billing_order_id"    uuid,
  "source_design_id"    uuid,
  "remixing_wedding_id" uuid,
  "actor_user_id"       uuid,
  "note"                text,
  "created_at"          timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "ai_credit_transactions_bucket_check" CHECK ((bucket = ANY (ARRAY['wedding_starter'::text, 'user_wallet'::text]))),
  CONSTRAINT "ai_credit_transactions_delta_check" CHECK ((delta <> 0)),
  CONSTRAINT "ai_credit_transactions_reason_check"
    CHECK
    ((reason = ANY (ARRAY['wedding_starter_grant'::text, 'generation_debit'::text, 'generation_refund'::text, 'remix_reward'::text, 'topup_purchase'::text, 'admin_grant'::text,
    'admin_adjustment'::text])))
);

ALTER TABLE "public"."ai_credit_transactions"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."billing_order_items" (
  "billing_order_id" uuid    NOT NULL,
  "item_type"        text    NOT NULL,
  "catalog_code"     text,
  "feature_key"      text,
  "design_id"        uuid,
  "label_snapshot"   text    NOT NULL,
  "unit_price_idr"   bigint  NOT NULL,
  "credits_granted"  integer NOT NULL DEFAULT 0,
  CONSTRAINT "billing_order_items_credits_granted_check" CHECK ((credits_granted >= 0)),
  CONSTRAINT "billing_order_items_item_type_check"
    CHECK ((item_type = ANY (ARRAY['base_wedding'::text, 'feature'::text, 'exclusive_upgrade'::text, 'studio_design'::text, 'credit_pack'::text]))),
  CONSTRAINT "billing_order_items_unit_price_idr_check" CHECK ((unit_price_idr >= 0))
);

ALTER TABLE "public"."billing_order_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."billing_orders" (
  "wedding_id"         uuid,
  "buyer_user_id"      uuid,
  "order_kind"         text                     NOT NULL,
  "status"             text                     NOT NULL DEFAULT 'draft'::text,
  "total_idr"          bigint                   NOT NULL,
  "transfer_reference" text,
  "couple_note"        text,
  "submitted_at"       timestamp with time zone,
  "paid_at"            timestamp with time zone,
  "created_at"         timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"         timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "billing_orders_order_kind_check" CHECK ((order_kind = ANY (ARRAY['initial_publish'::text, 'delta_upgrade'::text, 'credit_topup'::text]))),
  CONSTRAINT "billing_orders_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'pending_verification'::text, 'paid'::text, 'cancelled'::text, 'refunded'::text]))),
  CONSTRAINT "billing_orders_total_idr_check" CHECK ((total_idr >= 0))
);

ALTER TABLE "public"."billing_orders"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."design_versions" (
  "design_id"         uuid                     NOT NULL,
  "version_number"    integer                  NOT NULL,
  "parent_version_id" uuid,
  "source"            text                     NOT NULL,
  "summary"           text                     NOT NULL DEFAULT ''::text,
  "prompt_summary"    text,
  "tokens_json"       jsonb                    NOT NULL,
  "google_fonts_json" jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "sanitized_css"     text                     NOT NULL,
  "raw_css"           text,
  "sanitizer_version" text                     NOT NULL,
  "created_by"        uuid,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "design_versions_design_id_version_number_key" UNIQUE (design_id, version_number),
  CONSTRAINT "design_versions_google_fonts_json_check" CHECK ((jsonb_typeof(google_fonts_json) = 'array'::text)),
  CONSTRAINT "design_versions_source_check" CHECK ((source = ANY (ARRAY['starter'::text, 'remix'::text, 'ai'::text, 'manual'::text, 'studio_seed'::text]))),
  CONSTRAINT "design_versions_tokens_json_check" CHECK ((jsonb_typeof(tokens_json) = 'object'::text)),
  CONSTRAINT "design_versions_version_number_check" CHECK (((version_number >= 1) AND (version_number <= 50)))
);

ALTER TABLE "public"."design_versions"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."designs" (
  "wedding_id"               uuid,
  "creator_id"               uuid,
  "kind"                     text                     NOT NULL,
  "name"                     text                     NOT NULL,
  "tier"                     text                     NOT NULL DEFAULT 'open'::text,
  "exclusive_billing_status" text                     NOT NULL DEFAULT 'none'::text,
  "showcase_in_gallery"      boolean                  NOT NULL DEFAULT false,
  "studio_published"         boolean                  NOT NULL DEFAULT false,
  "studio_price_idr"         bigint                   NOT NULL DEFAULT 0,
  "parent_design_id"         uuid,
  "root_design_id"           uuid,
  "current_version_id"       uuid,
  "remix_count"              integer                  NOT NULL DEFAULT 0,
  "created_at"               timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"               timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "designs_check" CHECK ((((kind = 'studio'::text) AND (wedding_id IS NULL)) OR ((kind = 'community'::text) AND (wedding_id IS NOT NULL)))),
  CONSTRAINT "designs_exclusive_billing_status_check" CHECK ((exclusive_billing_status = ANY (ARRAY['none'::text, 'unpaid'::text, 'pending_verification'::text, 'paid'::text]))),
  CONSTRAINT "designs_kind_check" CHECK ((kind = ANY (ARRAY['community'::text, 'studio'::text]))),
  CONSTRAINT "designs_name_check" CHECK (((char_length(name) >= 1) AND (char_length(name) <= 100))),
  CONSTRAINT "designs_remix_count_check" CHECK ((remix_count >= 0)),
  CONSTRAINT "designs_studio_price_idr_check" CHECK ((studio_price_idr >= 0)),
  CONSTRAINT "designs_tier_check" CHECK ((tier = ANY (ARRAY['open'::text, 'exclusive'::text])))
);

ALTER TABLE "public"."designs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."faqs" (
  "wedding_id"  uuid                     NOT NULL,
  "occasion_id" uuid,
  "category"    text,
  "question"    text                     NOT NULL,
  "answer"      text                     NOT NULL,
  "sort_order"  smallint                 NOT NULL DEFAULT 0,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "faqs_answer_check" CHECK (((char_length(answer) >= 1) AND (char_length(answer) <= 2000))),
  CONSTRAINT "faqs_category_check" CHECK ((char_length(category) <= 80)),
  CONSTRAINT "faqs_question_check" CHECK (((char_length(question) >= 1) AND (char_length(question) <= 300)))
);

ALTER TABLE "public"."faqs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."generation_runs" (
  "design_id"                uuid                     NOT NULL,
  "wedding_id"               uuid,
  "actor_user_id"            uuid                     NOT NULL,
  "parent_version_id"        uuid,
  "result_version_id"        uuid,
  "status"                   text                     NOT NULL DEFAULT 'running'::text,
  "phase"                    text                     NOT NULL DEFAULT 'reserving_credit'::text,
  "credit_source"            text                     NOT NULL,
  "credit_refunded_at"       timestamp with time zone,
  "model_used"               text,
  "fallback_triggered"       boolean                  NOT NULL DEFAULT false,
  "repair_retry_triggered"   boolean                  NOT NULL DEFAULT false,
  "latency_ms"               integer,
  "input_tokens"             integer,
  "output_tokens"            integer,
  "estimated_cost_usd"       numeric(10,6),
  "sanitizer_warnings_count" integer                  NOT NULL DEFAULT 0,
  "error_code"               text,
  "started_at"               timestamp with time zone NOT NULL DEFAULT now(),
  "completed_at"             timestamp with time zone,
  CONSTRAINT "generation_runs_credit_source_check" CHECK ((credit_source = ANY (ARRAY['wedding_starter'::text, 'user_wallet'::text, 'admin_bypass'::text]))),
  CONSTRAINT "generation_runs_phase_check" CHECK ((phase = ANY (ARRAY['reserving_credit'::text, 'generating'::text, 'sanitizing'::text, 'completed'::text, 'failed'::text]))),
  CONSTRAINT "generation_runs_status_check" CHECK ((status = ANY (ARRAY['running'::text, 'succeeded'::text, 'failed'::text])))
);

ALTER TABLE "public"."generation_runs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."guest_occasion_rsvps" (
  "wedding_id"    uuid                     NOT NULL,
  "guest_id"      uuid                     NOT NULL,
  "occasion_id"   uuid                     NOT NULL,
  "max_pax"       smallint                 NOT NULL,
  "status"        text                     NOT NULL DEFAULT 'pending'::text,
  "attending_pax" smallint,
  "dietary_notes" text,
  "responded_at"  timestamp with time zone,
  "updated_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "guest_occasion_rsvps_check1" CHECK ((((status = 'attending'::text) AND (attending_pax IS NOT NULL)) OR ((status <> 'attending'::text) AND (attending_pax IS NULL)))),
  CONSTRAINT "guest_occasion_rsvps_check" CHECK (((attending_pax IS NULL) OR ((attending_pax >= 1) AND (attending_pax <= max_pax)))),
  CONSTRAINT "guest_occasion_rsvps_dietary_notes_check" CHECK ((char_length(dietary_notes) <= 500)),
  CONSTRAINT "guest_occasion_rsvps_guest_id_occasion_id_key" UNIQUE (guest_id, occasion_id),
  CONSTRAINT "guest_occasion_rsvps_max_pax_check" CHECK (((max_pax >= 1) AND (max_pax <= 20))),
  CONSTRAINT "guest_occasion_rsvps_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'attending'::text, 'declined'::text])))
);

ALTER TABLE "public"."guest_occasion_rsvps"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."guests" (
  "wedding_id"         uuid                     NOT NULL,
  "display_name"       text                     NOT NULL,
  "phone"              text,
  "group_label"        text,
  "rsvp_token"         text                     NOT NULL,
  "invitation_sent_at" timestamp with time zone,
  "created_at"         timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"         timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "guests_display_name_check" CHECK (((char_length(display_name) >= 1) AND (char_length(display_name) <= 120))),
  CONSTRAINT "guests_group_label_check" CHECK ((char_length(group_label) <= 60)),
  CONSTRAINT "guests_phone_check" CHECK ((char_length(phone) <= 40)),
  CONSTRAINT "guests_rsvp_token_check" CHECK ((rsvp_token ~ '^[A-Za-z0-9]{12}$'::text)),
  CONSTRAINT "guests_rsvp_token_key" UNIQUE (rsvp_token)
);

ALTER TABLE "public"."guests"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."media_assets" (
  "wedding_id"   uuid,
  "uploaded_by"  uuid,
  "bucket_id"    text                     NOT NULL,
  "storage_path" text                     NOT NULL,
  "category"     text                     NOT NULL,
  "mime_type"    text                     NOT NULL,
  "size_bytes"   bigint                   NOT NULL,
  "status"       text                     NOT NULL DEFAULT 'pending'::text,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "media_assets_bucket_id_check" CHECK ((bucket_id = ANY (ARRAY['wedding-media'::text, 'design-references'::text]))),
  CONSTRAINT "media_assets_category_check"
    CHECK
    ((category = ANY (ARRAY['hero'::text, 'og_image'::text, 'logo'::text, 'partner'::text, 'entourage'::text, 'love_story'::text, 'gallery'::text, 'qris'::text, 'wishlist'::text,
    'dress_code'::text, 'ai_reference'::text]))),
  CONSTRAINT "media_assets_check" CHECK (((mime_type <> 'image/svg+xml'::text) OR ((category = 'logo'::text) AND (bucket_id = 'wedding-media'::text) AND (size_bytes <= 512000)))),
  CONSTRAINT "media_assets_mime_type_check" CHECK ((mime_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text, 'image/svg+xml'::text]))),
  CONSTRAINT "media_assets_size_bytes_check" CHECK (((size_bytes > 0) AND (size_bytes <= 5242880))),
  CONSTRAINT "media_assets_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'ready'::text, 'expired'::text]))),
  CONSTRAINT "media_assets_storage_path_key" UNIQUE (storage_path)
);

ALTER TABLE "public"."media_assets"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."occasion_meal_options" (
  "wedding_id"  uuid     NOT NULL,
  "occasion_id" uuid     NOT NULL,
  "label"       text     NOT NULL,
  "description" text,
  "sort_order"  smallint NOT NULL DEFAULT 0,
  "is_active"   boolean  NOT NULL DEFAULT true,
  CONSTRAINT "occasion_meal_options_description_check" CHECK ((char_length(description) <= 240)),
  CONSTRAINT "occasion_meal_options_label_check" CHECK (((char_length(label) >= 1) AND (char_length(label) <= 120)))
);

ALTER TABLE "public"."occasion_meal_options"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."occasions" (
  "wedding_id"        uuid                     NOT NULL,
  "title"             text                     NOT NULL,
  "subtitle"          text,
  "start_at"          timestamp with time zone NOT NULL,
  "end_at"            timestamp with time zone,
  "until_finish"      boolean                  NOT NULL DEFAULT false,
  "timezone"          text,
  "venue_name"        text                     NOT NULL DEFAULT ''::text,
  "venue_address"     text                     NOT NULL DEFAULT ''::text,
  "google_maps_url"   text,
  "venue_lat"         double precision,
  "venue_lng"         double precision,
  "visibility"        text                     NOT NULL DEFAULT 'public'::text,
  "sort_order"        smallint                 NOT NULL DEFAULT 0,
  "rundown_items"     jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "information_items" jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "dress_code"        jsonb,
  "travel_blocks"     jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "occasions_check1"
    CHECK
    ((((venue_lat IS NULL) AND (venue_lng IS NULL)) OR (((venue_lat >= ('-90'::integer)::double precision) AND (venue_lat <= (90)::double precision)) AND ((venue_lng >=
    ('-180'::integer)::double precision) AND (venue_lng <= (180)::double precision))))),
  CONSTRAINT "occasions_check" CHECK (((end_at IS NULL) OR (end_at >= start_at))),
  CONSTRAINT "occasions_dress_code_check" CHECK (((dress_code IS NULL) OR (jsonb_typeof(dress_code) = 'object'::text))),
  CONSTRAINT "occasions_information_items_check" CHECK ((jsonb_typeof(information_items) = 'array'::text)),
  CONSTRAINT "occasions_rundown_items_check" CHECK ((jsonb_typeof(rundown_items) = 'array'::text)),
  CONSTRAINT "occasions_subtitle_check" CHECK ((char_length(subtitle) <= 240)),
  CONSTRAINT "occasions_title_check" CHECK (((char_length(title) >= 1) AND (char_length(title) <= 120))),
  CONSTRAINT "occasions_travel_blocks_check" CHECK ((jsonb_typeof(travel_blocks) = 'array'::text)),
  CONSTRAINT "occasions_visibility_check" CHECK ((visibility = ANY (ARRAY['public'::text, 'invite_only'::text])))
);

ALTER TABLE "public"."occasions"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."payment_histories" (
  "billing_order_id" uuid,
  "wedding_id"       uuid,
  "entry_type"       text                     NOT NULL,
  "amount_idr"       bigint                   NOT NULL,
  "payment_method"   text                     NOT NULL,
  "reference_code"   text,
  "admin_notes"      text,
  "recorded_by"      uuid                     NOT NULL,
  "recorded_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "payment_histories_entry_type_check" CHECK ((entry_type = ANY (ARRAY['payment'::text, 'refund'::text, 'adjustment'::text, 'revert'::text])))
);

ALTER TABLE "public"."payment_histories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."pricing_catalog" (
  "code"            text                     NOT NULL,
  "item_type"       text                     NOT NULL,
  "label"           text                     NOT NULL,
  "description"     text,
  "price_idr"       bigint                   NOT NULL,
  "credits_granted" integer                  NOT NULL DEFAULT 0,
  "is_active"       boolean                  NOT NULL DEFAULT true,
  "updated_by"      uuid,
  "updated_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "pricing_catalog_code_key" UNIQUE (code),
  CONSTRAINT "pricing_catalog_credits_granted_check" CHECK ((credits_granted >= 0)),
  CONSTRAINT "pricing_catalog_item_type_check" CHECK ((item_type = ANY (ARRAY['base_wedding'::text, 'feature'::text, 'exclusive_upgrade'::text, 'credit_pack'::text]))),
  CONSTRAINT "pricing_catalog_price_idr_check" CHECK ((price_idr >= 0))
);

ALTER TABLE "public"."pricing_catalog"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"                      uuid                     NOT NULL,
  "display_name"            text                     NOT NULL DEFAULT ''::text,
  "avatar_url"              text,
  "onboarding_completed_at" timestamp with time zone,
  "wallet_credits_balance"  integer                  NOT NULL DEFAULT 0,
  "created_at"              timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"              timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "profiles_display_name_check" CHECK ((char_length(display_name) <= 80)),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id),
  CONSTRAINT "profiles_wallet_credits_balance_check" CHECK ((wallet_credits_balance >= 0))
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."rsvp_meal_selections" (
  "wedding_id"             uuid     NOT NULL,
  "guest_occasion_rsvp_id" uuid     NOT NULL,
  "meal_option_id"         uuid     NOT NULL,
  "quantity"               smallint NOT NULL,
  CONSTRAINT "rsvp_meal_selections_guest_occasion_rsvp_id_meal_option_id_key" UNIQUE (guest_occasion_rsvp_id, meal_option_id),
  CONSTRAINT "rsvp_meal_selections_quantity_check" CHECK ((quantity >= 1))
);

ALTER TABLE "public"."rsvp_meal_selections"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."wedding_collaborators" (
  "wedding_id" uuid                     NOT NULL,
  "user_id"    uuid                     NOT NULL,
  "role"       text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "wedding_collaborators_role_check" CHECK ((role = ANY (ARRAY['owner'::text, 'editor'::text]))),
  CONSTRAINT "wedding_collaborators_wedding_id_user_id_key" UNIQUE (wedding_id, user_id)
);

ALTER TABLE "public"."wedding_collaborators"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."wedding_design_entitlements" (
  "wedding_id"       uuid                     NOT NULL,
  "studio_design_id" uuid                     NOT NULL,
  "billing_order_id" uuid,
  "billing_status"   text                     NOT NULL DEFAULT 'pending_verification'::text,
  "unlocked_at"      timestamp with time zone,
  CONSTRAINT "wedding_design_entitlements_billing_status_check" CHECK ((billing_status = ANY (ARRAY['pending_verification'::text, 'paid'::text]))),
  CONSTRAINT "wedding_design_entitlements_wedding_id_studio_design_id_key" UNIQUE (wedding_id, studio_design_id)
);

ALTER TABLE "public"."wedding_design_entitlements"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."wedding_features" (
  "wedding_id"      uuid                     NOT NULL,
  "feature_key"     text                     NOT NULL,
  "is_paid_feature" boolean                  NOT NULL,
  "enabled"         boolean                  NOT NULL DEFAULT false,
  "billing_status"  text                     NOT NULL DEFAULT 'free'::text,
  "sort_order"      smallint                 NOT NULL DEFAULT 0,
  "display_title"   text,
  "subtitle"        text,
  "nav_label"       text,
  "banner_media_id" uuid,
  "show_banner"     boolean                  NOT NULL DEFAULT true,
  "updated_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "wedding_features_billing_status_check" CHECK ((billing_status = ANY (ARRAY['free'::text, 'unpaid'::text, 'pending_verification'::text, 'paid'::text]))),
  CONSTRAINT "wedding_features_display_title_check" CHECK ((char_length(display_title) <= 120)),
  CONSTRAINT "wedding_features_feature_key_check"
    CHECK
    ((feature_key = ANY (ARRAY['opening_cover'::text, 'hero'::text, 'couple_intro'::text, 'entourage'::text, 'countdown'::text, 'occasions'::text, 'faq'::text, 'footer'::text,
    'love_story'::text, 'photo_gallery'::text, 'video_embed'::text, 'smart_rsvp'::text, 'cash_fund_registry'::text, 'wishes'::text]))),
  CONSTRAINT "wedding_features_nav_label_check" CHECK ((char_length(nav_label) <= 40)),
  CONSTRAINT "wedding_features_subtitle_check" CHECK ((char_length(subtitle) <= 280)),
  CONSTRAINT "wedding_features_wedding_id_feature_key_key" UNIQUE (wedding_id, feature_key)
);

ALTER TABLE "public"."wedding_features"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."wedding_invites" (
  "wedding_id"  uuid                     NOT NULL,
  "email"       text                     NOT NULL,
  "role"        text                     NOT NULL DEFAULT 'editor'::text,
  "token_hash"  text                     NOT NULL,
  "invited_by"  uuid,
  "expires_at"  timestamp with time zone NOT NULL DEFAULT (now() + '7 days'::interval),
  "accepted_at" timestamp with time zone,
  "revoked_at"  timestamp with time zone,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "wedding_invites_email_check" CHECK ((email = lower(TRIM(BOTH FROM email)))),
  CONSTRAINT "wedding_invites_role_check" CHECK ((role = 'editor'::text)),
  CONSTRAINT "wedding_invites_token_hash_key" UNIQUE (token_hash)
);

ALTER TABLE "public"."wedding_invites"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."weddings" (
  "slug"                          text                     NOT NULL,
  "status"                        text                     NOT NULL DEFAULT 'draft'::text,
  "is_paid"                       boolean                  NOT NULL DEFAULT false,
  "locale"                        text                     NOT NULL DEFAULT 'id'::text,
  "default_timezone"              text                     NOT NULL DEFAULT 'Asia/Jakarta'::text,
  "default_max_pax"               smallint                 NOT NULL DEFAULT 2,
  "rsvp_deadline"                 timestamp with time zone,
  "wishes_token_only"             boolean                  NOT NULL DEFAULT false,
  "wishes_require_approval"       boolean                  NOT NULL DEFAULT false,
  "opening_cover_enabled"         boolean                  NOT NULL DEFAULT true,
  "primary_countdown_occasion_id" uuid,
  "published_design_version_id"   uuid,
  "logo_media_id"                 uuid,
  "logo_adapt_monochrome"         boolean                  NOT NULL DEFAULT false,
  "hero_media_id"                 uuid,
  "og_image_media_id"             uuid,
  "starter_credits_remaining"     integer                  NOT NULL DEFAULT 5,
  "whatsapp_template"             text                     NOT NULL DEFAULT ''::text,
  "partners"                      jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "entourage"                     jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "quote"                         jsonb,
  "love_story_items"              jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "gallery_items"                 jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "video_embed"                   jsonb,
  "gifts_config"                  jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "occasion_labels"               jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "default_dress_code"            jsonb,
  "published_at"                  timestamp with time zone,
  "created_at"                    timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"                    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "weddings_default_dress_code_check" CHECK (((default_dress_code IS NULL) OR (jsonb_typeof(default_dress_code) = 'object'::text))),
  CONSTRAINT "weddings_default_max_pax_check" CHECK (((default_max_pax >= 1) AND (default_max_pax <= 20))),
  CONSTRAINT "weddings_entourage_check" CHECK ((jsonb_typeof(entourage) = 'array'::text)),
  CONSTRAINT "weddings_gallery_items_check" CHECK ((jsonb_typeof(gallery_items) = 'array'::text)),
  CONSTRAINT "weddings_gifts_config_check" CHECK ((jsonb_typeof(gifts_config) = 'object'::text)),
  CONSTRAINT "weddings_locale_check" CHECK ((locale = ANY (ARRAY['id'::text, 'en'::text]))),
  CONSTRAINT "weddings_love_story_items_check" CHECK ((jsonb_typeof(love_story_items) = 'array'::text)),
  CONSTRAINT "weddings_occasion_labels_check" CHECK ((jsonb_typeof(occasion_labels) = 'object'::text)),
  CONSTRAINT "weddings_partners_check" CHECK ((jsonb_typeof(partners) = 'array'::text)),
  CONSTRAINT "weddings_quote_check" CHECK (((quote IS NULL) OR (jsonb_typeof(quote) = 'object'::text))),
  CONSTRAINT "weddings_slug_check" CHECK (((slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text) AND ((char_length(slug) >= 3) AND (char_length(slug) <= 80)))),
  CONSTRAINT "weddings_slug_key" UNIQUE (slug),
  CONSTRAINT "weddings_starter_credits_remaining_check" CHECK ((starter_credits_remaining >= 0)),
  CONSTRAINT "weddings_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'unpublished'::text, 'archived'::text]))),
  CONSTRAINT "weddings_video_embed_check" CHECK (((video_embed IS NULL) OR (jsonb_typeof(video_embed) = 'object'::text)))
);

ALTER TABLE "public"."weddings"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."wishes" (
  "wedding_id"        uuid                     NOT NULL,
  "guest_id"          uuid,
  "author_name"       text                     NOT NULL,
  "message"           text                     NOT NULL,
  "moderation_status" text                     NOT NULL DEFAULT 'approved'::text,
  "couple_reply"      text,
  "couple_replied_at" timestamp with time zone,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "wishes_author_name_check" CHECK (((char_length(author_name) >= 1) AND (char_length(author_name) <= 80))),
  CONSTRAINT "wishes_couple_reply_check" CHECK ((char_length(couple_reply) <= 500)),
  CONSTRAINT "wishes_message_check" CHECK (((char_length(message) >= 1) AND (char_length(message) <= 500))),
  CONSTRAINT "wishes_moderation_status_check" CHECK ((moderation_status = ANY (ARRAY['approved'::text, 'pending'::text, 'hidden'::text])))
);

ALTER TABLE "public"."wishes"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.block_design_version_mutation()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'design_versions rows are immutable and cannot be updated'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM public.designs d WHERE d.id = OLD.design_id) THEN
      RAISE EXCEPTION 'design_versions rows are immutable and cannot be deleted directly'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION private.enforce_design_version_insert()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  v_max_version integer;
  v_count integer;
BEGIN
  PERFORM 1
  FROM public.designs d
  WHERE d.id = NEW.design_id
  FOR UPDATE;

  SELECT COALESCE(MAX(dv.version_number), 0), count(*)::integer
  INTO v_max_version, v_count
  FROM public.design_versions dv
  WHERE dv.design_id = NEW.design_id;

  IF v_count >= 50 OR v_max_version >= 50 THEN
    RAISE EXCEPTION 'Design version limit of 50 reached'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.version_number IS NULL THEN
    NEW.version_number := v_max_version + 1;
  ELSIF NEW.version_number <> v_max_version + 1 THEN
    RAISE EXCEPTION 'design_versions.version_number must be strictly monotonic (expected %, got %)',
      v_max_version + 1,
      NEW.version_number
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.enforce_max_designs_per_wedding()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  v_design_count integer;
BEGIN
  IF NEW.kind = 'community' AND NEW.wedding_id IS NOT NULL THEN
    PERFORM 1
    FROM public.weddings w
    WHERE w.id = NEW.wedding_id
    FOR UPDATE;

    SELECT count(*)::integer
    INTO v_design_count
    FROM public.designs d
    WHERE d.wedding_id = NEW.wedding_id
      AND d.kind = 'community';

    IF v_design_count >= 10 THEN
      RAISE EXCEPTION 'Wedding design limit of 10 reached'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_designs_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND NOT private.is_saas_admin() THEN
    IF NEW.exclusive_billing_status IS DISTINCT FROM OLD.exclusive_billing_status THEN
      RAISE EXCEPTION 'Cannot directly modify designs.exclusive_billing_status'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.remix_count IS DISTINCT FROM OLD.remix_count THEN
      RAISE EXCEPTION 'Cannot directly modify designs.remix_count'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.studio_published IS DISTINCT FROM OLD.studio_published
       OR NEW.studio_price_idr IS DISTINCT FROM OLD.studio_price_idr THEN
      RAISE EXCEPTION 'Cannot directly modify studio design attributes'
        USING ERRCODE = '42501';
    END IF;

    IF (NEW.tier IS DISTINCT FROM OLD.tier OR NEW.showcase_in_gallery IS DISTINCT FROM OLD.showcase_in_gallery)
       AND (OLD.wedding_id IS NULL OR NOT private.is_wedding_owner(OLD.wedding_id)) THEN
      RAISE EXCEPTION 'Only wedding owners can change design tier or gallery showcase'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_profiles_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND NOT private.is_saas_admin() THEN
    IF NEW.wallet_credits_balance IS DISTINCT FROM OLD.wallet_credits_balance THEN
      RAISE EXCEPTION 'Cannot directly modify profiles.wallet_credits_balance'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_wedding_features_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND NOT private.is_saas_admin() THEN
    IF NEW.billing_status IS DISTINCT FROM OLD.billing_status THEN
      RAISE EXCEPTION 'Cannot directly modify wedding_features.billing_status'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.is_paid_feature IS DISTINCT FROM OLD.is_paid_feature THEN
      RAISE EXCEPTION 'Cannot directly modify wedding_features.is_paid_feature'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.is_paid_feature = true
       AND NEW.enabled IS DISTINCT FROM OLD.enabled
       AND NOT private.is_wedding_owner(OLD.wedding_id) THEN
      RAISE EXCEPTION 'Only wedding owners can toggle paid features'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_weddings_update()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND NOT private.is_saas_admin() THEN
    IF OLD.published_at IS NOT NULL AND NEW.slug IS DISTINCT FROM OLD.slug THEN
      RAISE EXCEPTION 'Cannot change wedding slug after publication'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.is_paid IS DISTINCT FROM OLD.is_paid THEN
      RAISE EXCEPTION 'Cannot directly modify weddings.is_paid'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.starter_credits_remaining IS DISTINCT FROM OLD.starter_credits_remaining THEN
      RAISE EXCEPTION 'Cannot directly modify weddings.starter_credits_remaining'
        USING ERRCODE = '42501';
    END IF;

    IF (NEW.status IS DISTINCT FROM OLD.status OR NEW.published_at IS DISTINCT FROM OLD.published_at)
       AND NOT private.is_wedding_owner(OLD.id) THEN
      RAISE EXCEPTION 'Only wedding owners can change publication status'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    pg_catalog.left(
      COALESCE(
        NEW.raw_user_meta_data ->> 'display_name',
        NEW.raw_user_meta_data ->> 'full_name',
        ''
      ),
      80
    ),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.is_saas_admin()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT COALESCE(
    ((SELECT auth.jwt()) -> 'app_metadata' -> 'is_saas_admin') = 'true'::jsonb,
    false
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_wedding_member (
  p_wedding_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.wedding_collaborators wc
    WHERE wc.wedding_id = p_wedding_id
      AND wc.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_wedding_owner (
  p_wedding_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.wedding_collaborators wc
    WHERE wc.wedding_id = p_wedding_id
      AND wc.user_id = (SELECT auth.uid())
      AND wc.role = 'owner'
  );
$function$;

CREATE OR REPLACE FUNCTION private.shares_wedding_with (
  p_other_user_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.wedding_collaborators wc1
    JOIN public.wedding_collaborators wc2
      ON wc1.wedding_id = wc2.wedding_id
    WHERE wc1.user_id = (SELECT auth.uid())
      AND wc2.user_id = p_other_user_id
  );
$function$;

CREATE OR REPLACE FUNCTION private.uuidv7()
  RETURNS uuid
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  WITH base AS (
    SELECT pg_catalog.overlay(
      pg_catalog.uuid_send(pg_catalog.gen_random_uuid()),
      pg_catalog.substr(
        pg_catalog.int8send(
          pg_catalog.floor(
            extract(epoch FROM pg_catalog.clock_timestamp()) * 1000
          )::bigint
        ),
        3,
        6
      ),
      1,
      6
    ) AS bytes
  ),
  versioned AS (
    SELECT pg_catalog.set_byte(
      pg_catalog.set_byte(
        bytes,
        6,
        (pg_catalog.get_byte(bytes, 6) & 15) | 112
      ),
      8,
      (pg_catalog.get_byte(bytes, 8) & 63) | 128
    ) AS bytes
    FROM base
  )
  SELECT pg_catalog.encode(bytes, 'hex')::uuid
  FROM versioned;
$function$;

CREATE OR REPLACE FUNCTION private.wedding_role (
  p_wedding_id uuid
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT wc.role
  FROM public.wedding_collaborators wc
  WHERE wc.wedding_id = p_wedding_id
    AND wc.user_id = (SELECT auth.uid())
  LIMIT 1;
$function$;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_actor_user_id_fkey" FOREIGN KEY (actor_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."billing_orders"
  ADD CONSTRAINT "billing_orders_buyer_user_id_fkey" FOREIGN KEY (buyer_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."design_versions"
  ADD CONSTRAINT "design_versions_created_by_fkey" FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."designs"
  ADD CONSTRAINT "designs_creator_id_fkey" FOREIGN KEY (creator_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."generation_runs"
  ADD CONSTRAINT "generation_runs_actor_user_id_fkey" FOREIGN KEY (actor_user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."media_assets"
  ADD CONSTRAINT "media_assets_uploaded_by_fkey" FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."payment_histories"
  ADD CONSTRAINT "payment_histories_recorded_by_fkey" FOREIGN KEY (recorded_by) REFERENCES public.profiles(id) ON DELETE RESTRICT;

ALTER TABLE "public"."pricing_catalog"
  ADD CONSTRAINT "pricing_catalog_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."wedding_collaborators"
  ADD CONSTRAINT "wedding_collaborators_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."wedding_invites"
  ADD CONSTRAINT "wedding_invites_invited_by_fkey" FOREIGN KEY (invited_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX ai_credit_transactions_actor_user_id_idx ON public.ai_credit_transactions USING btree (actor_user_id);

CREATE INDEX ai_credit_transactions_billing_order_id_idx ON public.ai_credit_transactions USING btree (billing_order_id);

CREATE UNIQUE INDEX ai_credit_transactions_generation_refund_unique_idx ON public.ai_credit_transactions USING btree (generation_run_id)
  WHERE (reason = 'generation_refund'::text);

CREATE INDEX ai_credit_transactions_generation_run_id_idx ON public.ai_credit_transactions USING btree (generation_run_id);

CREATE UNIQUE INDEX ai_credit_transactions_remix_reward_unique_idx ON public.ai_credit_transactions USING btree (source_design_id, remixing_wedding_id)
  WHERE (reason = 'remix_reward'::text);

CREATE INDEX ai_credit_transactions_remixing_wedding_id_idx ON public.ai_credit_transactions USING btree (remixing_wedding_id);

CREATE INDEX ai_credit_transactions_source_design_id_idx ON public.ai_credit_transactions USING btree (source_design_id);

CREATE INDEX ai_credit_transactions_user_created_idx ON public.ai_credit_transactions USING btree (user_id, created_at DESC);

CREATE INDEX ai_credit_transactions_wedding_created_idx ON public.ai_credit_transactions USING btree (wedding_id, created_at DESC);

CREATE INDEX billing_order_items_design_id_idx ON public.billing_order_items USING btree (design_id);

CREATE INDEX billing_order_items_order_id_idx ON public.billing_order_items USING btree (billing_order_id);

CREATE INDEX billing_orders_buyer_created_idx ON public.billing_orders USING btree (buyer_user_id, created_at DESC);

CREATE INDEX billing_orders_pending_submitted_idx ON public.billing_orders USING btree (submitted_at)
  WHERE (status = 'pending_verification'::text);

CREATE INDEX billing_orders_wedding_status_idx ON public.billing_orders USING btree (wedding_id, status);

CREATE INDEX design_versions_created_by_idx ON public.design_versions USING btree (created_by);

CREATE INDEX design_versions_design_created_idx ON public.design_versions USING btree (design_id, created_at DESC);

CREATE INDEX design_versions_parent_version_id_idx ON public.design_versions USING btree (parent_version_id);

CREATE INDEX designs_creator_id_idx ON public.designs USING btree (creator_id);

CREATE INDEX designs_current_version_id_idx ON public.designs USING btree (current_version_id);

CREATE INDEX designs_parent_design_id_idx ON public.designs USING btree (parent_design_id);

CREATE INDEX designs_root_design_id_idx ON public.designs USING btree (root_design_id);

CREATE INDEX designs_studio_published_idx ON public.designs USING btree (kind, studio_published)
  WHERE ((kind = 'studio'::text) AND (studio_published = true));

CREATE INDEX designs_wedding_id_idx ON public.designs USING btree (wedding_id);

CREATE INDEX faqs_occasion_id_idx ON public.faqs USING btree (occasion_id);

CREATE INDEX faqs_wedding_sort_idx ON public.faqs USING btree (wedding_id, sort_order);

CREATE UNIQUE INDEX generation_runs_active_design_lock_idx ON public.generation_runs USING btree (design_id)
  WHERE (status = 'running'::text);

CREATE INDEX generation_runs_actor_user_id_idx ON public.generation_runs USING btree (actor_user_id);

CREATE INDEX generation_runs_design_id_idx ON public.generation_runs USING btree (design_id);

CREATE INDEX generation_runs_parent_version_id_idx ON public.generation_runs USING btree (parent_version_id);

CREATE INDEX generation_runs_result_version_id_idx ON public.generation_runs USING btree (result_version_id);

CREATE INDEX generation_runs_running_started_at_idx ON public.generation_runs USING btree (started_at)
  WHERE (status = 'running'::text);

CREATE INDEX generation_runs_wedding_started_idx ON public.generation_runs USING btree (wedding_id, started_at DESC);

CREATE INDEX guest_occasion_rsvps_occasion_id_idx ON public.guest_occasion_rsvps USING btree (occasion_id);

CREATE INDEX guest_occasion_rsvps_wedding_occasion_status_idx ON public.guest_occasion_rsvps USING btree (wedding_id, occasion_id, status);

CREATE INDEX guests_wedding_group_idx ON public.guests USING btree (wedding_id, group_label);

CREATE INDEX guests_wedding_name_idx ON public.guests USING btree (wedding_id, display_name);

CREATE INDEX media_assets_pending_created_at_idx ON public.media_assets USING btree (created_at)
  WHERE (status = 'pending'::text);

CREATE INDEX media_assets_uploaded_by_idx ON public.media_assets USING btree (uploaded_by);

CREATE INDEX media_assets_wedding_status_idx ON public.media_assets USING btree (wedding_id, status);

CREATE INDEX occasion_meal_options_occasion_sort_idx ON public.occasion_meal_options USING btree (occasion_id, sort_order);

CREATE INDEX occasion_meal_options_wedding_id_idx ON public.occasion_meal_options USING btree (wedding_id);

CREATE INDEX occasions_wedding_sort_idx ON public.occasions USING btree (wedding_id, sort_order);

CREATE INDEX occasions_wedding_visibility_idx ON public.occasions USING btree (wedding_id, visibility);

CREATE INDEX payment_histories_billing_order_id_idx ON public.payment_histories USING btree (billing_order_id);

CREATE INDEX payment_histories_recorded_by_idx ON public.payment_histories USING btree (recorded_by);

CREATE INDEX payment_histories_wedding_recorded_idx ON public.payment_histories USING btree (wedding_id, recorded_at DESC);

CREATE INDEX pricing_catalog_updated_by_idx ON public.pricing_catalog USING btree (updated_by);

CREATE INDEX rsvp_meal_selections_meal_option_id_idx ON public.rsvp_meal_selections USING btree (meal_option_id);

CREATE INDEX rsvp_meal_selections_wedding_id_idx ON public.rsvp_meal_selections USING btree (wedding_id);

CREATE UNIQUE INDEX wedding_collaborators_single_owner_idx ON public.wedding_collaborators USING btree (wedding_id)
  WHERE (ROLE = 'owner'::text);

CREATE INDEX wedding_collaborators_user_wedding_idx ON public.wedding_collaborators USING btree (user_id, wedding_id);

CREATE INDEX wedding_design_entitlements_billing_order_id_idx ON public.wedding_design_entitlements USING btree (billing_order_id);

CREATE INDEX wedding_design_entitlements_studio_design_id_idx ON public.wedding_design_entitlements USING btree (studio_design_id);

CREATE INDEX wedding_features_banner_media_id_idx ON public.wedding_features USING btree (banner_media_id);

CREATE INDEX wedding_features_wedding_sort_idx ON public.wedding_features USING btree (wedding_id, sort_order);

CREATE INDEX wedding_invites_invited_by_idx ON public.wedding_invites USING btree (invited_by);

CREATE INDEX wedding_invites_pending_email_idx ON public.wedding_invites USING btree (email)
  WHERE ((accepted_at IS NULL) AND (revoked_at IS NULL));

CREATE INDEX wedding_invites_wedding_id_idx ON public.wedding_invites USING btree (wedding_id);

CREATE INDEX weddings_hero_media_id_idx ON public.weddings USING btree (hero_media_id);

CREATE INDEX weddings_logo_media_id_idx ON public.weddings USING btree (logo_media_id);

CREATE INDEX weddings_og_image_media_id_idx ON public.weddings USING btree (og_image_media_id);

CREATE INDEX weddings_primary_countdown_occasion_id_idx ON public.weddings USING btree (primary_countdown_occasion_id);

CREATE INDEX weddings_published_design_version_id_idx ON public.weddings USING btree (published_design_version_id);

CREATE INDEX weddings_published_status_idx ON public.weddings USING btree (status)
  WHERE (status = 'published'::text);

CREATE INDEX wishes_guest_id_idx ON public.wishes USING btree (guest_id);

CREATE INDEX wishes_wedding_moderation_created_idx ON public.wishes USING btree (wedding_id, moderation_status, created_at DESC);

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();

CREATE TRIGGER trg_design_versions_enforce_insert
  BEFORE INSERT ON public.design_versions
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_design_version_insert();

CREATE TRIGGER trg_design_versions_immutable
  BEFORE DELETE OR UPDATE ON public.design_versions
  FOR EACH ROW
  EXECUTE FUNCTION private.block_design_version_mutation();

CREATE TRIGGER trg_designs_guard_update
  BEFORE UPDATE ON public.designs
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_designs_update();

CREATE TRIGGER trg_designs_max_per_wedding
  BEFORE INSERT ON public.designs
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_max_designs_per_wedding();

CREATE TRIGGER trg_profiles_guard_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_profiles_update();

CREATE TRIGGER trg_wedding_features_guard_update
  BEFORE UPDATE ON public.wedding_features
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_wedding_features_update();

CREATE TRIGGER trg_weddings_guard_update
  BEFORE UPDATE ON public.weddings
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_weddings_update();

REVOKE ALL ON FUNCTION "private"."block_design_version_mutation"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."block_design_version_mutation"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."enforce_design_version_insert"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."enforce_design_version_insert"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."enforce_max_designs_per_wedding"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."enforce_max_designs_per_wedding"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."guard_designs_update"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."guard_designs_update"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."guard_profiles_update"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."guard_profiles_update"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."guard_wedding_features_update"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."guard_wedding_features_update"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."guard_weddings_update"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."guard_weddings_update"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."handle_new_user"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."handle_new_user"() TO "service_role";

REVOKE ALL ON FUNCTION "private"."is_saas_admin"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."is_saas_admin"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."is_wedding_member"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."is_wedding_member"(uuid) TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."is_wedding_owner"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."is_wedding_owner"(uuid) TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."shares_wedding_with"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."shares_wedding_with"(uuid) TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."uuidv7"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."uuidv7"() TO "authenticated", "service_role";

REVOKE ALL ON FUNCTION "private"."wedding_role"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."wedding_role"(uuid) TO "authenticated", "service_role";

GRANT USAGE ON SCHEMA "private" TO "authenticated", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ai_credit_transactions" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."ai_credit_transactions" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ai_credit_transactions" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ai_credit_transactions" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_order_items" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."billing_order_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_order_items" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_order_items" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_orders" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."billing_orders" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_orders" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_orders" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."design_versions" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."design_versions" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."design_versions" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."design_versions" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."designs" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."designs" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."designs" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."designs" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."faqs" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."faqs" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."faqs" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."faqs" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."generation_runs" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."generation_runs" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."generation_runs" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."generation_runs" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_occasion_rsvps" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."guest_occasion_rsvps" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_occasion_rsvps" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_occasion_rsvps" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guests" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."guests" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guests" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guests" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."media_assets" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."media_assets" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."media_assets" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."media_assets" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."occasion_meal_options" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."occasion_meal_options" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."occasion_meal_options" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."occasion_meal_options" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."occasions" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."occasions" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."occasions" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."occasions" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payment_histories" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."payment_histories" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payment_histories" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payment_histories" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pricing_catalog" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."pricing_catalog" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pricing_catalog" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pricing_catalog" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rsvp_meal_selections" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."rsvp_meal_selections" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rsvp_meal_selections" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rsvp_meal_selections" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_collaborators" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."wedding_collaborators" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_collaborators" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_collaborators" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_design_entitlements" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."wedding_design_entitlements" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_design_entitlements" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_design_entitlements" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_features" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."wedding_features" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_features" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_features" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_invites" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."wedding_invites" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_invites" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wedding_invites" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."weddings" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."weddings" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."weddings" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."weddings" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wishes" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."wishes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wishes" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."wishes" TO "service_role";

ALTER TABLE "public"."ai_credit_transactions"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."billing_order_items"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."billing_order_items"
  ADD CONSTRAINT "billing_order_items_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."billing_orders"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."billing_orders"
  ADD CONSTRAINT "billing_orders_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_billing_order_id_fkey" FOREIGN KEY (billing_order_id) REFERENCES public.billing_orders(id) ON DELETE SET NULL;

ALTER TABLE "public"."billing_order_items"
  ADD CONSTRAINT "billing_order_items_billing_order_id_fkey" FOREIGN KEY (billing_order_id) REFERENCES public.billing_orders(id) ON DELETE CASCADE;

ALTER TABLE "public"."payment_histories"
  ADD CONSTRAINT "payment_histories_billing_order_id_fkey" FOREIGN KEY (billing_order_id) REFERENCES public.billing_orders(id) ON DELETE SET NULL;

ALTER TABLE "public"."wedding_design_entitlements"
  ADD CONSTRAINT "wedding_design_entitlements_billing_order_id_fkey" FOREIGN KEY (billing_order_id) REFERENCES public.billing_orders(id) ON DELETE SET NULL;

ALTER TABLE "public"."design_versions"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."design_versions"
  ADD CONSTRAINT "design_versions_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."design_versions"
  ADD CONSTRAINT "design_versions_parent_version_id_fkey" FOREIGN KEY (parent_version_id) REFERENCES public.design_versions(id) ON DELETE SET NULL;

ALTER TABLE "public"."designs"
  ADD CONSTRAINT "designs_current_version_id_fkey" FOREIGN KEY (current_version_id) REFERENCES public.design_versions(id) ON DELETE SET NULL;

ALTER TABLE "public"."generation_runs"
  ADD CONSTRAINT "generation_runs_parent_version_id_fkey" FOREIGN KEY (parent_version_id) REFERENCES public.design_versions(id) ON DELETE SET NULL;

ALTER TABLE "public"."generation_runs"
  ADD CONSTRAINT "generation_runs_result_version_id_fkey" FOREIGN KEY (result_version_id) REFERENCES public.design_versions(id) ON DELETE SET NULL;

ALTER TABLE "public"."weddings"
  ADD CONSTRAINT "weddings_published_design_version_id_fkey" FOREIGN KEY (published_design_version_id) REFERENCES public.design_versions(id) ON DELETE SET NULL;

ALTER TABLE "public"."designs"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."designs"
  ADD CONSTRAINT "designs_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_source_design_id_fkey" FOREIGN KEY (source_design_id) REFERENCES public.designs(id) ON DELETE SET NULL;

ALTER TABLE "public"."billing_order_items"
  ADD CONSTRAINT "billing_order_items_design_id_fkey" FOREIGN KEY (design_id) REFERENCES public.designs(id) ON DELETE SET NULL;

ALTER TABLE "public"."design_versions"
  ADD CONSTRAINT "design_versions_design_id_fkey" FOREIGN KEY (design_id) REFERENCES public.designs(id) ON DELETE CASCADE;

ALTER TABLE "public"."designs"
  ADD CONSTRAINT "designs_parent_design_id_fkey" FOREIGN KEY (parent_design_id) REFERENCES public.designs(id) ON DELETE SET NULL;

ALTER TABLE "public"."designs"
  ADD CONSTRAINT "designs_root_design_id_fkey" FOREIGN KEY (root_design_id) REFERENCES public.designs(id) ON DELETE SET NULL;

ALTER TABLE "public"."generation_runs"
  ADD CONSTRAINT "generation_runs_design_id_fkey" FOREIGN KEY (design_id) REFERENCES public.designs(id) ON DELETE CASCADE;

ALTER TABLE "public"."wedding_design_entitlements"
  ADD CONSTRAINT "wedding_design_entitlements_studio_design_id_fkey" FOREIGN KEY (studio_design_id) REFERENCES public.designs(id) ON DELETE RESTRICT;

ALTER TABLE "public"."faqs"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."faqs"
  ADD CONSTRAINT "faqs_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."generation_runs"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."generation_runs"
  ADD CONSTRAINT "generation_runs_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_generation_run_id_fkey" FOREIGN KEY (generation_run_id) REFERENCES public.generation_runs(id) ON DELETE SET NULL;

ALTER TABLE "public"."guest_occasion_rsvps"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."guest_occasion_rsvps"
  ADD CONSTRAINT "guest_occasion_rsvps_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."rsvp_meal_selections"
  ADD CONSTRAINT "rsvp_meal_selections_guest_occasion_rsvp_id_fkey" FOREIGN KEY (guest_occasion_rsvp_id) REFERENCES public.guest_occasion_rsvps(id) ON DELETE CASCADE;

ALTER TABLE "public"."guests"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."guests"
  ADD CONSTRAINT "guests_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."guest_occasion_rsvps"
  ADD CONSTRAINT "guest_occasion_rsvps_guest_id_fkey" FOREIGN KEY (guest_id) REFERENCES public.guests(id) ON DELETE CASCADE;

ALTER TABLE "public"."wishes"
  ADD CONSTRAINT "wishes_guest_id_fkey" FOREIGN KEY (guest_id) REFERENCES public.guests(id) ON DELETE SET NULL;

ALTER TABLE "public"."media_assets"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."media_assets"
  ADD CONSTRAINT "media_assets_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."wedding_features"
  ADD CONSTRAINT "wedding_features_banner_media_id_fkey" FOREIGN KEY (banner_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE "public"."weddings"
  ADD CONSTRAINT "weddings_hero_media_id_fkey" FOREIGN KEY (hero_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE "public"."weddings"
  ADD CONSTRAINT "weddings_logo_media_id_fkey" FOREIGN KEY (logo_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE "public"."weddings"
  ADD CONSTRAINT "weddings_og_image_media_id_fkey" FOREIGN KEY (og_image_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE "public"."occasion_meal_options"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."occasion_meal_options"
  ADD CONSTRAINT "occasion_meal_options_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."rsvp_meal_selections"
  ADD CONSTRAINT "rsvp_meal_selections_meal_option_id_fkey" FOREIGN KEY (meal_option_id) REFERENCES public.occasion_meal_options(id) ON DELETE CASCADE;

ALTER TABLE "public"."occasions"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."occasions"
  ADD CONSTRAINT "occasions_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."faqs"
  ADD CONSTRAINT "faqs_occasion_id_fkey" FOREIGN KEY (occasion_id) REFERENCES public.occasions(id) ON DELETE SET NULL;

ALTER TABLE "public"."guest_occasion_rsvps"
  ADD CONSTRAINT "guest_occasion_rsvps_occasion_id_fkey" FOREIGN KEY (occasion_id) REFERENCES public.occasions(id) ON DELETE CASCADE;

ALTER TABLE "public"."occasion_meal_options"
  ADD CONSTRAINT "occasion_meal_options_occasion_id_fkey" FOREIGN KEY (occasion_id) REFERENCES public.occasions(id) ON DELETE CASCADE;

ALTER TABLE "public"."weddings"
  ADD CONSTRAINT "weddings_primary_countdown_occasion_id_fkey" FOREIGN KEY (primary_countdown_occasion_id) REFERENCES public.occasions(id) ON DELETE SET NULL;

ALTER TABLE "public"."payment_histories"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."payment_histories"
  ADD CONSTRAINT "payment_histories_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."pricing_catalog"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."pricing_catalog"
  ADD CONSTRAINT "pricing_catalog_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."rsvp_meal_selections"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."rsvp_meal_selections"
  ADD CONSTRAINT "rsvp_meal_selections_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."wedding_collaborators"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."wedding_collaborators"
  ADD CONSTRAINT "wedding_collaborators_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."wedding_design_entitlements"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."wedding_design_entitlements"
  ADD CONSTRAINT "wedding_design_entitlements_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."wedding_features"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."wedding_features"
  ADD CONSTRAINT "wedding_features_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."wedding_invites"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."wedding_invites"
  ADD CONSTRAINT "wedding_invites_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."weddings"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."weddings"
  ADD CONSTRAINT "weddings_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_remixing_wedding_id_fkey" FOREIGN KEY (remixing_wedding_id) REFERENCES public.weddings(id) ON DELETE SET NULL;

ALTER TABLE "public"."ai_credit_transactions"
  ADD CONSTRAINT "ai_credit_transactions_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE SET NULL;

ALTER TABLE "public"."billing_orders"
  ADD CONSTRAINT "billing_orders_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE SET NULL;

ALTER TABLE "public"."designs"
  ADD CONSTRAINT "designs_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."faqs"
  ADD CONSTRAINT "faqs_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."generation_runs"
  ADD CONSTRAINT "generation_runs_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."guest_occasion_rsvps"
  ADD CONSTRAINT "guest_occasion_rsvps_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."guests"
  ADD CONSTRAINT "guests_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."media_assets"
  ADD CONSTRAINT "media_assets_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."occasion_meal_options"
  ADD CONSTRAINT "occasion_meal_options_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."occasions"
  ADD CONSTRAINT "occasions_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."payment_histories"
  ADD CONSTRAINT "payment_histories_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE SET NULL;

ALTER TABLE "public"."rsvp_meal_selections"
  ADD CONSTRAINT "rsvp_meal_selections_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."wedding_collaborators"
  ADD CONSTRAINT "wedding_collaborators_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."wedding_design_entitlements"
  ADD CONSTRAINT "wedding_design_entitlements_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."wedding_features"
  ADD CONSTRAINT "wedding_features_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."wedding_invites"
  ADD CONSTRAINT "wedding_invites_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

ALTER TABLE "public"."wishes"
  ADD CONSTRAINT "wishes_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES public.weddings(id) ON DELETE CASCADE;

CREATE VIEW "public"."public_gallery_designs" WITH (security_invoker=true) AS  SELECT d.id AS design_id,
    d.current_version_id AS design_version_id,
    d.kind,
    d.name,
    d.tier,
    d.studio_price_idr,
    d.remix_count,
    p.display_name AS creator_display_name,
    p.avatar_url AS creator_avatar_url,
    d.updated_at AS published_at
   FROM (public.designs d
     LEFT JOIN public.profiles p ON ((p.id = d.creator_id)))
  WHERE ((d.kind = 'studio'::text) AND (d.studio_published = true) AND (d.current_version_id IS NOT NULL))
UNION ALL
 SELECT d.id AS design_id,
    w.published_design_version_id AS design_version_id,
    d.kind,
    d.name,
    d.tier,
    d.studio_price_idr,
    d.remix_count,
    p.display_name AS creator_display_name,
    p.avatar_url AS creator_avatar_url,
    w.published_at
   FROM (((public.designs d
     JOIN public.weddings w ON ((w.id = d.wedding_id)))
     JOIN public.design_versions dv ON (((dv.id = w.published_design_version_id) AND (dv.design_id = d.id))))
     LEFT JOIN public.profiles p ON ((p.id = d.creator_id)))
  WHERE ((d.kind = 'community'::text) AND (w.status = 'published'::text) AND (w.published_design_version_id IS NOT NULL) AND ((d.tier = 'open'::text) OR ((d.tier = 'exclusive'::text) AND (d.showcase_in_gallery = true))));

REVOKE ALL ON TABLE "public"."public_gallery_designs" FROM "anon", "authenticated";

REVOKE ALL ON TABLE "public"."public_gallery_designs" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."public_gallery_designs" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."public_gallery_designs" TO "service_role";

ALTER TABLE "public"."wishes"
  ADD COLUMN "id" uuid NOT NULL DEFAULT private.uuidv7();

ALTER TABLE "public"."wishes"
  ADD CONSTRAINT "wishes_pkey" PRIMARY KEY (id);

CREATE INDEX wishes_wedding_approved_created_idx ON public.wishes USING btree (wedding_id, created_at DESC, id DESC)
  WHERE (moderation_status = 'approved'::text);
