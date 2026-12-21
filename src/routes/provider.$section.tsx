import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { ProviderSettings } from "@/components/account/ProviderSettings";
import { HoursEditor } from "@/components/provider/HoursEditor";
import { ProviderBookings } from "@/components/provider/ProviderBookings";
import { ServiceManager } from "@/components/provider/ServiceManager";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { providerAccountQuery } from "@/lib/account";
import { categoriesQuery, citiesQuery } from "@/lib/marketplace";
import { PROVIDER_SECTIONS } from "@/lib/provider-nav";

export const Route = createFileRoute("/provider/$section")({
  loader: async ({ params, context }) => {
    const section = PROVIDER_SECTIONS.find((s) => s.slug === params.section);
    if (!section) throw notFound();
    if (section.slug === "settings" || section.slug === "services") {
      await Promise.all([
        context.queryClient.ensureQueryData(categoriesQuery),
        context.queryClient.ensureQueryData(citiesQuery),
      ]);
    }
    return { label: section.label, summary: section.summary };
  },
  head: ({ loaderData }) => {
    const label = loaderData?.label ?? "Provider space";
    const description = loaderData?.summary ?? "Manage your service business on BUSTOP.";
    return {
      meta: [
        { title: `${label} | BUSTOP for providers` },
        { name: "description", content: description },
        { property: "og:title", content: `${label} | BUSTOP for providers` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: ProviderSectionPage,
  errorComponent: () => (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">We couldn't load this</h1>
      <Link to="/provider" className="mt-4 inline-block font-semibold underline">
        Back to Overview
      </Link>
    </div>
  ),
  notFoundComponent: () => (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">That section doesn't exist</h1>
      <Link to="/provider" className="mt-4 inline-block font-semibold underline">
        Back to Overview
      </Link>
    </div>
  ),
});

const LIVE_SECTIONS = ["settings", "services", "calendar", "bookings"];

function ProviderSectionPage() {
  const { section: slug } = Route.useParams();
  const viewer = useViewer();
  const { data: account } = useQuery({
    ...providerAccountQuery(viewer?.id ?? ""),
    enabled: Boolean(viewer?.provider) && LIVE_SECTIONS.includes(slug),
  });
  const section = PROVIDER_SECTIONS.find((s) => s.slug === slug);
  if (!section) return null;

  if (viewer === undefined) {
    return <div className="mx-auto mt-10 h-64 max-w-md animate-pulse rounded-3xl bg-secondary" aria-label="Loading" />;
  }

  // Provider tools are for people with a provider account.
  if (!viewer?.provider) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center md:py-28">
        <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
          <section.icon className="size-7" aria-hidden="true" />
        </div>
        <h1 className="mt-6 text-3xl font-extrabold">{section.label}</h1>
        <p className="mt-2 text-muted-foreground">{section.summary}</p>
        <Button asChild className="mt-6 h-12 rounded-full px-6">
          <Link to="/become-a-provider">Create your provider account</Link>
        </Button>
      </div>
    );
  }

  if (LIVE_SECTIONS.includes(slug)) {
    if (!account) {
      return <div className="mx-auto mt-10 h-64 max-w-md animate-pulse rounded-3xl bg-secondary" aria-label="Loading" />;
    }
    if (slug === "bookings") return <ProviderBookings providerId={account.id} />;
    if (slug === "services") return <ServiceManager account={account} />;
    if (slug === "calendar") return <HoursEditor account={account} />;
    return <ProviderSettings key={`${account.id}-${account.service_location_type}`} account={account} />;
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center md:py-28">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
        <section.icon className="size-7" aria-hidden="true" />
      </div>
      <h1 className="mt-6 text-3xl font-extrabold">{section.label}</h1>
      <p className="mt-2 text-muted-foreground">{section.summary}</p>
      <p className="mt-6 rounded-full bg-secondary px-4 py-2 text-sm font-semibold">Coming in a later release</p>
    </div>
  );
}
