import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { STATUS_LABEL, type BookingStatus, type BookingSummary } from "@/lib/bookings";
import { formatDayTime } from "@/lib/datetime";
import { formatMoney } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const TONE: Record<BookingStatus, string> = {
  requested: "bg-brand-soft text-foreground",
  quoted: "bg-brand-soft text-foreground",
  confirmed: "bg-verified/10 text-verified",
  in_progress: "bg-verified/10 text-verified",
  collected: "bg-verified/10 text-verified",
  processing: "bg-verified/10 text-verified",
  out_for_delivery: "bg-verified/10 text-verified",
  awaiting_confirmation: "bg-brand text-brand-foreground",
  completed: "bg-secondary text-foreground",
  declined: "bg-destructive/10 text-destructive",
  cancelled: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold", TONE[status], className)}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** One booking in a list. `as` decides whose name is shown: customers see the provider, providers see the customer. */
export function BookingCard({ booking, as }: { booking: BookingSummary; as: "customer" | "provider" }) {
  const when =
    booking.booking_type === "instant"
      ? `As soon as possible · ${formatDayTime(booking.scheduled_start, booking.timezone)}`
      : formatDayTime(booking.scheduled_start, booking.timezone);
  return (
    <Link
      to="/bookings/$bookingId"
      params={{ bookingId: booking.id }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl border bg-card p-4 shadow-card transition-colors hover:bg-accent"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={booking.status} />
          <span className="text-xs text-muted-foreground">{booking.reference}</span>
        </div>
        <p className="mt-2 truncate font-display text-lg font-bold">{booking.service_name}</p>
        <p className="truncate text-sm text-muted-foreground">
          {as === "customer" ? booking.provider.display_name : booking.customer_name}
        </p>
        <p className="mt-1 text-sm">{when}</p>
        <p className="mt-1 text-sm font-semibold">
          {booking.total_minor === null ? "Price to be agreed" : formatMoney(booking.total_minor, booking.currency_code)}
        </p>
      </div>
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
