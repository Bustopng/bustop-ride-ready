import { Link } from "@tanstack/react-router";
import { CalendarCheck, Compass, Home, MessageCircle, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/Logo";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { useViewer } from "@/hooks/use-viewer";

const tabs = [
  { to: "/", label: "Home", icon: Home, exact: true },
  { to: "/explore", label: "Explore", icon: Compass, exact: false },
  { to: "/bookings", label: "Bookings", icon: CalendarCheck, exact: false },
  { to: "/messages", label: "Messages", icon: MessageCircle, exact: false },
  { to: "/profile", label: "Profile", icon: UserRound, exact: false },
] as const;

const headerButton =
  "rounded-full border px-4 py-2 text-sm font-semibold transition-colors hover:bg-accent";

// Follows the session: Sign in when signed out, the provider space or account when signed in.
function AccountControl() {
  const viewer = useViewer();
  if (viewer === undefined) return <span className="h-9 w-20" aria-hidden="true" />;
  if (viewer === null) {
    return (
      <Link to="/auth" className={`${headerButton} border-primary bg-primary text-primary-foreground hover:bg-primary/90`}>
        Sign in
      </Link>
    );
  }
  if (viewer.provider) {
    return (
      <Link to="/provider" className={headerButton}>
        Provider space
      </Link>
    );
  }
  const initial = (viewer.fullName || viewer.email).trim().charAt(0).toUpperCase() || "B";
  return (
    <Link
      to="/profile"
      aria-label="Your account"
      className="flex size-10 items-center justify-center rounded-full bg-brand font-display font-bold text-brand-foreground"
    >
      {initial}
    </Link>
  );
}

export function CustomerShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 md:h-16">
          <Link to="/" aria-label="BUSTOP home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {tabs.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                activeOptions={{ exact: t.exact, includeSearch: false }}
                className="rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "bg-secondary text-foreground" }}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <AccountControl />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-0">{children}</main>

      <footer className="hidden border-t bg-surface md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground">
          <div>
            <Logo className="text-foreground" />
            <p className="mt-2">Whatever you need done, there's a stop for it.</p>
          </div>
          <div className="flex gap-6">
            <Link to="/categories" className="hover:text-foreground">All services</Link>
            <Link to="/explore" className="hover:text-foreground">Find a provider</Link>
            <Link to="/provider" className="hover:text-foreground">List your business</Link>
            <Link to="/advertise" className="hover:text-foreground">Advertise</Link>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md pb-safe md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {tabs.map((t) => (
            <li key={t.to}>
              <Link
                to={t.to}
                activeOptions={{ exact: t.exact, includeSearch: false }}
                className="group flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground"
                activeProps={{ className: "text-foreground", "aria-current": "page" }}
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-brand">
                  <t.icon className="size-5" />
                </span>
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
