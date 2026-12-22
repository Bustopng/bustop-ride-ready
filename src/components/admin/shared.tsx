import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Field, inputClass } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { pageCount } from "@/lib/admin";
import { cn } from "@/lib/utils";

export type ListState = { q: string; filter: string; page: number };
export type ListProps = ListState & { go: (next: Partial<ListState>) => void };

/** Runs an administrator change, then refreshes everything on screen. */
export function useOpsAction<T>(fn: (input: T) => Promise<unknown>, success: string, onDone?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      onDone?.();
      return queryClient.invalidateQueries();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });
}

export function Pill({ tone = "plain", children }: { tone?: "plain" | "good" | "warn" | "soft"; children: ReactNode }) {
  const style = {
    plain: "border text-muted-foreground",
    good: "bg-verified/10 text-verified",
    warn: "bg-destructive/10 text-destructive",
    soft: "bg-brand-soft text-foreground",
  }[tone];
  return <span className={cn("inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold", style)}>{children}</span>;
}

export function ListControls({
  q, filter, go, searchLabel, filters,
}: ListProps & { searchLabel: string; filters: readonly { value: string; label: string }[] }) {
  const [text, setText] = useState(q);
  const id = useId();
  return (
    <div className="grid grid-cols-1 gap-3">
      <form
        role="search"
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: text.trim(), filter });
        }}
      >
        <label htmlFor={id} className="sr-only">{searchLabel}</label>
        <input id={id} type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={searchLabel} className={inputClass} maxLength={80} />
        <Button type="submit" className="h-12 rounded-2xl px-5">
          <Search className="size-4" aria-hidden="true" /> Search
        </Button>
      </form>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Filter">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => go({ q, filter: f.value })}
            className={cn(
              "h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
              filter === f.value ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Pager({ q, filter, page, go, total }: ListProps & { total: number }) {
  const pages = pageCount(total);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-3">
      <Button variant="outline" className="h-11 rounded-full" disabled={page <= 1} onClick={() => go({ q, filter, page: page - 1 })}>Previous</Button>
      <span className="text-sm text-muted-foreground">Page {Math.min(page, pages)} of {pages}</span>
      <Button variant="outline" className="h-11 rounded-full" disabled={page >= pages} onClick={() => go({ q, filter, page: page + 1 })}>Next</Button>
    </nav>
  );
}

export function EmptyList({ children }: { children: ReactNode }) {
  return <p className="mt-4 rounded-3xl border border-dashed p-6 text-center text-muted-foreground">{children}</p>;
}

export function LoadFailed() {
  return <p role="alert" className="mt-4 font-semibold">We couldn’t load this list. Please refresh.</p>;
}

/** A button that asks for a written reason before it acts. */
export function NoteAction({
  label, title, description, noteLabel, confirmLabel, onConfirm, disabled,
}: {
  label: string; title: string; description: string; noteLabel: string; confirmLabel: string;
  onConfirm: (note: string) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const id = useId();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 rounded-full" disabled={disabled}>{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="grid grid-cols-1 gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(note.trim());
            setOpen(false);
            setNote("");
          }}
        >
          <Field label={noteLabel} htmlFor={id}>
            <textarea id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} required className={cn(inputClass, "h-auto min-h-24 py-3")} />
          </Field>
          <DialogFooter>
            <Button type="submit" className="h-11 rounded-full" disabled={note.trim().length < 3}>{confirmLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const shortDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "Never";
