import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { ConfirmButton, LoadingBlock, PhaseBadge, StatTile } from "@/components/ads/shared";
import { Field, inputClass, OptionSelect } from "@/components/forms/Field";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError } from "@/components/layout/RouteStates";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useViewer } from "@/hooks/use-viewer";
import {
  ADMIN_PAGE_SIZE, adminAdvertisersQuery, adminCampaignsQuery, adminOverviewQuery, adminSetCampaignState, adPricesQuery,
  adSettingsQuery, campaignPhase, clickRate, confirmAdPayment, creativePreviewQuery, formatDay, placementInfo, PLACEMENTS,
  reviewCampaign, setAdPrice, setAdvertiserSuspended, todayIso, updateAdSettings, type AdPrice, type AdStatus, type Campaign,
} from "@/lib/ads";
import { formatMoney, minorToInput, parseMoneyInput } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "review", label: "Review" },
  { value: "payments", label: "Payments" },
  { value: "campaigns", label: "Campaigns" },
  { value: "advertisers", label: "Advertisers" },
  { value: "settings", label: "Prices and settings" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export const Route = createFileRoute("/_authenticated/admin/ads")({
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Advertising administration | BUSTOP" },
      { name: "description", content: "Review ads, confirm payments and set advertising prices." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminAds,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["ads"] });
}
const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
const textarea = cn(inputClass, "h-auto min-h-20 py-3");

function AdminAds() {
  const viewer = useViewer();
  const search = Route.useSearch();
  const tab: Tab = TABS.find((t) => t.value === search.tab)?.value ?? "overview";
  return (
    <CustomerShell>
      <div className="mx-auto max-w-5xl px-4 py-6 md:py-10">
        {!viewer ? (
          <LoadingBlock label="Loading" />
        ) : !viewer.isAdmin ? (
          <div className="rounded-3xl border p-8 text-center">
            <h1 className="text-2xl font-bold">This page is for BUSTOP administrators</h1>
            <p className="mt-2 text-muted-foreground">Your account doesn’t have access to it.</p>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold md:text-4xl">Advertising</h1>
            <nav aria-label="Advertising sections" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              {TABS.map((t) => (
                <Link
                  key={t.value}
                  to="/admin/ads"
                  search={{ tab: t.value }}
                  aria-current={tab === t.value ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors",
                    tab === t.value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
                  )}
                >
                  {t.label}
                </Link>
              ))}
            </nav>
            <div className="mt-6">
              {tab === "overview" ? <Overview /> : null}
              {tab === "review" ? <CampaignList status="pending_review" empty="No ads are waiting for review." /> : null}
              {tab === "payments" ? <CampaignList status="awaiting_payment" empty="No ads are waiting for payment." /> : null}
              {tab === "campaigns" ? <AllCampaigns /> : null}
              {tab === "advertisers" ? <Advertisers /> : null}
              {tab === "settings" ? <Settings /> : null}
            </div>
          </>
        )}
      </div>
    </CustomerShell>
  );
}

