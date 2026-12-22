CREATE TABLE public.reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
 provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 service_id uuid REFERENCES public.provider_services(id) ON DELETE SET NULL,
 service_name text NOT NULL,
 rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
 body text CHECK (char_length(body) <= 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_provider_date_idx ON public.reviews(provider_id, created_at DESC, id DESC);
CREATE INDEX reviews_customer_idx ON public.reviews(customer_id);
CREATE INDEX reviews_service_idx ON public.reviews(service_id);
REVOKE ALL ON public.reviews FROM anon, authenticated;
GRANT SELECT ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read booking reviews" ON public.reviews FOR SELECT TO authenticated USING (customer_id = (select auth.uid()) OR provider_id IN (SELECT id FROM public.provider_profiles WHERE owner_user_id = (select auth.uid())));

CREATE FUNCTION public.submit_booking_review(p_booking_id uuid, p_rating integer, p_body text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE; v_id uuid; v_owner uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
 SELECT * INTO b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
 IF NOT FOUND OR b.customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
 IF b.status <> 'completed' THEN RAISE EXCEPTION 'REVIEW_NOT_COMPLETE'; END IF;
 IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN RAISE EXCEPTION 'INVALID_RATING'; END IF;
 IF char_length(trim(p_body)) > 1000 THEN RAISE EXCEPTION 'REVIEW_TOO_LONG'; END IF;
 SELECT owner_user_id INTO v_owner FROM public.provider_profiles WHERE id = b.provider_id FOR UPDATE;
 IF v_owner = auth.uid() THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
 IF EXISTS (SELECT 1 FROM public.reviews WHERE booking_id = b.id) THEN RAISE EXCEPTION 'ALREADY_REVIEWED'; END IF;
 INSERT INTO public.reviews(booking_id, provider_id, customer_id, service_id, service_name, rating, body)
 VALUES (b.id, b.provider_id, auth.uid(), b.service_id, b.service_name, p_rating, nullif(trim(p_body), '')) RETURNING id INTO v_id;
 UPDATE public.provider_profiles SET rating_avg = (SELECT round(avg(rating), 2) FROM public.reviews WHERE provider_id = b.provider_id), rating_count = (SELECT count(*) FROM public.reviews WHERE provider_id = b.provider_id) WHERE id = b.provider_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.submit_booking_review(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_booking_review(uuid, integer, text) TO authenticated;

CREATE FUNCTION public.get_provider_reviews(p_provider_id uuid, p_service_id uuid DEFAULT NULL, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0)
RETURNS TABLE(id uuid, service_id uuid, service_name text, rating smallint, body text, created_at timestamptz, total_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT r.id, r.service_id, r.service_name, r.rating, r.body, r.created_at, count(*) OVER()
 FROM public.reviews r JOIN public.provider_profiles p ON p.id = r.provider_id
 WHERE p.id = p_provider_id AND p.is_active AND NOT p.is_sample AND (p_service_id IS NULL OR r.service_id = p_service_id)
 ORDER BY r.created_at DESC, r.id DESC LIMIT greatest(1, least(coalesce(p_limit,10),20)) OFFSET greatest(0, coalesce(p_offset,0));
$$;
REVOKE ALL ON FUNCTION public.get_provider_reviews(uuid, uuid, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_provider_reviews(uuid, uuid, integer, integer) TO anon, authenticated;