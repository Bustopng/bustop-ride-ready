import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Store, UserRound } from "lucide-react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { ComingSoon } from "@/components/layout/RouteStates";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your profile | BUSTOP" },
      { name: "description", content: "Manage your BUSTOP account, addresses and preferences." },
      { property: "og:title", content: "Your profile | BUSTOP" },
      { property: "og:description", content: "Manage your BUSTOP account, addresses and preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <CustomerShell>
      <ComingSoon
        icon={<UserRound className="size-7" aria-hidden="true" />}
        title="Accounts are coming soon"
        body="You'll be able to sign in, save your addresses and favourite providers. Until then, you can browse everything on BUSTOP."
      />
      <div className="mx-auto max-w-md px-4 pb-10">
        <Link
          to="/provider"
          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card hover:bg-accent"
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
            <Store className="size-6" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-lg font-bold">Offer a service?</span>
            <span className="block text-sm text-muted-foreground">See the BUSTOP provider space</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
        </Link>
      </div>
    </CustomerShell>
  ),
});
