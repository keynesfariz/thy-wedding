ALTER TABLE public.weddings DROP CONSTRAINT weddings_published_design_version_id_fkey;
ALTER TABLE public.weddings
  ADD CONSTRAINT weddings_published_design_version_id_fkey
  FOREIGN KEY (published_design_version_id)
  REFERENCES public.design_versions (id);
