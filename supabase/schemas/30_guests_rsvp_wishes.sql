-- Group C: Guests, Smart RSVP & Wishes

CREATE TABLE public.guests (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
  phone text CHECK (char_length(phone) <= 40),
  group_label text CHECK (char_length(group_label) <= 60),
  rsvp_token text NOT NULL UNIQUE CHECK (rsvp_token ~ '^[A-Za-z0-9]{12}$'),
  invitation_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX guests_wedding_group_idx
  ON public.guests (wedding_id, group_label);

CREATE INDEX guests_wedding_name_idx
  ON public.guests (wedding_id, display_name);

CREATE TABLE public.guest_occasion_rsvps (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES public.guests (id) ON DELETE CASCADE,
  occasion_id uuid NOT NULL REFERENCES public.occasions (id) ON DELETE CASCADE,
  max_pax smallint NOT NULL CHECK (max_pax BETWEEN 1 AND 20),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'attending', 'declined')),
  attending_pax smallint CHECK (
    attending_pax IS NULL OR (attending_pax >= 1 AND attending_pax <= max_pax)
  ),
  dietary_notes text CHECK (char_length(dietary_notes) <= 500),
  responded_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guest_id, occasion_id),
  CHECK (
    (status = 'attending' AND attending_pax IS NOT NULL)
    OR (status <> 'attending' AND attending_pax IS NULL)
  )
);

CREATE INDEX guest_occasion_rsvps_wedding_occasion_status_idx
  ON public.guest_occasion_rsvps (wedding_id, occasion_id, status);

CREATE INDEX guest_occasion_rsvps_occasion_id_idx
  ON public.guest_occasion_rsvps (occasion_id);

CREATE TABLE public.rsvp_meal_selections (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  guest_occasion_rsvp_id uuid NOT NULL REFERENCES public.guest_occasion_rsvps (id) ON DELETE CASCADE,
  meal_option_id uuid NOT NULL REFERENCES public.occasion_meal_options (id) ON DELETE CASCADE,
  quantity smallint NOT NULL CHECK (quantity >= 1),
  UNIQUE (guest_occasion_rsvp_id, meal_option_id)
);

CREATE INDEX rsvp_meal_selections_meal_option_id_idx
  ON public.rsvp_meal_selections (meal_option_id);

CREATE INDEX rsvp_meal_selections_wedding_id_idx
  ON public.rsvp_meal_selections (wedding_id);

CREATE TABLE public.wishes (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  guest_id uuid REFERENCES public.guests (id) ON DELETE SET NULL,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 80),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  moderation_status text NOT NULL DEFAULT 'approved' CHECK (
    moderation_status IN ('approved', 'pending', 'hidden')
  ),
  couple_reply text CHECK (char_length(couple_reply) <= 500),
  couple_replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX wishes_wedding_approved_created_idx
  ON public.wishes (wedding_id, created_at DESC, id DESC)
  WHERE moderation_status = 'approved';

CREATE INDEX wishes_wedding_moderation_created_idx
  ON public.wishes (wedding_id, moderation_status, created_at DESC);

CREATE INDEX wishes_guest_id_idx
  ON public.wishes (guest_id);
