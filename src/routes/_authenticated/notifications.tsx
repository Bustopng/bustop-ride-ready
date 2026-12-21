import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useEffect, useRef } from "react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { formatDayTime } from "@/lib/datetime";
import { markAllRead, notificationsQuery } from "@/lib/notifications";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications | BUSTOP" }, { name: "robots", content: "noindex" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data } = useQuery(notificationsQuery(userId));
  // Remember what was unread when the page opened, so it still stands out after being marked read.
  const fresh = useRef<Set<string> | null>(null);
  if (data && fresh.current === null) fresh.current = new Set(data.items.filter((n) => !n.read_at).map((n) => n.id));

  const mark = useMutation({
    mutationFn: () => markAllRead(userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const unread = data?.unread ?? 0;
  const { mutate, isPending } = mark;
  useEffect(() => {
    if (unread > 0 && !isPending) mutate();
  }, [unread, isPending, mutate]);

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 py-5 md:py-10">
        <h1 className="text-3xl font-extrabold md:text-4xl">Notifications</h1>
        {data === undefined ? (
          <div className="mt-6 h-48 animate-pulse rounded-3xl bg-secondary" aria-label="Loading notifications" />
        ) : data.items.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
              <Bell className="size-7" aria-hidden="true" />
            </div>
            <h2 className="mt-6 text-2xl font-bold">Nothing yet</h2>
            <p className="mt-2 max-w-sm text-muted-foreground">Updates about your bookings will appear here.</p>
          </div>
        ) : (
          <ul className="mt-6 divide-y rounded-3xl border bg-card shadow-card">
            {data.items.map((n) => {
              const isFresh = fresh.current?.has(n.id) ?? false;
              const body = (
                <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-4">
                  <span className={isFresh ? "mt-1.5 size-2.5 rounded-full bg-destructive" : "mt-1.5 size-2.5"} aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      {n.title}
                      {isFresh ? <span className="sr-only"> (new)</span> : null}
                    </p>
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDayTime(n.created_at, timeZone)}</p>
                  </div>
                </div>
              );
              return (
                <li key={n.id}>
                  {n.booking_id ? (
                    <Link to="/bookings/$bookingId" params={{ bookingId: n.booking_id }} className="block transition-colors hover:bg-accent">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </CustomerShell>
  );
}
