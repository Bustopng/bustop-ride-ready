CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

ALTER TABLE public.countries ADD COLUMN timezone text NOT NULL DEFAULT 'UTC';
UPDATE public.countries SET timezone = 'Africa/Lagos' WHERE iso_code = 'NG';

CREATE TYPE public.booking_status AS ENUM (
  'requested', 'quoted', 'confirmed', 'in_progress', 'collected', 'processing', 'out_for_delivery',
  'awaiting_confirmation', 'completed', 'declined', 'cancelled'
);
CREATE TYPE public.booking_location_mode AS ENUM ('at_provider', 'at_customer', 'pickup_delivery');

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.profiles(id),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id),
  service_id uuid REFERENCES public.provider_services(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES public.business_locations(id) ON DELETE SET NULL,
  booking_type public.booking_type NOT NULL,
  location_mode public.booking_location_mode NOT NULL,
  status public.booking_status NOT NULL DEFAULT 'requested',
  scheduled_start timestamptz NOT NULL,
  scheduled_end timestamptz NOT NULL,
  timezone text NOT NULL,
  -- snapshot of what was booked
  service_name text NOT NULL,
  pricing_model public.pricing_model NOT NULL,
  unit_price_minor bigint,
  duration_minutes integer,
  currency_code text NOT NULL,
  service_amount_minor bigint CHECK (service_amount_minor IS NULL OR service_amount_minor >= 0),
  travel_fee_minor bigint NOT NULL DEFAULT 0 CHECK (travel_fee_minor >= 0),
  total_minor bigint CHECK (total_minor IS NULL OR total_minor >= 0),
  -- customer details
  customer_name text NOT NULL,
  contact_phone text NOT NULL CHECK (contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  city_id uuid REFERENCES public.cities(id),
  neighborhood text CHECK (neighborhood IS NULL OR char_length(neighborhood) <= 120),
  address_line text CHECK (address_line IS NULL OR char_length(address_line) <= 200),
  delivery_city_id uuid REFERENCES public.cities(id),
  delivery_neighborhood text CHECK (delivery_neighborhood IS NULL OR char_length(delivery_neighborhood) <= 120),
  delivery_address_line text CHECK (delivery_address_line IS NULL OR char_length(delivery_address_line) <= 200),
  customer_note text CHECK (customer_note IS NULL OR char_length(customer_note) <= 500),
  provider_note text CHECK (provider_note IS NULL OR char_length(provider_note) <= 500),
  cancelled_by public.app_role,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (scheduled_end > scheduled_start),
  -- One provider cannot hold two appointments at overlapping times.
  CONSTRAINT bookings_no_double_booking EXCLUDE USING gist (
    provider_id WITH =, tstzrange(scheduled_start, scheduled_end) WITH &&
  ) WHERE (booking_type = 'scheduled' AND status IN ('requested', 'quoted', 'confirmed', 'in_progress'))
);
CREATE INDEX bookings_customer_idx ON public.bookings (customer_id, created_at DESC);
CREATE INDEX bookings_provider_idx ON public.bookings (provider_id, scheduled_start);
CREATE INDEX bookings_service_id_idx ON public.bookings (service_id);
CREATE INDEX bookings_branch_id_idx ON public.bookings (branch_id);
CREATE INDEX bookings_city_id_idx ON public.bookings (city_id);
CREATE INDEX bookings_delivery_city_id_idx ON public.bookings (delivery_city_id);
CREATE TRIGGER bookings_set_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers, their provider and admins view bookings" ON public.bookings FOR SELECT TO authenticated
  USING (customer_id = (select auth.uid())
    OR provider_id IN (SELECT p.id FROM public.provider_profiles p WHERE p.owner_user_id = (select auth.uid()))
    OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.booking_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  status public.booking_status NOT NULL,
  actor_id uuid,
  actor_role public.app_role NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX booking_events_booking_idx ON public.booking_events (booking_id, created_at);
GRANT SELECT ON public.booking_events TO authenticated;
GRANT ALL ON public.booking_events TO service_role;
ALTER TABLE public.booking_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Booking participants view its history" ON public.booking_events FOR SELECT TO authenticated
  USING (booking_id IN (SELECT b.id FROM public.bookings b));

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX notifications_booking_id_idx ON public.notifications (booking_id);
GRANT SELECT, UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People see their own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "People mark their own notifications read" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- ===== Internal helper: record a step and tell the other person. Not callable by clients. =====
CREATE FUNCTION public.booking_record(p_booking_id uuid, p_status public.booking_status, p_actor_role public.app_role,
  p_note text, p_notify uuid, p_title text, p_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO booking_events (booking_id, status, actor_id, actor_role, note)
  VALUES (p_booking_id, p_status, auth.uid(), p_actor_role, p_note);
  IF p_notify IS NOT NULL THEN
    INSERT INTO notifications (user_id, booking_id, title, body) VALUES (p_notify, p_booking_id, p_title, p_body);
  END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.booking_record(uuid, public.booking_status, public.app_role, text, uuid, text, text) FROM public, anon, authenticated;

-- ===== Available times for a service on a date (provider's local date) =====
CREATE FUNCTION public.get_available_slots(p_service_id uuid, p_date date) RETURNS TABLE (slot_start timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
  WITH svc AS (
    SELECT s.provider_id, s.booking_type, co.timezone AS tz,
      CASE WHEN s.booking_type = 'scheduled' THEN coalesce(s.duration_minutes, 60) ELSE 60 END AS dur,
      CASE WHEN s.booking_type = 'scheduled' THEN 30 ELSE 60 END AS step
    FROM provider_services s
    JOIN provider_profiles p ON p.id = s.provider_id
    JOIN countries co ON co.id = p.country_id
    WHERE s.id = p_service_id AND s.is_active AND p.is_active AND s.booking_type <> 'instant'
  ),
  cand AS (
    SELECT (g AT TIME ZONE svc.tz) AS st, svc.dur, svc.provider_id, svc.booking_type
    FROM svc
    JOIN provider_availability a ON a.provider_id = svc.provider_id AND a.weekday = extract(dow FROM p_date)::int
    CROSS JOIN LATERAL generate_series(
      p_date + a.start_time, p_date + a.end_time - make_interval(mins => svc.dur), make_interval(mins => svc.step)
    ) AS g
  )
  SELECT c.st FROM cand c
  WHERE c.st > now() AND c.st < now() + interval '90 days'
    AND (c.booking_type <> 'scheduled' OR NOT EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.provider_id = c.provider_id AND b.booking_type = 'scheduled'
        AND b.status IN ('requested', 'quoted', 'confirmed', 'in_progress')
        AND tstzrange(b.scheduled_start, b.scheduled_end) && tstzrange(c.st, c.st + make_interval(mins => c.dur))
    ))
  ORDER BY c.st;
$$;
REVOKE EXECUTE ON FUNCTION public.get_available_slots(uuid, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_available_slots(uuid, date) TO authenticated, service_role;

-- ===== Create a booking request =====
CREATE FUNCTION public.create_booking(
  p_service_id uuid, p_location_mode public.booking_location_mode, p_scheduled_start timestamptz, p_contact_phone text,
  p_city_slug text DEFAULT NULL, p_neighborhood text DEFAULT NULL, p_address_line text DEFAULT NULL,
  p_delivery_city_slug text DEFAULT NULL, p_delivery_neighborhood text DEFAULT NULL, p_delivery_address_line text DEFAULT NULL,
  p_note text DEFAULT NULL, p_branch_id uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_uid uuid := auth.uid();
  s provider_services%ROWTYPE;
  p provider_profiles%ROWTYPE;
  v_tz text;
  v_name text;
  v_city uuid;
  v_dcity uuid;
  v_start timestamptz;
  v_dur integer;
  v_amount bigint;
  v_travel bigint := 0;
  v_has_areas boolean;
  v_area_fee bigint;
  v_area_found boolean := false;
  v_branch uuid;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO s FROM provider_services WHERE id = p_service_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'SERVICE_UNAVAILABLE'; END IF;
  SELECT * INTO p FROM provider_profiles WHERE id = s.provider_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'SERVICE_UNAVAILABLE'; END IF;
  IF p.owner_user_id = v_uid THEN RAISE EXCEPTION 'OWN_SERVICE'; END IF;
  SELECT timezone INTO v_tz FROM countries WHERE id = p.country_id;
  SELECT nullif(btrim(full_name), '') INTO v_name FROM profiles WHERE id = v_uid;
  IF p_contact_phone IS NULL OR p_contact_phone !~ '^\+[1-9][0-9]{7,14}$' THEN RAISE EXCEPTION 'INVALID_PHONE'; END IF;

  -- Where it happens must be something this service offers.
  IF NOT (CASE p_location_mode
      WHEN 'at_provider' THEN s.service_location_type IN ('at_provider', 'both')
      WHEN 'at_customer' THEN s.service_location_type IN ('at_customer', 'both')
      WHEN 'pickup_delivery' THEN s.service_location_type = 'pickup_delivery' END) THEN
    RAISE EXCEPTION 'MODE_NOT_OFFERED';
  END IF;

  IF p_location_mode = 'at_provider' THEN
    IF p_branch_id IS NOT NULL THEN
      SELECT id INTO v_branch FROM business_locations WHERE id = p_branch_id AND provider_id = p.id AND is_active;
      IF v_branch IS NULL THEN RAISE EXCEPTION 'BRANCH_UNAVAILABLE'; END IF;
    ELSE
      SELECT id INTO v_branch FROM business_locations WHERE provider_id = p.id AND is_active ORDER BY is_primary DESC, created_at LIMIT 1;
    END IF;
  ELSE
    -- The provider travels: an address inside their coverage is required.
    SELECT id INTO v_city FROM cities WHERE slug = p_city_slug AND is_active;
    IF v_city IS NULL OR nullif(btrim(coalesce(p_address_line, '')), '') IS NULL THEN RAISE EXCEPTION 'ADDRESS_REQUIRED'; END IF;
    SELECT EXISTS (SELECT 1 FROM service_areas WHERE provider_id = p.id) INTO v_has_areas;
    IF v_has_areas THEN
      SELECT true, sa.travel_fee_minor INTO v_area_found, v_area_fee FROM service_areas sa
      WHERE sa.provider_id = p.id AND sa.city_id = v_city
      ORDER BY (sa.neighborhood IS NOT NULL AND lower(sa.neighborhood) = lower(btrim(coalesce(p_neighborhood, '')))) DESC,
               (sa.neighborhood IS NULL) DESC
      LIMIT 1;
      IF NOT coalesce(v_area_found, false) THEN RAISE EXCEPTION 'OUTSIDE_COVERAGE'; END IF;
    ELSIF v_city <> p.city_id THEN
      RAISE EXCEPTION 'OUTSIDE_COVERAGE';
    END IF;
    v_travel := coalesce(v_area_fee, p.travel_fee_minor, 0);
    IF p_location_mode = 'pickup_delivery' THEN
      SELECT id INTO v_dcity FROM cities WHERE slug = coalesce(p_delivery_city_slug, p_city_slug) AND is_active;
      IF v_dcity IS NULL THEN RAISE EXCEPTION 'ADDRESS_REQUIRED'; END IF;
      IF v_has_areas AND NOT EXISTS (SELECT 1 FROM service_areas WHERE provider_id = p.id AND city_id = v_dcity)
         OR (NOT v_has_areas AND v_dcity <> p.city_id) THEN
        RAISE EXCEPTION 'OUTSIDE_COVERAGE';
      END IF;
    END IF;
  END IF;

  -- When it happens.
  IF s.booking_type = 'instant' THEN
    v_start := now();
    v_dur := coalesce(s.duration_minutes, 60);
  ELSE
    IF p_scheduled_start IS NULL OR NOT EXISTS (
      SELECT 1 FROM get_available_slots(p_service_id, (p_scheduled_start AT TIME ZONE v_tz)::date) g WHERE g.slot_start = p_scheduled_start
    ) THEN RAISE EXCEPTION 'SLOT_UNAVAILABLE'; END IF;
    v_start := p_scheduled_start;
    v_dur := CASE WHEN s.booking_type = 'scheduled' THEN coalesce(s.duration_minutes, 60) ELSE 60 END;
  END IF;

  -- What it costs, when that is already known.
  v_amount := CASE
    WHEN s.pricing_model = 'fixed' THEN s.price_minor
    WHEN s.pricing_model = 'hourly' AND s.duration_minutes IS NOT NULL THEN round(s.price_minor * s.duration_minutes / 60.0)::bigint
    ELSE NULL END;
  IF v_amount IS NOT NULL AND p.min_booking_minor IS NOT NULL AND v_amount < p.min_booking_minor THEN
    RAISE EXCEPTION 'BELOW_MINIMUM';
  END IF;

  BEGIN
    INSERT INTO bookings (reference, customer_id, provider_id, service_id, branch_id, booking_type, location_mode,
      scheduled_start, scheduled_end, timezone, service_name, pricing_model, unit_price_minor, duration_minutes, currency_code,
      service_amount_minor, travel_fee_minor, total_minor, customer_name, contact_phone, city_id, neighborhood, address_line,
      delivery_city_id, delivery_neighborhood, delivery_address_line, customer_note)
    VALUES ('BS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), v_uid, p.id, s.id, v_branch, s.booking_type, p_location_mode,
      v_start, v_start + make_interval(mins => v_dur), v_tz, s.name, s.pricing_model, s.price_minor, s.duration_minutes, s.currency_code,
      v_amount, v_travel, v_amount + v_travel, coalesce(v_name, 'BUSTOP customer'), p_contact_phone, v_city,
      nullif(btrim(coalesce(p_neighborhood, '')), ''), nullif(btrim(coalesce(p_address_line, '')), ''),
      v_dcity,
      CASE WHEN p_location_mode = 'pickup_delivery' THEN nullif(btrim(coalesce(p_delivery_neighborhood, p_neighborhood, '')), '') END,
      CASE WHEN p_location_mode = 'pickup_delivery' THEN nullif(btrim(coalesce(p_delivery_address_line, p_address_line, '')), '') END,
      nullif(btrim(coalesce(p_note, '')), ''))
    RETURNING id INTO v_id;
  EXCEPTION WHEN exclusion_violation THEN
    RAISE EXCEPTION 'SLOT_UNAVAILABLE';
  END;

  PERFORM booking_record(v_id, 'requested', 'customer', NULL, p.owner_user_id,
    'New booking request', coalesce(v_name, 'A customer') || ' requested ' || s.name || '.');
  RETURN v_id;
END; $$;

-- ===== Provider: accept (optionally with a price) or decline =====
CREATE FUNCTION public.provider_respond_booking(p_booking_id uuid, p_accept boolean, p_price_minor bigint DEFAULT NULL, p_note text DEFAULT NULL)
RETURNS public.booking_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings%ROWTYPE; v_name text; v_next booking_status; v_note text := nullif(btrim(coalesce(p_note, '')), '');
BEGIN
  SELECT * INTO b FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  SELECT display_name INTO v_name FROM provider_profiles WHERE id = b.provider_id AND owner_user_id = auth.uid();
  IF v_name IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF b.status <> 'requested' THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  IF char_length(coalesce(v_note, '')) > 500 THEN RAISE EXCEPTION 'NOTE_TOO_LONG'; END IF;
  IF NOT p_accept THEN
    UPDATE bookings SET status = 'declined', provider_note = v_note WHERE id = b.id;
    PERFORM booking_record(b.id, 'declined', 'provider', v_note, b.customer_id, 'Booking declined',
      v_name || ' could not take your ' || b.service_name || ' request.');
    RETURN 'declined';
  END IF;
  IF b.service_amount_minor IS NULL THEN
    IF p_price_minor IS NULL OR p_price_minor <= 0 OR (b.pricing_model = 'starting_from' AND p_price_minor < b.unit_price_minor) THEN
      RAISE EXCEPTION 'PRICE_REQUIRED';
    END IF;
    UPDATE bookings SET status = 'quoted', service_amount_minor = p_price_minor, total_minor = p_price_minor + travel_fee_minor, provider_note = v_note
    WHERE id = b.id;
    PERFORM booking_record(b.id, 'quoted', 'provider', v_note, b.customer_id, 'Price received',
      v_name || ' sent a price for ' || b.service_name || '. Accept it to confirm your booking.');
    RETURN 'quoted';
  END IF;
  UPDATE bookings SET status = 'confirmed', provider_note = v_note WHERE id = b.id;
  PERFORM booking_record(b.id, 'confirmed', 'provider', v_note, b.customer_id, 'Booking confirmed',
    v_name || ' accepted your ' || b.service_name || ' booking.');
  RETURN 'confirmed';
END; $$;

-- ===== Customer: accept the provider's price =====
CREATE FUNCTION public.customer_accept_quote(p_booking_id uuid) RETURNS public.booking_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings%ROWTYPE; v_owner uuid;
BEGIN
  SELECT * INTO b FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND OR b.customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF b.status <> 'quoted' THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  SELECT owner_user_id INTO v_owner FROM provider_profiles WHERE id = b.provider_id;
  UPDATE bookings SET status = 'confirmed' WHERE id = b.id;
  PERFORM booking_record(b.id, 'confirmed', 'customer', NULL, v_owner, 'Price accepted',
    b.customer_name || ' accepted your price for ' || b.service_name || '. The booking is confirmed.');
  RETURN 'confirmed';
END; $$;

-- ===== Provider: move a confirmed booking to its next step =====
CREATE FUNCTION public.provider_advance_booking(p_booking_id uuid) RETURNS public.booking_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings%ROWTYPE; v_name text; v_next booking_status; v_title text; v_body text;
BEGIN
  SELECT * INTO b FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  SELECT display_name INTO v_name FROM provider_profiles WHERE id = b.provider_id AND owner_user_id = auth.uid();
  IF v_name IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF b.location_mode = 'pickup_delivery' THEN
    v_next := CASE b.status WHEN 'confirmed' THEN 'collected' WHEN 'collected' THEN 'processing'
      WHEN 'processing' THEN 'out_for_delivery' WHEN 'out_for_delivery' THEN 'awaiting_confirmation' END;
  ELSE
    v_next := CASE b.status WHEN 'confirmed' THEN 'in_progress' WHEN 'in_progress' THEN 'awaiting_confirmation' END;
  END IF;
  IF v_next IS NULL THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  v_title := CASE v_next WHEN 'in_progress' THEN 'Service started' WHEN 'collected' THEN 'Items collected'
    WHEN 'processing' THEN 'Items being processed' WHEN 'out_for_delivery' THEN 'Out for delivery'
    ELSE 'Please confirm completion' END;
  v_body := CASE v_next
    WHEN 'in_progress' THEN v_name || ' started your ' || b.service_name || '.'
    WHEN 'collected' THEN v_name || ' collected your items.'
    WHEN 'processing' THEN v_name || ' is working on your items.'
    WHEN 'out_for_delivery' THEN v_name || ' is on the way with your items.'
    WHEN 'awaiting_confirmation' THEN v_name || ' marked ' || b.service_name || ' as done. Confirm to complete the booking.' END;
  UPDATE bookings SET status = v_next WHERE id = b.id;
  PERFORM booking_record(b.id, v_next, 'provider', NULL, b.customer_id, v_title, v_body);
  RETURN v_next;
END; $$;

-- ===== Customer: confirm the service was completed =====
CREATE FUNCTION public.customer_confirm_completion(p_booking_id uuid) RETURNS public.booking_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings%ROWTYPE; v_owner uuid;
BEGIN
  SELECT * INTO b FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND OR b.customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF b.status <> 'awaiting_confirmation' THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  UPDATE bookings SET status = 'completed' WHERE id = b.id;
  UPDATE provider_profiles SET completed_bookings = completed_bookings + 1 WHERE id = b.provider_id
  RETURNING owner_user_id INTO v_owner;
  PERFORM booking_record(b.id, 'completed', 'customer', NULL, v_owner, 'Booking completed',
    b.customer_name || ' confirmed ' || b.service_name || ' is complete.');
  RETURN 'completed';
END; $$;

-- ===== Either side: cancel before the service starts =====
CREATE FUNCTION public.cancel_booking(p_booking_id uuid, p_reason text DEFAULT NULL) RETURNS public.booking_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings%ROWTYPE; v_owner uuid; v_name text; v_role app_role; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  SELECT * INTO b FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  SELECT owner_user_id, display_name INTO v_owner, v_name FROM provider_profiles WHERE id = b.provider_id;
  IF char_length(coalesce(v_reason, '')) > 500 THEN RAISE EXCEPTION 'NOTE_TOO_LONG'; END IF;
  IF b.customer_id = auth.uid() THEN
    v_role := 'customer';
    IF b.status NOT IN ('requested', 'quoted', 'confirmed') THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  ELSIF v_owner = auth.uid() THEN
    v_role := 'provider';
    IF b.status NOT IN ('quoted', 'confirmed') THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  ELSE
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  UPDATE bookings SET status = 'cancelled', cancelled_by = v_role WHERE id = b.id;
  PERFORM booking_record(b.id, 'cancelled', v_role, v_reason,
    CASE WHEN v_role = 'customer' THEN v_owner ELSE b.customer_id END, 'Booking cancelled',
    CASE WHEN v_role = 'customer' THEN b.customer_name ELSE v_name END || ' cancelled the ' || b.service_name || ' booking.');
  RETURN 'cancelled';
END; $$;

REVOKE EXECUTE ON FUNCTION public.create_booking(uuid, public.booking_location_mode, timestamptz, text, text, text, text, text, text, text, text, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.provider_respond_booking(uuid, boolean, bigint, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.customer_accept_quote(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.provider_advance_booking(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.customer_confirm_completion(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_booking(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_booking(uuid, public.booking_location_mode, timestamptz, text, text, text, text, text, text, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.provider_respond_booking(uuid, boolean, bigint, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.customer_accept_quote(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.provider_advance_booking(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.customer_confirm_completion(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_booking(uuid, text) TO authenticated;