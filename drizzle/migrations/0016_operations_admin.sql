-- ---------- A. Close default table privileges; RLS stays, column limits now really apply ----------
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON
  public.booking_events, public.bookings, public.business_locations, public.businesses, public.cities, public.countries,
  public.notifications, public.profiles, public.provider_availability, public.provider_categories, public.provider_profiles,
  public.provider_services, public.regions, public.service_areas, public.service_categories, public.user_roles
FROM anon, authenticated;

GRANT INSERT (address_line, business_id, city_id, country_id, name, neighborhood, phone, provider_id),
      UPDATE (address_line, city_id, is_active, name, neighborhood, phone), DELETE
  ON public.business_locations TO authenticated;
GRANT UPDATE (business_email, business_phone, legal_name, registration_number, team_size, website) ON public.businesses TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT UPDATE (avatar_url, city_id, country_id, full_name, neighborhood, phone, preferred_language) ON public.profiles TO authenticated;
GRANT INSERT (end_time, provider_id, start_time, weekday), DELETE ON public.provider_availability TO authenticated;
GRANT UPDATE (accepts_instant, address_line, bio, city_id, cover_url, display_name, gallery, logo_url, min_booking_minor,
              neighborhood, primary_category_id, service_location_type, tagline, travel_fee_minor)
  ON public.provider_profiles TO authenticated;
GRANT INSERT (booking_type, category_id, description, duration_minutes, is_active, name, price_minor, pricing_model, provider_id,
              service_location_type, sort_order),
      UPDATE (booking_type, category_id, description, duration_minutes, is_active, name, price_minor, pricing_model,
              service_location_type, sort_order), DELETE
  ON public.provider_services TO authenticated;
GRANT INSERT (city_id, neighborhood, provider_id, travel_fee_minor), DELETE ON public.service_areas TO authenticated;

-- ---------- B. Administrator activity record ----------
CREATE TABLE public.admin_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  admin_name text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id uuid,
  target_label text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_actions_created_idx ON public.admin_actions (created_at DESC, id);
REVOKE ALL ON public.admin_actions FROM anon, authenticated;
GRANT SELECT ON public.admin_actions TO authenticated;
GRANT ALL ON public.admin_actions TO service_role;
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read the activity record" ON public.admin_actions FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.admin_log(p_action text, p_target_type text, p_target_id uuid, p_label text, p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO admin_actions (admin_id, admin_name, action, target_type, target_id, target_label, note)
  VALUES (auth.uid(), coalesce((SELECT full_name FROM profiles WHERE id = auth.uid()), 'Administrator'),
          p_action, p_target_type, p_target_id, p_label, nullif(btrim(coalesce(p_note, '')), ''));
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_log(text, text, uuid, text, text) FROM public, anon, authenticated;

-- ---------- C. Overview ----------
CREATE FUNCTION public.admin_ops_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ad_require_admin();
  RETURN jsonb_build_object(
    'people', (SELECT count(*) FROM profiles),
    'new_people_7d', (SELECT count(*) FROM profiles WHERE created_at > now() - interval '7 days'),
    'businesses', (SELECT count(*) FROM provider_profiles WHERE NOT is_sample),
    'businesses_visible', (SELECT count(*) FROM provider_profiles WHERE NOT is_sample AND is_active),
    'businesses_hidden', (SELECT count(*) FROM provider_profiles WHERE NOT is_sample AND NOT is_active),
    'businesses_unverified', (SELECT count(*) FROM provider_profiles WHERE NOT is_sample AND NOT is_verified),
    'sample_businesses', (SELECT count(*) FROM provider_profiles WHERE is_sample),
    'bookings_open', (SELECT count(*) FROM bookings WHERE status NOT IN ('completed', 'declined', 'cancelled')),
    'bookings_waiting', (SELECT count(*) FROM bookings WHERE status = 'requested'),
    'bookings_completed', (SELECT count(*) FROM bookings WHERE status = 'completed'),
    'bookings_cancelled', (SELECT count(*) FROM bookings WHERE status IN ('declined', 'cancelled')),
    'bookings_7d', (SELECT count(*) FROM bookings WHERE created_at > now() - interval '7 days'),
    'reviews', (SELECT count(*) FROM reviews),
    'completed_value', (SELECT coalesce(jsonb_agg(jsonb_build_object('currency', t.currency_code, 'minor', t.total)), '[]'::jsonb)
                        FROM (SELECT currency_code, sum(total_minor) AS total FROM bookings
                              WHERE status = 'completed' AND total_minor IS NOT NULL GROUP BY currency_code) t)
  );
