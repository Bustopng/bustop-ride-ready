import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";

import { cn } from "@/lib/utils";

// Presentation only: submits the search text to the Explore page, which owns search state in the URL.
export function SearchForm({
  initial = "",
  filters = {},
  className,
}: {
  initial?: string;
  /** Filters to keep when the search runs (city, category, and so on). */
  filters?: {
    city?: string | undefined;
    category?: string | undefined;
    where?: string | undefined;
    sort?: string | undefined;
    day?: number | undefined;
    max?: number | undefined;
    verified?: boolean | undefined;
    instant?: boolean | undefined;
  };
  className?: string;
}) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initial);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = value.trim();
    void navigate({
      to: "/explore",
      search: { ...filters, q: q || undefined },
    });
  }

  return (
    <form onSubmit={onSubmit} role="search" className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        name="q"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search braids, plumber, AC repair…"
        aria-label="Search services and providers"
        className="h-14 w-full rounded-full border bg-card pl-12 pr-28 text-base shadow-card outline-hidden placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring"
      />
      <button
        type="submit"
        className="absolute right-1.5 top-1.5 h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        Search
      </button>
    </form>
  );
}
