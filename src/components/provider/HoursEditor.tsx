import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { FormError, inputClass } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { ProviderAccount } from "@/lib/account";
import { WEEKDAYS, WEEK_ORDER, type Slot } from "@/lib/hours";
import { myHoursQuery, saveHours } from "@/lib/provider-catalog";

type Day = { open: boolean; start: string; end: string };

export function HoursEditor({ account }: { account: ProviderAccount }) {
  const { data: slots } = useQuery(myHoursQuery(account.id));
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-10">
      <h1 className="text-3xl font-extrabold md:text-4xl">Calendar</h1>
      <p className="mt-1 text-muted-foreground">
        Set the days and hours you work. Customers see them on your page and can filter by day.
      </p>
      {slots === undefined ? (
        <div className="mt-6 h-64 animate-pulse rounded-3xl bg-secondary" aria-label="Loading hours" />
      ) : (
        <WeekForm key={JSON.stringify(slots)} slots={slots} />
      )}
      <p className="mt-6 rounded-2xl bg-surface p-4 text-sm text-muted-foreground">
        Your booking calendar, with appointments by day and week, arrives with online booking.
      </p>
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
