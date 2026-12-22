-- A composite key made of both links caused the data API to see two paths from a provider to its categories,
-- which made existing "main category" lookups ambiguous. A separate id keeps the main-category lookup unambiguous.
ALTER TABLE public.provider_categories DROP CONSTRAINT provider_categories_pkey;
ALTER TABLE public.provider_categories ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.provider_categories ADD CONSTRAINT provider_categories_pkey PRIMARY KEY (id);
ALTER TABLE public.provider_categories ADD CONSTRAINT provider_categories_provider_category_key UNIQUE (provider_id, category_id);
NOTIFY pgrst, 'reload schema';