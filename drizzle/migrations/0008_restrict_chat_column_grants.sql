REVOKE ALL ON public.booking_messages FROM anon, authenticated;
GRANT SELECT ON public.booking_messages TO authenticated;
GRANT INSERT (id,booking_id,body) ON public.booking_messages TO authenticated;
GRANT UPDATE (read_at) ON public.booking_messages TO authenticated;