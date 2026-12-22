import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Building2, Check, ChevronLeft, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/brand/Logo";
import { CategoryPicker } from "@/components/forms/CategoryPicker";
import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import {
  createProviderAccount, TEAM_SIZES, viewerQuery, type ProviderType,
} from "@/lib/account";
import { categoriesQuery, citiesQuery } from "@/lib/marketplace";
import { normalizePhone } from "@/lib/phone";
import type { ServiceLocationType } from "@/lib/service-location";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/become-a-provider")({
  loader: async ({ context }) => {
    const [viewer] = await Promise.all([
      context.queryClient.ensureQueryData(viewerQuery),
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(citiesQuery),
    ]);
    if (viewer?.provider) throw redirect({ to: "/provider" });
  },
  head: () => ({
    meta: [
      { title: "Set up your provider account | BUSTOP" },
      { name: "description", content: "List yourself or your business on BUSTOP in a few steps." },
      { property: "og:title", content: "Set up your provider account | BUSTOP" },
      { property: "og:description", content: "List yourself or your business on BUSTOP in a few steps." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OnboardingPage,
  errorComponent: () => (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">We couldn't load this</h1>
      <Link to="/provider" className="mt-4 inline-block font-semibold underline">
        Back
      </Link>
    </div>
  ),
  notFoundComponent: () => null,
});

const TYPES: { value: ProviderType; icon: typeof UserRound; title: string; body: string }[] = [
  { value: "individual", icon: UserRound, title: "Independent professional", body: "I work on my own." },
  { value: "business", icon: Building2, title: "Business", body: "We have a team, a shop or more than one branch." },
];

const WHERE: { value: ServiceLocationType; label: string }[] = [
  { value: "at_provider", label: "Customers come to me" },
  { value: "at_customer", label: "I go to customers" },
  { value: "both", label: "Both" },
  { value: "pickup_delivery", label: "Pickup and delivery" },
];

function OnboardingPage() {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [type, setType] = useState<ProviderType | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [offered, setOffered] = useState<string[]>([]);
  const [city, setCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [where, setWhere] = useState<ServiceLocationType | "">("");
  const [tagline, setTagline] = useState("");
  const [legalName, setLegalName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [teamSize, setTeamSize] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isBusiness = type === "business";
  const steps = isBusiness ? 3 : 2;

  const create = useMutation({
    mutationFn: createProviderAccount,
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success("Your provider account is ready");
      void navigate({ to: "/provider", replace: true });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Please try again."),
  });

  function validateDetails(): boolean {
    const name = displayName.trim();
    if (name.length < 2 || name.length > 80) return fail(`Enter ${isBusiness ? "your business name" : "the name customers will see"}.`);
    if (offered.length === 0) return fail("Choose at least one service you offer.");
    if (!city) return fail("Choose your city.");
    if (!where) return fail("Tell us where the service happens.");
    return true;
  }
  function fail(message: string) {
    setError(message);
    return false;
  }

  function submit() {
    setError(null);
    if (!type || !where || !validateDetails()) return;
    let phone: string | null = null;
    if (isBusiness) {
      if (legalName.trim().length < 2) return void fail("Enter the registered name of the business.");
      if (businessPhone.trim()) {
        phone = normalizePhone(businessPhone);
        if (!phone) return void fail("Enter a valid Nigerian phone number, for example 0803 123 4567.");
      }
    }
    create.mutate({
      providerType: type,
      displayName: displayName.trim(),
      categorySlugs: offered,
      citySlug: city,
      serviceLocationType: where,
      neighborhood: neighborhood.trim(),
      tagline: tagline.trim(),
      legalName: legalName.trim(),
      registrationNumber: registrationNumber.trim(),
      businessPhone: phone,
      addressLine: addressLine.trim(),
      teamSize: teamSize || null,
    });
  }

  function next() {
    setError(null);
    if (step === 1) {
      if (!type) return void fail("Choose how you work.");
      return setStep(2);
    }
    if (step === 2) {
      if (!validateDetails()) return;
      if (isBusiness) {
        if (!legalName) setLegalName(displayName.trim());
        return setStep(3);
      }
      return submit();
    }
    submit();
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
        <Link to="/" aria-label="BUSTOP home">
          <Logo />
        </Link>
        <span className="text-sm font-semibold text-muted-foreground">
          Step {step} of {steps}
        </span>
      </header>
      <div className="mx-auto max-w-xl px-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={1} aria-valuemax={steps} aria-valuenow={step}>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(step / steps) * 100}%` }} />
        </div>
      </div>

      <main className="mx-auto max-w-xl px-4 pb-32 pt-8">
        {step === 1 ? (
          <>
            <h1 className="text-3xl font-extrabold">How do you work?</h1>
            <p className="mt-2 text-muted-foreground">You'll use the same BUSTOP login as a customer and as a provider.</p>
            <div className="mt-6 grid gap-3" role="radiogroup" aria-label="Provider type">
              {TYPES.map((t) => {
                const active = type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setType(t.value)}
                    className={cn(
                      "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border-2 bg-card p-4 text-left shadow-card transition-colors",
                      active ? "border-primary" : "border-transparent hover:bg-accent",
                    )}
                  >
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
                      <t.icon className="size-6" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block font-display text-lg font-bold">{t.title}</span>
                      <span className="block text-sm text-muted-foreground">{t.body}</span>
                    </span>
                    <span className={cn("flex size-6 items-center justify-center rounded-full border-2", active ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                      {active ? <Check className="size-4" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : step === 2 ? (
          <>
            <h1 className="text-3xl font-extrabold">{isBusiness ? "About your business" : "About you"}</h1>
            <p className="mt-2 text-muted-foreground">This is what customers see. You can change it later.</p>
            <div className="mt-6 grid gap-4">
              <Field label={isBusiness ? "Business name" : "Name customers will see"} htmlFor="ob-name">
                <input id="ob-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} className={inputClass} />
              </Field>
              <CategoryPicker
                label="What services do you offer?"
                hint="Choose every type of service you offer. The first one you pick is your main service."
                options={categories.filter((c) => c.parent_id === null)}
                value={offered}
                onChange={setOffered}
              />
              <Field label="City" htmlFor="ob-city">
                <OptionSelect id="ob-city" value={city} onChange={setCity} placeholder="Choose your city" options={cities.map((c) => ({ value: c.slug, label: c.name }))} />
              </Field>
              <Field label="Neighbourhood" htmlFor="ob-neighborhood" hint="For example Lekki Phase 1, Wuse 2 or GRA.">
                <input id="ob-neighborhood" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
              </Field>
              <Field label="Where does the service happen?" htmlFor="ob-where">
                <OptionSelect id="ob-where" value={where} onChange={(v) => setWhere(v as ServiceLocationType)} placeholder="Choose one" options={WHERE} />
              </Field>
              <Field label="One-line description" htmlFor="ob-tagline" hint="Optional. For example: Sharp fades and beard grooming in Wuse 2.">
                <input id="ob-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={140} className={inputClass} />
              </Field>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold">Business details</h1>
            <p className="mt-2 text-muted-foreground">Only you and BUSTOP can see these. They help us verify your business later.</p>
            <div className="mt-6 grid gap-4">
              <Field label="Registered business name" htmlFor="ob-legal">
                <input id="ob-legal" value={legalName} onChange={(e) => setLegalName(e.target.value)} maxLength={160} className={inputClass} />
              </Field>
              <Field label="CAC registration number" htmlFor="ob-cac" hint="Optional for now. For example RC 1234567.">
                <input id="ob-cac" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} maxLength={40} className={inputClass} />
              </Field>
              <Field label="Business phone" htmlFor="ob-phone" hint="Optional. Shown on your main branch.">
                <input id="ob-phone" type="tel" inputMode="tel" value={businessPhone} onChange={(e) => setBusinessPhone(e.target.value)} maxLength={20} placeholder="0803 123 4567" className={inputClass} />
              </Field>
              <Field label="Main branch address" htmlFor="ob-address" hint="Optional. Street and number.">
                <input id="ob-address" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} maxLength={200} className={inputClass} />
              </Field>
              <Field label="Team size" htmlFor="ob-team">
                <OptionSelect id="ob-team" value={teamSize} onChange={setTeamSize} placeholder="How many people work with you?" options={TEAM_SIZES.map((t) => ({ value: t, label: t === "1" ? "Just me" : `${t} people` }))} />
              </Field>
            </div>
          </>
        )}
        <div className="mt-5">
          <FormError message={error} />
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t bg-background/95 backdrop-blur-md pb-safe">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          {step > 1 ? (
            <Button type="button" variant="outline" className="h-12 rounded-full px-5" onClick={() => { setError(null); setStep(step - 1); }}>
              <ChevronLeft className="size-4" aria-hidden="true" /> Back
            </Button>
          ) : null}
          <Button type="button" disabled={create.isPending} className="h-12 flex-1 rounded-full text-base" onClick={next}>
            {create.isPending ? "Creating…" : step === steps ? "Create provider account" : "Continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
