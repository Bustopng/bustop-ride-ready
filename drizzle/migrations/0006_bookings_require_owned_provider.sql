CREATE FUNCTION public.bookings_require_owner() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM provider_profiles p WHERE p.id = NEW.provider_id AND p.owner_user_id IS NOT NULL AND NOT p.is_sample) THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER bookings_require_owner BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.bookings_require_owner();