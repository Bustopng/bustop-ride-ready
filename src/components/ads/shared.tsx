import type { ReactNode } from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { PHASE_LABEL, type CampaignPhase } from "@/lib/ads";
import { cn } from "@/lib/utils";

const PHASE_STYLE: Record<CampaignPhase, string> = {
  pending_review: "bg-secondary text-foreground",
  rejected: "bg-destructive/10 text-destructive",
  awaiting_payment: "bg-brand-soft text-foreground",
  scheduled: "bg-secondary text-foreground",
  running: "bg-verified/10 text-verified",
  ended: "border text-muted-foreground",
  paused: "border text-muted-foreground",
  cancelled: "border text-muted-foreground",
};

export function PhaseBadge({ phase }: { phase: CampaignPhase }) {
  return (
    <span className={cn("inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold", PHASE_STYLE[phase])}>
      {PHASE_LABEL[phase]}
    </span>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-3xl bg-surface p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function LoadingBlock({ label }: { label: string }) {
  return <div className="h-64 animate-pulse rounded-3xl bg-secondary" role="status" aria-label={label} />;
}

export function ConfirmButton({
  trigger, title, description, confirmLabel, onConfirm, disabled,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="h-11 rounded-full" disabled={disabled}>
          {trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
