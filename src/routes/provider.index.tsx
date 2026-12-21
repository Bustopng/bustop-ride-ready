import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, UserRound } from "lucide-react";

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
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-12">
      <span className="inline-block rounded-full bg-brand px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-foreground">
        Provider sign-up opens soon
      </span>
      <h1 className="mt-4 text-4xl font-extrabold leading-tight md:text-5xl">Your business, on BUSTOP</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
        Customers across Nigeria find you, book you and pay you. You run everything from this space, on your
        phone.
      </p>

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
          <li key={s.slug}>
            <Link
              to="/provider/$section"
              params={{ section: s.slug }}
              className="grid h-full grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-3xl bg-surface p-4 transition-colors hover:bg-accent"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <s.icon className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-display text-lg font-bold">{s.label}</span>
                <span className="block text-sm text-muted-foreground">{s.summary}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
