import type { ReactNode } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

// Forms and details slide in from the right. Yes/no questions stay popups.
export function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  wide = false,
  locked = false,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  wide?: boolean;
  // A stray click or Escape then does not close it.
  locked?: boolean;
  // Stays in view under a long form.
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className={`w-full gap-0 ${wide ? "sm:max-w-3xl" : "sm:max-w-md"}`}
        onInteractOutside={(event) => locked && event.preventDefault()}
        onEscapeKeyDown={(event) => locked && event.preventDefault()}
        // Without a description there is nothing for this to point at.
        {...(!description && { "aria-describedby": undefined })}
      >
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="text-lg leading-snug">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
        {footer && <div className="space-y-3 border-t p-4">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}
