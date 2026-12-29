import { useMemo } from "react";
import { useSearchParams } from "react-router";

import { dayValue, RANGE_LABELS, type RangeKey, toRange } from "@/lib/time-range";

// The chosen range lives in the address, so it survives tabs and reloads.
export function useTimeRange() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("range") ?? "today";
  const key = (requested in RANGE_LABELS ? requested : "today") as RangeKey;
  const today = dayValue(new Date());
  const fromDay = params.get("from") ?? today;
  const toDay = params.get("to") ?? today;

  // `today` is passed in so the range moves on after midnight.
  const range = useMemo(
    () => toRange(key, fromDay, toDay, today),
    [key, fromDay, toDay, today],
  );

  const change = (next: { range?: RangeKey; from?: string; to?: string }) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        for (const [name, value] of Object.entries(next)) updated.set(name, value);
        return updated;
      },
      { replace: true },
    );

  return { key, fromDay, toDay, range, change, search: params.toString() };
}
