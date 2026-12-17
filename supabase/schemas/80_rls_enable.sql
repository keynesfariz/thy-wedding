-- Default-deny Row Level Security enabled on all 22 tables in public.
-- Full RLS policy matrix and storage.objects policies are authored in Ticket #30.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_collaborators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occasions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occasion_meal_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_occasion_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rsvp_meal_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_histories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_design_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_credit_transactions ENABLE ROW LEVEL SECURITY;
