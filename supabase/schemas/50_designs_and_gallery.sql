-- Group E: Designs, Immutable Design Versions, Generation Runs & Shared Gallery View

CREATE TABLE public.designs (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid REFERENCES public.weddings (id) ON DELETE CASCADE,
  creator_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('community', 'studio')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  tier text NOT NULL DEFAULT 'open' CHECK (tier IN ('open', 'exclusive')),
  exclusive_billing_status text NOT NULL DEFAULT 'none' CHECK (
    exclusive_billing_status IN ('none', 'unpaid', 'pending_verification', 'paid')
  ),
  showcase_in_gallery boolean NOT NULL DEFAULT false,
  studio_published boolean NOT NULL DEFAULT false,
  studio_published_version_id uuid,
  studio_price_idr bigint NOT NULL DEFAULT 0 CHECK (studio_price_idr >= 0),
  parent_design_id uuid REFERENCES public.designs (id) ON DELETE SET NULL,
  root_design_id uuid REFERENCES public.designs (id) ON DELETE SET NULL,
  current_version_id uuid,
  remix_count integer NOT NULL DEFAULT 0 CHECK (remix_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (kind = 'studio' AND wedding_id IS NULL)
    OR (kind = 'community' AND wedding_id IS NOT NULL)
  ),
  CONSTRAINT designs_studio_published_version_kind_check CHECK (
    kind = 'studio' OR studio_published_version_id IS NULL
  )
);

CREATE INDEX designs_wedding_id_idx
  ON public.designs (wedding_id);

CREATE INDEX designs_creator_id_idx
  ON public.designs (creator_id);

CREATE INDEX designs_parent_design_id_idx
  ON public.designs (parent_design_id);

CREATE INDEX designs_root_design_id_idx
  ON public.designs (root_design_id);

CREATE INDEX designs_current_version_id_idx
  ON public.designs (current_version_id);

CREATE INDEX designs_studio_published_version_id_idx
  ON public.designs (studio_published_version_id)
  WHERE studio_published_version_id IS NOT NULL;

CREATE INDEX designs_studio_published_idx
  ON public.designs (kind, studio_published)
  WHERE kind = 'studio' AND studio_published = true;

CREATE TABLE public.design_versions (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  design_id uuid NOT NULL REFERENCES public.designs (id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number BETWEEN 1 AND 50),
  parent_version_id uuid REFERENCES public.design_versions (id) ON DELETE SET NULL,
  source text NOT NULL CHECK (source IN ('starter', 'remix', 'ai', 'manual', 'studio_seed')),
  summary text NOT NULL DEFAULT '',
  prompt_summary text,
  tokens_json jsonb NOT NULL CHECK (jsonb_typeof(tokens_json) = 'object'),
  google_fonts_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (
    jsonb_typeof(google_fonts_json) = 'array'
  ),
  theme_config_json jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT design_versions_theme_config_json_object_check CHECK (
      jsonb_typeof(theme_config_json) = 'object'
    ),
  sanitized_css text NOT NULL,
  raw_css text,
  sanitizer_version text NOT NULL,
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (design_id, version_number)
);

CREATE INDEX design_versions_design_created_idx
  ON public.design_versions (design_id, created_at DESC);

CREATE INDEX design_versions_parent_version_id_idx
  ON public.design_versions (parent_version_id);

CREATE INDEX design_versions_created_by_idx
  ON public.design_versions (created_by);

CREATE TABLE public.generation_runs (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  design_id uuid NOT NULL REFERENCES public.designs (id) ON DELETE CASCADE,
  wedding_id uuid REFERENCES public.weddings (id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  parent_version_id uuid REFERENCES public.design_versions (id) ON DELETE SET NULL,
  result_version_id uuid REFERENCES public.design_versions (id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
  phase text NOT NULL DEFAULT 'reserving_credit' CHECK (
    phase IN ('reserving_credit', 'generating', 'sanitizing', 'completed', 'failed')
  ),
  credit_source text NOT NULL CHECK (
    credit_source IN ('wedding_starter', 'user_wallet', 'admin_bypass')
  ),
  credit_refunded_at timestamptz,
  model_used text,
  fallback_triggered boolean NOT NULL DEFAULT false,
  repair_retry_triggered boolean NOT NULL DEFAULT false,
  latency_ms integer,
  input_tokens integer,
  output_tokens integer,
  estimated_cost_usd numeric(10, 6),
  sanitizer_warnings_count integer NOT NULL DEFAULT 0,
  error_code text,
  error_detail jsonb
    CONSTRAINT generation_runs_error_detail_object_check CHECK (
      error_detail IS NULL OR jsonb_typeof(error_detail) = 'object'
    ),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE UNIQUE INDEX generation_runs_active_design_lock_idx
  ON public.generation_runs (design_id)
  WHERE status = 'running';

CREATE INDEX generation_runs_design_id_idx
  ON public.generation_runs (design_id);

CREATE INDEX generation_runs_running_started_at_idx
  ON public.generation_runs (started_at)
  WHERE status = 'running';

CREATE INDEX generation_runs_wedding_started_idx
  ON public.generation_runs (wedding_id, started_at DESC);

CREATE INDEX generation_runs_actor_user_id_idx
  ON public.generation_runs (actor_user_id);

CREATE INDEX generation_runs_parent_version_id_idx
  ON public.generation_runs (parent_version_id);

CREATE INDEX generation_runs_result_version_id_idx
  ON public.generation_runs (result_version_id);

-- Read-only anonymized Shared Gallery projection (zero PII, zero wallet balances).
CREATE OR REPLACE VIEW public.public_gallery_designs
WITH (security_invoker = true) AS
SELECT
  d.id AS design_id,
  d.studio_published_version_id AS design_version_id,
  d.kind,
  d.name,
  d.tier,
  d.studio_price_idr,
  d.remix_count,
  p.display_name AS creator_display_name,
  p.avatar_url AS creator_avatar_url,
  d.updated_at AS published_at
FROM public.designs d
JOIN public.design_versions dv
  ON dv.id = d.studio_published_version_id
 AND dv.design_id = d.id
LEFT JOIN public.profiles p ON p.id = d.creator_id
WHERE d.kind = 'studio'
  AND d.studio_published = true
  AND d.studio_published_version_id IS NOT NULL
UNION ALL
SELECT
  d.id AS design_id,
  w.published_design_version_id AS design_version_id,
  d.kind,
  d.name,
  d.tier,
  d.studio_price_idr,
  d.remix_count,
  p.display_name AS creator_display_name,
  p.avatar_url AS creator_avatar_url,
  w.published_at AS published_at
FROM public.designs d
JOIN public.weddings w ON w.id = d.wedding_id
JOIN public.design_versions dv
  ON dv.id = w.published_design_version_id
 AND dv.design_id = d.id
LEFT JOIN public.profiles p ON p.id = d.creator_id
WHERE d.kind = 'community'
  AND w.status = 'published'
  AND w.published_design_version_id IS NOT NULL
  AND (
    d.tier = 'open'
    OR (d.tier = 'exclusive' AND d.showcase_in_gallery = true)
  );

REVOKE ALL ON public.public_gallery_designs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_gallery_designs TO service_role;
