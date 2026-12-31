import { AlertCircleIcon, Loader2Icon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type Art, Illustration } from "@/components/illustration";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/format";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function Spinner() {
  return <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />;
}

export function Loading() {
  return (
    <div className="flex justify-center py-16 text-muted-foreground" role="status">
      <Loader2Icon className="size-6 animate-spin" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function ErrorMessage({ error }: { error: unknown }) {
  if (!error) return null;

  return (
    <p
      className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
      role="alert"
    >
      <AlertCircleIcon className="size-4 shrink-0" />
      {errorMessage(error)}
    </p>
  );
}

// Fills the rest of the screen, for a page with nothing on it yet.
export function EmptyState({
  art = "search",
  icon: Icon,
  title,
  description,
  children,
}: {
  art?: Art;
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-[28rem] flex-1 flex-col items-center justify-center gap-6 overflow-hidden rounded-2xl border bg-card/40 px-6 py-12 text-center">
      {/* A faint grid of dots, fading out from the middle. */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(closest-side,black,transparent)] [background-size:22px_22px]" />
      <Illustration art={art} />
      <div className="space-y-2">
        <h2 className="flex items-center justify-center gap-2 text-2xl font-semibold tracking-tight">
          <Icon className="size-5 shrink-0 text-primary" />
          {title}
        </h2>
        <p className="mx-auto max-w-md text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function Field({
  label,
  name,
  error,
  ...props
}: React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  error?: string | undefined;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        {...props}
      />
      {error && (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// A button that asks "are you sure?" before doing anything.
export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
