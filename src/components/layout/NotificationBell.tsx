import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { useViewer } from "@/hooks/use-viewer";
import { notificationsQuery } from "@/lib/notifications";

/** Shown only when signed in. Keeps bookings and notifications fresh while it is on screen. */
export function NotificationBell() {
  const viewer = useViewer();
  useLiveNotifications(viewer?.id);
  const { data } = useQuery({ ...notificationsQuery(viewer?.id ?? ""), enabled: Boolean(viewer) });
  if (!viewer) return null;
  const unread = data?.unread ?? 0;
  return (
    <Link
      to="/notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative flex size-10 items-center justify-center rounded-full border transition-colors hover:bg-accent"
    >
      <Bell className="size-5" aria-hidden="true" />
      {unread > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
