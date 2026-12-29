import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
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
    <Button type="button" variant="outline" size="sm" onClick={copy}>
      {result === "copied" ? <CheckIcon /> : <CopyIcon />}
      {result === "copied"
        ? "Copied"
        : result === "failed"
          ? "Could not copy: select the text"
          : label}
    </Button>
  );
}
