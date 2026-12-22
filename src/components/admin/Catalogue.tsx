import { useQuery } from "@tanstack/react-query";
import { useId, useState, type ReactNode } from "react";

import { EmptyList, LoadFailed, Pill, useOpsAction } from "@/components/admin/shared";
import { LoadingBlock } from "@/components/ads/shared";
import { Field, inputClass, OptionSelect } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  groupCategories, opsCategoriesQuery, opsCitiesQuery, saveCategory, saveCity, type CategoryInput, type OpsCategory, type OpsCity,
} from "@/lib/admin";
import { cn } from "@/lib/utils";

const BOOKING_TYPES = [
  { value: "scheduled", label: "Booked for a date and time" },
  { value: "instant", label: "Needed as soon as possible" },
  { value: "pickup_delivery", label: "Pickup and delivery" },
] as const;
const MAIN = "main";
const isBookingType = (v: string): v is CategoryInput["bookingType"] => BOOKING_TYPES.some((t) => t.value === v);
const toOrder = (text: string, fallback: number) => {
  const n = Number.parseInt(text, 10);
  return Number.isFinite(n) && n >= 0 && n <= 9999 ? n : fallback;
};

function FormDialog({
  trigger, title, description, children, open, onOpenChange,
}: { trigger: ReactNode; title: string; description: string; children: ReactNode; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border p-4">
      <label htmlFor={id} className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

// ---------- Categories ----------

export function Categories() {
  const { data, isPending, isError } = useQuery(opsCategoriesQuery);
  if (isError) return <LoadFailed />;
  if (isPending) return <LoadingBlock label="Loading categories" />;
  const groups = groupCategories(data);
  const parents = groups.map((g) => g.parent);
  return (
    <section aria-label="Categories">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="text-sm text-muted-foreground">Hidden categories don’t appear to customers or in registration.</p>
        <CategoryDialog parents={parents} category={null} />
      </div>
      {groups.length === 0 ? <EmptyList>No categories yet.</EmptyList> : (
        <ul className="mt-4 grid grid-cols-1 gap-3">
          {groups.map(({ parent, children }) => (
            <li key={parent.id} className="rounded-3xl border bg-card p-4 shadow-card">
              <CategoryRow category={parent} parents={parents} main />
              {children.length > 0 ? (
                <ul className="mt-3 grid grid-cols-1 gap-2 border-t pt-3">
                  {children.map((c) => <li key={c.id}><CategoryRow category={c} parents={parents} /></li>)}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CategoryRow({ category, parents, main }: { category: OpsCategory; parents: OpsCategory[]; main?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3" data-testid="category-row">
      <div className="min-w-0">
        <p className={cn("truncate", main ? "font-display text-lg font-bold" : "font-medium")}>{category.name}</p>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{category.service_count} {Number(category.service_count) === 1 ? "service" : "services"}</span>
          {category.is_active ? null : <Pill tone="warn">Hidden</Pill>}
        </p>
      </div>
      <CategoryDialog parents={parents} category={category} />
    </div>
  );
}

function CategoryDialog({ category, parents }: { category: OpsCategory | null; parents: OpsCategory[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [parent, setParent] = useState(MAIN);
  const [bookingType, setBookingType] = useState<string>(category?.default_booking_type ?? "scheduled");
  const [order, setOrder] = useState(String(category?.sort_order ?? 100));
  const [active, setActive] = useState(category?.is_active ?? true);
  const id = useId();
  const save = useOpsAction(saveCategory, category ? "Category saved" : "Category added", () => {
    setOpen(false);
    if (!category) {
      setName("");
      setDescription("");
    }
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant={category ? "outline" : "default"} className="h-11 shrink-0 rounded-full">{category ? "Edit" : "Add category"}</Button>}
      title={category ? `Edit ${category.name}` : "Add a category"}
      description={category ? "Changes show to customers straight away." : "New categories show to customers straight away unless you hide them."}
    >
      <form
        className="grid grid-cols-1 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            id: category?.id ?? null, name: name.trim(), description: description.trim(),
            parentId: category ? category.parent_id : parent === MAIN ? null : parent,
            bookingType: isBookingType(bookingType) ? bookingType : "scheduled",
            sortOrder: toOrder(order, category?.sort_order ?? 100), isActive: active,
          });
        }}
      >
        <Field label="Name" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} className={inputClass} />
        </Field>
        {category ? null : (
          <Field label="Where it sits" htmlFor={`${id}-parent`}>
            <OptionSelect
              id={`${id}-parent`} value={parent} onChange={setParent} placeholder="Choose"
              options={[{ value: MAIN, label: "A main category" }, ...parents.map((p) => ({ value: p.id, label: `Inside ${p.name}` }))]}
            />
          </Field>
        )}
        <Field label="Short description" htmlFor={`${id}-desc`}>
          <textarea id={`${id}-desc`} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} className={cn(inputClass, "h-auto min-h-20 py-3")} />
        </Field>
        <Field label="How it is usually booked" htmlFor={`${id}-type`}>
          <OptionSelect id={`${id}-type`} value={bookingType} onChange={setBookingType} placeholder="Choose" options={BOOKING_TYPES} />
        </Field>
        <Field label="Position in the list" htmlFor={`${id}-order`} hint="Lower numbers come first.">
          <input id={`${id}-order`} inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} className={inputClass} />
        </Field>
        <SwitchRow id={`${id}-active`} label="Show to customers" hint="Turn off to hide this category." checked={active} onChange={setActive} />
        <DialogFooter>
          <Button type="submit" className="h-11 rounded-full" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </form>
    </FormDialog>
  );
}

// ---------- Cities ----------

export function Cities() {
  const { data, isPending, isError } = useQuery(opsCitiesQuery);
  const [filter, setFilter] = useState("");
  const id = useId();
  if (isError) return <LoadFailed />;
  if (isPending) return <LoadingBlock label="Loading cities" />;
  const needle = filter.trim().toLowerCase();
  const cities = needle ? data.cities.filter((c) => `${c.name} ${c.region_name}`.toLowerCase().includes(needle)) : data.cities;
  return (
    <section aria-label="Cities">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <label htmlFor={id} className="sr-only">Find a city</label>
          <input id={id} type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a city" className={inputClass} />
        </div>
        <CityDialog city={null} regions={data.regions} />
      </div>
      {cities.length === 0 ? <EmptyList>No cities match.</EmptyList> : (
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {cities.map((c) => (
            <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl border bg-card p-4 shadow-card" data-testid="city-row">
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold">{c.name}</p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{c.region_name} · {c.provider_count} {Number(c.provider_count) === 1 ? "business" : "businesses"}</span>
                  {c.is_featured ? <Pill tone="soft">Featured</Pill> : null}
                  {c.is_active ? null : <Pill tone="warn">Hidden</Pill>}
                </p>
              </div>
              <CityDialog city={c} regions={data.regions} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CityDialog({ city, regions }: { city: OpsCity | null; regions: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(city?.name ?? "");
  const [region, setRegion] = useState(city?.region_id ?? "");
  const [featured, setFeatured] = useState(city?.is_featured ?? false);
  const [active, setActive] = useState(city?.is_active ?? true);
  const [order, setOrder] = useState(String(city?.sort_order ?? 100));
  const id = useId();
  const save = useOpsAction(saveCity, city ? "City saved" : "City added", () => {
    setOpen(false);
    if (!city) setName("");
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant={city ? "outline" : "default"} className="h-11 shrink-0 rounded-full">{city ? "Edit" : "Add city"}</Button>}
      title={city ? `Edit ${city.name}` : "Add a city"}
      description="Customers and businesses choose from the cities that are shown."
    >
      <form
        className="grid grid-cols-1 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ id: city?.id ?? null, name: name.trim(), regionId: region, isFeatured: featured, isActive: active, sortOrder: toOrder(order, city?.sort_order ?? 100) });
        }}
      >
        <Field label="City name" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} className={inputClass} />
        </Field>
        {city ? null : (
          <Field label="State or region" htmlFor={`${id}-region`}>
            <OptionSelect id={`${id}-region`} value={region} onChange={setRegion} placeholder="Choose a state" options={regions.map((r) => ({ value: r.id, label: r.name }))} />
          </Field>
        )}
        <Field label="Position in the list" htmlFor={`${id}-order`} hint="Lower numbers come first.">
          <input id={`${id}-order`} inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} className={inputClass} />
        </Field>
        <SwitchRow id={`${id}-featured`} label="Featured city" hint="Featured cities are offered first." checked={featured} onChange={setFeatured} />
        <SwitchRow id={`${id}-active`} label="Show to customers" hint="Turn off to hide this city." checked={active} onChange={setActive} />
        <DialogFooter>
          <Button type="submit" className="h-11 rounded-full" disabled={save.isPending || (!city && !region)}>{save.isPending ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </form>
    </FormDialog>
  );
}
