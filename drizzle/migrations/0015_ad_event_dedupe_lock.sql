-- Two requests arriving at the same moment could both pass the "already counted" check. Take a short lock per visitor,
-- campaign and event type so the same view, tap or follow-up is only ever counted once.
CREATE OR REPLACE FUNCTION public.record_ad_event(p_campaign_id uuid, p_event_type public.ad_event_type, p_session_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_owner uuid; v_gap interval;
BEGIN
  IF p_session_id IS NULL OR p_session_id !~ '^[A-Za-z0-9-]{16,64}$' THEN RETURN false; END IF;
  SELECT a.owner_user_id INTO v_owner FROM ad_campaigns c JOIN advertisers a ON a.id = c.advertiser_id
  WHERE c.id = p_campaign_id AND c.status = 'active' AND current_date BETWEEN c.start_date AND c.end_date AND NOT a.is_suspended;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_uid IS NOT NULL AND (v_uid = v_owner OR public.has_role(v_uid, 'admin')) THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_campaign_id::text || '|' || p_session_id || '|' || p_event_type::text, 0));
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