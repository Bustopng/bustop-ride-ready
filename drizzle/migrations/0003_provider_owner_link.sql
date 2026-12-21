ALTER TABLE public.provider_profiles
  ADD CONSTRAINT provider_profiles_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.hide_orphaned_provider() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.owner_user_id IS NOT NULL AND NEW.owner_user_id IS NULL THEN NEW.is_active = false; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER provider_profiles_hide_orphaned BEFORE UPDATE OF owner_user_id ON public.provider_profiles
  FOR EACH ROW EXECUTE FUNCTION public.hide_orphaned_provider();