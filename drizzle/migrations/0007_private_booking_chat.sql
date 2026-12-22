CREATE TABLE public.booking_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
 sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
 body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
 read_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX booking_messages_thread_idx ON public.booking_messages(booking_id, created_at DESC, id DESC);
CREATE INDEX booking_messages_sender_idx ON public.booking_messages(sender_id);
GRANT SELECT ON public.booking_messages TO authenticated;
GRANT INSERT (id,booking_id,body) ON public.booking_messages TO authenticated;
GRANT UPDATE (read_at) ON public.booking_messages TO authenticated;
GRANT ALL ON public.booking_messages TO service_role;
ALTER TABLE public.booking_messages ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.is_booking_chat_participant(p_booking_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM public.bookings b JOIN public.provider_profiles p ON p.id=b.provider_id WHERE b.id=p_booking_id AND (b.customer_id=(SELECT auth.uid()) OR p.owner_user_id=(SELECT auth.uid())));
$$;
REVOKE ALL ON FUNCTION public.is_booking_chat_participant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_booking_chat_participant(uuid) TO authenticated;
CREATE POLICY "Booking participants read chat" ON public.booking_messages FOR SELECT TO authenticated USING (public.is_booking_chat_participant(booking_id));
CREATE POLICY "Booking participants send as themselves" ON public.booking_messages FOR INSERT TO authenticated WITH CHECK (sender_id=(SELECT auth.uid()) AND read_at IS NULL AND public.is_booking_chat_participant(booking_id));
CREATE POLICY "Recipients mark messages read" ON public.booking_messages FOR UPDATE TO authenticated USING (sender_id<>(SELECT auth.uid()) AND public.is_booking_chat_participant(booking_id)) WITH CHECK (sender_id<>(SELECT auth.uid()) AND read_at IS NOT NULL AND public.is_booking_chat_participant(booking_id));
ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_messages;
CREATE FUNCTION public.get_chat_threads(p_limit integer DEFAULT 30,p_offset integer DEFAULT 0) RETURNS TABLE(booking_id uuid,reference text,service_name text,other_name text,last_body text,last_at timestamptz,unread_count bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT b.id,b.reference,b.service_name,CASE WHEN b.customer_id=(SELECT auth.uid()) THEN p.display_name ELSE b.customer_name END,m.body,coalesce(m.created_at,b.created_at), (SELECT count(*) FROM public.booking_messages u WHERE u.booking_id=b.id AND u.sender_id<>(SELECT auth.uid()) AND u.read_at IS NULL)
 FROM public.bookings b JOIN public.provider_profiles p ON p.id=b.provider_id
 LEFT JOIN LATERAL (SELECT bm.body,bm.created_at FROM public.booking_messages bm WHERE bm.booking_id=b.id ORDER BY bm.created_at DESC,bm.id DESC LIMIT 1) m ON true
 WHERE b.customer_id=(SELECT auth.uid()) OR p.owner_user_id=(SELECT auth.uid())
 ORDER BY coalesce(m.created_at,b.created_at) DESC,b.id DESC LIMIT greatest(1,least(p_limit,50)) OFFSET greatest(0,p_offset);
$$;
REVOKE ALL ON FUNCTION public.get_chat_threads(integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_chat_threads(integer,integer) TO authenticated;