-- ===== Provider-managed services =====
ALTER TABLE public.provider_services
  ADD CONSTRAINT provider_services_name_len CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  ADD CONSTRAINT provider_services_description_len CHECK (description IS NULL OR char_length(description) <= 500),
  ADD CONSTRAINT provider_services_duration_max CHECK (duration_minutes IS NULL OR duration_minutes <= 1440);

DROP POLICY "Anyone can view active services" ON public.provider_services;
CREATE POLICY "Visitors view active services" ON public.provider_services FOR SELECT TO anon USING (is_active);
CREATE POLICY "Members view active services and their own" ON public.provider_services FOR SELECT TO authenticated
  USING (is_active
    OR provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid()))
    OR (select public.has_role((select auth.uid()), 'admin')));
GRANT INSERT (provider_id, category_id, name, description, pricing_model, price_minor, duration_minutes, service_location_type, booking_type, sort_order, is_active)
  ON public.provider_services TO authenticated;
GRANT UPDATE (category_id, name, description, pricing_model, price_minor, duration_minutes, service_location_type, booking_type, sort_order, is_active)
  ON public.provider_services TO authenticated;
GRANT DELETE ON public.provider_services TO authenticated;
CREATE POLICY "Owners add services" ON public.provider_services FOR INSERT TO authenticated
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners edit services" ON public.provider_services FOR UPDATE TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())))
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners delete services" ON public.provider_services FOR DELETE TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));

-- A service is always priced in its provider's currency.
CREATE OR REPLACE FUNCTION public.provider_services_set_currency() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  SELECT p.currency_code INTO NEW.currency_code FROM public.provider_profiles p WHERE p.id = NEW.provider_id;
  RETURN NEW;
END; $$;
CREATE TRIGGER provider_services_set_currency BEFORE INSERT ON public.provider_services
  FOR EACH ROW EXECUTE FUNCTION public.provider_services_set_currency();

-- ===== Working hours =====
CREATE TABLE public.provider_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = Sunday
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  UNIQUE (provider_id, weekday, start_time)
);
GRANT SELECT ON public.provider_availability TO anon, authenticated;
GRANT INSERT (provider_id, weekday, start_time, end_time), DELETE ON public.provider_availability TO authenticated;
GRANT ALL ON public.provider_availability TO service_role;
ALTER TABLE public.provider_availability ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view working hours" ON public.provider_availability FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owners add working hours" ON public.provider_availability FOR INSERT TO authenticated
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners remove working hours" ON public.provider_availability FOR DELETE TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));

CREATE OR REPLACE FUNCTION public.set_provider_availability(p_slots jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_pid uuid;
  v_count integer;
BEGIN
  SELECT id INTO v_pid FROM provider_profiles WHERE owner_user_id = auth.uid();
  IF v_pid IS NULL THEN RAISE EXCEPTION 'NOT_A_PROVIDER'; END IF;
  IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' OR jsonb_array_length(p_slots) > 28 THEN RAISE EXCEPTION 'INVALID_SLOTS'; END IF;
  DELETE FROM provider_availability WHERE provider_id = v_pid;
  INSERT INTO provider_availability (provider_id, weekday, start_time, end_time)
  SELECT v_pid, x.weekday, x.start_time, x.end_time
  FROM jsonb_to_recordset(p_slots) AS x(weekday smallint, start_time time, end_time time);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF EXISTS (
    SELECT 1 FROM provider_availability a
    JOIN provider_availability b ON b.provider_id = a.provider_id AND b.weekday = a.weekday AND b.id <> a.id
      AND a.start_time < b.end_time AND b.start_time < a.end_time
    WHERE a.provider_id = v_pid
  ) THEN RAISE EXCEPTION 'OVERLAPPING_SLOTS'; END IF;
  RETURN v_count;
END; $$;
REVOKE EXECUTE ON FUNCTION public.set_provider_availability(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_provider_availability(jsonb) TO authenticated, service_role;

-- ===== Service areas =====
CREATE TABLE public.service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  city_id uuid NOT NULL REFERENCES public.cities(id),
  neighborhood text CHECK (neighborhood IS NULL OR char_length(btrim(neighborhood)) BETWEEN 1 AND 120),
  travel_fee_minor bigint CHECK (travel_fee_minor IS NULL OR travel_fee_minor >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX service_areas_unique_area ON public.service_areas (provider_id, city_id, lower(coalesce(neighborhood, '')));
CREATE INDEX service_areas_city_id_idx ON public.service_areas (city_id);
GRANT SELECT ON public.service_areas TO anon, authenticated;
GRANT INSERT (provider_id, city_id, neighborhood, travel_fee_minor), DELETE ON public.service_areas TO authenticated;
GRANT ALL ON public.service_areas TO service_role;
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view service areas" ON public.service_areas FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owners add service areas" ON public.service_areas FOR INSERT TO authenticated
  WITH CHECK (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners remove service areas" ON public.service_areas FOR DELETE TO authenticated
  USING (provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid())));

-- ===== Matching module, version 2 =====
DROP FUNCTION public.search_providers(text, text, text, text, text, integer, integer);
CREATE FUNCTION public.search_providers(
  p_query text DEFAULT NULL,
  p_category_slug text DEFAULT NULL,
  p_city_slug text DEFAULT NULL,
  p_location_type text DEFAULT NULL,
  p_sort text DEFAULT 'recommended',
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0,
  p_weekday integer DEFAULT NULL,
  p_max_price_minor bigint DEFAULT NULL,
  p_verified_only boolean DEFAULT false,
  p_instant_only boolean DEFAULT false
) RETURNS TABLE (
  id uuid, slug text, display_name text, provider_type public.provider_type, tagline text,
  cover_url text, logo_url text, neighborhood text, city_name text, city_slug text, region_name text,
  category_name text, category_slug text, category_image_url text,
  service_location_type public.service_location_type, currency_code text,
  is_verified boolean, is_sample boolean, rating_avg numeric, rating_count integer, completed_bookings integer,
  from_price_minor bigint, service_count integer, matched_services text[], accepts_instant boolean, total_count bigint
) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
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
    LEFT JOIN service_categories pc ON pc.id = p.primary_category_id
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
$$;
GRANT EXECUTE ON FUNCTION public.search_providers(text, text, text, text, text, integer, integer, integer, bigint, boolean, boolean) TO anon, authenticated, service_role;

-- ===== Sample hours and areas for sample listings =====
INSERT INTO public.provider_availability (provider_id, weekday, start_time, end_time)
SELECT p.id, d, time '08:00', time '18:00' FROM public.provider_profiles p CROSS JOIN generate_series(1, 6) AS d WHERE p.is_sample;
INSERT INTO public.provider_availability (provider_id, weekday, start_time, end_time)
SELECT p.id, 0, time '10:00', time '16:00' FROM public.provider_profiles p
WHERE p.is_sample AND p.slug IN ('shine-bay-auto-spa', 'calm-house-spa', 'freshfold-laundry');
INSERT INTO public.service_areas (provider_id, city_id)
SELECT p.id, c.id FROM public.provider_profiles p JOIN public.cities c ON c.slug IN ('lagos', 'ibadan', 'abeokuta')
WHERE p.is_sample AND p.slug IN ('lens-and-light-studios', 'swiftmove-logistics');