import { CheckIcon, CopyIcon } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { Button } from "@/components/ui/button";

export function CopyButton({
  value,
  label = "Copy",
  variant = "outline",
  size = "sm",
  className,
  autoFocus,
}: {
  value: string;
  label?: string;
} & Pick<ComponentProps<typeof Button>, "variant" | "size" | "className" | "autoFocus">) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  const copy = async () => {
    try {
      // Missing altogether on plain http, except on localhost.
      await navigator.clipboard.writeText(value);
      setResult("copied");
    } catch {
      setResult("failed");
    }
    setTimeout(() => setResult(null), 4000);
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      autoFocus={autoFocus}
      onClick={copy}
    >
      {result === "copied" ? <CheckIcon /> : <CopyIcon />}
      {result === "copied"
        ? "Copied"
        : result === "failed"
          ? "Could not copy: select the text"
          : label}
    </Button>
  );
}
