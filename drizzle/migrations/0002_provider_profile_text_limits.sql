ALTER TABLE public.provider_profiles
  ADD CONSTRAINT provider_profiles_display_name_len CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 80),
  ADD CONSTRAINT provider_profiles_tagline_len CHECK (tagline IS NULL OR char_length(tagline) <= 140),
  ADD CONSTRAINT provider_profiles_bio_len CHECK (bio IS NULL OR char_length(bio) <= 1500),
  ADD CONSTRAINT provider_profiles_neighborhood_len CHECK (neighborhood IS NULL OR char_length(neighborhood) <= 120),
  ADD CONSTRAINT provider_profiles_address_len CHECK (address_line IS NULL OR char_length(address_line) <= 200);