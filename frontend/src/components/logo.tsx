import { cn } from "cn";
import { ActivityIcon } from "lucide-react";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm",
        className,
      )}
    >
      <ActivityIcon className="size-4.5" strokeWidth={2.5} />
    </span>
  );
}
