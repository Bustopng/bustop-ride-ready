import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/brand/Logo";
import { Field, FormError, inputClass } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { supabase } from "@/integrations/supabase/client";
import { arrivedFromRecoveryLink } from "@/lib/recovery";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password | BUSTOP" },
      { name: "description", content: "Choose a new password for your BUSTOP account." },
      { property: "og:title", content: "Choose a new password | BUSTOP" },
      { property: "og:description", content: "Choose a new password for your BUSTOP account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      return setError(
        err.code === "weak_password"
          ? "Choose a stronger password that hasn't appeared in a data leak."
          : "We couldn't update your password. Request a new link and try again.",
      );
    }
    toast.success("Password updated");
    void navigate({ to: "/profile", replace: true });
  }

  const ready = arrivedFromRecoveryLink && Boolean(viewer);

  return (
    <div className="flex min-h-dvh flex-col bg-brand">
      <div className="mx-auto w-full max-w-md px-4 py-6">
        <Link to="/" aria-label="BUSTOP home" className="text-brand-foreground">
          <Logo />
        </Link>
      </div>
      <div className="mx-auto w-full max-w-md flex-1 rounded-t-[2rem] bg-background px-5 pb-10 pt-8 md:mb-10 md:flex-none md:rounded-[2rem] md:shadow-float">
        <h1 className="text-3xl font-extrabold">Choose a new password</h1>
        {viewer === undefined ? (
          <p className="mt-3 text-muted-foreground">Checking your link…</p>
        ) : ready ? (
          <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
            <Field label="New password" htmlFor="new-password" hint="At least 8 characters.">
              <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={72} className={inputClass} />
            </Field>
            <Field label="Repeat new password" htmlFor="confirm-password">
              <input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={72} className={inputClass} />
            </Field>
            <FormError message={error} />
            <Button type="submit" disabled={busy} className="h-12 rounded-full text-base">
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        ) : (
          <>
            <p className="mt-3 text-muted-foreground">
              This link has expired or was already used. Request a new one from the sign-in page.
            </p>
            <Button asChild className="mt-6 h-12 rounded-full px-6">
              <Link to="/auth">Go to sign in</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
