import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Clock, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import type { ProviderAccount } from "@/lib/account";
import { categoriesQuery } from "@/lib/marketplace";
import { offeredWithoutServices } from "@/lib/offered-categories";
import {
  durationLabel, formatMoney, minorToInput, parseMoneyInput, priceLabel, type PricingModel,
} from "@/lib/pricing";
import {
  deleteService, myServicesQuery, saveService, type MyService, type ServiceInput,
} from "@/lib/provider-catalog";
import { locationLabels, type ServiceLocationType } from "@/lib/service-location";

const PRICING: { value: PricingModel; label: string }[] = [
  { value: "fixed", label: "Fixed price" },
  { value: "hourly", label: "Per hour" },
  { value: "starting_from", label: "Starting from" },
  { value: "quote", label: "Quote on request" },
];
const WHERE: { value: ServiceLocationType; label: string }[] = [
  { value: "at_provider", label: "Customer comes to me" },
  { value: "at_customer", label: "I go to the customer" },
  { value: "both", label: "Either" },
  { value: "pickup_delivery", label: "Pickup and delivery" },
];
const BOOKING = [
  { value: "scheduled", label: "Appointment at a set time" },
  { value: "instant", label: "On request, as soon as possible" },
] as const;
const GENERAL = "__general";

export function ServiceManager({ account }: { account: ProviderAccount }) {
  const { data: services } = useQuery(myServicesQuery(account.id));
  const { data: categories } = useQuery(categoriesQuery);
  const [editing, setEditing] = useState<MyService | "new" | null>(null);
  const [startCategory, setStartCategory] = useState<string | null>(null);
  // Customers find a provider under a category only once a visible service sits in it.
  const covered = (services ?? [])
    .filter((s) => s.is_active)
    .map((s) => {
      const c = categories?.find((x) => x.slug === s.category.slug);
      const parent = c?.parent_id ? categories?.find((x) => x.id === c.parent_id) : undefined;
      return parent?.slug ?? s.category.slug;
    });
  const missing = services && categories ? offeredWithoutServices(account.offered, covered) : [];
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["provider-account"] }),
      queryClient.invalidateQueries({ queryKey: ["providers"] }),
    ]);

  const remove = useMutation({
    mutationFn: deleteService,
    onSuccess: async () => {
      await refresh();
      toast.success("Service deleted");
    },
    onError: () => toast.error("We couldn't delete that service."),
  });

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-10">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div>
          <h1 className="text-3xl font-extrabold md:text-4xl">Services</h1>
          <p className="mt-1 text-muted-foreground">What you offer and what it costs. Customers see these on your page.</p>
        </div>
        <Button className="h-11 rounded-full px-5" onClick={() => { setStartCategory(null); setEditing("new"); }}>
          <Plus aria-hidden="true" /> Add service
        </Button>
      </div>

      {missing.length > 0 ? (
        <div className="mt-6 rounded-3xl bg-brand-soft p-5">
          <p className="font-semibold">Add a service for each thing you offer</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Customers browsing these categories can't find you yet. Add at least one service with a price to each.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missing.map((c) => (
              <Button
                key={c.slug}
                variant="outline"
                className="h-10 rounded-full bg-card px-4"
                onClick={() => { setStartCategory(c.slug); setEditing("new"); }}
              >
                <Plus aria-hidden="true" /> {c.name}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {services === undefined ? (
        <div className="mt-6 h-40 animate-pulse rounded-3xl bg-secondary" aria-label="Loading services" />
      ) : services.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed p-8 text-center">
          <p className="text-lg font-semibold">No services yet</p>
          <p className="mt-1 text-muted-foreground">
            Add your first service to appear in search. Listing services is free.
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y rounded-3xl border bg-card shadow-card">
          {services.map((s) => {
            const duration = durationLabel(s.duration_minutes);
            return (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {s.name}
                    {s.is_active ? null : (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                        <EyeOff className="size-3" aria-hidden="true" /> Hidden
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 font-display font-bold">{priceLabel(s)}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{s.category.name}</span>
                    {duration ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" aria-hidden="true" /> {duration}
                      </span>
                    ) : null}
                    <span>{locationLabels(s.service_location_type).join(" or ")}</span>
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon-lg" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label={`Delete ${s.name}`}
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete "${s.name}"? This can't be undone.`)) remove.mutate(s.id);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => (open ? null : setEditing(null))}>
        <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-3xl md:mx-auto md:max-w-xl">
          <SheetHeader>
            <SheetTitle>{editing === "new" ? "Add a service" : "Edit service"}</SheetTitle>
            <SheetDescription>Prices are in {formatMoney(0, account.currency_code).replace(/[\d.,\s]/g, "")}.</SheetDescription>
          </SheetHeader>
          {editing !== null ? (
            <ServiceForm
              key={editing === "new" ? `new-${startCategory ?? ""}` : editing.id}
              account={account}
              startCategory={startCategory}
              service={editing === "new" ? null : editing}
              onDone={async () => {
                await refresh();
                setEditing(null);
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ServiceForm({
  account,
  service,
  startCategory,
  onDone,
}: {
  account: ProviderAccount;
  service: MyService | null;
  startCategory: string | null;
  onDone: () => Promise<void>;
}) {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const top = categories.filter((c) => c.parent_id === null);
  const current = service ? categories.find((c) => c.slug === service.category.slug) : undefined;
  const currentParent = current?.parent_id ? categories.find((c) => c.id === current.parent_id) : undefined;

  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [category, setCategory] = useState(currentParent?.slug ?? current?.slug ?? startCategory ?? account.category?.slug ?? "");
  const [sub, setSub] = useState(currentParent ? (current?.slug ?? GENERAL) : GENERAL);
  const [pricing, setPricing] = useState<PricingModel>(service?.pricing_model ?? "fixed");
  const [price, setPrice] = useState(minorToInput(service?.price_minor ?? null));
  const [duration, setDuration] = useState(service?.duration_minutes ? String(service.duration_minutes) : "");
  const defaultWhere: ServiceLocationType = account.service_location_type;
  const [where, setWhere] = useState<ServiceLocationType>(service?.service_location_type ?? defaultWhere);
  const [booking, setBooking] = useState<"scheduled" | "instant">(service?.booking_type === "instant" ? "instant" : "scheduled");
  const [active, setActive] = useState(service?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);

  const parent = top.find((c) => c.slug === category);
  const subs = parent ? categories.filter((c) => c.parent_id === parent.id) : [];

  const save = useMutation({
    mutationFn: (input: ServiceInput) => saveService(account.id, service?.id ?? null, input),
    onSuccess: async () => {
      await onDone();
      toast.success(service ? "Service saved" : "Service added");
    },
    onError: () => setError("We couldn't save this service. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    if (cleanName.length < 2) return setError("Give the service a name.");
    if (!category) return setError("Choose a category.");
    let priceMinor: number | null = null;
    if (pricing !== "quote") {
      priceMinor = parseMoneyInput(price);
      if (priceMinor === null || priceMinor <= 0) return setError("Enter a price, for example 5000.");
    }
    let minutes: number | null = null;
    if (duration.trim()) {
      minutes = Number(duration);
      if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 1440) return setError("Enter the duration in minutes, for example 45.");
    }
    save.mutate({
      name: cleanName,
      description: description.trim() || null,
      categorySlug: sub !== GENERAL && subs.some((s) => s.slug === sub) ? sub : category,
      pricingModel: pricing,
      priceMinor,
      durationMinutes: minutes,
      serviceLocationType: where,
      bookingType: where === "pickup_delivery" ? "pickup_delivery" : booking,
      isActive: active,
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 px-4 pb-6">
      <Field label="Service name" htmlFor="sv-name">
        <input id="sv-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="Haircut and fade" className={inputClass} />
      </Field>
      <Field label="Category" htmlFor="sv-category">
        <OptionSelect
          id="sv-category"
          value={category}
          onChange={(v) => {
            setCategory(v);
            setSub(GENERAL);
          }}
          placeholder="Choose a category"
          options={top.map((c) => ({ value: c.slug, label: c.name }))}
        />
      </Field>
      {subs.length > 0 ? (
        <Field label="Type of service" htmlFor="sv-sub">
          <OptionSelect
            id="sv-sub"
            value={sub}
            onChange={setSub}
            placeholder="Choose a type"
            options={[{ value: GENERAL, label: "General" }, ...subs.map((c) => ({ value: c.slug, label: c.name }))]}
          />
        </Field>
      ) : null}
      <Field label="Description" htmlFor="sv-description" hint="Optional. What's included?">
        <textarea id="sv-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2} className={`${inputClass} h-auto py-3`} />
      </Field>
      <Field label="How do you charge?" htmlFor="sv-pricing">
        <OptionSelect id="sv-pricing" value={pricing} onChange={(v) => setPricing(v as PricingModel)} placeholder="Choose one" options={PRICING} />
      </Field>
      {pricing !== "quote" ? (
        <Field label={pricing === "hourly" ? "Price per hour" : pricing === "starting_from" ? "Starting price" : "Price"} htmlFor="sv-price">
          <input id="sv-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={14} placeholder="5000" className={inputClass} />
        </Field>
      ) : null}
      <Field label="Duration in minutes" htmlFor="sv-duration" hint="Optional. Leave empty if it varies.">
        <input id="sv-duration" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} maxLength={4} placeholder="45" className={inputClass} />
      </Field>
      <Field label="Where does it happen?" htmlFor="sv-where">
        <OptionSelect id="sv-where" value={where} onChange={(v) => setWhere(v as ServiceLocationType)} placeholder="Choose one" options={WHERE} />
      </Field>
      {where !== "pickup_delivery" ? (
        <Field label="How do customers book it?" htmlFor="sv-booking">
          <OptionSelect id="sv-booking" value={booking} onChange={(v) => setBooking(v === "instant" ? "instant" : "scheduled")} placeholder="Choose one" options={BOOKING} />
        </Field>
      ) : null}
      <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl bg-surface p-4">
        <span>
          <span className="block font-semibold">Show to customers</span>
          <span className="block text-sm text-muted-foreground">Turn off to hide this service without deleting it.</span>
        </span>
        <Switch checked={active} onCheckedChange={setActive} aria-label="Show to customers" />
      </label>
      <FormError message={error} />
      <Button type="submit" disabled={save.isPending} className="h-12 rounded-full text-base">
        {save.isPending ? "Saving…" : service ? "Save service" : "Add service"}
      </Button>
    </form>
  );
}
