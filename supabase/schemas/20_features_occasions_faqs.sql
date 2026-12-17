-- Group B: Modular Features, Extended Occasions & FAQs

CREATE TABLE public.wedding_features (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  feature_key text NOT NULL CHECK (
    feature_key IN (
      'opening_cover',
      'hero',
      'couple_intro',
      'entourage',
      'countdown',
      'occasions',
      'faq',
      'footer',
      'love_story',
      'photo_gallery',
      'video_embed',
      'smart_rsvp',
      'cash_fund_registry',
      'wishes'
    )
  ),
  is_paid_feature boolean NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  billing_status text NOT NULL DEFAULT 'free' CHECK (
    billing_status IN ('free', 'unpaid', 'pending_verification', 'paid')
  ),
  sort_order smallint NOT NULL DEFAULT 0,
  display_title text CHECK (char_length(display_title) <= 120),
  subtitle text CHECK (char_length(subtitle) <= 280),
  nav_label text CHECK (char_length(nav_label) <= 40),
  banner_media_id uuid,
  show_banner boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (wedding_id, feature_key)
);

CREATE INDEX wedding_features_wedding_sort_idx
  ON public.wedding_features (wedding_id, sort_order);

CREATE INDEX wedding_features_banner_media_id_idx
  ON public.wedding_features (banner_media_id);

CREATE TABLE public.occasions (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  subtitle text CHECK (char_length(subtitle) <= 240),
  start_at timestamptz NOT NULL,
  end_at timestamptz,
  until_finish boolean NOT NULL DEFAULT false,
  timezone text,
  venue_name text NOT NULL DEFAULT '',
  venue_address text NOT NULL DEFAULT '',
  google_maps_url text,
  venue_lat double precision,
  venue_lng double precision,
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'invite_only')),
  sort_order smallint NOT NULL DEFAULT 0,
  rundown_items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(rundown_items) = 'array'),
  information_items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(information_items) = 'array'),
  dress_code jsonb CHECK (dress_code IS NULL OR jsonb_typeof(dress_code) = 'object'),
  travel_blocks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(travel_blocks) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at IS NULL OR end_at >= start_at),
  CHECK (
    (venue_lat IS NULL AND venue_lng IS NULL)
    OR (venue_lat BETWEEN -90 AND 90 AND venue_lng BETWEEN -180 AND 180)
  )
);

CREATE INDEX occasions_wedding_sort_idx
  ON public.occasions (wedding_id, sort_order);

CREATE INDEX occasions_wedding_visibility_idx
  ON public.occasions (wedding_id, visibility);

CREATE TABLE public.occasion_meal_options (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  occasion_id uuid NOT NULL REFERENCES public.occasions (id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120),
  description text CHECK (char_length(description) <= 240),
  sort_order smallint NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE INDEX occasion_meal_options_occasion_sort_idx
  ON public.occasion_meal_options (occasion_id, sort_order);

CREATE INDEX occasion_meal_options_wedding_id_idx
  ON public.occasion_meal_options (wedding_id);

CREATE TABLE public.faqs (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  occasion_id uuid REFERENCES public.occasions (id) ON DELETE SET NULL,
  category text CHECK (char_length(category) <= 80),
  question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 300),
  answer text NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 2000),
  sort_order smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX faqs_wedding_sort_idx
  ON public.faqs (wedding_id, sort_order);

CREATE INDEX faqs_occasion_id_idx
  ON public.faqs (occasion_id);
