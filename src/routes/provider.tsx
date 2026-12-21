import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft, Menu } from "lucide-react";
import { useState } from "react";

import { Logo } from "@/components/brand/Logo";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PROVIDER_OVERVIEW, PROVIDER_SECTIONS } from "@/lib/provider-nav";

export const Route = createFileRoute("/provider")({
  component: ProviderLayout,
});

const sideLink =
  "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
const sideActive = { className: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" };
const tabLink = "group flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground";
const tabActive = { className: "text-foreground", "aria-current": "page" as const };
const tabPill =
  "flex h-7 w-12 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-brand";

function ProviderLayout() {
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = PROVIDER_SECTIONS.slice(0, 3);
  const rest = PROVIDER_SECTIONS.slice(3);

  return (
    <div className="min-h-dvh bg-background md:grid md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-sidebar p-4 md:flex">
        <Link to="/provider" aria-label="BUSTOP provider space" className="px-2 py-2">
          <Logo />
          <span className="mt-1 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            For providers
          </span>
        </Link>
        <nav aria-label="Provider" className="mt-6 flex flex-1 flex-col gap-1">
          <Link to="/provider" activeOptions={{ exact: true }} className={sideLink} activeProps={sideActive}>
            <PROVIDER_OVERVIEW.icon className="size-4.5" aria-hidden="true" /> {PROVIDER_OVERVIEW.label}
          </Link>
          {PROVIDER_SECTIONS.map((s) => (
            <Link
              key={s.slug}
              to="/provider/$section"
              params={{ section: s.slug }}
              className={sideLink}
              activeProps={sideActive}
            >
              <s.icon className="size-4.5" aria-hidden="true" /> {s.label}
            </Link>
          ))}
        </nav>
        <Link to="/" className={sideLink}>
          <ArrowLeft className="size-4.5" aria-hidden="true" /> Back to BUSTOP
        </Link>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-background/90 px-4 backdrop-blur-md md:hidden">
          <Link to="/provider" aria-label="BUSTOP provider space">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to="/" className="rounded-full border px-4 py-2 text-sm font-semibold">
              Customer app
            </Link>
          </div>
        </header>

        <main className="relative flex-1 pb-24 md:pb-0">
          <div className="absolute right-8 top-8 z-10 hidden md:block">
            <NotificationBell />
          </div>
          <Outlet />
        </main>

        <nav
          aria-label="Provider"
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md pb-safe md:hidden"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5">
            <li>
              <Link to="/provider" activeOptions={{ exact: true }} className={tabLink} activeProps={tabActive}>
                <span className={tabPill}>
                  <PROVIDER_OVERVIEW.icon className="size-5" aria-hidden="true" />
                </span>
                {PROVIDER_OVERVIEW.label}
              </Link>
            </li>
            {primary.map((s) => (
              <li key={s.slug}>
                <Link to="/provider/$section" params={{ section: s.slug }} className={tabLink} activeProps={tabActive}>
                  <span className={tabPill}>
                    <s.icon className="size-5" aria-hidden="true" />
                  </span>
                  {s.label}
                </Link>
              </li>
            ))}
            <li>
              <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
                <SheetTrigger className={`${tabLink} w-full`}>
                  <span className={tabPill}>
                    <Menu className="size-5" aria-hidden="true" />
                  </span>
                  More
                </SheetTrigger>
                <SheetContent side="bottom" className="rounded-t-3xl pb-8">
                  <SheetHeader>
                    <SheetTitle>More</SheetTitle>
                  </SheetHeader>
                  <div className="grid gap-1 px-4">
                    {rest.map((s) => (
                      <Link
                        key={s.slug}
                        to="/provider/$section"
                        params={{ section: s.slug }}
                        onClick={() => setMoreOpen(false)}
                        className={`${sideLink} py-3.5 text-base`}
                        activeProps={sideActive}
                      >
                        <s.icon className="size-5" aria-hidden="true" /> {s.label}
                      </Link>
                    ))}
                  </div>
                </SheetContent>
              </Sheet>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
