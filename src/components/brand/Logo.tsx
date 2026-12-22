import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <rect width="64" height="64" rx="18" className="fill-brand" />
      <path
        d="M32 12c-9.4 0-17 7.4-17 16.600C15 40.500 32 54 32 54s17-13.500 17-25.400C49 19.400 41.400 12 32 12z"
        className="fill-foreground"
      />
      <circle cx="32" cy="28.500" r="7" className="fill-brand" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-xl font-extrabold tracking-tight"><span className="text-3xl">B</span>ustop</span>
    </span>
  );
}