END $$;

-- ---------- D. Businesses ----------
CREATE FUNCTION public.admin_list_providers(p_query text DEFAULT NULL, p_filter text DEFAULT 'all', p_limit integer DEFAULT 25, p_offset integer DEFAULT 0)
RETURNS TABLE (id uuid, slug text, display_name text, provider_type provider_type, is_active boolean, is_verified boolean, is_sample boolean,
               city_name text, category_name text, owner_id uuid, owner_name text, owner_email text, phone text,
               service_count bigint, booking_count bigint, rating_avg numeric, rating_count integer, created_at timestamptz, total_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE v_q text := nullif(btrim(coalesce(p_query, '')), '');
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT p.id, p.slug, p.display_name, p.provider_type, p.is_active, p.is_verified, p.is_sample,
         c.name, sc.name, p.owner_user_id, pr.full_name, u.email::text, coalesce(b.business_phone, pr.phone),
         (SELECT count(*) FROM provider_services s WHERE s.provider_id = p.id AND s.is_active),
         (SELECT count(*) FROM bookings bk WHERE bk.provider_id = p.id),
         p.rating_avg, p.rating_count, p.created_at, count(*) OVER ()
  FROM provider_profiles p
  JOIN cities c ON c.id = p.city_id
  LEFT JOIN service_categories sc ON sc.id = p.primary_category_id
  LEFT JOIN profiles pr ON pr.id = p.owner_user_id
  LEFT JOIN auth.users u ON u.id = p.owner_user_id
  LEFT JOIN businesses b ON b.provider_id = p.id
  WHERE (v_q IS NULL OR p.display_name ILIKE '%' || v_q || '%' OR pr.full_name ILIKE '%' || v_q || '%' OR u.email ILIKE '%' || v_q || '%')
    AND CASE coalesce(p_filter, 'all')
          WHEN 'hidden' THEN NOT p.is_active AND NOT p.is_sample
          WHEN 'unverified' THEN NOT p.is_verified AND NOT p.is_sample
          WHEN 'verified' THEN p.is_verified
          WHEN 'sample' THEN p.is_sample
          ELSE true END
  ORDER BY p.created_at DESC, p.id
  LIMIT least(greatest(coalesce(p_limit, 25), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0);
END $$;

CREATE FUNCTION public.admin_set_provider_state(p_provider_id uuid, p_action text, p_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p provider_profiles%ROWTYPE; v_note text := nullif(btrim(coalesce(p_note, '')), '');
BEGIN
  PERFORM public.ad_require_admin();
  IF char_length(coalesce(v_note, '')) > 500 THEN RAISE EXCEPTION 'NOTE_TOO_LONG'; END IF;
  SELECT * INTO p FROM provider_profiles WHERE id = p_provider_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF p_action = 'verify' THEN
    IF p.is_sample THEN RAISE EXCEPTION 'SAMPLE_BUSINESS'; END IF;
    UPDATE provider_profiles SET is_verified = true, verified_at = now() WHERE id = p.id;
    IF p.owner_user_id IS NOT NULL AND NOT p.is_verified THEN
      INSERT INTO notifications (user_id, title, body) VALUES (p.owner_user_id, 'Your business is verified',
        p.display_name || ' now shows the verified badge on BUSTOP.');
    END IF;
  ELSIF p_action = 'unverify' THEN
    UPDATE provider_profiles SET is_verified = false, verified_at = NULL WHERE id = p.id;
  ELSIF p_action = 'show' THEN
    IF NOT EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id = p.id AND s.is_active) THEN RAISE EXCEPTION 'NO_SERVICES'; END IF;
    UPDATE provider_profiles SET is_active = true WHERE id = p.id;
  ELSIF p_action = 'hide' THEN
    IF v_note IS NULL THEN RAISE EXCEPTION 'NOTE_REQUIRED'; END IF;
    UPDATE provider_profiles SET is_active = false WHERE id = p.id;
    IF p.owner_user_id IS NOT NULL AND p.is_active THEN
      INSERT INTO notifications (user_id, title, body) VALUES (p.owner_user_id, 'Your business is hidden',
        'BUSTOP has hidden ' || p.display_name || ' from customers. Reason: ' || v_note);
    END IF;
  ELSE
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;
  PERFORM public.admin_log('business_' || p_action, 'business', p.id, p.display_name, v_note);
END $$;

-- ---------- E. People ----------
CREATE FUNCTION public.admin_list_people(p_query text DEFAULT NULL, p_filter text DEFAULT 'all', p_limit integer DEFAULT 25, p_offset integer DEFAULT 0)
RETURNS TABLE (id uuid, full_name text, email text, email_confirmed boolean, phone text, city_name text, is_admin boolean,
               provider_name text, provider_slug text, booking_count bigint, created_at timestamptz, last_sign_in_at timestamptz, total_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE v_q text := nullif(btrim(coalesce(p_query, '')), '');
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT pr.id, pr.full_name, u.email::text, u.email_confirmed_at IS NOT NULL, pr.phone, c.name,
         EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = pr.id AND r.role = 'admin'),
         pp.display_name, pp.slug,
         (SELECT count(*) FROM bookings bk WHERE bk.customer_id = pr.id),
         pr.created_at, u.last_sign_in_at, count(*) OVER ()
  FROM profiles pr
  LEFT JOIN auth.users u ON u.id = pr.id
  LEFT JOIN cities c ON c.id = pr.city_id
  LEFT JOIN LATERAL (SELECT x.display_name, x.slug FROM provider_profiles x WHERE x.owner_user_id = pr.id ORDER BY x.created_at LIMIT 1) pp ON true
  WHERE (v_q IS NULL OR pr.full_name ILIKE '%' || v_q || '%' OR u.email ILIKE '%' || v_q || '%' OR pr.phone ILIKE '%' || v_q || '%')
    AND CASE coalesce(p_filter, 'all')
          WHEN 'admins' THEN EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = pr.id AND r.role = 'admin')
          WHEN 'owners' THEN pp.slug IS NOT NULL
          ELSE true END
  ORDER BY pr.created_at DESC, pr.id
  LIMIT least(greatest(coalesce(p_limit, 25), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0);
END $$;

CREATE FUNCTION public.admin_set_admin(p_user_id uuid, p_grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me uuid := public.ad_require_admin(); v_name text; v_confirmed boolean;
BEGIN
  SELECT pr.full_name, u.email_confirmed_at IS NOT NULL INTO v_name, v_confirmed
  FROM profiles pr JOIN auth.users u ON u.id = pr.id WHERE pr.id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF coalesce(p_grant, false) THEN
    IF NOT v_confirmed THEN RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED'; END IF;
    INSERT INTO user_roles (user_id, role) VALUES (p_user_id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
    INSERT INTO notifications (user_id, title, body) VALUES (p_user_id, 'You are now a BUSTOP administrator',
      'You can open the administration area from your profile.');
  ELSE
    IF p_user_id = v_me THEN RAISE EXCEPTION 'CANNOT_REMOVE_SELF'; END IF;
    DELETE FROM user_roles WHERE user_id = p_user_id AND role = 'admin';
  END IF;
  PERFORM public.admin_log(CASE WHEN coalesce(p_grant, false) THEN 'admin_granted' ELSE 'admin_removed' END, 'person', p_user_id, v_name, NULL);
END $$;

-- ---------- F. Bookings ----------
CREATE FUNCTION public.admin_list_bookings(p_query text DEFAULT NULL, p_group text DEFAULT 'all', p_limit integer DEFAULT 25, p_offset integer DEFAULT 0)
RETURNS TABLE (id uuid, reference text, status booking_status, service_name text, customer_name text, contact_phone text,
               provider_name text, provider_slug text, scheduled_start timestamptz, timezone text, location_mode booking_location_mode,
               total_minor bigint, currency_code text, created_at timestamptz, total_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE v_q text := nullif(btrim(coalesce(p_query, '')), '');
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT b.id, b.reference, b.status, b.service_name, b.customer_name, b.contact_phone, p.display_name, p.slug,
         b.scheduled_start, b.timezone, b.location_mode, b.total_minor, b.currency_code, b.created_at, count(*) OVER ()
  FROM bookings b JOIN provider_profiles p ON p.id = b.provider_id
  WHERE (v_q IS NULL OR b.reference ILIKE '%' || v_q || '%' OR b.customer_name ILIKE '%' || v_q || '%'
         OR p.display_name ILIKE '%' || v_q || '%' OR b.service_name ILIKE '%' || v_q || '%')
    AND CASE coalesce(p_group, 'all')
          WHEN 'open' THEN b.status NOT IN ('completed', 'declined', 'cancelled')
          WHEN 'completed' THEN b.status = 'completed'
          WHEN 'cancelled' THEN b.status IN ('declined', 'cancelled')
          ELSE true END
  ORDER BY b.created_at DESC, b.id
  LIMIT least(greatest(coalesce(p_limit, 25), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0);
END $$;

CREATE FUNCTION public.admin_cancel_booking(p_booking_id uuid, p_reason text)
RETURNS booking_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings%ROWTYPE; v_owner uuid; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  PERFORM public.ad_require_admin();
  IF v_reason IS NULL THEN RAISE EXCEPTION 'NOTE_REQUIRED'; END IF;
  IF char_length(v_reason) > 500 THEN RAISE EXCEPTION 'NOTE_TOO_LONG'; END IF;
  SELECT * INTO b FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF b.status IN ('completed', 'declined', 'cancelled') THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  SELECT owner_user_id INTO v_owner FROM provider_profiles WHERE id = b.provider_id;
  UPDATE bookings SET status = 'cancelled', cancelled_by = 'admin' WHERE id = b.id;
  PERFORM booking_record(b.id, 'cancelled', 'admin', v_reason, b.customer_id, 'Booking cancelled',
    'BUSTOP cancelled your ' || b.service_name || ' booking. Reason: ' || v_reason);
  IF v_owner IS NOT NULL AND v_owner <> b.customer_id THEN
    INSERT INTO notifications (user_id, booking_id, title, body) VALUES (v_owner, b.id, 'Booking cancelled',
      'BUSTOP cancelled the ' || b.service_name || ' booking for ' || b.customer_name || '. Reason: ' || v_reason);
  END IF;
  PERFORM public.admin_log('booking_cancelled', 'booking', b.id, b.reference, v_reason);
  RETURN 'cancelled';
END $$;

-- ---------- G. Categories ----------
CREATE FUNCTION public.admin_list_categories()
RETURNS TABLE (id uuid, parent_id uuid, name text, slug text, description text, default_booking_type booking_type,
               sort_order integer, is_active boolean, service_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT c.id, c.parent_id, c.name, c.slug, c.description, c.default_booking_type, c.sort_order, c.is_active,
         (SELECT count(*) FROM provider_services s JOIN service_categories x ON x.id = s.category_id
          WHERE s.is_active AND (x.id = c.id OR x.parent_id = c.id))
  FROM service_categories c ORDER BY c.sort_order, c.name;
END $$;

CREATE FUNCTION public.admin_save_category(p_id uuid, p_name text, p_description text, p_parent_id uuid,
  p_default_booking_type booking_type, p_sort_order integer, p_is_active boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_name text := btrim(coalesce(p_name, '')); v_desc text := nullif(btrim(coalesce(p_description, '')), '');
        v_base text; v_slug text; v_n integer := 1; v_id uuid;
BEGIN
  PERFORM public.ad_require_admin();
  IF char_length(v_name) < 2 OR char_length(v_name) > 60 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF char_length(coalesce(v_desc, '')) > 300 THEN RAISE EXCEPTION 'NOTE_TOO_LONG'; END IF;
  IF EXISTS (SELECT 1 FROM service_categories c WHERE lower(c.name) = lower(v_name) AND c.id IS DISTINCT FROM p_id
             AND c.parent_id IS NOT DISTINCT FROM (CASE WHEN p_id IS NULL THEN p_parent_id ELSE (SELECT parent_id FROM service_categories WHERE id = p_id) END)) THEN
    RAISE EXCEPTION 'DUPLICATE_NAME';
  END IF;
  IF p_id IS NULL THEN
    IF p_parent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM service_categories c WHERE c.id = p_parent_id AND c.parent_id IS NULL) THEN
      RAISE EXCEPTION 'INVALID_PARENT';
    END IF;
    v_base := btrim(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), '-');
    IF v_base = '' THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
    v_slug := v_base;
    WHILE EXISTS (SELECT 1 FROM service_categories c WHERE c.slug = v_slug) LOOP
      v_n := v_n + 1; v_slug := v_base || '-' || v_n;
    END LOOP;
    INSERT INTO service_categories (parent_id, name, slug, description, default_booking_type, sort_order, is_active)
    VALUES (p_parent_id, v_name, v_slug, v_desc, coalesce(p_default_booking_type, 'scheduled'), coalesce(p_sort_order, 100), coalesce(p_is_active, true))
    RETURNING id INTO v_id;
    PERFORM public.admin_log('category_added', 'category', v_id, v_name, NULL);
  ELSE
    UPDATE service_categories SET name = v_name, description = v_desc,
      default_booking_type = coalesce(p_default_booking_type, default_booking_type),
      sort_order = coalesce(p_sort_order, sort_order), is_active = coalesce(p_is_active, is_active)
    WHERE id = p_id RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
    PERFORM public.admin_log('category_changed', 'category', v_id, v_name, NULL);
  END IF;
  RETURN v_id;
END $$;

-- ---------- H. Cities ----------
CREATE FUNCTION public.admin_list_cities()
RETURNS TABLE (id uuid, name text, slug text, region_id uuid, region_name text, is_featured boolean, is_active boolean,
               sort_order integer, provider_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT c.id, c.name, c.slug, c.region_id, r.name, c.is_featured, c.is_active, c.sort_order,
         (SELECT count(*) FROM provider_profiles p WHERE p.city_id = c.id AND p.is_active)
  FROM cities c JOIN regions r ON r.id = c.region_id ORDER BY c.name, c.id;
END $$;

CREATE FUNCTION public.admin_save_city(p_id uuid, p_name text, p_region_id uuid, p_is_featured boolean, p_is_active boolean, p_sort_order integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_name text := btrim(coalesce(p_name, '')); v_country uuid; v_base text; v_slug text; v_n integer := 1; v_id uuid;
BEGIN
  PERFORM public.ad_require_admin();
  IF char_length(v_name) < 2 OR char_length(v_name) > 60 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF p_id IS NULL THEN
    SELECT country_id INTO v_country FROM regions WHERE id = p_region_id;
    IF v_country IS NULL THEN RAISE EXCEPTION 'INVALID_REGION'; END IF;
    IF EXISTS (SELECT 1 FROM cities c WHERE c.region_id = p_region_id AND lower(c.name) = lower(v_name)) THEN RAISE EXCEPTION 'DUPLICATE_NAME'; END IF;
    v_base := btrim(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), '-');
    IF v_base = '' THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
    v_slug := v_base;
    WHILE EXISTS (SELECT 1 FROM cities c WHERE c.country_id = v_country AND c.slug = v_slug) LOOP
      v_n := v_n + 1; v_slug := v_base || '-' || v_n;
    END LOOP;
    INSERT INTO cities (country_id, region_id, name, slug, is_featured, is_active, sort_order)
    VALUES (v_country, p_region_id, v_name, v_slug, coalesce(p_is_featured, false), coalesce(p_is_active, true), coalesce(p_sort_order, 100))
    RETURNING id INTO v_id;
    PERFORM public.admin_log('city_added', 'city', v_id, v_name, NULL);
  ELSE
    IF EXISTS (SELECT 1 FROM cities c WHERE c.id <> p_id AND lower(c.name) = lower(v_name)
               AND c.region_id = (SELECT region_id FROM cities WHERE id = p_id)) THEN RAISE EXCEPTION 'DUPLICATE_NAME'; END IF;
    UPDATE cities SET name = v_name, is_featured = coalesce(p_is_featured, is_featured),
      is_active = coalesce(p_is_active, is_active), sort_order = coalesce(p_sort_order, sort_order)
    WHERE id = p_id RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
    PERFORM public.admin_log('city_changed', 'city', v_id, v_name, NULL);
  END IF;
  RETURN v_id;
END $$;

-- ---------- I. Only signed-in people may call these; each checks for an administrator itself ----------
REVOKE EXECUTE ON FUNCTION
  public.admin_ops_overview(), public.admin_list_providers(text, text, integer, integer),
  public.admin_set_provider_state(uuid, text, text), public.admin_list_people(text, text, integer, integer),
  public.admin_set_admin(uuid, boolean), public.admin_list_bookings(text, text, integer, integer),
  public.admin_cancel_booking(uuid, text), public.admin_list_categories(),
  public.admin_save_category(uuid, text, text, uuid, booking_type, integer, boolean), public.admin_list_cities(),
  public.admin_save_city(uuid, text, uuid, boolean, boolean, integer)
FROM public, anon;
GRANT EXECUTE ON FUNCTION
  public.admin_ops_overview(), public.admin_list_providers(text, text, integer, integer),
  public.admin_set_provider_state(uuid, text, text), public.admin_list_people(text, text, integer, integer),
  public.admin_set_admin(uuid, boolean), public.admin_list_bookings(text, text, integer, integer),
  public.admin_cancel_booking(uuid, text), public.admin_list_categories(),
  public.admin_save_category(uuid, text, text, uuid, booking_type, integer, boolean), public.admin_list_cities(),
  public.admin_save_city(uuid, text, uuid, boolean, boolean, integer)
TO authenticated, service_role;