-- Every type of service a provider offers (top-level categories). The main one stays on provider_profiles.primary_category_id.
CREATE TABLE public.provider_categories (
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.service_categories(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider_id, category_id)
);
CREATE INDEX provider_categories_category_id_idx ON public.provider_categories (category_id);

GRANT SELECT ON public.provider_categories TO anon, authenticated;
GRANT ALL ON public.provider_categories TO service_role;
ALTER TABLE public.provider_categories ENABLE ROW LEVEL SECURITY;

-- Visible exactly when the provider listing itself is visible to the reader.
CREATE POLICY "Offered categories follow provider visibility" ON public.provider_categories
  FOR SELECT TO anon, authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p));

-- Keeps the offered list in step with the main category and with every service a provider adds.
CREATE FUNCTION public.sync_provider_categories() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_TABLE_NAME = 'provider_profiles' THEN
    INSERT INTO provider_categories (provider_id, category_id)
    SELECT NEW.id, coalesce(c.parent_id, c.id) FROM service_categories c WHERE c.id = NEW.primary_category_id
    ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO provider_categories (provider_id, category_id)
    SELECT NEW.provider_id, coalesce(c.parent_id, c.id) FROM service_categories c WHERE c.id = NEW.category_id
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END; $$;
REVOKE EXECUTE ON FUNCTION public.sync_provider_categories() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER provider_profiles_sync_categories
  AFTER INSERT OR UPDATE OF primary_category_id ON public.provider_profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_provider_categories();
CREATE TRIGGER provider_services_sync_categories
  AFTER INSERT OR UPDATE OF category_id ON public.provider_services
  FOR EACH ROW EXECUTE FUNCTION public.sync_provider_categories();

-- Backfill from what providers already have.
INSERT INTO public.provider_categories (provider_id, category_id)
SELECT p.id, coalesce(c.parent_id, c.id)
FROM public.provider_profiles p JOIN public.service_categories c ON c.id = p.primary_category_id
ON CONFLICT DO NOTHING;
INSERT INTO public.provider_categories (provider_id, category_id)
SELECT DISTINCT s.provider_id, coalesce(c.parent_id, c.id)
FROM public.provider_services s JOIN public.service_categories c ON c.id = s.category_id
ON CONFLICT DO NOTHING;

-- Owners replace their offered list in one step. The first slug becomes the main category.
-- A category that still has active services is kept so bookable services never lose their category.
CREATE FUNCTION public.set_provider_categories(p_slugs text[]) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_provider_id uuid;
  v_ids uuid[];
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT id INTO v_provider_id FROM provider_profiles WHERE owner_user_id = v_uid;
  IF v_provider_id IS NULL THEN RAISE EXCEPTION 'NOT_PROVIDER'; END IF;
  IF coalesce(cardinality(p_slugs), 0) < 1 THEN RAISE EXCEPTION 'CATEGORY_REQUIRED'; END IF;
  IF cardinality(p_slugs) > 8 THEN RAISE EXCEPTION 'TOO_MANY_CATEGORIES'; END IF;

  SELECT array_agg(c.id ORDER BY u.ord) INTO v_ids
  FROM unnest(p_slugs) WITH ORDINALITY AS u(slug, ord)
  JOIN service_categories c ON c.slug = u.slug AND c.is_active AND c.parent_id IS NULL;
  IF coalesce(cardinality(v_ids), 0) <> cardinality(p_slugs)
     OR (SELECT count(DISTINCT x) FROM unnest(v_ids) x) <> cardinality(p_slugs) THEN
    RAISE EXCEPTION 'INVALID_CATEGORY';
  END IF;

  DELETE FROM provider_categories pc
  WHERE pc.provider_id = v_provider_id
    AND pc.category_id <> ALL (v_ids)
    AND NOT EXISTS (
      SELECT 1 FROM provider_services s JOIN service_categories c ON c.id = s.category_id
      WHERE s.provider_id = v_provider_id AND s.is_active AND coalesce(c.parent_id, c.id) = pc.category_id);
  INSERT INTO provider_categories (provider_id, category_id)
  SELECT v_provider_id, x FROM unnest(v_ids) x ON CONFLICT DO NOTHING;
  UPDATE provider_profiles SET primary_category_id = v_ids[1]
  WHERE id = v_provider_id AND primary_category_id IS DISTINCT FROM v_ids[1];

  SELECT count(*) INTO v_count FROM provider_categories WHERE provider_id = v_provider_id;
  RETURN v_count;
