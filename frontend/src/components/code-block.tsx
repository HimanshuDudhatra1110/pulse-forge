import { CheckIcon, CopyIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";

// Commands or a file, with a title bar and its own copy button. `display` can
// differ from what is copied, to keep secrets off the screen.
export function CodeBlock({
  title,
  value,
  display = value,
  actions,
}: {
  title: string;
  value: string;
  display?: string;
  actions?: ReactNode;
}) {
  const [result, setResult] = useState<"Copied" | "Select the text" | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setResult("Copied");
    } catch {
      setResult("Select the text");
    }
    setTimeout(() => setResult(null), 3000);
  };

  return (
    <figure className="overflow-hidden rounded-lg border bg-muted/40">
      <figcaption className="flex items-center gap-2 border-b bg-muted/60 py-1 pr-1 pl-3">
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {title}
        </span>
        {actions}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 text-xs"
          onClick={copy}
          aria-label={`Copy: ${title}`}
        >
          {result === "Copied" ? <CheckIcon /> : <CopyIcon />}
          {result ?? "Copy"}
        </Button>
      </figcaption>
      <pre className="max-h-64 overflow-y-auto p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
        {display}
      </pre>
    </figure>
  );
}
