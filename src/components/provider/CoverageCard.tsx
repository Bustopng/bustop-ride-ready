import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { MapPin, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { ProviderAccount } from "@/lib/account";
import { citiesQuery } from "@/lib/marketplace";
import { formatMoney, minorToInput, parseMoneyInput } from "@/lib/pricing";
import { addArea, myAreasQuery, removeArea, updateCoverage } from "@/lib/provider-catalog";

function optionalMoney(input: string): number | null | "invalid" {
  if (!input.trim()) return null;
  return parseMoneyInput(input) ?? "invalid";
}

export function CoverageCard({ account }: { account: ProviderAccount }) {
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const { data: areas } = useQuery(myAreasQuery(account.id));
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["provider-account"] }),
      queryClient.invalidateQueries({ queryKey: ["providers"] }),
    ]);

  const [travelFee, setTravelFee] = useState(minorToInput(account.travel_fee_minor));
  const [minBooking, setMinBooking] = useState(minorToInput(account.min_booking_minor));
  const [instant, setInstant] = useState(account.accepts_instant);
  const [error, setError] = useState<string | null>(null);

  const [city, setCity] = useState(account.city.slug);
  const [neighborhood, setNeighborhood] = useState("");
  const [areaFee, setAreaFee] = useState("");
  const [areaError, setAreaError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (input: Parameters<typeof updateCoverage>[1]) => updateCoverage(account.id, input),
    onSuccess: async () => {
      await refresh();
      toast.success("Coverage saved");
    },
    onError: () => setError("We couldn't save your coverage settings. Please try again."),
  });
  const add = useMutation({
    mutationFn: (input: Parameters<typeof addArea>[1]) => addArea(account.id, input),
    onSuccess: async () => {
      await refresh();
      setNeighborhood("");
      setAreaFee("");
      toast.success("Area added");
    },
    onError: (e) => setAreaError(e instanceof Error ? e.message : "We couldn't add that area."),
  });
  const remove = useMutation({
    mutationFn: removeArea,
    onSuccess: async () => {
      await refresh();
      toast.success("Area removed");
    },
    onError: () => toast.error("We couldn't remove that area."),
  });

  function onSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const fee = optionalMoney(travelFee);
    const min = optionalMoney(minBooking);
    if (fee === "invalid") return setError("Enter the travel fee as an amount, for example 2000.");
    if (min === "invalid") return setError("Enter the minimum booking as an amount, for example 5000.");
    save.mutate({ travelFeeMinor: fee, minBookingMinor: min, acceptsInstant: instant });
  }

  function onAdd(e: FormEvent) {
    e.preventDefault();
    setAreaError(null);
    const fee = optionalMoney(areaFee);
    if (fee === "invalid") return setAreaError("Enter the travel fee as an amount, for example 3000.");
    add.mutate({ citySlug: city, neighborhood: neighborhood.trim() || null, travelFeeMinor: fee });
  }

  return (
    <section className="grid gap-4 rounded-3xl border bg-card p-5 shadow-card" aria-labelledby="coverage-heading">
      <div>
        <h2 id="coverage-heading" className="text-xl font-bold">Coverage and fees</h2>
        <p className="text-sm text-muted-foreground">Where you travel to for home service or pickup, and what it costs.</p>
      </div>

      <form onSubmit={onSave} noValidate className="grid gap-4">
        <Field label="Standard travel fee" htmlFor="cv-fee" hint="Optional. Charged when you go to the customer.">
          <input id="cv-fee" inputMode="decimal" value={travelFee} onChange={(e) => setTravelFee(e.target.value)} maxLength={14} placeholder="2000" className={inputClass} />
        </Field>
        <Field label="Minimum booking amount" htmlFor="cv-min" hint="Optional. The smallest job you accept.">
          <input id="cv-min" inputMode="decimal" value={minBooking} onChange={(e) => setMinBooking(e.target.value)} maxLength={14} placeholder="5000" className={inputClass} />
        </Field>
        <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl bg-surface p-4">
          <span>
            <span className="block font-semibold">Take same-day requests</span>
            <span className="block text-sm text-muted-foreground">Customers can find you when they need someone today.</span>
          </span>
          <Switch checked={instant} onCheckedChange={setInstant} aria-label="Take same-day requests" />
        </label>
        <FormError message={error} />
        <Button type="submit" disabled={save.isPending} className="h-12 rounded-full text-base">
          {save.isPending ? "Saving…" : "Save coverage settings"}
        </Button>
      </form>

      <div className="grid gap-3 border-t pt-4">
        <h3 className="font-display text-lg font-bold">Areas you travel to</h3>
        {areas && areas.length === 0 ? (
          <p className="rounded-2xl bg-surface p-3 text-sm text-muted-foreground">
            No areas listed, so customers in {account.city.name} can find you for home service. Add areas to cover
            other cities or to limit yourself to certain neighbourhoods.
          </p>
        ) : null}
        <ul className="grid gap-2">
          {(areas ?? []).map((a) => {
            const label = a.neighborhood ? `${a.neighborhood}, ${a.city.name}` : `All of ${a.city.name}`;
            return (
              <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-surface p-3">
                <MapPin className="size-5 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{label}</p>
                  <p className="text-sm text-muted-foreground">
                    {a.travel_fee_minor === null ? "Standard travel fee" : `Travel fee ${formatMoney(a.travel_fee_minor, account.currency_code)}`}
                  </p>
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label}`} disabled={remove.isPending} onClick={() => remove.mutate(a.id)}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
        <form onSubmit={onAdd} noValidate className="grid gap-4">
          <Field label="Area city" htmlFor="ar-city">
            <OptionSelect id="ar-city" value={city} onChange={setCity} placeholder="Choose a city" options={cities.map((c) => ({ value: c.slug, label: c.name }))} />
          </Field>
          <Field label="Area neighbourhood" htmlFor="ar-neighborhood" hint="Optional. Leave empty to cover the whole city.">
            <input id="ar-neighborhood" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
          </Field>
          <Field label="Travel fee for this area" htmlFor="ar-fee" hint="Optional. Leave empty to use your standard fee.">
            <input id="ar-fee" inputMode="decimal" value={areaFee} onChange={(e) => setAreaFee(e.target.value)} maxLength={14} className={inputClass} />
          </Field>
          <FormError message={areaError} />
          <Button type="submit" variant="outline" disabled={add.isPending} className="h-12 rounded-full text-base">
            {add.isPending ? "Adding…" : "Add area"}
          </Button>
        </form>
      </div>
    </section>
  );
}
