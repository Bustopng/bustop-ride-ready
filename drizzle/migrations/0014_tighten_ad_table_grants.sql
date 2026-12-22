-- New tables inherit broad default privileges; row-level security already blocks writes, but keep the grants as narrow as the policies.
REVOKE ALL ON public.advertisers, public.ad_campaigns, public.ad_payments, public.ad_settings, public.ad_placement_prices,
  public.ad_events, public.ad_conversions FROM anon, authenticated;
GRANT SELECT ON public.advertisers, public.ad_campaigns, public.ad_payments, public.ad_settings TO authenticated;
GRANT SELECT ON public.ad_placement_prices TO anon, authenticated;