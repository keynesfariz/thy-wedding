-- Group A: Auth, Profiles & Wedding Collaboration

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '' CHECK (char_length(display_name) <= 80),
  avatar_url text,
  onboarding_completed_at timestamptz,
  wallet_credits_balance integer NOT NULL DEFAULT 0 CHECK (wallet_credits_balance >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.weddings (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  slug text NOT NULL UNIQUE CHECK (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    AND char_length(slug) BETWEEN 3 AND 80
  ),
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'published', 'unpublished', 'archived')
  ),
  is_paid boolean NOT NULL DEFAULT false,
  locale text NOT NULL DEFAULT 'id' CHECK (locale IN ('id', 'en')),
  default_timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  default_max_pax smallint NOT NULL DEFAULT 2 CHECK (default_max_pax BETWEEN 1 AND 20),
  rsvp_deadline timestamptz,
  wishes_token_only boolean NOT NULL DEFAULT false,
  wishes_require_approval boolean NOT NULL DEFAULT false,
  opening_cover_enabled boolean NOT NULL DEFAULT true,
  primary_countdown_occasion_id uuid,
  published_design_version_id uuid,
  logo_media_id uuid,
  logo_adapt_monochrome boolean NOT NULL DEFAULT false,
  hero_media_id uuid,
  og_image_media_id uuid,
  starter_credits_remaining integer NOT NULL DEFAULT 5 CHECK (starter_credits_remaining >= 0),
  whatsapp_template text NOT NULL DEFAULT '',
  partners jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(partners) = 'array'),
  entourage jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(entourage) = 'array'),
  quote jsonb CHECK (quote IS NULL OR jsonb_typeof(quote) = 'object'),
  love_story_items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(love_story_items) = 'array'),
  gallery_items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(gallery_items) = 'array'),
  video_embed jsonb CHECK (video_embed IS NULL OR jsonb_typeof(video_embed) = 'object'),
  gifts_config jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(gifts_config) = 'object'),
  occasion_labels jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(occasion_labels) = 'object'),
  default_dress_code jsonb CHECK (
    default_dress_code IS NULL OR jsonb_typeof(default_dress_code) = 'object'
  ),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX weddings_published_status_idx
  ON public.weddings (status)
  WHERE status = 'published';

CREATE INDEX weddings_primary_countdown_occasion_id_idx
  ON public.weddings (primary_countdown_occasion_id);

CREATE INDEX weddings_published_design_version_id_idx
  ON public.weddings (published_design_version_id);

CREATE INDEX weddings_logo_media_id_idx
  ON public.weddings (logo_media_id);

CREATE INDEX weddings_hero_media_id_idx
  ON public.weddings (hero_media_id);

CREATE INDEX weddings_og_image_media_id_idx
  ON public.weddings (og_image_media_id);

CREATE TABLE public.wedding_collaborators (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'editor')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (wedding_id, user_id)
);

CREATE UNIQUE INDEX wedding_collaborators_single_owner_idx
  ON public.wedding_collaborators (wedding_id)
  WHERE role = 'owner';

CREATE INDEX wedding_collaborators_user_wedding_idx
  ON public.wedding_collaborators (user_id, wedding_id);

CREATE TABLE public.wedding_invites (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(trim(email))),
  role text NOT NULL DEFAULT 'editor' CHECK (role = 'editor'),
  token_hash text NOT NULL UNIQUE,
  invited_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX wedding_invites_wedding_id_idx
  ON public.wedding_invites (wedding_id);

CREATE INDEX wedding_invites_invited_by_idx
  ON public.wedding_invites (invited_by);

CREATE INDEX wedding_invites_pending_email_idx
  ON public.wedding_invites (email)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;