END; $$;
REVOKE EXECUTE ON FUNCTION public.set_provider_categories(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_provider_categories(text[]) TO authenticated, service_role;

-- Registration now accepts every category offered. The earlier call shape (one category) keeps working.
DROP FUNCTION public.create_provider_account(provider_type, text, text, text, service_location_type, text, text, text, text, text, text, text, text);
CREATE FUNCTION public.create_provider_account(p_provider_type provider_type, p_display_name text, p_category_slug text, p_city_slug text, p_service_location_type service_location_type, p_neighborhood text DEFAULT NULL::text, p_tagline text DEFAULT NULL::text, p_bio text DEFAULT NULL::text, p_legal_name text DEFAULT NULL::text, p_registration_number text DEFAULT NULL::text, p_business_phone text DEFAULT NULL::text, p_address_line text DEFAULT NULL::text, p_team_size text DEFAULT NULL::text, p_category_slugs text[] DEFAULT NULL::text[])
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_city public.cities%ROWTYPE;
  v_currency text;
  v_category_id uuid;
  v_extra_ids uuid[];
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

  IF coalesce(cardinality(p_category_slugs), 0) > 0 THEN
    IF cardinality(p_category_slugs) > 8 THEN RAISE EXCEPTION 'TOO_MANY_CATEGORIES'; END IF;
    SELECT array_agg(c.id) INTO v_extra_ids
    FROM unnest(p_category_slugs) AS u(slug)
    JOIN service_categories c ON c.slug = u.slug AND c.is_active AND c.parent_id IS NULL;
    IF coalesce(cardinality(v_extra_ids), 0) <> cardinality(p_category_slugs) THEN RAISE EXCEPTION 'INVALID_CATEGORY'; END IF;
  END IF;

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

  -- The main category is added by the sync trigger; add the rest of what they offer.
  IF v_extra_ids IS NOT NULL THEN
    INSERT INTO provider_categories (provider_id, category_id)
    SELECT v_provider_id, x FROM unnest(v_extra_ids) x ON CONFLICT DO NOTHING;
  END IF;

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
END; $function$;
REVOKE EXECUTE ON FUNCTION public.create_provider_account(provider_type, text, text, text, service_location_type, text, text, text, text, text, text, text, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_provider_account(provider_type, text, text, text, service_location_type, text, text, text, text, text, text, text, text, text[]) TO authenticated, service_role;

-- In a category listing, a card shows the category being browsed (not only the provider's main one).
CREATE OR REPLACE FUNCTION public.search_providers(p_query text DEFAULT NULL::text, p_category_slug text DEFAULT NULL::text, p_city_slug text DEFAULT NULL::text, p_location_type text DEFAULT NULL::text, p_sort text DEFAULT 'recommended'::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0, p_weekday integer DEFAULT NULL::integer, p_max_price_minor bigint DEFAULT NULL::bigint, p_verified_only boolean DEFAULT false, p_instant_only boolean DEFAULT false)
 RETURNS TABLE(id uuid, slug text, display_name text, provider_type provider_type, tagline text, cover_url text, logo_url text, neighborhood text, city_name text, city_slug text, region_name text, category_name text, category_slug text, category_image_url text, service_location_type service_location_type, currency_code text, is_verified boolean, is_sample boolean, rating_avg numeric, rating_count integer, completed_bookings integer, from_price_minor bigint, service_count integer, matched_services text[], accepts_instant boolean, total_count bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  WITH q AS (
    SELECT NULLIF(lower(btrim(coalesce(p_query, ''))), '') AS term,
           (SELECT c.id FROM cities c WHERE c.slug = p_city_slug) AS city_id
  ),
  cats AS (
    SELECT c.id FROM service_categories c
    LEFT JOIN service_categories p ON p.id = c.parent_id
    WHERE p_category_slug IS NULL OR c.slug = p_category_slug OR p.slug = p_category_slug
  ),
  -- Provider-level eligibility: active, trust filters, working day, and where they can serve.
  prov AS (
    SELECT p.*,
      (p_city_slug IS NULL
        OR p.city_id = (SELECT city_id FROM q)
        OR EXISTS (SELECT 1 FROM business_locations bl WHERE bl.provider_id = p.id AND bl.is_active AND bl.city_id = (SELECT city_id FROM q))
      ) AS visit_ok,
      (p_city_slug IS NULL
        OR EXISTS (SELECT 1 FROM service_areas sa WHERE sa.provider_id = p.id AND sa.city_id = (SELECT city_id FROM q))
        OR (p.city_id = (SELECT city_id FROM q) AND NOT EXISTS (SELECT 1 FROM service_areas sa WHERE sa.provider_id = p.id))
      ) AS travel_ok
    FROM provider_profiles p
    WHERE p.is_active
      AND (NOT coalesce(p_verified_only, false) OR p.is_verified)
      AND (NOT coalesce(p_instant_only, false) OR p.accepts_instant)
      AND (p_weekday IS NULL OR EXISTS (SELECT 1 FROM provider_availability a WHERE a.provider_id = p.id AND a.weekday = p_weekday))
  ),
  -- Service-level eligibility: category, price, and delivery mode in the customer's city.
  svc AS (
    SELECT s.provider_id, s.name, s.price_minor, s.sort_order,
      (SELECT term FROM q) IS NOT NULL AND (
        position((SELECT term FROM q) in lower(s.name)) > 0
        OR position((SELECT term FROM q) in lower(coalesce(s.description, ''))) > 0
        OR position((SELECT term FROM q) in lower(c.name)) > 0
        OR position((SELECT term FROM q) in lower(coalesce(pc.name, ''))) > 0
      ) AS term_hit
    FROM provider_services s
    JOIN prov ON prov.id = s.provider_id
    JOIN service_categories c ON c.id = s.category_id
    LEFT JOIN service_categories pc ON pc.id = c.parent_id
    WHERE s.is_active
      AND s.category_id IN (SELECT cats.id FROM cats)
      AND (p_max_price_minor IS NULL OR (s.price_minor IS NOT NULL AND s.price_minor <= p_max_price_minor))
      AND CASE
        WHEN p_location_type = 'at_provider' THEN s.service_location_type IN ('at_provider','both') AND prov.visit_ok
        WHEN p_location_type = 'at_customer' THEN s.service_location_type IN ('at_customer','both') AND prov.travel_ok
        WHEN p_location_type = 'pickup_delivery' THEN s.service_location_type = 'pickup_delivery' AND prov.travel_ok
        WHEN p_location_type IS NULL THEN
          (s.service_location_type IN ('at_provider','both') AND prov.visit_ok)
          OR (s.service_location_type IN ('at_customer','both','pickup_delivery') AND prov.travel_ok)
        ELSE false
      END
  ),
  agg AS (
    SELECT provider_id, min(price_minor) AS from_price_minor, count(*)::integer AS service_count,
      bool_or(term_hit) AS any_hit,
      coalesce((array_agg(name ORDER BY sort_order, name) FILTER (WHERE term_hit))[1:3], '{}') AS matched_services
    FROM svc GROUP BY provider_id
  ),
  matched AS (
    SELECT p.id, p.slug, p.display_name, p.provider_type, p.tagline, p.cover_url, p.logo_url, p.neighborhood,
      ci.name AS city_name, ci.slug AS city_slug, r.name AS region_name,
      pc.name AS category_name, pc.slug AS category_slug, pc.image_url AS category_image_url,
      p.service_location_type, p.currency_code, p.is_verified, p.is_sample, p.rating_avg, p.rating_count,
      p.completed_bookings, a.from_price_minor, a.service_count, a.matched_services, p.accepts_instant
    FROM prov p
    JOIN agg a ON a.provider_id = p.id
    JOIN cities ci ON ci.id = p.city_id
    JOIN regions r ON r.id = ci.region_id
    LEFT JOIN service_categories pc ON pc.id = coalesce(
      (SELECT coalesce(c.parent_id, c.id) FROM service_categories c WHERE c.slug = p_category_slug LIMIT 1),
      p.primary_category_id)
    WHERE (SELECT term FROM q) IS NULL OR a.any_hit
        OR position((SELECT term FROM q) in lower(p.display_name)) > 0
        OR position((SELECT term FROM q) in lower(coalesce(p.tagline, ''))) > 0
        OR position((SELECT term FROM q) in lower(coalesce(p.neighborhood, ''))) > 0
  )
  SELECT m.*, count(*) OVER () AS total_count
  FROM matched m
  ORDER BY
    CASE WHEN p_sort = 'price_low' THEN m.from_price_minor END ASC NULLS LAST,
    CASE WHEN p_sort = 'rating' THEN m.rating_avg END DESC NULLS LAST,
    m.is_verified DESC,
    (m.rating_avg * ln(m.rating_count + 1)) DESC,
    m.completed_bookings DESC,
    m.display_name ASC,
    m.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 60)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;
