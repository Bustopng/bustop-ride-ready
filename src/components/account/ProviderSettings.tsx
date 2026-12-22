import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { MapPin, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CategoryPicker } from "@/components/forms/CategoryPicker";
import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { CoverageCard } from "@/components/provider/CoverageCard";
import { Button } from "@/components/ui/button";
import {
  addBranch, removeBranch, setProviderCategories, TEAM_SIZES, updateBusiness, updateProviderProfile, type ProviderAccount,
} from "@/lib/account";
import { categoriesQuery, citiesQuery } from "@/lib/marketplace";
import { formatPhone, normalizePhone } from "@/lib/phone";
import type { ServiceLocationType } from "@/lib/service-location";

const WHERE: { value: ServiceLocationType; label: string }[] = [
  { value: "at_provider", label: "Customers come to me" },
  { value: "at_customer", label: "I go to customers" },
  { value: "both", label: "Both" },
  { value: "pickup_delivery", label: "Pickup and delivery" },
];

const card = "grid gap-4 rounded-3xl border bg-card p-5 shadow-card";

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["provider-account"] }),
      queryClient.invalidateQueries({ queryKey: ["viewer"] }),
      queryClient.invalidateQueries({ queryKey: ["providers"] }),
    ]);
}

export function ProviderSettings({ account }: { account: ProviderAccount }) {
  return (
    <div className="mx-auto grid max-w-2xl gap-6 px-4 py-6 md:px-8 md:py-10">
      <div>
        <h1 className="text-3xl font-extrabold md:text-4xl">Business Settings</h1>
        <p className="mt-1 text-muted-foreground">Keep your public profile and business details up to date.</p>
      </div>
      <ProfileForm account={account} />
      {account.service_location_type === "at_provider" ? null : <CoverageCard account={account} />}
      {account.business ? <BusinessForm business={account.business} /> : null}
      {account.business ? <Branches account={account} businessId={account.business.id} /> : null}
    </div>
  );
}

