import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { Button } from "@/components/ui/button";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <CustomerShell>
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">We couldn't load this</h1>
        <p className="mt-2 text-muted-foreground">Check your connection and try again.</p>
        <Button
          className="mt-6 rounded-full"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </Button>
      </div>
    </CustomerShell>
  );
}

export function RouteNotFound({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <CustomerShell>
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-muted-foreground">
          {children ?? "It may have been moved or is no longer available."}
        </p>
        <Button asChild className="mt-6 rounded-full">
          <Link to="/explore">Browse services</Link>
        </Button>
      </div>
    </CustomerShell>
  );
}

export function ComingSoon({
  icon,
  title,
  body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center md:py-24">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">{icon}</div>
      <h1 className="mt-6 text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-muted-foreground">{body}</p>
      <Button asChild size="lg" className="mt-8 h-12 rounded-full px-8">
        <Link to="/explore">Find a service</Link>
      </Button>
    </div>
  );
}
