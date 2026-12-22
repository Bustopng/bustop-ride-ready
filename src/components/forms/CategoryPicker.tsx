import { Check } from "lucide-react";

import { MAX_OFFERED_CATEGORIES, toggleOffered } from "@/lib/offered-categories";
import { cn } from "@/lib/utils";

/** Lets a provider tick every type of service they offer. The first one picked is their main service. */
export function CategoryPicker({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string | undefined;
  options: readonly { slug: string; name: string }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
}) {
  const full = value.length >= MAX_OFFERED_CATEGORIES;
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-semibold">{label}</legend>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = value.includes(o.slug);
          const main = value[0] === o.slug;
          return (
            <button
              key={o.slug}
              type="button"
              aria-pressed={active}
              disabled={!active && full}
              onClick={() => onChange(toggleOffered(value, o.slug))}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50",
                active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:bg-accent",
              )}
            >
              {active ? <Check className="size-4" aria-hidden="true" /> : null}
              {o.name}
              {main ? (
                <span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-[11px] font-semibold">Main</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