function ProfileForm({ account }: { account: ProviderAccount }) {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const refresh = useRefresh();
  const [displayName, setDisplayName] = useState(account.display_name);
  const [tagline, setTagline] = useState(account.tagline ?? "");
  const [bio, setBio] = useState(account.bio ?? "");
  const [offered, setOffered] = useState<string[]>(account.offered.map((c) => c.slug));
  const [city, setCity] = useState(account.city.slug);
  const [neighborhood, setNeighborhood] = useState(account.neighborhood ?? "");
  const [where, setWhere] = useState<ServiceLocationType>(account.service_location_type);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (input: Parameters<typeof updateProviderProfile>[1]) => {
      await setProviderCategories(offered);
      await updateProviderProfile(account.id, input);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Public profile saved");
    },
    onError: () => setError("We couldn't save your profile. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const name = displayName.trim();
    if (name.length < 2) return setError("Enter the name customers will see.");
    if (offered.length === 0) return setError("Choose at least one service you offer.");
    save.mutate({
      displayName: name,
      tagline: tagline.trim() || null,
      bio: bio.trim() || null,
      citySlug: city,
      neighborhood: neighborhood.trim() || null,
      serviceLocationType: where,
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className={card} aria-labelledby="public-profile-heading">
      <h2 id="public-profile-heading" className="text-xl font-bold">Public profile</h2>
      <Field label="Name customers see" htmlFor="ps-name">
        <input id="ps-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} className={inputClass} />
      </Field>
      <Field label="One-line description" htmlFor="ps-tagline">
        <input id="ps-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={140} className={inputClass} />
      </Field>
      <Field label="About" htmlFor="ps-bio" hint="Tell customers what makes your service good.">
        <textarea id="ps-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1500} rows={4} className={`${inputClass} h-auto py-3`} />
      </Field>
      <CategoryPicker
        label="Services you offer"
        hint="Choose every type of service you offer. The first one you pick is your main service."
        options={categories.filter((c) => c.parent_id === null)}
        value={offered}
        onChange={setOffered}
      />
      <Field label="City" htmlFor="ps-city">
        <OptionSelect id="ps-city" value={city} onChange={setCity} placeholder="Choose your city" options={cities.map((c) => ({ value: c.slug, label: c.name }))} />
      </Field>
      <Field label="Neighbourhood" htmlFor="ps-neighborhood">
        <input id="ps-neighborhood" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
      </Field>
      <Field label="Where does the service happen?" htmlFor="ps-where">
        <OptionSelect id="ps-where" value={where} onChange={(v) => setWhere(v as ServiceLocationType)} placeholder="Choose one" options={WHERE} />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={save.isPending} className="h-12 rounded-full text-base">
        {save.isPending ? "Saving…" : "Save public profile"}
      </Button>
    </form>
  );
}

function BusinessForm({ business }: { business: NonNullable<ProviderAccount["business"]> }) {
  const refresh = useRefresh();
  const [legalName, setLegalName] = useState(business.legal_name);
  const [registrationNumber, setRegistrationNumber] = useState(business.registration_number ?? "");
  const [email, setEmail] = useState(business.business_email ?? "");
  const [phone, setPhone] = useState(formatPhone(business.business_phone));
  const [website, setWebsite] = useState(business.website ?? "");
  const [teamSize, setTeamSize] = useState(business.team_size ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (input: Parameters<typeof updateBusiness>[1]) => updateBusiness(business.id, input),
    onSuccess: async () => {
      await refresh();
      toast.success("Business details saved");
    },
    onError: () => setError("We couldn't save your business details. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (legalName.trim().length < 2) return setError("Enter the registered name of the business.");
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError("Enter a valid business email.");
    let normalized: string | null = null;
    if (phone.trim()) {
      normalized = normalizePhone(phone);
      if (!normalized) return setError("Enter a valid Nigerian phone number, for example 0803 123 4567.");
    }
    save.mutate({
      legalName: legalName.trim(),
      registrationNumber: registrationNumber.trim() || null,
      businessEmail: cleanEmail || null,
      businessPhone: normalized,
      website: website.trim() || null,
      teamSize: teamSize || null,
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className={card} aria-labelledby="business-details-heading">
      <div>
        <h2 id="business-details-heading" className="text-xl font-bold">Business details</h2>
        <p className="text-sm text-muted-foreground">Only you and BUSTOP can see these.</p>
      </div>
      <Field label="Registered business name" htmlFor="bs-legal">
        <input id="bs-legal" value={legalName} onChange={(e) => setLegalName(e.target.value)} maxLength={160} className={inputClass} />
      </Field>
      <Field label="CAC registration number" htmlFor="bs-cac">
        <input id="bs-cac" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} maxLength={40} className={inputClass} />
      </Field>
      <Field label="Business email" htmlFor="bs-email">
        <input id="bs-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className={inputClass} />
      </Field>
      <Field label="Business phone" htmlFor="bs-phone">
        <input id="bs-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} className={inputClass} />
      </Field>
      <Field label="Website" htmlFor="bs-website">
        <input id="bs-website" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={255} className={inputClass} />
      </Field>
      <Field label="Team size" htmlFor="bs-team">
        <OptionSelect id="bs-team" value={teamSize} onChange={setTeamSize} placeholder="How many people work with you?" options={TEAM_SIZES.map((t) => ({ value: t, label: t === "1" ? "Just me" : `${t} people` }))} />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={save.isPending} className="h-12 rounded-full text-base">
        {save.isPending ? "Saving…" : "Save business details"}
      </Button>
    </form>
  );
}

function Branches({ account, businessId }: { account: ProviderAccount; businessId: string }) {
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const refresh = useRefresh();
  const [name, setName] = useState("");
  const [city, setCity] = useState(account.city.slug);
  const [neighborhood, setNeighborhood] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: (input: Parameters<typeof addBranch>[1]) => addBranch({ id: account.id, businessId }, input),
    onSuccess: async () => {
      await refresh();
      setName("");
      setNeighborhood("");
      setAddressLine("");
      toast.success("Branch added");
    },
    onError: () => setError("We couldn't add that branch. Please try again."),
  });
  const remove = useMutation({
    mutationFn: removeBranch,
    onSuccess: async () => {
      await refresh();
      toast.success("Branch removed");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't remove that branch."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Give the branch a name, for example Ikeja branch.");
    add.mutate({
      name: name.trim(),
      citySlug: city,
      neighborhood: neighborhood.trim() || null,
      addressLine: addressLine.trim() || null,
      phone: null,
    });
  }

  return (
    <section className={card} aria-labelledby="branches-heading">
      <h2 id="branches-heading" className="text-xl font-bold">Branches</h2>
      <ul className="grid gap-2">
        {account.branches.map((b) => (
          <li key={b.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-surface p-3">
            <MapPin className="size-5 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {b.name}
                {b.is_primary ? <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold">Main</span> : null}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {[b.address_line, b.neighborhood, b.city.name].filter(Boolean).join(", ")}
              </p>
            </div>
            {b.is_primary ? null : (
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${b.name}`} disabled={remove.isPending} onClick={() => remove.mutate(b.id)}>
                <Trash2 aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={onSubmit} noValidate className="grid gap-4 border-t pt-4">
        <h3 className="font-display text-lg font-bold">Add a branch</h3>
        <Field label="Branch name" htmlFor="br-name">
          <input id="br-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ikeja branch" className={inputClass} />
        </Field>
        <Field label="Branch city" htmlFor="br-city">
          <OptionSelect id="br-city" value={city} onChange={setCity} placeholder="Choose a city" options={cities.map((c) => ({ value: c.slug, label: c.name }))} />
        </Field>
        <Field label="Branch neighbourhood" htmlFor="br-neighborhood">
          <input id="br-neighborhood" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
        </Field>
        <Field label="Branch address" htmlFor="br-address">
          <input id="br-address" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} maxLength={200} className={inputClass} />
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="outline" disabled={add.isPending} className="h-12 rounded-full text-base">
          {add.isPending ? "Adding…" : "Add branch"}
        </Button>
      </form>
    </section>
  );
}
