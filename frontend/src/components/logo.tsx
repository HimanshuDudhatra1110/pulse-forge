import { cn } from "cn";

// The PulseForge mark: a heartbeat cut through an anvil. The icons in public/
// draw the same shapes, so change them together.
const ANVIL =
  "M156 136H344V165C305 167 266 188 264 218C263 236 275 246 298 255V279H255C248 268 235 261 217 261C200 261 186 268 178 279H135V256C158 248 170 236 170 221C170 208 163 200 150 198C115 194 85 174 72 153C70.7 149.7 72 148 76 148H156Z";
const PULSE = "M168 207H191L208 166L226 240L240 198H278";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm",
        className,
      )}
    >
      {/* The mark is wide, so it takes almost the whole width of the square. */}
      <svg viewBox="70 70 276 276" className="size-7" aria-hidden="true">
        <path d={ANVIL} fill="currentColor" />
        <path
          d={PULSE}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
