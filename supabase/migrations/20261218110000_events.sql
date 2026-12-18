ALTER TABLE public.faqs DROP CONSTRAINT faqs_occasion_id_fkey,
  ADD CONSTRAINT faqs_occasion_id_fkey FOREIGN KEY (occasion_id) REFERENCES public.occasions (id);
