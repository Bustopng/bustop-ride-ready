import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Megaphone } from "lucide-react";
import { z } from "zod";

import { Categories, Cities } from "@/components/admin/Catalogue";
import { Bookings, Businesses, People } from "@/components/admin/Records";
import { EmptyList, LoadFailed, shortDate, type ListState } from "@/components/admin/shared";
import { LoadingBlock, StatTile } from "@/components/ads/shared";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError } from "@/components/layout/RouteStates";
import { useViewer } from "@/hooks/use-viewer";
import { ACTION_LABEL, opsOverviewQuery } from "@/lib/admin";
import { formatMoney } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "businesses", label: "Businesses" },
  { value: "people", label: "People" },
  { value: "bookings", label: "Bookings" },
  { value: "categories", label: "Categories" },
  { value: "cities", label: "Cities" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: z.object({
    tab: z.string().optional(),
    q: z.string().optional(),
    filter: z.string().optional(),
    page: z.number().default(1).catch(1),
  }),
  head: () => ({
    meta: [
      { title: "Administration | BUSTOP" },
      { name: "description", content: "Manage businesses, people, bookings, categories and cities on BUSTOP." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminHome,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function AdminHome() {
  const viewer = useViewer();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab: Tab = TABS.find((t) => t.value === search.tab)?.value ?? "overview";
  const list: ListState = { q: search.q ?? "", filter: search.filter ?? "all", page: Math.max(1, Math.floor(search.page)) };
  const go = (next: Partial<ListState>) =>
    void navigate({
      to: "/admin",
      search: {
        tab,
        ...(next.q ? { q: next.q } : {}),
        ...(next.filter && next.filter !== "all" ? { filter: next.filter } : {}),
        ...(next.page && next.page > 1 ? { page: next.page } : {}),
      },
    });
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
            <h1 className="text-3xl font-extrabold md:text-4xl">Administration</h1>
            <nav aria-label="Administration sections" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              {TABS.map((t) => (
                <Link
                  key={t.value}
                  to="/admin"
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
            <div className="mt-6" key={`${tab}-${list.q}`}>
              {tab === "overview" ? <Overview /> : null}
              {tab === "businesses" ? <Businesses {...list} go={go} /> : null}
              {tab === "people" ? <People {...list} go={go} viewerId={viewer.id} /> : null}
              {tab === "bookings" ? <Bookings {...list} go={go} /> : null}
              {tab === "categories" ? <Categories /> : null}
              {tab === "cities" ? <Cities /> : null}
            </div>
          </>
        )}
      </div>
    </CustomerShell>
  );
}

function Overview() {
  const { data, isPending, isError } = useQuery(opsOverviewQuery);
  if (isError) return <LoadFailed />;
  if (isPending) return <LoadingBlock label="Loading overview" />;
  const c = data.counts;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="People" value={String(c.people)} hint={`${c.new_people_7d} joined in the last 7 days`} />
        <StatTile label="Businesses" value={String(c.businesses)} hint={`${c.businesses_visible} visible · ${c.businesses_hidden} hidden`} />
        <StatTile label="Not verified" value={String(c.businesses_unverified)} hint="Businesses without the badge" />
        <StatTile label="Sample listings" value={String(c.sample_businesses)} hint="Example businesses, not real" />
        <StatTile label="Bookings in progress" value={String(c.bookings_open)} hint={`${c.bookings_waiting} waiting for a reply`} />
        <StatTile label="Completed bookings" value={String(c.bookings_completed)} />
        <StatTile label="Cancelled or declined" value={String(c.bookings_cancelled)} />
        <StatTile label="Reviews" value={String(c.reviews)} hint={`${c.bookings_7d} bookings in the last 7 days`} />
        {data.completedValue.map((v) => (
          <StatTile key={v.currency} label="Value of completed bookings" value={formatMoney(v.minor, v.currency)} hint="Agreed prices, not money collected by BUSTOP" />
        ))}
      </div>

      <Link to="/admin/ads" className="mt-6 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card hover:bg-accent">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
          <Megaphone className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-bold">Advertising</span>
          <span className="block text-sm text-muted-foreground">Review ads, confirm payments and set prices</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </Link>

      <h2 className="mt-8 text-2xl font-bold">Recent administrator activity</h2>
      {data.activity.length === 0 ? <EmptyList>Nothing has been changed by an administrator yet.</EmptyList> : (
        <ul className="mt-4 grid grid-cols-1 gap-2">
          {data.activity.map((a) => (
            <li key={a.id} className="rounded-2xl border bg-card p-4 text-sm" data-testid="activity-row">
              <p>
                <span className="font-semibold">{a.admin_name}</span> · {ACTION_LABEL[a.action] ?? a.action}{" "}
                <span className="font-semibold">{a.target_label}</span>
              </p>
              {a.note ? <p className="text-muted-foreground">“{a.note}”</p> : null}
              <p className="text-muted-foreground">{shortDate(a.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
