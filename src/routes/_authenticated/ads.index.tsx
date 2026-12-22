import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Megaphone, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";

import { LoadingBlock, PhaseBadge, StatTile } from "@/components/ads/shared";
import { Field, FormError, inputClass } from "@/components/forms/Field";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError } from "@/components/layout/RouteStates";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import type { Viewer } from "@/lib/account";
import {
  advertiserQuery, campaignPhase, clickRate, createAdvertiser, formatDay, myCampaignsQuery, placementInfo, todayIso,
  type AdvertiserType,
} from "@/lib/ads";
import { formatMoney } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ads/")({
  head: () => ({
    meta: [
      { title: "Your advertising | BUSTOP" },
      { name: "description", content: "Create and follow your BUSTOP ad campaigns." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdsHome,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function AdsHome() {
  const { userId } = Route.useRouteContext();
  const viewer = useViewer();
  const advertiser = useQuery(advertiserQuery(userId));
  return (
    <CustomerShell>
      <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
        {advertiser.isError ? (
          <p role="alert" className="rounded-3xl border p-6 text-center font-semibold">We couldn’t load your advertising. Please refresh.</p>
        ) : advertiser.isPending || !viewer ? (
          <LoadingBlock label="Loading your advertising" />
        ) : advertiser.data ? (
          <Dashboard advertiser={advertiser.data} />
        ) : (
          <Register viewer={viewer} userId={userId} />
        )}
      </div>
    </CustomerShell>
  );
}

function Register({ viewer, userId }: { viewer: Viewer; userId: string }) {
  const queryClient = useQueryClient();
  const hasBusiness = viewer.provider !== null;
  const [type, setType] = useState<AdvertiserType>(hasBusiness ? "business" : "external");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(viewer.email);
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: createAdvertiser,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: advertiserQuery(userId).queryKey }),
    onError: (e) => setError(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (type === "external" && name.trim().length < 2) return setError("Enter your company or brand name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid contact email.");
    if (website.trim() && !/^https?:\/\/\S+$/.test(website.trim())) return setError("Enter a website that starts with https://");
    create.mutate({ type, name: name.trim(), email: email.trim(), phone, website });
  }

  const chip = "rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-colors";
  return (
    <>
      <div className="flex size-14 items-center justify-center rounded-3xl bg-brand-soft">
        <Megaphone className="size-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-3xl font-extrabold md:text-4xl">Start advertising</h1>
      <p className="mt-1 text-muted-foreground">
        Set up your advertiser account once, then create as many campaigns as you like.{" "}
        <Link to="/advertise" className="font-semibold text-foreground underline">See ad types and prices</Link>
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Who is advertising">
          {hasBusiness ? (
            <button type="button" aria-pressed={type === "business"} onClick={() => setType("business")}
              className={cn(chip, type === "business" ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>
              My business on BUSTOP
              <span className="mt-0.5 block text-xs font-normal opacity-80">{viewer.provider?.display_name}</span>
            </button>
          ) : null}
          <button type="button" aria-pressed={type === "external"} onClick={() => setType("external")}
            className={cn(chip, type === "external" ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>
            A company or brand not listed here
            <span className="mt-0.5 block text-xs font-normal opacity-80">Banners and offers that open your website</span>
          </button>
        </div>
        {type === "external" ? (
          <Field label="Company or brand name" htmlFor="adv-name">
            <input id="adv-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization" className={inputClass} />
          </Field>
        ) : null}
        <Field label="Contact email" htmlFor="adv-email" hint="We use this for questions about your ads.">
          <input id="adv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="email" className={inputClass} />
        </Field>
        <Field label="Contact phone" htmlFor="adv-phone" hint="Optional.">
          <input id="adv-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} autoComplete="tel" className={inputClass} />
        </Field>
        {type === "external" ? (
          <Field label="Website" htmlFor="adv-website" hint="Optional.">
            <input id="adv-website" type="url" inputMode="url" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={300} placeholder="https://" className={inputClass} />
          </Field>
        ) : null}
        <FormError message={error} />
        <Button type="submit" disabled={create.isPending} className="h-12 rounded-full text-base">
          {create.isPending ? "Creating…" : "Create advertiser account"}
        </Button>
      </form>
    </>
  );
}

function Dashboard({ advertiser }: { advertiser: { id: string; name: string; advertiser_type: AdvertiserType; is_suspended: boolean } }) {
  const campaigns = useQuery(myCampaignsQuery(advertiser.id));
  const today = todayIso();
  const rows = campaigns.data ?? [];
  const totals = rows.reduce(
    (t, c) => ({ impressions: t.impressions + c.stats.impressions, clicks: t.clicks + c.stats.clicks, bookings: t.bookings + c.stats.bookings }),
    { impressions: 0, clicks: 0, bookings: 0 },
  );
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold md:text-4xl">Your advertising</h1>
          <p className="mt-1 truncate text-muted-foreground">
            {advertiser.name} · {advertiser.advertiser_type === "business" ? "Business on BUSTOP" : "Outside advertiser"}
          </p>
        </div>
        {advertiser.is_suspended ? null : (
          <Button asChild className="h-11 shrink-0 rounded-full">
            <Link to="/ads/new">
              <Plus className="size-4" aria-hidden="true" /> New campaign
            </Link>
          </Button>
        )}
      </div>
      {advertiser.is_suspended ? (
        <p role="alert" className="mt-4 rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          Your advertiser account is suspended, so your ads are not showing. Contact BUSTOP support.
        </p>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Views" value={totals.impressions.toLocaleString("en-NG")} />
        <StatTile label="Taps" value={totals.clicks.toLocaleString("en-NG")} />
        <StatTile label="Tap rate" value={clickRate(totals.impressions, totals.clicks)} />
        <StatTile label="Bookings" value={totals.bookings.toLocaleString("en-NG")} hint={advertiser.advertiser_type === "external" ? "For business ads only" : "From people who tapped an ad"} />
      </div>

      <h2 className="mt-8 text-2xl font-bold">Campaigns</h2>
      {campaigns.isPending ? (
        <div className="mt-4"><LoadingBlock label="Loading campaigns" /></div>
      ) : campaigns.isError ? (
        <p role="alert" className="mt-4 rounded-3xl border p-6 text-center font-semibold">We couldn’t load your campaigns. Please refresh.</p>
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed p-8 text-center">
          <p className="text-lg font-semibold">No campaigns yet</p>
          <p className="mt-1 text-muted-foreground">Create your first campaign to reach customers on BUSTOP.</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {rows.map((c) => (
            <li key={c.id}>
              <Link to="/ads/$campaignId" params={{ campaignId: c.id }} className="block rounded-3xl border bg-card p-4 shadow-card transition-colors hover:bg-accent">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold">{c.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {placementInfo(c.placement).label} · {formatDay(c.start_date)} – {formatDay(c.end_date)}
                    </p>
                  </div>
                  <PhaseBadge phase={campaignPhase(c.status, c.start_date, c.end_date, today)} />
                </div>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-sm">
                  <span><strong>{c.stats.impressions.toLocaleString("en-NG")}</strong> views</span>
                  <span><strong>{c.stats.clicks.toLocaleString("en-NG")}</strong> taps</span>
                  <span><strong>{c.stats.bookings.toLocaleString("en-NG")}</strong> bookings</span>
                  <span className="ml-auto font-bold">{formatMoney(Number(c.total_minor), c.currency_code)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
