import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

import { CampaignForm } from "@/components/ads/CampaignForm";
import { LoadingBlock } from "@/components/ads/shared";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError } from "@/components/layout/RouteStates";
import { adPricesQuery, advertiserQuery, campaignQuery } from "@/lib/ads";
import { categoriesQuery, citiesQuery } from "@/lib/marketplace";

export const Route = createFileRoute("/_authenticated/ads/new")({
  validateSearch: z.object({ edit: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Create an ad campaign | BUSTOP" },
      { name: "description", content: "Set up a BUSTOP ad campaign and send it for review." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NewCampaign,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function NewCampaign() {
  const { userId } = Route.useRouteContext();
  const { edit } = Route.useSearch();
  const navigate = Route.useNavigate();
  const advertiser = useQuery(advertiserQuery(userId));
  const prices = useQuery(adPricesQuery);
  const categories = useQuery(categoriesQuery);
  const cities = useQuery(citiesQuery);
  const existing = useQuery({ ...campaignQuery(edit ?? ""), enabled: Boolean(edit) });

  const failed = advertiser.isError || prices.isError || categories.isError || cities.isError || existing.isError;
  const ready = advertiser.data !== undefined && prices.data && categories.data && cities.data && (!edit || existing.data !== undefined);
  const campaign = existing.data?.campaign;
  const editable = !edit || (campaign && (campaign.status === "pending_review" || campaign.status === "rejected"));

  if (advertiser.data === null) return <Navigate to="/ads" replace />;

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 py-5 md:py-10">
        <Link to="/ads" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
          <ChevronLeft className="size-4" aria-hidden="true" /> Your advertising
        </Link>
        <h1 className="mb-6 mt-2 text-3xl font-extrabold md:text-4xl">{edit ? "Edit campaign" : "New campaign"}</h1>
        {failed ? (
          <p role="alert" className="rounded-3xl border p-6 text-center font-semibold">We couldn’t load this page. Please refresh.</p>
        ) : !ready || !advertiser.data || !prices.data || !categories.data || !cities.data ? (
          <LoadingBlock label="Loading" />
        ) : !editable ? (
          <p className="rounded-3xl border p-6 text-center font-semibold">This campaign can no longer be edited.</p>
        ) : advertiser.data.is_suspended ? (
          <p role="alert" className="rounded-3xl border p-6 text-center font-semibold">Your advertiser account is suspended. Contact BUSTOP support.</p>
        ) : (
          <CampaignForm
            key={campaign?.id ?? "new"}
            userId={userId}
            advertiserType={advertiser.data.advertiser_type}
            prices={prices.data}
            categories={categories.data}
            cities={cities.data}
            existing={campaign}
            onSaved={(id) => void navigate({ to: "/ads/$campaignId", params: { campaignId: id } })}
          />
        )}
      </div>
    </CustomerShell>
  );
}
