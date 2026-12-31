import { EyeIcon, EyeOffIcon, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// A sign-in field: an icon inside, and a password can be shown.
export function AuthField({
  icon: Icon,
  label,
  name,
  type,
  error,
  ...props
}: React.ComponentProps<typeof Input> & {
  icon: LucideIcon;
  label: string;
  name: string;
  error?: string | undefined;
}) {
  const [shown, setShown] = useState(false);
  const secret = type === "password";

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <div className="group relative">
        <Icon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
        <Input
          id={name}
          name={name}
          type={secret && shown ? "text" : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
          className={secret ? "h-11 pr-11 pl-10" : "h-11 pl-10"}
          {...props}
        />
        {secret && (
          <button
            type="button"
            className="absolute inset-y-0 right-0 rounded-md px-3.5 text-muted-foreground hover:text-foreground"
            aria-label="Show password"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
          >
            {shown ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </button>
        )}
      </div>
      {error && (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
