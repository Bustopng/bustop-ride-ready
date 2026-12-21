import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { GoogleButton } from "@/components/account/GoogleButton";
import { Logo } from "@/components/brand/Logo";
import { Field, FormError, inputClass } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { supabase } from "@/integrations/supabase/client";

const RETURN_KEY = "bustop:return-to";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in or create an account | BUSTOP" },
      { name: "description", content: "Sign in to BUSTOP to book services, or create an account as a customer or provider." },
      { property: "og:title", content: "Sign in or create an account | BUSTOP" },
      { property: "og:description", content: "One BUSTOP account for booking services and for offering them." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";

function safePath(value: string | null | undefined): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const viewer = useViewer();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<null | "confirm" | "reset">(null);

  // Remember where to return to, including across the Google round trip.
  useEffect(() => {
    if (search.redirect) window.sessionStorage.setItem(RETURN_KEY, search.redirect);
  }, [search.redirect]);

  // Already signed in (or just signed in): leave this page.
  useEffect(() => {
    if (!viewer) return;
    const target = safePath(search.redirect) ?? safePath(window.sessionStorage.getItem(RETURN_KEY)) ?? "/";
    window.sessionStorage.removeItem(RETURN_KEY);
    void router.navigate({ href: target, replace: true });
  }, [viewer, search.redirect, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError("Enter a valid email address.");
    if (mode !== "forgot" && password.length < 8) return setError("Your password needs at least 8 characters.");
    if (mode === "sign-up" && fullName.trim().length < 2) return setError("Enter your full name.");
    setBusy(true);
    try {
      if (mode === "sign-in") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (err) {
          setError(
            err.code === "email_not_confirmed"
              ? "Confirm your email first. Check your inbox for the link we sent."
              : "That email and password don't match.",
          );
        }
      } else if (mode === "sign-up") {
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { full_name: fullName.trim().slice(0, 120) },
          },
        });
        if (err) {
          setError(
            err.code === "weak_password"
              ? "Choose a stronger password that hasn't appeared in a data leak."
              : "We couldn't create your account. Please try again.",
          );
        } else if (!data.session) {
          setSent("confirm");
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) setError("We couldn't send the reset email. Please try again in a moment.");
        else setSent("reset");
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "sign-in" ? "Welcome back" : mode === "sign-up" ? "Create your account" : "Reset your password";

  return (
    <div className="flex min-h-dvh flex-col bg-brand">
      <div className="mx-auto w-full max-w-md px-4 py-6">
        <Link to="/" aria-label="BUSTOP home" className="text-brand-foreground">
          <Logo />
        </Link>
      </div>
      <div className="mx-auto w-full max-w-md flex-1 rounded-t-[2rem] bg-background px-5 pb-10 pt-8 md:mb-10 md:flex-none md:rounded-[2rem] md:shadow-float">
        {sent ? (
          <div className="text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
              <MailCheck className="size-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-2xl font-extrabold">Check your email</h1>
            <p className="mt-2 text-muted-foreground">
              {sent === "confirm"
                ? `We sent a confirmation link to ${email.trim()}. Open it to finish creating your account.`
                : `If ${email.trim()} has a BUSTOP account, a link to choose a new password is on its way.`}
            </p>
            <Button
              variant="outline"
              className="mt-6 h-12 rounded-full px-6"
              onClick={() => {
                setSent(null);
                setMode("sign-in");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold">{title}</h1>
            <p className="mt-1 text-muted-foreground">
              {mode === "forgot"
                ? "Enter your email and we'll send you a link."
                : "One account to book services and to offer them."}
            </p>

            {mode !== "forgot" ? (
              <>
                <div className="mt-6">
                  <GoogleButton onError={setError} />
                </div>
                <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
                </div>
              </>
            ) : (
              <div className="mt-6" />
            )}

            <form onSubmit={onSubmit} noValidate className="grid gap-4">
              {mode === "sign-up" ? (
                <Field label="Full name" htmlFor="full-name">
                  <input id="full-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} className={inputClass} />
                </Field>
              ) : null}
              <Field label="Email" htmlFor="email">
                <input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className={inputClass} />
              </Field>
              {mode !== "forgot" ? (
                <Field label="Password" htmlFor="password" hint={mode === "sign-up" ? "At least 8 characters." : undefined}>
                  <input id="password" type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} maxLength={72} className={inputClass} />
                </Field>
              ) : null}
              <FormError message={error} />
              <Button type="submit" disabled={busy} className="h-12 rounded-full text-base">
                {busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : "Send reset link"}
              </Button>
            </form>

            <div className="mt-6 grid gap-3 text-center text-sm">
              {mode === "sign-in" ? (
                <>
                  <button type="button" className="font-semibold underline" onClick={() => { setMode("forgot"); setError(null); }}>
                    Forgot your password?
                  </button>
                  <p className="text-muted-foreground">
                    New to BUSTOP?{" "}
                    <button type="button" className="font-semibold text-foreground underline" onClick={() => { setMode("sign-up"); setError(null); }}>
                      Create an account
                    </button>
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  Already have an account?{" "}
                  <button type="button" className="font-semibold text-foreground underline" onClick={() => { setMode("sign-in"); setError(null); }}>
                    Sign in
                  </button>
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
