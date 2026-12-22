-- BUSTOP advertising platform: advertisers, campaigns, admin-set prices, payments, tracking, attribution.
CREATE TYPE public.advertiser_type AS ENUM ('business', 'external');
CREATE TYPE public.ad_placement AS ENUM ('featured_card', 'sponsored_section', 'banner', 'sponsored_offer', 'sponsored_search');
CREATE TYPE public.ad_status AS ENUM ('pending_review', 'rejected', 'awaiting_payment', 'active', 'paused', 'cancelled');
CREATE TYPE public.ad_payment_status AS ENUM ('pending', 'confirmed', 'cancelled');
CREATE TYPE public.ad_event_type AS ENUM ('impression', 'click', 'engagement');

CREATE TABLE public.advertisers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  advertiser_type public.advertiser_type NOT NULL,
  provider_id uuid UNIQUE REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  contact_email text NOT NULL CHECK (char_length(contact_email) <= 254),
  contact_phone text CHECK (char_length(contact_phone) <= 30),
  website text CHECK (char_length(website) <= 300),
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((advertiser_type = 'business') = (provider_id IS NOT NULL))
);
GRANT SELECT ON public.advertisers TO authenticated;
GRANT ALL ON public.advertisers TO service_role;
ALTER TABLE public.advertisers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read advertisers" ON public.advertisers FOR SELECT TO authenticated
  USING (owner_user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER advertisers_set_updated_at BEFORE UPDATE ON public.advertisers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.ad_placement_prices (
  placement public.ad_placement PRIMARY KEY,
  currency_code text NOT NULL,
  price_per_day_minor bigint CHECK (price_per_day_minor > 0),
  min_days integer NOT NULL DEFAULT 1 CHECK (min_days >= 1),
  max_days integer NOT NULL DEFAULT 90 CHECK (max_days <= 365),
  is_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (max_days >= min_days),
  CHECK (NOT is_enabled OR price_per_day_minor IS NOT NULL)
);
GRANT SELECT ON public.ad_placement_prices TO anon, authenticated;
GRANT ALL ON public.ad_placement_prices TO service_role;
ALTER TABLE public.ad_placement_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read ad prices" ON public.ad_placement_prices FOR SELECT TO anon, authenticated USING (true);
-- Prices start empty and switched off: an administrator sets them.
INSERT INTO public.ad_placement_prices (placement, currency_code)
SELECT p, (SELECT currency_code FROM public.countries WHERE is_active ORDER BY created_at LIMIT 1)
FROM unnest(enum_range(NULL::public.ad_placement)) AS p;

CREATE TABLE public.ad_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  manual_payment_enabled boolean NOT NULL DEFAULT true,
  payment_instructions text CHECK (char_length(payment_instructions) <= 1000),
  attribution_window_days integer NOT NULL DEFAULT 7 CHECK (attribution_window_days BETWEEN 1 AND 30),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ad_settings TO authenticated;
GRANT ALL ON public.ad_settings TO service_role;
ALTER TABLE public.ad_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in people read ad settings" ON public.ad_settings FOR SELECT TO authenticated USING (true);
INSERT INTO public.ad_settings (id) VALUES (true);

CREATE TABLE public.ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id uuid NOT NULL REFERENCES public.advertisers(id) ON DELETE CASCADE,
  placement public.ad_placement NOT NULL,
  status public.ad_status NOT NULL DEFAULT 'pending_review',
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  headline text NOT NULL CHECK (char_length(headline) BETWEEN 2 AND 70),
  body text CHECK (char_length(body) <= 160),
  cta_label text CHECK (char_length(cta_label) <= 24),
  image_path text CHECK (char_length(image_path) <= 200),
  provider_id uuid REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  destination_url text CHECK (char_length(destination_url) <= 500),
  category_id uuid REFERENCES public.service_categories(id) ON DELETE SET NULL,
  city_id uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  keywords text[] NOT NULL DEFAULT '{}',
  start_date date NOT NULL,
  end_date date NOT NULL,
  price_per_day_minor bigint NOT NULL CHECK (price_per_day_minor > 0),
  total_minor bigint NOT NULL CHECK (total_minor > 0),
  currency_code text NOT NULL,
  review_note text CHECK (char_length(review_note) <= 500),
  reviewed_by uuid,
  reviewed_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date),
  CHECK ((provider_id IS NOT NULL) <> (destination_url IS NOT NULL))
);
CREATE INDEX ad_campaigns_advertiser_idx ON public.ad_campaigns (advertiser_id, created_at DESC);
CREATE INDEX ad_campaigns_serving_idx ON public.ad_campaigns (placement, status, end_date);
CREATE INDEX ad_campaigns_status_idx ON public.ad_campaigns (status, created_at DESC);
CREATE INDEX ad_campaigns_provider_idx ON public.ad_campaigns (provider_id);
CREATE INDEX ad_campaigns_category_idx ON public.ad_campaigns (category_id);
CREATE INDEX ad_campaigns_city_idx ON public.ad_campaigns (city_id);
GRANT SELECT ON public.ad_campaigns TO authenticated;
GRANT ALL ON public.ad_campaigns TO service_role;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read campaigns" ON public.ad_campaigns FOR SELECT TO authenticated
  USING (advertiser_id IN (SELECT id FROM public.advertisers WHERE owner_user_id = (select auth.uid()))
         OR (select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER ad_campaigns_set_updated_at BEFORE UPDATE ON public.ad_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Payment records outlive the campaign so revenue reports stay complete.
CREATE TABLE public.ad_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid UNIQUE REFERENCES public.ad_campaigns(id) ON DELETE SET NULL,
  advertiser_name text NOT NULL,
  placement public.ad_placement NOT NULL,
  reference text NOT NULL UNIQUE,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency_code text NOT NULL,
  method text NOT NULL DEFAULT 'bank_transfer' CHECK (method IN ('bank_transfer', 'gateway')),
  gateway text,
  status public.ad_payment_status NOT NULL DEFAULT 'pending',
  confirmed_by uuid,
  confirmed_at timestamptz,
  note text CHECK (char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_payments_status_idx ON public.ad_payments (status, confirmed_at DESC);
GRANT SELECT ON public.ad_payments TO authenticated;
GRANT ALL ON public.ad_payments TO service_role;
ALTER TABLE public.ad_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read ad payments" ON public.ad_payments FOR SELECT TO authenticated
  USING (campaign_id IN (SELECT c.id FROM public.ad_campaigns c JOIN public.advertisers a ON a.id = c.advertiser_id
                         WHERE a.owner_user_id = (select auth.uid()))
         OR (select public.has_role((select auth.uid()), 'admin')));

-- Raw tracking rows are never readable directly; reports come from functions that return totals only.
CREATE TABLE public.ad_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  event_type public.ad_event_type NOT NULL,
  session_id text NOT NULL,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_events_campaign_idx ON public.ad_events (campaign_id, event_type, created_at);
CREATE INDEX ad_events_session_idx ON public.ad_events (campaign_id, session_id, event_type, created_at DESC);
CREATE INDEX ad_events_user_idx ON public.ad_events (user_id, created_at DESC) WHERE user_id IS NOT NULL;
GRANT ALL ON public.ad_events TO service_role;
ALTER TABLE public.ad_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ad_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  click_event_id bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_conversions_campaign_idx ON public.ad_conversions (campaign_id, created_at);
GRANT ALL ON public.ad_conversions TO service_role;
ALTER TABLE public.ad_conversions ENABLE ROW LEVEL SECURITY;

-- Creative images: each advertiser writes only inside a folder named after their own account.
CREATE POLICY "Advertisers upload their own ad images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ad-creatives' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Advertisers and admins view ad images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'ad-creatives' AND ((storage.foldername(name))[1] = (select auth.uid())::text
         OR (select public.has_role((select auth.uid()), 'admin'))));
CREATE POLICY "Advertisers remove their own ad images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'ad-creatives' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE FUNCTION public.ad_require_admin() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF NOT public.has_role(v_uid, 'admin') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  RETURN v_uid;
END $$;

CREATE FUNCTION public.create_advertiser_account(
  p_type public.advertiser_type, p_name text, p_email text, p_phone text DEFAULT NULL, p_website text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_provider uuid; v_name text := btrim(coalesce(p_name, '')); v_id uuid;
  v_email text := lower(btrim(coalesce(p_email, ''))); v_site text := nullif(btrim(coalesce(p_website, '')), '');
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF EXISTS (SELECT 1 FROM advertisers WHERE owner_user_id = v_uid) THEN RAISE EXCEPTION 'ALREADY_ADVERTISER'; END IF;
  IF p_type = 'business' THEN
    SELECT id, display_name INTO v_provider, v_name FROM provider_profiles WHERE owner_user_id = v_uid;
    IF v_provider IS NULL THEN RAISE EXCEPTION 'NO_BUSINESS'; END IF;
  END IF;
  IF char_length(v_name) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR char_length(v_email) > 254 THEN RAISE EXCEPTION 'INVALID_EMAIL'; END IF;
  IF v_site IS NOT NULL AND (v_site !~ '^https?://[^\s]+$' OR char_length(v_site) > 300) THEN RAISE EXCEPTION 'INVALID_WEBSITE'; END IF;
  IF char_length(coalesce(p_phone, '')) > 30 THEN RAISE EXCEPTION 'INVALID_PHONE'; END IF;
  INSERT INTO advertisers (owner_user_id, advertiser_type, provider_id, name, contact_email, contact_phone, website)
  VALUES (v_uid, p_type, v_provider, v_name, v_email, nullif(btrim(coalesce(p_phone, '')), ''), v_site)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- Creates a campaign, or edits one that is still waiting for review or was sent back. Price is always worked out here.
CREATE FUNCTION public.save_ad_campaign(
  p_placement public.ad_placement, p_name text, p_headline text, p_start_date date, p_end_date date,
  p_body text DEFAULT NULL, p_cta_label text DEFAULT NULL, p_image_path text DEFAULT NULL,
  p_destination_url text DEFAULT NULL, p_category_slug text DEFAULT NULL, p_city_slug text DEFAULT NULL,
  p_keywords text[] DEFAULT NULL, p_campaign_id uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_adv advertisers%ROWTYPE; v_price ad_placement_prices%ROWTYPE;
  v_days integer; v_provider uuid; v_url text := nullif(btrim(coalesce(p_destination_url, '')), '');
  v_image text := nullif(btrim(coalesce(p_image_path, '')), ''); v_category uuid; v_city uuid; v_keywords text[] := '{}';
  v_name text := btrim(coalesce(p_name, '')); v_headline text := btrim(coalesce(p_headline, ''));
  v_body text := nullif(btrim(coalesce(p_body, '')), ''); v_cta text := nullif(btrim(coalesce(p_cta_label, '')), ''); v_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO v_adv FROM advertisers WHERE owner_user_id = v_uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_ADVERTISER'; END IF;
  IF v_adv.is_suspended THEN RAISE EXCEPTION 'ADVERTISER_SUSPENDED'; END IF;
  SELECT * INTO v_price FROM ad_placement_prices WHERE placement = p_placement;
  IF NOT FOUND OR NOT v_price.is_enabled OR v_price.price_per_day_minor IS NULL THEN RAISE EXCEPTION 'PLACEMENT_UNAVAILABLE'; END IF;
  IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date < current_date OR p_end_date < p_start_date
     OR p_start_date > current_date + 180 THEN RAISE EXCEPTION 'INVALID_DATES'; END IF;
  v_days := p_end_date - p_start_date + 1;
  IF v_days < v_price.min_days OR v_days > v_price.max_days THEN RAISE EXCEPTION 'INVALID_LENGTH'; END IF;
  IF char_length(v_name) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF char_length(v_headline) NOT BETWEEN 2 AND 70 THEN RAISE EXCEPTION 'INVALID_HEADLINE'; END IF;
  IF char_length(coalesce(v_body, '')) > 160 OR char_length(coalesce(v_cta, '')) > 24 THEN RAISE EXCEPTION 'TEXT_TOO_LONG'; END IF;

  IF v_adv.advertiser_type = 'business' THEN
    -- A registered business always advertises its own BUSTOP listing.
    SELECT id INTO v_provider FROM provider_profiles WHERE id = v_adv.provider_id AND is_active AND NOT is_sample;
    IF v_provider IS NULL THEN RAISE EXCEPTION 'BUSINESS_NOT_LISTED'; END IF;
    v_url := NULL;
  ELSE
    IF p_placement NOT IN ('banner', 'sponsored_offer') THEN RAISE EXCEPTION 'PLACEMENT_NEEDS_BUSINESS'; END IF;
    IF v_url IS NULL OR v_url !~ '^https://[^\s]+$' OR char_length(v_url) > 500 THEN RAISE EXCEPTION 'INVALID_URL'; END IF;
  END IF;

  -- The picture must be one this advertiser uploaded into their own folder.
  IF v_image IS NOT NULL AND (v_image !~ ('^' || v_uid::text || '/[A-Za-z0-9._-]{1,120}$')
     OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'ad-creatives' AND o.name = v_image)) THEN
    RAISE EXCEPTION 'INVALID_IMAGE'; END IF;

  IF nullif(p_category_slug, '') IS NOT NULL THEN
    SELECT id INTO v_category FROM service_categories WHERE slug = p_category_slug AND is_active;
    IF v_category IS NULL THEN RAISE EXCEPTION 'INVALID_CATEGORY'; END IF;
  END IF;
  IF p_placement = 'sponsored_section' AND v_category IS NULL THEN RAISE EXCEPTION 'CATEGORY_REQUIRED'; END IF;
  IF nullif(p_city_slug, '') IS NOT NULL THEN
    SELECT id INTO v_city FROM cities WHERE slug = p_city_slug AND is_active;
    IF v_city IS NULL THEN RAISE EXCEPTION 'INVALID_CITY'; END IF;
  END IF;
  IF p_placement = 'sponsored_search' THEN
    SELECT coalesce(array_agg(DISTINCT k), '{}') INTO v_keywords
    FROM (SELECT lower(btrim(x)) AS k FROM unnest(coalesce(p_keywords, '{}')) AS x) s WHERE char_length(k) BETWEEN 2 AND 30;
    IF cardinality(v_keywords) > 8 THEN RAISE EXCEPTION 'TOO_MANY_KEYWORDS'; END IF;
  END IF;

  IF p_campaign_id IS NULL THEN
    INSERT INTO ad_campaigns (advertiser_id, placement, name, headline, body, cta_label, image_path, provider_id,
      destination_url, category_id, city_id, keywords, start_date, end_date, price_per_day_minor, total_minor, currency_code)
    VALUES (v_adv.id, p_placement, v_name, v_headline, v_body, v_cta, v_image, v_provider, v_url, v_category, v_city,
      v_keywords, p_start_date, p_end_date, v_price.price_per_day_minor, v_price.price_per_day_minor * v_days, v_price.currency_code)
    RETURNING id INTO v_id;
  ELSE
    UPDATE ad_campaigns SET placement = p_placement, name = v_name, headline = v_headline, body = v_body, cta_label = v_cta,
      image_path = v_image, provider_id = v_provider, destination_url = v_url, category_id = v_category, city_id = v_city,
      keywords = v_keywords, start_date = p_start_date, end_date = p_end_date, price_per_day_minor = v_price.price_per_day_minor,
      total_minor = v_price.price_per_day_minor * v_days, currency_code = v_price.currency_code,
      status = 'pending_review', review_note = NULL, reviewed_by = NULL, reviewed_at = NULL
    WHERE id = p_campaign_id AND advertiser_id = v_adv.id AND status IN ('pending_review', 'rejected')
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'CAMPAIGN_LOCKED'; END IF;
  END IF;
  RETURN v_id;
END $$;

CREATE FUNCTION public.advertiser_set_campaign_state(p_campaign_id uuid, p_action text)
RETURNS public.ad_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_status ad_status; v_new ad_status;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT c.status INTO v_status FROM ad_campaigns c JOIN advertisers a ON a.id = c.advertiser_id
  WHERE c.id = p_campaign_id AND a.owner_user_id = v_uid FOR UPDATE OF c;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF p_action = 'pause' AND v_status = 'active' THEN v_new := 'paused';
  ELSIF p_action = 'resume' AND v_status = 'paused' THEN v_new := 'active';
  ELSIF p_action = 'cancel' AND v_status IN ('pending_review', 'rejected', 'awaiting_payment') THEN v_new := 'cancelled';
  ELSE RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  UPDATE ad_campaigns SET status = v_new WHERE id = p_campaign_id;
  IF v_new = 'cancelled' THEN
    UPDATE ad_payments SET status = 'cancelled' WHERE campaign_id = p_campaign_id AND status = 'pending';
  END IF;
  RETURN v_new;
END $$;

CREATE FUNCTION public.admin_review_ad_campaign(p_campaign_id uuid, p_approve boolean, p_note text DEFAULT NULL)
RETURNS public.ad_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := public.ad_require_admin(); v_c ad_campaigns%ROWTYPE; v_adv advertisers%ROWTYPE;
  v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_ref text; v_new ad_status;
BEGIN
  SELECT * INTO v_c FROM ad_campaigns WHERE id = p_campaign_id FOR UPDATE;
  IF NOT FOUND OR v_c.status <> 'pending_review' THEN RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  SELECT * INTO v_adv FROM advertisers WHERE id = v_c.advertiser_id;
  IF char_length(coalesce(v_note, '')) > 500 THEN RAISE EXCEPTION 'TEXT_TOO_LONG'; END IF;
  IF p_approve THEN
    v_new := 'awaiting_payment';
    v_ref := 'AD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    INSERT INTO ad_payments (campaign_id, advertiser_name, placement, reference, amount_minor, currency_code)
    VALUES (v_c.id, v_adv.name, v_c.placement, v_ref, v_c.total_minor, v_c.currency_code)
    ON CONFLICT (campaign_id) DO UPDATE SET status = 'pending', amount_minor = excluded.amount_minor,
      currency_code = excluded.currency_code, placement = excluded.placement, confirmed_at = NULL, confirmed_by = NULL;
    INSERT INTO notifications (user_id, title, body) VALUES (v_adv.owner_user_id, 'Your ad was approved',
      '“' || v_c.name || '” is approved. Complete payment to start showing it.');
  ELSE
    IF v_note IS NULL THEN RAISE EXCEPTION 'NOTE_REQUIRED'; END IF;
    v_new := 'rejected';
    INSERT INTO notifications (user_id, title, body) VALUES (v_adv.owner_user_id, 'Your ad needs changes',
      '“' || v_c.name || '” was not approved: ' || v_note);
  END IF;
  UPDATE ad_campaigns SET status = v_new, review_note = v_note, reviewed_by = v_admin, reviewed_at = now() WHERE id = v_c.id;
  RETURN v_new;
END $$;

-- Records a bank transfer an administrator has checked, and starts the campaign. Never called by advertisers.
CREATE FUNCTION public.admin_confirm_ad_payment(p_campaign_id uuid, p_note text DEFAULT NULL)
RETURNS public.ad_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := public.ad_require_admin(); v_c ad_campaigns%ROWTYPE; v_owner uuid; v_days integer;
BEGIN
  IF NOT (SELECT manual_payment_enabled FROM ad_settings) THEN RAISE EXCEPTION 'MANUAL_PAYMENT_OFF'; END IF;
  IF char_length(coalesce(p_note, '')) > 500 THEN RAISE EXCEPTION 'TEXT_TOO_LONG'; END IF;
  SELECT * INTO v_c FROM ad_campaigns WHERE id = p_campaign_id FOR UPDATE;
  IF NOT FOUND OR v_c.status <> 'awaiting_payment' THEN RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  UPDATE ad_payments SET status = 'confirmed', confirmed_by = v_admin, confirmed_at = now(),
    note = nullif(btrim(coalesce(p_note, '')), '') WHERE campaign_id = v_c.id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  -- The advertiser gets every day paid for, even when payment arrives after the planned start.
  v_days := v_c.end_date - v_c.start_date;
  UPDATE ad_campaigns SET status = 'active', activated_at = now(),
    start_date = greatest(start_date, current_date), end_date = greatest(start_date, current_date) + v_days
  WHERE id = v_c.id;
  SELECT owner_user_id INTO v_owner FROM advertisers WHERE id = v_c.advertiser_id;
  INSERT INTO notifications (user_id, title, body) VALUES (v_owner, 'Payment received',
    'We received your payment for “' || v_c.name || '”. Your ad is now scheduled.');
  RETURN 'active';
END $$;

CREATE FUNCTION public.admin_set_ad_campaign_state(p_campaign_id uuid, p_action text, p_note text DEFAULT NULL)
RETURNS public.ad_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := public.ad_require_admin(); v_c ad_campaigns%ROWTYPE; v_new ad_status; v_owner uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
BEGIN
  SELECT * INTO v_c FROM ad_campaigns WHERE id = p_campaign_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  IF char_length(coalesce(v_note, '')) > 500 THEN RAISE EXCEPTION 'TEXT_TOO_LONG'; END IF;
  IF p_action = 'pause' AND v_c.status = 'active' THEN v_new := 'paused';
  ELSIF p_action = 'resume' AND v_c.status = 'paused' THEN v_new := 'active';
  ELSIF p_action = 'cancel' AND v_c.status <> 'cancelled' THEN v_new := 'cancelled';
  ELSE RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  UPDATE ad_campaigns SET status = v_new, review_note = coalesce(v_note, review_note), reviewed_by = v_admin, reviewed_at = now()
  WHERE id = v_c.id;
  IF v_new = 'cancelled' THEN
    UPDATE ad_payments SET status = 'cancelled' WHERE campaign_id = v_c.id AND status = 'pending';
  END IF;
  SELECT owner_user_id INTO v_owner FROM advertisers WHERE id = v_c.advertiser_id;
  INSERT INTO notifications (user_id, title, body) VALUES (v_owner, 'Your ad was updated',
    '“' || v_c.name || '” was ' || CASE v_new WHEN 'paused' THEN 'paused' WHEN 'active' THEN 'resumed' ELSE 'stopped' END
    || ' by BUSTOP' || coalesce(': ' || v_note, '.'));
  RETURN v_new;
END $$;

CREATE FUNCTION public.admin_set_ad_price(
  p_placement public.ad_placement, p_price_per_day_minor bigint, p_min_days integer, p_max_days integer, p_enabled boolean
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ad_require_admin();
  IF p_price_per_day_minor IS NOT NULL AND p_price_per_day_minor <= 0 THEN RAISE EXCEPTION 'INVALID_PRICE'; END IF;
  IF p_enabled AND p_price_per_day_minor IS NULL THEN RAISE EXCEPTION 'PRICE_REQUIRED'; END IF;
  IF p_min_days IS NULL OR p_max_days IS NULL OR p_min_days < 1 OR p_max_days < p_min_days OR p_max_days > 365 THEN
    RAISE EXCEPTION 'INVALID_LENGTH'; END IF;
  UPDATE ad_placement_prices SET price_per_day_minor = p_price_per_day_minor, min_days = p_min_days, max_days = p_max_days,
    is_enabled = p_enabled, updated_at = now() WHERE placement = p_placement;
END $$;

CREATE FUNCTION public.admin_update_ad_settings(p_manual_payment_enabled boolean, p_payment_instructions text, p_attribution_window_days integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ad_require_admin();
  IF p_attribution_window_days IS NULL OR p_attribution_window_days NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'INVALID_WINDOW'; END IF;
  IF char_length(coalesce(p_payment_instructions, '')) > 1000 THEN RAISE EXCEPTION 'TEXT_TOO_LONG'; END IF;
  UPDATE ad_settings SET manual_payment_enabled = coalesce(p_manual_payment_enabled, false),
    payment_instructions = nullif(btrim(coalesce(p_payment_instructions, '')), ''),
    attribution_window_days = p_attribution_window_days, updated_at = now() WHERE id;
END $$;

CREATE FUNCTION public.admin_set_advertiser_suspended(p_advertiser_id uuid, p_suspended boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ad_require_admin();
  UPDATE advertisers SET is_suspended = coalesce(p_suspended, false) WHERE id = p_advertiser_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_ACTION'; END IF;
END $$;

-- What visitors see: only paid, approved campaigns inside their dates, from advertisers in good standing.
CREATE FUNCTION public.get_active_ads(
  p_placement public.ad_placement, p_category_slug text DEFAULT NULL, p_city_slug text DEFAULT NULL,
  p_query text DEFAULT NULL, p_limit integer DEFAULT 3
) RETURNS TABLE (
  campaign_id uuid, headline text, body text, cta_label text, has_image boolean, destination_url text, advertiser_name text,
  id uuid, slug text, display_name text, tagline text, cover_url text, category_image_url text, neighborhood text,
  city_name text, service_location_type public.service_location_type, currency_code text, is_verified boolean,
  rating_avg numeric, rating_count integer, from_price_minor bigint
) LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  WITH browsed AS (SELECT sc.id, sc.parent_id FROM service_categories sc WHERE sc.slug = p_category_slug),
       q AS (SELECT nullif(btrim(coalesce(p_query, '')), '') AS text)
  SELECT c.id, c.headline, c.body, c.cta_label, c.image_path IS NOT NULL, c.destination_url, a.name,
         p.id, p.slug, p.display_name, p.tagline, p.cover_url, pc.image_url, p.neighborhood,
         ci.name, p.service_location_type, p.currency_code, p.is_verified, p.rating_avg, p.rating_count,
         (SELECT min(s.price_minor) FROM provider_services s WHERE s.provider_id = p.id AND s.is_active)
  FROM ad_campaigns c
  JOIN advertisers a ON a.id = c.advertiser_id AND NOT a.is_suspended
  LEFT JOIN provider_profiles p ON p.id = c.provider_id
  LEFT JOIN service_categories pc ON pc.id = p.primary_category_id
  LEFT JOIN cities ci ON ci.id = p.city_id
  LEFT JOIN service_categories tc ON tc.id = c.category_id
  WHERE c.placement = p_placement AND c.status = 'active' AND current_date BETWEEN c.start_date AND c.end_date
    AND (c.provider_id IS NULL OR (p.is_active AND NOT p.is_sample))
    AND (p_category_slug IS NULL OR c.category_id IS NULL
         OR EXISTS (SELECT 1 FROM browsed b WHERE b.id = c.category_id OR b.parent_id = c.category_id OR tc.parent_id = b.id))
    AND (p_city_slug IS NULL OR c.city_id IS NULL OR EXISTS (SELECT 1 FROM cities x WHERE x.id = c.city_id AND x.slug = p_city_slug))
    AND (p_placement <> 'sponsored_search' OR cardinality(c.keywords) = 0
         OR (c.category_id IS NOT NULL AND p_category_slug IS NOT NULL)
         OR EXISTS (SELECT 1 FROM q, unnest(c.keywords) k WHERE q.text IS NOT NULL AND position(k IN lower(q.text)) > 0))
  ORDER BY random()
  LIMIT least(greatest(coalesce(p_limit, 3), 1), 6);
$$;

-- Counts a view, tap or follow-up action once per visitor within a short window, and never counts the advertiser or staff.
CREATE FUNCTION public.record_ad_event(p_campaign_id uuid, p_event_type public.ad_event_type, p_session_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_owner uuid; v_gap interval;
BEGIN
  IF p_session_id IS NULL OR p_session_id !~ '^[A-Za-z0-9-]{16,64}$' THEN RETURN false; END IF;
  SELECT a.owner_user_id INTO v_owner FROM ad_campaigns c JOIN advertisers a ON a.id = c.advertiser_id
  WHERE c.id = p_campaign_id AND c.status = 'active' AND current_date BETWEEN c.start_date AND c.end_date AND NOT a.is_suspended;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_uid IS NOT NULL AND (v_uid = v_owner OR public.has_role(v_uid, 'admin')) THEN RETURN false; END IF;
  v_gap := CASE p_event_type WHEN 'click' THEN interval '1 minute' ELSE interval '30 minutes' END;
  IF EXISTS (SELECT 1 FROM ad_events e WHERE e.campaign_id = p_campaign_id AND e.session_id = p_session_id
             AND e.event_type = p_event_type AND e.created_at > now() - v_gap) THEN RETURN false; END IF;
  IF p_event_type = 'click' AND (SELECT count(*) FROM ad_events e WHERE e.campaign_id = p_campaign_id
       AND e.session_id = p_session_id AND e.event_type = 'click' AND e.created_at > now() - interval '1 day') >= 5 THEN
    RETURN false;
  END IF;
  IF p_event_type = 'engagement' AND NOT EXISTS (SELECT 1 FROM ad_events e WHERE e.campaign_id = p_campaign_id
       AND e.session_id = p_session_id AND e.event_type = 'click'
       AND e.created_at > now() - make_interval(days => (SELECT attribution_window_days FROM ad_settings))) THEN
    RETURN false;
  END IF;
  INSERT INTO ad_events (campaign_id, event_type, session_id, user_id) VALUES (p_campaign_id, p_event_type, p_session_id, v_uid);
  RETURN true;
END $$;

-- Links the caller's own booking to the last ad for that business they tapped, inside the attribution window.
CREATE FUNCTION public.attribute_booking_to_ad(p_booking_id uuid, p_session_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_b bookings%ROWTYPE; v_event bigint; v_campaign uuid;
BEGIN
  IF v_uid IS NULL THEN RETURN false; END IF;
  SELECT * INTO v_b FROM bookings WHERE id = p_booking_id AND customer_id = v_uid;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM ad_conversions WHERE booking_id = p_booking_id) THEN RETURN false; END IF;
  SELECT e.id, e.campaign_id INTO v_event, v_campaign
  FROM ad_events e JOIN ad_campaigns c ON c.id = e.campaign_id JOIN advertisers a ON a.id = c.advertiser_id
  WHERE e.event_type = 'click' AND c.provider_id = v_b.provider_id AND a.owner_user_id <> v_uid
    AND (e.user_id = v_uid OR (p_session_id IS NOT NULL AND e.session_id = p_session_id))
    AND e.created_at <= v_b.created_at
    AND e.created_at >= v_b.created_at - make_interval(days => (SELECT attribution_window_days FROM ad_settings))
  ORDER BY e.created_at DESC LIMIT 1;
  IF v_event IS NULL THEN RETURN false; END IF;
  INSERT INTO ad_conversions (campaign_id, booking_id, click_event_id) VALUES (v_campaign, p_booking_id, v_event)
  ON CONFLICT (booking_id) DO NOTHING;
  RETURN true;
END $$;

CREATE FUNCTION public.get_ad_campaign_stats(p_advertiser_id uuid DEFAULT NULL)
RETURNS TABLE (campaign_id uuid, impressions bigint, clicks bigint, engagements bigint, booking_count bigint,
               completed_count bigint, booking_value_minor bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_admin boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  v_admin := public.has_role(v_uid, 'admin');
  RETURN QUERY
  SELECT c.id,
    (SELECT count(*) FROM ad_events e WHERE e.campaign_id = c.id AND e.event_type = 'impression'),
    (SELECT count(*) FROM ad_events e WHERE e.campaign_id = c.id AND e.event_type = 'click'),
    (SELECT count(*) FROM ad_events e WHERE e.campaign_id = c.id AND e.event_type = 'engagement'),
    (SELECT count(*) FROM ad_conversions v WHERE v.campaign_id = c.id),
    (SELECT count(*) FROM ad_conversions v JOIN bookings b ON b.id = v.booking_id WHERE v.campaign_id = c.id AND b.status = 'completed'),
    (SELECT coalesce(sum(b.total_minor), 0)::bigint FROM ad_conversions v JOIN bookings b ON b.id = v.booking_id
      WHERE v.campaign_id = c.id AND b.status = 'completed')
  FROM ad_campaigns c JOIN advertisers a ON a.id = c.advertiser_id
  WHERE CASE WHEN p_advertiser_id IS NULL THEN v_admin OR a.owner_user_id = v_uid
             ELSE a.id = p_advertiser_id AND (v_admin OR a.owner_user_id = v_uid) END;
END $$;

CREATE FUNCTION public.get_ad_campaign_daily(p_campaign_id uuid)
RETURNS TABLE (day date, impressions bigint, clicks bigint, engagements bigint, booking_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT EXISTS (SELECT 1 FROM ad_campaigns c JOIN advertisers a ON a.id = c.advertiser_id
       WHERE c.id = p_campaign_id AND a.owner_user_id = v_uid) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  RETURN QUERY
  SELECT s.d, sum(s.i)::bigint, sum(s.c)::bigint, sum(s.g)::bigint, sum(s.b)::bigint FROM (
    SELECT (e.created_at AT TIME ZONE 'UTC')::date AS d,
      (e.event_type = 'impression')::int AS i, (e.event_type = 'click')::int AS c, (e.event_type = 'engagement')::int AS g, 0 AS b
    FROM ad_events e WHERE e.campaign_id = p_campaign_id AND e.created_at > now() - interval '90 days'
    UNION ALL
    SELECT (v.created_at AT TIME ZONE 'UTC')::date, 0, 0, 0, 1 FROM ad_conversions v
    WHERE v.campaign_id = p_campaign_id AND v.created_at > now() - interval '90 days'
  ) s GROUP BY s.d ORDER BY s.d DESC;
END $$;

CREATE FUNCTION public.admin_ad_revenue_report()
RETURNS TABLE (month date, placement public.ad_placement, currency_code text, payment_count bigint, revenue_minor bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT date_trunc('month', p.confirmed_at AT TIME ZONE 'UTC')::date, p.placement, p.currency_code, count(*), sum(p.amount_minor)::bigint
  FROM ad_payments p WHERE p.status = 'confirmed' GROUP BY 1, 2, 3 ORDER BY 1 DESC, 2;
END $$;

CREATE FUNCTION public.admin_ad_overview()
RETURNS TABLE (currency_code text, confirmed_minor bigint, awaiting_minor bigint, pending_review bigint,
               awaiting_payment bigint, running bigint, advertiser_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ad_require_admin();
  RETURN QUERY
  SELECT pr.currency_code,
    (SELECT coalesce(sum(p.amount_minor), 0)::bigint FROM ad_payments p WHERE p.status = 'confirmed' AND p.currency_code = pr.currency_code),
    (SELECT coalesce(sum(p.amount_minor), 0)::bigint FROM ad_payments p WHERE p.status = 'pending' AND p.currency_code = pr.currency_code),
    (SELECT count(*) FROM ad_campaigns c WHERE c.status = 'pending_review'),
    (SELECT count(*) FROM ad_campaigns c WHERE c.status = 'awaiting_payment'),
    (SELECT count(*) FROM ad_campaigns c WHERE c.status = 'active' AND current_date BETWEEN c.start_date AND c.end_date),
    (SELECT count(*) FROM advertisers)
  FROM (SELECT DISTINCT x.currency_code FROM ad_placement_prices x) pr;
END $$;

REVOKE EXECUTE ON FUNCTION public.ad_require_admin(), public.create_advertiser_account(public.advertiser_type, text, text, text, text),
  public.save_ad_campaign(public.ad_placement, text, text, date, date, text, text, text, text, text, text, text[], uuid),
  public.advertiser_set_campaign_state(uuid, text), public.admin_review_ad_campaign(uuid, boolean, text),
  public.admin_confirm_ad_payment(uuid, text), public.admin_set_ad_campaign_state(uuid, text, text),
  public.admin_set_ad_price(public.ad_placement, bigint, integer, integer, boolean),
  public.admin_update_ad_settings(boolean, text, integer), public.admin_set_advertiser_suspended(uuid, boolean),
  public.get_active_ads(public.ad_placement, text, text, text, integer), public.record_ad_event(uuid, public.ad_event_type, text),
  public.attribute_booking_to_ad(uuid, text), public.get_ad_campaign_stats(uuid), public.get_ad_campaign_daily(uuid),
  public.admin_ad_revenue_report(), public.admin_ad_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_advertiser_account(public.advertiser_type, text, text, text, text),
  public.save_ad_campaign(public.ad_placement, text, text, date, date, text, text, text, text, text, text, text[], uuid),
  public.advertiser_set_campaign_state(uuid, text), public.admin_review_ad_campaign(uuid, boolean, text),
  public.admin_confirm_ad_payment(uuid, text), public.admin_set_ad_campaign_state(uuid, text, text),
  public.admin_set_ad_price(public.ad_placement, bigint, integer, integer, boolean),
  public.admin_update_ad_settings(boolean, text, integer), public.admin_set_advertiser_suspended(uuid, boolean),
  public.attribute_booking_to_ad(uuid, text), public.get_ad_campaign_stats(uuid), public.get_ad_campaign_daily(uuid),
  public.admin_ad_revenue_report(), public.admin_ad_overview() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_active_ads(public.ad_placement, text, text, text, integer),
  public.record_ad_event(uuid, public.ad_event_type, text) TO anon, authenticated, service_role;
