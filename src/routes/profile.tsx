import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, ChevronRight, LogOut, Megaphone, ShieldCheck, Store, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError } from "@/components/layout/RouteStates";
import { Button } from "@/components/ui/button";
import { useSignOut, useViewer } from "@/hooks/use-viewer";
import { updateProfile, viewerQuery, type Viewer } from "@/lib/account";
import { citiesQuery } from "@/lib/marketplace";
import { formatPhone, normalizePhone } from "@/lib/phone";

export const Route = createFileRoute("/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(citiesQuery),
  head: () => ({
    meta: [
      { title: "Your profile | BUSTOP" },
      { name: "description", content: "Manage your BUSTOP account, phone number and location." },
      { property: "og:title", content: "Your profile | BUSTOP" },
      { property: "og:description", content: "Manage your BUSTOP account, phone number and location." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfilePage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function ProfilePage() {
  const viewer = useViewer();
  return (
    <CustomerShell>
      <div className="mx-auto max-w-xl px-4 py-6 md:py-10">
        {viewer === undefined ? (
          <div className="h-64 animate-pulse rounded-3xl bg-secondary" aria-label="Loading your profile" />
        ) : viewer === null ? (
          <SignedOut />
        ) : (
          <SignedIn key={viewer.id} viewer={viewer} />
        )}
      </div>
    </CustomerShell>
  );
}

function SignedOut() {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
        <UserRound className="size-7" aria-hidden="true" />
      </div>
      <h1 className="mt-6 text-2xl font-bold">Sign in to BUSTOP</h1>
      <p className="mt-2 max-w-sm text-muted-foreground">
        Save your details for faster booking, or set up a provider account to offer your services.
      </p>
      <Button asChild size="lg" className="mt-8 h-12 rounded-full px-8">
        <Link to="/auth" search={{ redirect: "/profile" }}>
          Sign in or create account
        </Link>
      </Button>
    </div>
  );
}

function SignedIn({ viewer }: { viewer: Viewer }) {
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const [fullName, setFullName] = useState(viewer.fullName);
  const [phone, setPhone] = useState(formatPhone(viewer.phone));
  const [city, setCity] = useState(viewer.city?.slug ?? "");
  const [neighborhood, setNeighborhood] = useState(viewer.neighborhood ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (input: Parameters<typeof updateProfile>[1]) => updateProfile(viewer.id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: viewerQuery.queryKey });
      toast.success("Profile saved");
    },
    onError: () => setError("We couldn't save your profile. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const name = fullName.trim();
    if (name.length < 2) return setError("Enter your full name.");
    let normalized: string | null = null;
    if (phone.trim()) {
      normalized = normalizePhone(phone);
      if (!normalized) return setError("Enter a valid Nigerian mobile number, for example 0803 123 4567.");
    }
    save.mutate({
      fullName: name,
      phone: normalized,
      citySlug: city || null,
      neighborhood: neighborhood.trim() || null,
    });
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold md:text-4xl">Your profile</h1>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-muted-foreground">
        {viewer.email}
        {viewer.emailVerified ? (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-verified">
            <BadgeCheck className="size-4" aria-hidden="true" /> Email confirmed
          </span>
        ) : null}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {viewer.roles.map((r) => (
          <span key={r} className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold capitalize">
            {r}
          </span>
        ))}
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
        <Field label="Full name" htmlFor="profile-name">
          <input id="profile-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} className={inputClass} />
        </Field>
        <Field
          label="Phone number"
          htmlFor="profile-phone"
          hint={viewer.phone && !viewer.phoneVerified ? "Not verified yet. Phone verification is coming soon." : "Nigerian mobile number, for example 0803 123 4567."}
        >
          <input id="profile-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} placeholder="0803 123 4567" className={inputClass} />
        </Field>
        <Field label="City" htmlFor="profile-city">
          <OptionSelect id="profile-city" value={city} onChange={setCity} placeholder="Choose your city" options={cities.map((c) => ({ value: c.slug, label: c.name }))} />
        </Field>
        <Field label="Neighbourhood" htmlFor="profile-neighborhood" hint="For example Lekki Phase 1, Wuse 2 or GRA.">
          <input id="profile-neighborhood" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
        </Field>
        <FormError message={error} />
        <Button type="submit" disabled={save.isPending} className="h-12 rounded-full text-base">
          {save.isPending ? "Saving…" : "Save profile"}
        </Button>
      </form>

      <Link
        to={viewer.provider ? "/provider" : "/become-a-provider"}
        className="mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card hover:bg-accent"
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
          <Store className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-bold">
            {viewer.provider ? viewer.provider.display_name : "Offer a service?"}
          </span>
          <span className="block text-sm text-muted-foreground">
            {viewer.provider ? "Open your provider space" : "Set up a provider account with this same login"}
          </span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </Link>

      <Link to="/ads" className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card hover:bg-accent">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
          <Megaphone className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-bold">Advertising</span>
          <span className="block text-sm text-muted-foreground">Promote a business or brand on BUSTOP</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </Link>

      {viewer.isAdmin ? (
        <Link to="/admin/ads" className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card hover:bg-accent">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-bold">Advertising administration</span>
            <span className="block text-sm text-muted-foreground">Review ads, confirm payments and set prices</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
        </Link>
      ) : null}

      <Button variant="outline" className="mt-6 h-12 w-full rounded-full" onClick={() => void signOut()}>
        <LogOut className="size-4" aria-hidden="true" /> Sign out
      </Button>
    </>
  );
}
