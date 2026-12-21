CREATE TYPE public.app_role AS ENUM ('customer','provider','admin');

-- ===== Roles =====
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "People see their own roles, admins see all" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

-- ===== Profiles =====
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 120),
  phone text CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  avatar_url text,
  country_id uuid REFERENCES public.countries(id),
  city_id uuid REFERENCES public.cities(id),
  neighborhood text CHECK (neighborhood IS NULL OR char_length(neighborhood) <= 120),
  preferred_language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX profiles_city_id_idx ON public.profiles (city_id);
CREATE INDEX profiles_country_id_idx ON public.profiles (country_id);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_url, country_id, city_id, neighborhood, preferred_language) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People see their own profile, admins see all" ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "People edit their own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.profiles_before_update() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN NEW.phone_verified_at = NULL; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_before_update BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_before_update();

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    left(coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''), 120),
    NEW.raw_user_meta_data ->> 'avatar_url'
  ) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'customer') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===== Provider ownership =====
CREATE UNIQUE INDEX provider_profiles_one_per_owner ON public.provider_profiles (owner_user_id) WHERE owner_user_id IS NOT NULL;

DROP POLICY "Anyone can view active providers" ON public.provider_profiles;
CREATE POLICY "Visitors view active providers" ON public.provider_profiles FOR SELECT TO anon USING (is_active);
CREATE POLICY "Members view active providers and their own" ON public.provider_profiles FOR SELECT TO authenticated
  USING (is_active OR owner_user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
GRANT UPDATE (display_name, tagline, bio, logo_url, cover_url, gallery, primary_category_id, city_id, neighborhood, address_line,
  service_location_type, travel_fee_minor, min_booking_minor, accepts_instant) ON public.provider_profiles TO authenticated;
CREATE POLICY "Owners edit their provider profile" ON public.provider_profiles FOR UPDATE TO authenticated
  USING (owner_user_id = (select auth.uid())) WITH CHECK (owner_user_id = (select auth.uid()));

-- ===== Businesses =====
CREATE TABLE public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL UNIQUE REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  legal_name text NOT NULL CHECK (char_length(legal_name) BETWEEN 2 AND 160),
  registration_number text CHECK (registration_number IS NULL OR char_length(registration_number) <= 40),
  business_email text CHECK (business_email IS NULL OR char_length(business_email) <= 255),
  business_phone text CHECK (business_phone IS NULL OR business_phone ~ '^\+[1-9][0-9]{7,14}$'),
  website text CHECK (website IS NULL OR char_length(website) <= 255),
  team_size text CHECK (team_size IS NULL OR team_size IN ('1','2-5','6-20','21+')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, provider_id)
);
CREATE TRIGGER businesses_updated_at BEFORE UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
GRANT SELECT ON public.businesses TO authenticated;
GRANT UPDATE (legal_name, registration_number, business_email, business_phone, website, team_size) ON public.businesses TO authenticated;
GRANT ALL ON public.businesses TO service_role;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins view the business" ON public.businesses FOR SELECT TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid()))
    OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owners edit the business" ON public.businesses FOR UPDATE TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())))
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));

-- ===== Business branches =====
CREATE TABLE public.business_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  country_id uuid NOT NULL REFERENCES public.countries(id),
  city_id uuid NOT NULL REFERENCES public.cities(id),
  neighborhood text CHECK (neighborhood IS NULL OR char_length(neighborhood) <= 120),
  address_line text CHECK (address_line IS NULL OR char_length(address_line) <= 200),
  phone text CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{7,14}$'),
  latitude numeric(9,6),
  longitude numeric(9,6),
  is_primary boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (business_id, provider_id) REFERENCES public.businesses(id, provider_id) ON DELETE CASCADE
);
CREATE INDEX business_locations_business_id_idx ON public.business_locations (business_id, provider_id);
CREATE INDEX business_locations_provider_id_idx ON public.business_locations (provider_id);
CREATE INDEX business_locations_city_id_idx ON public.business_locations (city_id);
CREATE INDEX business_locations_country_id_idx ON public.business_locations (country_id);
CREATE UNIQUE INDEX business_locations_one_primary ON public.business_locations (business_id) WHERE is_primary;
CREATE TRIGGER business_locations_updated_at BEFORE UPDATE ON public.business_locations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
GRANT SELECT ON public.business_locations TO anon, authenticated;
GRANT INSERT (business_id, provider_id, name, country_id, city_id, neighborhood, address_line, phone), DELETE ON public.business_locations TO authenticated;
GRANT UPDATE (name, city_id, neighborhood, address_line, phone, is_active) ON public.business_locations TO authenticated;
GRANT ALL ON public.business_locations TO service_role;
ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors view active branches" ON public.business_locations FOR SELECT TO anon USING (is_active);
CREATE POLICY "Members view active branches and their own" ON public.business_locations FOR SELECT TO authenticated
  USING (is_active
    OR provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid()))
    OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owners add branches" ON public.business_locations FOR INSERT TO authenticated
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners edit branches" ON public.business_locations FOR UPDATE TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())))
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners remove extra branches" ON public.business_locations FOR DELETE TO authenticated
  USING (NOT is_primary AND provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));

