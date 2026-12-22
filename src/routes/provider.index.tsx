import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Building2, Check, Circle, ExternalLink, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { providerBookingsQuery } from "@/lib/bookings";
import { providerAccountQuery, type Viewer } from "@/lib/account";
import { PROVIDER_SECTIONS } from "@/lib/provider-nav";

export const Route = createFileRoute("/provider/")({
  head: () => ({
    meta: [
      { title: "List your business on BUSTOP | For providers" },
      {
        name: "description",
        content:
          "Independent professionals and businesses use BUSTOP to get found, manage bookings, staff and earnings across Nigeria.",
      },
      { property: "og:title", content: "List your business on BUSTOP" },
      {
        property: "og:description",
        content: "Get found, manage bookings and grow your service business across Nigeria.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProviderOverview,
});

const types = [
  {
    icon: UserRound,
    title: "Independent professional",
    body: "Your own profile, services, prices, availability and coverage area. Free to list.",
  },
  {
    icon: Building2,
    title: "Business",
    body: "A business profile with staff, branches, schedules, booking assignment and analytics.",
  },
] as const;

function ProviderOverview() {
  const viewer = useViewer();
  if (viewer?.provider) return <Dashboard viewer={viewer} />;
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-12">
      <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Your business, on BUSTOP</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
        Customers across Nigeria find you, book you and pay you. You run everything from this space, on your
        phone.
      </p>
      <Button asChild size="lg" className="mt-6 h-12 rounded-full bg-brand px-7 text-base text-brand-foreground hover:bg-brand/90">
        <Link to="/become-a-provider">Create your provider account</Link>
      </Button>
      {viewer === null ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Already listed?{" "}
          <Link to="/auth" search={{ redirect: "/provider" }} className="font-semibold text-foreground underline">
            Sign in
          </Link>
        </p>
      ) : null}

      <div className="mt-8 grid gap-3 md:grid-cols-2">
        {types.map((t) => (
          <div key={t.title} className="rounded-3xl border bg-card p-5 shadow-card">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
              <t.icon className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-bold">{t.title}</h2>
            <p className="mt-1 text-muted-foreground">{t.body}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-2xl font-bold">What you'll manage here</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {PROVIDER_SECTIONS.map((s) => (
          <li key={s.slug} className="grid h-full grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-3xl bg-surface p-4">
            <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <s.icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-display text-lg font-bold">{s.label}</span>
              <span className="block text-sm text-muted-foreground">{s.summary}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Dashboard({ viewer }: { viewer: Viewer }) {
  const { data: account } = useQuery(providerAccountQuery(viewer.id));
  const provider = viewer.provider;
  const { data: bookings } = useQuery({ ...providerBookingsQuery(provider?.id ?? ""), enabled: Boolean(provider) });
  const requests = bookings?.filter((b) => b.status === "requested").length ?? 0;
  if (!provider) return null;
  const isBusiness = provider.provider_type === "business";
  const profileDone = Boolean(account?.tagline && account.bio);
  const hasServices = (account?.serviceCount ?? 0) > 0;
  const hasHours = (account?.hoursCount ?? 0) > 0;

  const steps = [
    { done: true, title: "Create your provider account", body: "Done. You can switch between booking and providing with one login." },
    { done: profileDone, title: "Complete your public profile", body: "Add a one-line description and an About section so customers know what to expect.", to: "settings", cta: "Open Business Settings" },
    { done: hasServices, title: "Add your services and prices", body: "Your listing appears in search once it has at least one service. Listing is free.", to: "services", cta: "Open Services" },
    { done: hasHours, title: "Set your working hours", body: "Tell customers which days and hours you work.", to: "calendar", cta: "Open Calendar" },
    { done: provider.is_verified, title: "Get verified", body: "Verification opens soon. The verified badge only shows once checks are complete." },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-10">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Overview</p>
      <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">{provider.display_name}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
          {isBusiness ? <Building2 className="size-3.5" aria-hidden="true" /> : <UserRound className="size-3.5" aria-hidden="true" />}
          {isBusiness ? "Business" : "Independent professional"}
        </span>
        {provider.is_verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-verified/10 px-3 py-1 text-xs font-semibold text-verified">
            <BadgeCheck className="size-3.5" aria-hidden="true" /> Verified
          </span>
        ) : (
          <span className="rounded-full border px-3 py-1 text-xs font-semibold text-muted-foreground">Not verified yet</span>
        )}
        <Link
          to="/providers/$slug"
          params={{ slug: provider.slug }}
          className="inline-flex items-center gap-1 text-sm font-semibold underline"
        >
          View public page <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {requests > 0 ? (
        <Link
          to="/provider/$section"
          params={{ section: "bookings" }}
          className="mt-6 block rounded-3xl bg-brand p-5 text-brand-foreground shadow-card"
        >
          <p className="font-display text-xl font-bold">
            {requests} new booking {requests === 1 ? "request" : "requests"}
          </p>
          <p className="text-sm">Tap to accept or decline.</p>
        </Link>
      ) : null}

      <Link to="/ads" className="mt-6 block rounded-3xl border bg-card p-5 shadow-card transition-colors hover:bg-accent">
        <p className="font-display text-xl font-bold">Advertise your business</p>
        <p className="text-sm text-muted-foreground">Appear as a featured or sponsored business and see the bookings it brings.</p>
      </Link>

      <h2 className="mt-8 text-2xl font-bold">Get ready for customers</h2>
      <ol className="mt-4 grid gap-3">
        {steps.map((s) => (
          <li key={s.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-3xl border bg-card p-4 shadow-card">
            <span className={s.done ? "flex size-8 items-center justify-center rounded-full bg-verified text-background" : "flex size-8 items-center justify-center text-muted-foreground"}>
              {s.done ? <Check className="size-4" aria-hidden="true" /> : <Circle className="size-6" aria-hidden="true" />}
            </span>
            <div>
              <p className="font-display text-lg font-bold">{s.title}</p>
              <p className="text-sm text-muted-foreground">{s.body}</p>
              {s.to && !s.done ? (
                <Link to="/provider/$section" params={{ section: s.to }} className="mt-2 inline-block text-sm font-semibold underline">
                  {s.cta}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
