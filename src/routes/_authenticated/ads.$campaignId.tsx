import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import { ConfirmButton, LoadingBlock, PhaseBadge, StatTile } from "@/components/ads/shared";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError } from "@/components/layout/RouteStates";
import { Button } from "@/components/ui/button";
import {
  adSettingsQuery, campaignPhase, campaignQuery, clickRate, creativePreviewQuery, formatDay, placementInfo,
  setCampaignState, todayIso,
} from "@/lib/ads";
import { formatMoney } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/ads/$campaignId")({
  head: () => ({
    meta: [
      { title: "Ad campaign | BUSTOP" },
      { name: "description", content: "Follow the results of your BUSTOP ad campaign." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CampaignPage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function CampaignPage() {
  const { campaignId } = Route.useParams();
  const queryClient = useQueryClient();
  const detail = useQuery(campaignQuery(campaignId));
  const settings = useQuery(adSettingsQuery);
  const campaign = detail.data?.campaign;
  const picture = useQuery(creativePreviewQuery(campaign?.image_path ?? null));
  const change = useMutation({
    mutationFn: (action: "pause" | "resume" | "cancel") => setCampaignState(campaignId, action),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["ads", "campaigns"] });
      toast.success("Campaign updated");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  return (
    <CustomerShell>
      <div className="mx-auto max-w-3xl px-4 py-5 md:py-10">
        <Link to="/ads" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
          <ChevronLeft className="size-4" aria-hidden="true" /> Your advertising
        </Link>
        {detail.isError ? (
          <p role="alert" className="mt-4 rounded-3xl border p-6 text-center font-semibold">We couldn’t load this campaign. Please refresh.</p>
        ) : detail.isPending ? (
          <div className="mt-4"><LoadingBlock label="Loading campaign" /></div>
        ) : !campaign ? (
          <p className="mt-4 rounded-3xl border p-6 text-center font-semibold">We couldn’t find that campaign.</p>
        ) : (
          (() => {
            const phase = campaignPhase(campaign.status, campaign.start_date, campaign.end_date, todayIso());
            const info = placementInfo(campaign.placement);
            const leadsToBusiness = campaign.destination_url === null;
            const s = campaign.stats;
            return (
              <>
                <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <h1 className="min-w-0 text-3xl font-extrabold md:text-4xl">{campaign.name}</h1>
                  <PhaseBadge phase={phase} />
                </div>
                <p className="mt-1 text-muted-foreground">
                  {info.label} · {formatDay(campaign.start_date)} – {formatDay(campaign.end_date)} ·{" "}
                  {formatMoney(Number(campaign.total_minor), campaign.currency_code)}
                </p>

                {campaign.status === "rejected" && campaign.review_note ? (
                  <p role="alert" className="mt-4 rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
                    BUSTOP asked for changes: {campaign.review_note}
                  </p>
                ) : null}
                {campaign.status === "pending_review" ? (
                  <p className="mt-4 rounded-2xl bg-surface px-4 py-3 text-sm text-muted-foreground">
                    BUSTOP is reviewing this ad. You’ll get a notification when it is approved, and pay only then.
                  </p>
                ) : null}

                {campaign.status === "awaiting_payment" && campaign.payment ? (
                  <section className="mt-4 rounded-3xl bg-brand p-5 text-brand-foreground" data-testid="ad-payment">
                    <h2 className="text-xl font-bold">Pay to start your ad</h2>
                    <p className="mt-1 font-display text-3xl font-extrabold">
                      {formatMoney(Number(campaign.payment.amount_minor), campaign.payment.currency_code)}
                    </p>
                    <p className="mt-2 text-sm">
                      Payment reference: <strong className="font-mono">{campaign.payment.reference}</strong>
                    </p>
                    {settings.data?.manual_payment_enabled && settings.data.payment_instructions ? (
                      <>
                        <p className="mt-3 whitespace-pre-line text-sm">{settings.data.payment_instructions}</p>
                        <p className="mt-3 text-sm">
                          Pay by bank transfer and put the reference in the transfer description. Your ad starts once BUSTOP confirms the payment.
                        </p>
                      </>
                    ) : (
                      <p className="mt-3 text-sm">
                        Payment details aren’t available yet. BUSTOP will contact you at your advertiser email with how to pay; your ad won’t run or be charged before then.
                      </p>
                    )}
                  </section>
                ) : null}

                <section className="mt-6 rounded-3xl border bg-card p-5 shadow-card">
                  <h2 className="text-xl font-bold">Your ad</h2>
                  <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-bold">{campaign.headline}</p>
                      {campaign.body ? <p className="mt-1 text-sm text-muted-foreground">{campaign.body}</p> : null}
                      {campaign.cta_label ? <p className="mt-1 text-sm font-semibold">Button: {campaign.cta_label}</p> : null}
                    </div>
                    {picture.data ? <img src={picture.data} alt="Ad picture" className="size-20 shrink-0 rounded-2xl object-cover" /> : null}
                  </div>
                  <dl className="mt-4 grid gap-2 border-t pt-4 text-sm sm:grid-cols-2">
                    <div><dt className="text-muted-foreground">Leads to</dt><dd className="break-all font-semibold">{campaign.destination_url ?? campaign.provider?.display_name ?? "Your business page"}</dd></div>
                    <div><dt className="text-muted-foreground">Category</dt><dd className="font-semibold">{campaign.category?.name ?? "Any service"}</dd></div>
                    <div><dt className="text-muted-foreground">City</dt><dd className="font-semibold">{campaign.city?.name ?? "Every city"}</dd></div>
                    {info.usesKeywords ? (
                      <div><dt className="text-muted-foreground">Search words</dt><dd className="font-semibold">{campaign.keywords.length > 0 ? campaign.keywords.join(", ") : "Every search"}</dd></div>
                    ) : null}
                  </dl>
                </section>

                <h2 className="mt-8 text-2xl font-bold">Results</h2>
                <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                  <StatTile label="Views" value={s.impressions.toLocaleString("en-NG")} />
                  <StatTile label="Taps" value={s.clicks.toLocaleString("en-NG")} />
                  <StatTile label="Tap rate" value={clickRate(s.impressions, s.clicks)} />
                  {leadsToBusiness ? (
                    <>
                      <StatTile label="Booking forms opened" value={s.engagements.toLocaleString("en-NG")} hint="After tapping this ad" />
                      <StatTile label="Bookings" value={s.bookings.toLocaleString("en-NG")} hint="Made after tapping this ad" />
                      <StatTile
                        label="Completed bookings"
                        value={s.completed.toLocaleString("en-NG")}
                        hint={s.completed > 0 ? `Worth ${formatMoney(s.bookingValueMinor, campaign.currency_code)}` : "Counted when the job is done"}
                      />
                    </>
                  ) : null}
                </div>
                {!leadsToBusiness ? (
                  <p className="mt-3 text-sm text-muted-foreground">This ad opens your own website, so BUSTOP can’t see what happens after the tap.</p>
                ) : null}

                {detail.data && detail.data.daily.length > 0 ? (
                  <div className="mt-4 overflow-x-auto rounded-3xl border bg-card">
                    <table className="w-full min-w-[26rem] text-sm">
                      <caption className="sr-only">Results by day</caption>
                      <thead className="text-left text-muted-foreground">
                        <tr><th className="px-4 py-3 font-medium">Day</th><th className="px-4 py-3 font-medium">Views</th><th className="px-4 py-3 font-medium">Taps</th><th className="px-4 py-3 font-medium">Forms</th><th className="px-4 py-3 font-medium">Bookings</th></tr>
                      </thead>
                      <tbody>
                        {detail.data.daily.map((d) => (
                          <tr key={d.day} className="border-t">
                            <td className="px-4 py-3 font-semibold">{formatDay(d.day)}</td>
                            <td className="px-4 py-3">{d.impressions}</td><td className="px-4 py-3">{d.clicks}</td>
                            <td className="px-4 py-3">{d.engagements}</td><td className="px-4 py-3">{d.bookings}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-4 rounded-3xl border border-dashed p-6 text-center text-muted-foreground">
                    No views yet. Results appear here once your ad is running.
                  </p>
                )}

                <div className="mt-6 flex flex-wrap gap-2">
                  {campaign.status === "pending_review" || campaign.status === "rejected" ? (
                    <Button asChild className="h-11 rounded-full">
                      <Link to="/ads/new" search={{ edit: campaign.id }}>Edit campaign</Link>
                    </Button>
                  ) : null}
                  {campaign.status === "active" && phase !== "ended" ? (
                    <Button variant="outline" className="h-11 rounded-full" disabled={change.isPending} onClick={() => change.mutate("pause")}>Pause ad</Button>
                  ) : null}
                  {campaign.status === "paused" ? (
                    <Button className="h-11 rounded-full" disabled={change.isPending} onClick={() => change.mutate("resume")}>Resume ad</Button>
                  ) : null}
                  {campaign.status === "pending_review" || campaign.status === "rejected" || campaign.status === "awaiting_payment" ? (
                    <ConfirmButton
                      trigger="Cancel campaign"
                      title="Cancel this campaign?"
                      description="It won’t be reviewed or shown, and you won’t be charged. This can’t be undone."
                      confirmLabel="Cancel campaign"
                      disabled={change.isPending}
                      onConfirm={() => change.mutate("cancel")}
                    />
                  ) : null}
                </div>
                {campaign.status === "paused" ? (
                  <p className="mt-2 text-sm text-muted-foreground">Pausing doesn’t extend the end date.</p>
                ) : null}
              </>
            );
          })()
        )}
      </div>
    </CustomerShell>
  );
}
