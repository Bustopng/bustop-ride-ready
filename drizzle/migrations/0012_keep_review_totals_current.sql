CREATE FUNCTION public.refresh_deleted_review_rating() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 PERFORM 1 FROM public.provider_profiles WHERE id = OLD.provider_id FOR UPDATE;
 UPDATE public.provider_profiles SET rating_avg = coalesce((SELECT round(avg(rating),2) FROM public.reviews WHERE provider_id = OLD.provider_id),0), rating_count = (SELECT count(*) FROM public.reviews WHERE provider_id = OLD.provider_id) WHERE id = OLD.provider_id;
 RETURN OLD;
END; $$;
REVOKE ALL ON FUNCTION public.refresh_deleted_review_rating() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER reviews_refresh_after_delete AFTER DELETE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.refresh_deleted_review_rating();