-- ===== Onboarding: one atomic, server-side step =====
CREATE OR REPLACE FUNCTION public.create_provider_account(
  p_provider_type public.provider_type,
  p_display_name text,
  p_category_slug text,
  p_city_slug text,
  p_service_location_type public.service_location_type,
  p_neighborhood text DEFAULT NULL,
  p_tagline text DEFAULT NULL,
  p_bio text DEFAULT NULL,
  p_legal_name text DEFAULT NULL,
  p_registration_number text DEFAULT NULL,
  p_business_phone text DEFAULT NULL,
  p_address_line text DEFAULT NULL,
  p_team_size text DEFAULT NULL
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_city public.cities%ROWTYPE;
  v_currency text;
  v_category_id uuid;
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_provider_id uuid;
  v_business_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF EXISTS (SELECT 1 FROM provider_profiles WHERE owner_user_id = v_uid) THEN RAISE EXCEPTION 'ALREADY_PROVIDER'; END IF;
  IF char_length(v_name) < 2 OR char_length(v_name) > 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF char_length(coalesce(p_tagline, '')) > 140 OR char_length(coalesce(p_bio, '')) > 1500
     OR char_length(coalesce(p_neighborhood, '')) > 120 THEN RAISE EXCEPTION 'TEXT_TOO_LONG'; END IF;

  SELECT * INTO v_city FROM cities WHERE slug = p_city_slug AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_CITY'; END IF;
  SELECT currency_code INTO v_currency FROM countries WHERE id = v_city.country_id;
  SELECT id INTO v_category_id FROM service_categories WHERE slug = p_category_slug AND is_active AND parent_id IS NULL;
  IF v_category_id IS NULL THEN RAISE EXCEPTION 'INVALID_CATEGORY'; END IF;

  v_base := btrim(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), '-');
  IF v_base = '' THEN v_base := 'provider'; END IF;
  v_base := left(v_base, 60);
  v_slug := v_base;
  WHILE EXISTS (SELECT 1 FROM provider_profiles WHERE slug = v_slug) LOOP
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  END LOOP;

  INSERT INTO provider_profiles (owner_user_id, provider_type, display_name, slug, tagline, bio, primary_category_id,
    country_id, city_id, neighborhood, address_line, service_location_type, currency_code)
  VALUES (v_uid, p_provider_type, v_name, v_slug, NULLIF(btrim(coalesce(p_tagline, '')), ''), NULLIF(btrim(coalesce(p_bio, '')), ''),
    v_category_id, v_city.country_id, v_city.id, NULLIF(btrim(coalesce(p_neighborhood, '')), ''),
    NULLIF(btrim(coalesce(p_address_line, '')), ''), p_service_location_type, v_currency)
  RETURNING id INTO v_provider_id;

  IF p_provider_type = 'business' THEN
    INSERT INTO businesses (provider_id, legal_name, registration_number, business_phone, team_size)
    VALUES (v_provider_id, coalesce(NULLIF(btrim(coalesce(p_legal_name, '')), ''), v_name),
      NULLIF(btrim(coalesce(p_registration_number, '')), ''), NULLIF(btrim(coalesce(p_business_phone, '')), ''), p_team_size)
    RETURNING id INTO v_business_id;
    INSERT INTO business_locations (business_id, provider_id, name, country_id, city_id, neighborhood, address_line, phone, is_primary)
    VALUES (v_business_id, v_provider_id, 'Main branch', v_city.country_id, v_city.id,
      NULLIF(btrim(coalesce(p_neighborhood, '')), ''), NULLIF(btrim(coalesce(p_address_line, '')), ''),
      NULLIF(btrim(coalesce(p_business_phone, '')), ''), true);
  END IF;

  INSERT INTO user_roles (user_id, role) VALUES (v_uid, 'provider') ON CONFLICT DO NOTHING;
  RETURN v_slug;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'ALREADY_PROVIDER';
END; $$;
REVOKE EXECUTE ON FUNCTION public.create_provider_account(public.provider_type, text, text, text, public.service_location_type, text, text, text, text, text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_provider_account(public.provider_type, text, text, text, public.service_location_type, text, text, text, text, text, text, text, text) TO authenticated, service_role;