function Overview() {
  const { data, isPending, isError } = useQuery(adminOverviewQuery);
  if (isError) return <p role="alert" className="font-semibold">We couldn’t load the report. Please refresh.</p>;
  if (isPending) return <LoadingBlock label="Loading report" />;
  const first = data.totals[0];
  return (
    <>
      {first ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {data.totals.map((t) => (
            <StatTile key={`c-${t.currency}`} label="Ad revenue received" value={formatMoney(t.confirmedMinor, t.currency)} hint="Payments confirmed by an administrator" />
          ))}
          {data.totals.map((t) => (
            <StatTile key={`a-${t.currency}`} label="Waiting to be paid" value={formatMoney(t.awaitingMinor, t.currency)} hint="Approved, not yet paid" />
          ))}
          <StatTile label="Ads running today" value={String(first.running)} />
          <StatTile label="Waiting for review" value={String(first.pendingReview)} />
          <StatTile label="Waiting for payment" value={String(first.awaitingPayment)} />
          <StatTile label="Advertisers" value={String(first.advertisers)} />
        </div>
      ) : null}
      <h2 className="mt-8 text-2xl font-bold">Revenue by month</h2>
      {data.revenue.length === 0 ? (
        <p className="mt-4 rounded-3xl border border-dashed p-6 text-center text-muted-foreground">No ad payments have been confirmed yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-3xl border bg-card">
          <table className="w-full min-w-[28rem] text-sm">
            <caption className="sr-only">Confirmed ad revenue by month and ad type</caption>
            <thead className="text-left text-muted-foreground">
              <tr><th className="px-4 py-3 font-medium">Month</th><th className="px-4 py-3 font-medium">Ad type</th><th className="px-4 py-3 font-medium">Payments</th><th className="px-4 py-3 font-medium">Revenue</th></tr>
            </thead>
            <tbody>
              {data.revenue.map((r) => (
                <tr key={`${r.month}-${r.placement}-${r.currency}`} className="border-t">
                  <td className="px-4 py-3 font-semibold">
                    {new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${r.month}T00:00:00Z`))}
                  </td>
                  <td className="px-4 py-3">{placementInfo(r.placement).label}</td>
                  <td className="px-4 py-3">{r.payments}</td>
                  <td className="px-4 py-3 font-semibold">{formatMoney(r.revenueMinor, r.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Pager({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-3">
      <Button variant="outline" className="rounded-full" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
      <Button variant="outline" className="rounded-full" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
    </nav>
  );
}

function CampaignList({ status, empty }: { status: AdStatus | "all"; empty: string }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError } = useQuery(adminCampaignsQuery(status, page));
  if (isError) return <p role="alert" className="font-semibold">We couldn’t load campaigns. Please refresh.</p>;
  if (isPending) return <LoadingBlock label="Loading campaigns" />;
  if (data.campaigns.length === 0) return <p className="rounded-3xl border border-dashed p-6 text-center text-muted-foreground">{empty}</p>;
  return (
    <>
      <ul className="grid gap-4">
        {data.campaigns.map((c) => (
          <li key={c.id}><AdminCampaign campaign={c} /></li>
        ))}
      </ul>
      <Pager page={page} total={data.total} onPage={setPage} />
    </>
  );
}

const STATUS_FILTERS: { value: AdStatus | "all"; label: string }[] = [
  { value: "all", label: "All campaigns" },
  { value: "active", label: "Paid and scheduled, running or ended" },
  { value: "paused", label: "Paused" },
  { value: "pending_review", label: "Waiting for review" },
  { value: "awaiting_payment", label: "Waiting for payment" },
  { value: "rejected", label: "Needs changes" },
  { value: "cancelled", label: "Cancelled" },
];

function AllCampaigns() {
  const [status, setStatus] = useState<AdStatus | "all">("all");
  return (
    <>
      <OptionSelect id="admin-status" value={status} onChange={(v) => setStatus(v as AdStatus | "all")} placeholder="Filter" options={STATUS_FILTERS} className="mb-4 md:w-80" />
      <CampaignList key={status} status={status} empty="No campaigns match." />
    </>
  );
}

function AdminCampaign({ campaign: c }: { campaign: Campaign }) {
  const refresh = useRefresh();
  const settings = useQuery(adSettingsQuery);
  const picture = useQuery(creativePreviewQuery(c.image_path));
  const [note, setNote] = useState("");
  const done = async (message: string) => {
    await refresh();
    toast.success(message);
  };
  const review = useMutation({ mutationFn: reviewCampaign, onSuccess: (_d, v) => done(v.approve ? "Ad approved" : "Ad sent back"), onError: fail });
  const pay = useMutation({ mutationFn: confirmAdPayment, onSuccess: () => done("Payment recorded and ad started"), onError: fail });
  const state = useMutation({ mutationFn: adminSetCampaignState, onSuccess: () => done("Campaign updated"), onError: fail });
  const busy = review.isPending || pay.isPending || state.isPending;
  const phase = campaignPhase(c.status, c.start_date, c.end_date, todayIso());
  const noteId = `note-${c.id}`;

  return (
    <article className="rounded-3xl border bg-card p-5 shadow-card" data-testid="admin-campaign">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-bold">{c.name}</h3>
          <p className="text-sm text-muted-foreground">
            {c.advertiser?.name ?? "Advertiser"} · {c.advertiser?.advertiser_type === "business" ? "Business on BUSTOP" : "Outside advertiser"} · {c.advertiser?.contact_email}
          </p>
        </div>
        <PhaseBadge phase={phase} />
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-2xl bg-surface p-4">
        <div className="min-w-0">
          <p className="font-semibold">{c.headline}</p>
          {c.body ? <p className="mt-1 text-sm text-muted-foreground">{c.body}</p> : null}
          {c.cta_label ? <p className="mt-1 text-sm">Button: {c.cta_label}</p> : null}
          <p className="mt-2 break-all text-sm">
            Leads to: <strong>{c.destination_url ?? c.provider?.display_name ?? "the advertiser’s business page"}</strong>
          </p>
        </div>
        {picture.data ? <img src={picture.data} alt="Ad picture" className="size-24 shrink-0 rounded-2xl object-cover" /> : null}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-4">
        <div><dt className="text-muted-foreground">Ad type</dt><dd className="font-semibold">{placementInfo(c.placement).label}</dd></div>
        <div><dt className="text-muted-foreground">Dates</dt><dd className="font-semibold">{formatDay(c.start_date)} – {formatDay(c.end_date)}</dd></div>
        <div><dt className="text-muted-foreground">Price</dt><dd className="font-semibold">{formatMoney(Number(c.total_minor), c.currency_code)}</dd></div>
        <div><dt className="text-muted-foreground">Shown to</dt><dd className="font-semibold">{c.category?.name ?? "Any service"} · {c.city?.name ?? "Every city"}</dd></div>
        {c.keywords.length > 0 ? <div className="col-span-2"><dt className="text-muted-foreground">Search words</dt><dd className="font-semibold">{c.keywords.join(", ")}</dd></div> : null}
        {c.payment ? (
          <div className="col-span-2"><dt className="text-muted-foreground">Payment</dt><dd className="font-semibold">
            <span className="font-mono">{c.payment.reference}</span> · {c.payment.status === "confirmed" && c.payment.confirmed_at ? `Paid ${formatDay(c.payment.confirmed_at)}` : c.payment.status === "pending" ? "Not paid" : "Cancelled"}
          </dd></div>
        ) : null}
        {c.status === "active" || c.status === "paused" ? (
          <div className="col-span-2"><dt className="text-muted-foreground">Results</dt><dd className="font-semibold">
            {c.stats.impressions} views · {c.stats.clicks} taps ({clickRate(c.stats.impressions, c.stats.clicks)}) · {c.stats.bookings} bookings
          </dd></div>
        ) : null}
      </dl>
      {c.review_note ? <p className="mt-3 text-sm text-muted-foreground">Note to advertiser: {c.review_note}</p> : null}

      {c.status === "pending_review" ? (
        <div className="mt-4 grid gap-3 border-t pt-4">
          <Field label="Note to the advertiser" htmlFor={noteId} hint="Required when sending an ad back.">
            <textarea id={noteId} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={textarea} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11 rounded-full" disabled={busy} onClick={() => review.mutate({ campaignId: c.id, approve: true, note })}>Approve</Button>
            <Button variant="outline" className="h-11 rounded-full" disabled={busy} onClick={() => (note.trim() ? review.mutate({ campaignId: c.id, approve: false, note }) : toast.error("Explain what needs to change."))}>Send back</Button>
          </div>
        </div>
      ) : null}

      {c.status === "awaiting_payment" ? (
        <div className="mt-4 grid gap-3 border-t pt-4">
          {settings.data && !settings.data.manual_payment_enabled ? (
            <p className="rounded-2xl bg-surface px-4 py-3 text-sm text-muted-foreground">
              Bank-transfer payment is switched off, and online payment isn’t connected yet, so this ad can’t be started.
            </p>
          ) : (
            <>
              <Field label="Payment note" htmlFor={noteId} hint="Optional, for example the bank and date of the transfer.">
                <input id={noteId} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={inputClass} />
              </Field>
              <p className="text-sm text-muted-foreground">Only mark this as paid after you have seen the money in the bank account.</p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {settings.data?.manual_payment_enabled ? (
              <Button className="h-11 rounded-full" disabled={busy} onClick={() => pay.mutate({ campaignId: c.id, note })}>Mark as paid and start ad</Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {c.status === "active" && phase !== "ended" ? (
          <Button variant="outline" className="h-11 rounded-full" disabled={busy} onClick={() => state.mutate({ campaignId: c.id, action: "pause" })}>Pause ad</Button>
        ) : null}
        {c.status === "paused" ? (
          <Button variant="outline" className="h-11 rounded-full" disabled={busy} onClick={() => state.mutate({ campaignId: c.id, action: "resume" })}>Resume ad</Button>
        ) : null}
        {c.status !== "cancelled" && phase !== "ended" ? (
          <ConfirmButton
            trigger="Stop campaign"
            title="Stop this campaign?"
            description="The ad stops showing straight away and can’t be restarted. Any refund has to be arranged with the advertiser separately."
            confirmLabel="Stop campaign"
            disabled={busy}
            onConfirm={() => state.mutate({ campaignId: c.id, action: "cancel" })}
          />
        ) : null}
      </div>
    </article>
  );
}

function Advertisers() {
  const refresh = useRefresh();
  const [page, setPage] = useState(1);
  const { data, isPending, isError } = useQuery(adminAdvertisersQuery(page));
  const suspend = useMutation({
    mutationFn: setAdvertiserSuspended,
    onSuccess: async (_d, v) => {
      await refresh();
      toast.success(v.suspended ? "Advertiser suspended" : "Advertiser restored");
    },
    onError: fail,
  });
  if (isError) return <p role="alert" className="font-semibold">We couldn’t load advertisers. Please refresh.</p>;
  if (isPending) return <LoadingBlock label="Loading advertisers" />;
  if (data.advertisers.length === 0) return <p className="rounded-3xl border border-dashed p-6 text-center text-muted-foreground">No advertisers yet.</p>;
  return (
    <>
      <ul className="grid gap-3">
        {data.advertisers.map((a) => (
          <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card">
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold">{a.name}</p>
              <p className="truncate text-sm text-muted-foreground">
                {a.advertiser_type === "business" ? "Business on BUSTOP" : "Outside advertiser"} · {a.contact_email}
                {a.contact_phone ? ` · ${a.contact_phone}` : ""}
              </p>
              <p className="text-xs text-muted-foreground">Joined {formatDay(a.created_at)}{a.is_suspended ? " · Suspended: ads hidden" : ""}</p>
            </div>
            <Button variant="outline" className="h-11 rounded-full" disabled={suspend.isPending} onClick={() => suspend.mutate({ advertiserId: a.id, suspended: !a.is_suspended })}>
              {a.is_suspended ? "Restore" : "Suspend"}
            </Button>
          </li>
        ))}
      </ul>
      <Pager page={page} total={data.total} onPage={setPage} />
    </>
  );
}

function PriceRow({ price }: { price: AdPrice }) {
  const refresh = useRefresh();
  const info = placementInfo(price.placement);
  const [amount, setAmount] = useState(minorToInput(price.price_per_day_minor === null ? null : Number(price.price_per_day_minor)));
  const [min, setMin] = useState(String(price.min_days));
  const [max, setMax] = useState(String(price.max_days));
  const [enabled, setEnabled] = useState(price.is_enabled);
  const save = useMutation({
    mutationFn: setAdPrice,
    onSuccess: async () => {
      await refresh();
      toast.success(`${info.label} saved`);
    },
    onError: fail,
  });
  function onSave() {
    const minor = amount.trim() ? parseMoneyInput(amount) : null;
    const minDays = Number(min);
    const maxDays = Number(max);
    if (amount.trim() && (minor === null || minor <= 0)) {
      toast.error("Enter a price above zero.");
      return;
    }
    if (enabled && minor === null) {
      toast.error("Set a price before putting this ad type on sale.");
      return;
    }
    if (!Number.isInteger(minDays) || !Number.isInteger(maxDays) || minDays < 1 || maxDays < minDays || maxDays > 365) {
      toast.error("Enter a shortest and longest run between 1 and 365 days.");
      return;
    }
    save.mutate({ placement: price.placement, pricePerDayMinor: minor, minDays, maxDays, enabled });
  }
  const id = `price-${price.placement}`;
  return (
    <li className="grid gap-3 rounded-3xl border bg-card p-5 shadow-card" data-testid={id}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{info.label}</h3>
          <p className="text-sm text-muted-foreground">{info.where}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label={`${info.label} on sale`} /> On sale
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`Price a day (${price.currency_code})`} htmlFor={`${id}-amount`}>
          <input id={`${id}-amount`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} maxLength={14} className={inputClass} />
        </Field>
        <Field label="Shortest run (days)" htmlFor={`${id}-min`}>
          <input id={`${id}-min`} inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} maxLength={3} className={inputClass} />
        </Field>
        <Field label="Longest run (days)" htmlFor={`${id}-max`}>
          <input id={`${id}-max`} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} maxLength={3} className={inputClass} />
        </Field>
      </div>
      <Button className="h-11 justify-self-start rounded-full" disabled={save.isPending} onClick={onSave}>
        {save.isPending ? "Saving…" : `Save ${info.label.toLowerCase()}`}
      </Button>
    </li>
  );
}

function SettingsForm({ initial }: { initial: { manual_payment_enabled: boolean; payment_instructions: string | null; attribution_window_days: number } }) {
  const refresh = useRefresh();
  const [manual, setManual] = useState(initial.manual_payment_enabled);
  const [instructions, setInstructions] = useState(initial.payment_instructions ?? "");
  const [windowDays, setWindowDays] = useState(String(initial.attribution_window_days));
  const save = useMutation({
    mutationFn: updateAdSettings,
    onSuccess: async () => {
      await refresh();
      toast.success("Payment settings saved");
    },
    onError: fail,
  });
  return (
    <section className="grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block font-semibold">Accept bank transfers</span>
          <span className="block text-sm text-muted-foreground">An administrator marks each ad as paid after checking the bank account.</span>
        </span>
        <Switch checked={manual} onCheckedChange={setManual} aria-label="Accept bank transfers" />
      </label>
      <Field label="Bank transfer details shown to advertisers" htmlFor="ad-instructions" hint="Bank name, account name and account number.">
        <textarea id="ad-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={1000} className={textarea} />
      </Field>
      <Field label="Days a booking counts for an ad" htmlFor="ad-window" hint="A booking made within this many days of tapping an ad is credited to it (1 to 30).">
        <input id="ad-window" inputMode="numeric" value={windowDays} onChange={(e) => setWindowDays(e.target.value)} maxLength={2} className={cn(inputClass, "sm:w-40")} />
      </Field>
      <Button
        className="h-11 justify-self-start rounded-full"
        disabled={save.isPending}
        onClick={() => {
          const days = Number(windowDays);
          if (!Number.isInteger(days) || days < 1 || days > 30) {
            toast.error("Choose between 1 and 30 days.");
            return;
          }
          save.mutate({ manualPayment: manual, instructions, windowDays: days });
        }}
      >
        {save.isPending ? "Saving…" : "Save payment settings"}
      </Button>
    </section>
  );
}

function Settings() {
  const prices = useQuery(adPricesQuery);
  const settings = useQuery(adSettingsQuery);
  if (prices.isError || settings.isError) return <p role="alert" className="font-semibold">We couldn’t load the settings. Please refresh.</p>;
  if (!prices.data || !settings.data) return <LoadingBlock label="Loading settings" />;
  return (
    <>
      <h2 className="text-2xl font-bold">Prices</h2>
      <p className="mt-1 text-muted-foreground">An ad type can be bought only when it has a price and is on sale. Changes apply to new campaigns.</p>
      <ul className="mt-4 grid gap-4">
        {PLACEMENTS.map((info) => {
          const price = prices.data.find((p) => p.placement === info.value);
          return price ? <PriceRow key={`${info.value}-${price.price_per_day_minor}-${price.is_enabled}-${price.min_days}-${price.max_days}`} price={price} /> : null;
        })}
      </ul>
      <h2 className="mt-8 text-2xl font-bold">Payment</h2>
      <div className="mt-4">
        <SettingsForm key={JSON.stringify(settings.data)} initial={settings.data} />
      </div>
    </>
  );
}
