import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { useTimeRange } from "@/hooks/use-time-range";
import { formatNumber } from "@/lib/format";
import { RANGE_LABELS, type RangeKey } from "@/lib/time-range";

// Changing a filter goes back to the first page of results.
export const toFirstPage =
  <T,>(set: (value: T) => void, setPage: (page: number) => void) =>
  (value: T) => {
    set(value);
    setPage(1);
  };

export function TimeRangeBar({ time }: { time: ReturnType<typeof useTimeRange> }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <fieldset className="flex rounded-lg bg-muted p-0.5" aria-label="Time range">
        {(Object.keys(RANGE_LABELS) as RangeKey[]).map((key) => (
          <Button
            key={key}
            variant={time.key === key ? "outline" : "ghost"}
            size="sm"
            aria-pressed={time.key === key}
            onClick={() => time.change({ range: key })}
          >
            {RANGE_LABELS[key]}
          </Button>
        ))}
      </fieldset>
      {time.key === "custom" && (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            className="w-38"
            aria-label="From date"
            value={time.fromDay}
            max={time.toDay}
            onChange={(e) => time.change({ from: e.target.value })}
          />
          <span className="text-sm text-muted-foreground">to</span>
          <Input
            type="date"
            className="w-38"
            aria-label="To date"
            value={time.toDay}
            min={time.fromDay}
            onChange={(e) => time.change({ to: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}

// A select where "all" means no filter.
export function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Record<string, string>;
}) {
  return (
    <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger className="w-44" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{label}: all</SelectItem>
        {Object.entries(options).map(([key, text]) => (
          <SelectItem key={key} value={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Pager({
  page,
  pages,
  total,
  perPage,
  noun,
  plural = `${noun}s`,
  onPage,
  hideWhenOnePage = false,
}: {
  page: number;
  pages: number;
  total: number;
  perPage: number;
  noun: string;
  plural?: string;
  onPage: (page: number) => void;
  // For cards, where a pager under a single page looks out of place.
  hideWhenOnePage?: boolean;
}) {
  // The list can shrink under the page being viewed.
  useEffect(() => {
    if (page > pages) onPage(pages);
  }, [page, pages, onPage]);

  if (hideWhenOnePage && page === 1 && pages <= 1) return null;

  const first = total === 0 ? 0 : (page - 1) * perPage + 1;
  const last = Math.min(page * perPage, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>
        {formatNumber(first)}–{formatNumber(last)} of {formatNumber(total)}{" "}
        {total === 1 ? noun : plural}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        <span>
          Page {page} of {pages}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  );
}
