-- Group F: Pricing Catalog, Billing Orders, Entitlements, Payments & AI Credit Ledger

CREATE TABLE public.pricing_catalog (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  code text NOT NULL UNIQUE,
  item_type text NOT NULL CHECK (
    item_type IN ('base_wedding', 'feature', 'exclusive_upgrade', 'credit_pack')
  ),
  label text NOT NULL,
  description text,
  price_idr bigint NOT NULL CHECK (price_idr >= 0),
  credits_granted integer NOT NULL DEFAULT 0 CHECK (credits_granted >= 0),
  is_active boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pricing_catalog_updated_by_idx
  ON public.pricing_catalog (updated_by);

CREATE TABLE public.billing_orders (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid REFERENCES public.weddings (id) ON DELETE SET NULL,
  buyer_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  order_kind text NOT NULL CHECK (
    order_kind IN ('initial_publish', 'delta_upgrade', 'credit_topup')
  ),
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'pending_verification', 'paid', 'cancelled', 'refunded')
  ),
  total_idr bigint NOT NULL CHECK (total_idr >= 0),
  transfer_reference text,
  couple_note text,
  submitted_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX billing_orders_wedding_status_idx
  ON public.billing_orders (wedding_id, status);

CREATE INDEX billing_orders_buyer_created_idx
  ON public.billing_orders (buyer_user_id, created_at DESC);

CREATE INDEX billing_orders_pending_submitted_idx
  ON public.billing_orders (submitted_at)
  WHERE status = 'pending_verification';

CREATE TABLE public.billing_order_items (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  billing_order_id uuid NOT NULL REFERENCES public.billing_orders (id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (
    item_type IN ('base_wedding', 'feature', 'exclusive_upgrade', 'studio_design', 'credit_pack')
  ),
  catalog_code text,
  feature_key text,
  design_id uuid REFERENCES public.designs (id) ON DELETE SET NULL,
  label_snapshot text NOT NULL,
  unit_price_idr bigint NOT NULL CHECK (unit_price_idr >= 0),
  credits_granted integer NOT NULL DEFAULT 0 CHECK (credits_granted >= 0)
);

CREATE INDEX billing_order_items_order_id_idx
  ON public.billing_order_items (billing_order_id);

CREATE INDEX billing_order_items_design_id_idx
  ON public.billing_order_items (design_id);

CREATE TABLE public.payment_histories (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  billing_order_id uuid REFERENCES public.billing_orders (id) ON DELETE SET NULL,
  wedding_id uuid REFERENCES public.weddings (id) ON DELETE SET NULL,
  entry_type text NOT NULL CHECK (
    entry_type IN ('payment', 'refund', 'adjustment', 'revert')
  ),
  amount_idr bigint NOT NULL,
  payment_method text NOT NULL,
  reference_code text,
  admin_notes text,
  recorded_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payment_histories_wedding_recorded_idx
  ON public.payment_histories (wedding_id, recorded_at DESC);

CREATE INDEX payment_histories_billing_order_id_idx
  ON public.payment_histories (billing_order_id);

CREATE INDEX payment_histories_recorded_by_idx
  ON public.payment_histories (recorded_by);

CREATE TABLE public.wedding_design_entitlements (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  wedding_id uuid NOT NULL REFERENCES public.weddings (id) ON DELETE CASCADE,
  studio_design_id uuid NOT NULL REFERENCES public.designs (id) ON DELETE RESTRICT,
  billing_order_id uuid REFERENCES public.billing_orders (id) ON DELETE SET NULL,
  billing_status text NOT NULL DEFAULT 'pending_verification' CHECK (
    billing_status IN ('pending_verification', 'paid')
  ),
  unlocked_at timestamptz,
  UNIQUE (wedding_id, studio_design_id)
);

CREATE INDEX wedding_design_entitlements_studio_design_id_idx
  ON public.wedding_design_entitlements (studio_design_id);

CREATE INDEX wedding_design_entitlements_billing_order_id_idx
  ON public.wedding_design_entitlements (billing_order_id);

CREATE TABLE public.ai_credit_transactions (
  id uuid PRIMARY KEY DEFAULT private.uuidv7(),
  bucket text NOT NULL CHECK (bucket IN ('wedding_starter', 'user_wallet')),
  wedding_id uuid REFERENCES public.weddings (id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  delta integer NOT NULL CHECK (delta <> 0),
  reason text NOT NULL CHECK (
    reason IN (
      'wedding_starter_grant',
      'generation_debit',
      'generation_refund',
      'remix_reward',
      'topup_purchase',
      'admin_grant',
      'admin_adjustment'
    )
  ),
  generation_run_id uuid REFERENCES public.generation_runs (id) ON DELETE SET NULL,
  billing_order_id uuid REFERENCES public.billing_orders (id) ON DELETE SET NULL,
  source_design_id uuid REFERENCES public.designs (id) ON DELETE SET NULL,
  remixing_wedding_id uuid REFERENCES public.weddings (id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ai_credit_transactions_remix_reward_unique_idx
  ON public.ai_credit_transactions (source_design_id, remixing_wedding_id)
  WHERE reason = 'remix_reward';

CREATE UNIQUE INDEX ai_credit_transactions_generation_refund_unique_idx
  ON public.ai_credit_transactions (generation_run_id)
  WHERE reason = 'generation_refund';

CREATE INDEX ai_credit_transactions_user_created_idx
  ON public.ai_credit_transactions (user_id, created_at DESC);

CREATE INDEX ai_credit_transactions_wedding_created_idx
  ON public.ai_credit_transactions (wedding_id, created_at DESC);

CREATE INDEX ai_credit_transactions_generation_run_id_idx
  ON public.ai_credit_transactions (generation_run_id);

CREATE INDEX ai_credit_transactions_billing_order_id_idx
  ON public.ai_credit_transactions (billing_order_id);

CREATE INDEX ai_credit_transactions_source_design_id_idx
  ON public.ai_credit_transactions (source_design_id);

CREATE INDEX ai_credit_transactions_remixing_wedding_id_idx
  ON public.ai_credit_transactions (remixing_wedding_id);

CREATE INDEX ai_credit_transactions_actor_user_id_idx
  ON public.ai_credit_transactions (actor_user_id);
