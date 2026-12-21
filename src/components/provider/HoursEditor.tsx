import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { BookingCard } from "@/components/bookings/BookingCard";
import { toast } from "sonner";

import { FormError, inputClass } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { ProviderAccount } from "@/lib/account";
import { WEEKDAYS, WEEK_ORDER, type Slot } from "@/lib/hours";
import { providerBookingsQuery } from "@/lib/bookings";
import { formatDay } from "@/lib/datetime";
import { myHoursQuery, saveHours } from "@/lib/provider-catalog";

type Day = { open: boolean; start: string; end: string };

export function HoursEditor({ account }: { account: ProviderAccount }) {
  const { data: slots } = useQuery(myHoursQuery(account.id));
  const { data: bookings } = useQuery(providerBookingsQuery(account.id));
  // Agenda: everything accepted and still to do, earliest first, grouped by day.
  const upcoming = (bookings ?? [])
    .filter((b) => ["confirmed", "in_progress", "collected", "processing", "out_for_delivery"].includes(b.status))
    .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
  const days = new Map<string, typeof upcoming>();
  for (const b of upcoming) {
    const key = formatDay(b.scheduled_start, b.timezone);
    days.set(key, [...(days.get(key) ?? []), b]);
  }
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-10">
      <h1 className="text-3xl font-extrabold md:text-4xl">Calendar</h1>
      <section className="mt-6" aria-labelledby="agenda-heading">
        <h2 id="agenda-heading" className="text-xl font-bold">Coming up</h2>
        {upcoming.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-surface p-4 text-sm text-muted-foreground">
            No confirmed bookings yet. Accepted bookings appear here by day.
          </p>
        ) : (
          [...days.entries()].map(([day, list]) => (
            <div key={day} className="mt-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{day}</h3>
              <div className="mt-2 grid gap-3">
                {list.map((b) => <BookingCard key={b.id} booking={b} as="provider" />)}
              </div>
            </div>
          ))
        )}
      </section>
      <h2 className="mt-10 text-xl font-bold">Working hours</h2>
      <p className="mt-1 text-muted-foreground">
        Customers can only book appointments inside these hours, and never on top of another booking.
      </p>
      {slots === undefined ? (
        <div className="mt-6 h-64 animate-pulse rounded-3xl bg-secondary" aria-label="Loading hours" />
      ) : (
        <WeekForm key={JSON.stringify(slots)} slots={slots} />
      )}
    </div>
  );
}

function WeekForm({ slots }: { slots: Slot[] }) {
  const queryClient = useQueryClient();
  const [days, setDays] = useState<Record<number, Day>>(() => {
    const initial: Record<number, Day> = {};
    for (const weekday of WEEK_ORDER) {
      const slot = slots.find((s) => s.weekday === weekday);
      initial[weekday] = slot
        ? { open: true, start: slot.start_time.slice(0, 5), end: slot.end_time.slice(0, 5) }
        : { open: false, start: "09:00", end: "17:00" };
    }
    return initial;
  });
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: saveHours,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["provider-account"] }),
        queryClient.invalidateQueries({ queryKey: ["providers"] }),
      ]);
      toast.success("Working hours saved");
    },
    onError: (e) => setError(e instanceof Error ? e.message : "We couldn't save your hours."),
  });

  function update(weekday: number, patch: Partial<Day>) {
    setDays((prev) => {
      const day = prev[weekday];
      return day ? { ...prev, [weekday]: { ...day, ...patch } } : prev;
    });
  }

  function onSave() {
    setError(null);
    const next: Slot[] = [];
    for (const weekday of WEEK_ORDER) {
      const day = days[weekday];
      if (!day?.open) continue;
      if (!day.start || !day.end || day.end <= day.start) {
        return setError(`On ${WEEKDAYS[weekday]}, the closing time must be after the opening time.`);
      }
      next.push({ weekday, start_time: day.start, end_time: day.end });
    }
    save.mutate(next);
  }

  return (
    <div className="mt-6 grid gap-4">
      <ul className="divide-y rounded-3xl border bg-card shadow-card">
        {WEEK_ORDER.map((weekday) => {
          const day = days[weekday];
          const label = WEEKDAYS[weekday] ?? "";
          if (!day) return null;
          return (
            <li key={weekday} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <label className="flex items-center gap-3">
                <Switch checked={day.open} onCheckedChange={(open) => update(weekday, { open })} aria-label={`Open on ${label}`} />
                <span className="font-semibold">{label}</span>
                {day.open ? null : <span className="text-sm text-muted-foreground">Closed</span>}
              </label>
              {day.open ? (
                <div className="flex items-center gap-2">
                  <input type="time" aria-label={`${label} opening time`} value={day.start} onChange={(e) => update(weekday, { start: e.target.value })} className={`${inputClass} h-11 w-32 px-3`} />
                  <span className="text-muted-foreground">to</span>
                  <input type="time" aria-label={`${label} closing time`} value={day.end} onChange={(e) => update(weekday, { end: e.target.value })} className={`${inputClass} h-11 w-32 px-3`} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <FormError message={error} />
      <Button type="button" disabled={save.isPending} className="h-12 rounded-full text-base" onClick={onSave}>
        {save.isPending ? "Saving…" : "Save working hours"}
      </Button>
    </div>
  );
}
