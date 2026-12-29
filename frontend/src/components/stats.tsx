import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { Health } from "@/api/server-types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatPercent } from "@/lib/format";

const HEALTH: Record<Health, { label: string; dot: string }> = {
  online: { label: "Online", dot: "bg-emerald-500" },
  offline: { label: "No data", dot: "bg-red-500" },
  pending: { label: "Waiting for first report", dot: "bg-amber-500" },
  disabled: { label: "Disabled", dot: "bg-muted-foreground" },
};

export function HealthBadge({ health }: { health: Health }) {
  return (
    <Badge variant="outline" className="gap-1.5">
      <span
        className={cn("size-2 rounded-full", HEALTH[health].dot)}
        aria-hidden="true"
      />
      {HEALTH[health].label}
    </Badge>
  );
}

// A used-percentage bar. The number is always written beside it, so the
// warning colours are never the only signal.
export function Meter({
  label,
  value,
  detail,
}: {
  label: string;
  value: number | null | undefined;
  detail?: string;
}) {
  const pct = value ?? 0;

  return (
    <div className="space-y-1">
      <div className="flex justify-between gap-2 text-xs">
        <span className="truncate text-muted-foreground" title={label}>
          {label}
        </span>
        <span className="shrink-0 font-medium tabular-nums">
          {detail && (
            <span className="font-normal text-muted-foreground">{detail} · </span>
          )}
          {formatPercent(value)}
        </span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: <meter> cannot be styled alike across browsers. */}
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={cn(
            "h-full rounded-full",
            pct >= 90 ? "bg-red-500" : pct >= 75 ? "bg-amber-500" : "bg-primary",
          )}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

// The last day at a glance, in half-hour steps. Gaps are times without reports.
export function Sparkline({
  values,
  label,
}: {
  values: (number | null)[];
  label: string;
}) {
  const width = 120;
  const height = 28;
  const step = width / (values.length - 1);
  let path = "";
  let drawing = false;

  values.forEach((value, i) => {
    if (value === null) {
      drawing = false;
      return;
    }
    const y = height - 1 - (Math.min(100, value) / 100) * (height - 2);
    path += `${drawing ? "L" : "M"}${(i * step).toFixed(1)} ${y.toFixed(1)}`;
    // A lone point still gets a visible dot.
    if (!drawing) path += "h0.1";
    drawing = true;
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-7 w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <path
        d={path}
        fill="none"
        stroke="var(--chart-1)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string | undefined;
}) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="space-y-1 px-4">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Icon className="size-3.5" />
          {label}
        </p>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
