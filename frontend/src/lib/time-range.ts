export type RangeKey = "today" | "week" | "month" | "custom";

export const RANGE_LABELS: Record<RangeKey, string> = {
  today: "Today",
  week: "7 days",
  month: "30 days",
  custom: "Custom",
};

// yyyy-mm-dd in local time, the value of a date input.
export const dayValue = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

const parseDay = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  // A half-typed year such as 0002 is not a date yet.
  return year && year >= 2000 && month && day ? new Date(year, month - 1, day) : null;
};

// The end is the next midnight, so the query key only changes once a day.
export const toRange = (key: RangeKey, fromDay: string, toDay: string, today: string) => {
  // Local midnight `days` days before today.
  const daysAgo = (days: number) => {
    const day = parseDay(today) ?? new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - days);
    return day;
  };
  let from = daysAgo(key === "week" ? 6 : key === "month" ? 29 : 0);
  let to = daysAgo(-1);

  if (key === "custom") {
    const first = parseDay(fromDay);
    const last = parseDay(toDay);
    if (first && last && first <= last) {
      from = first;
      to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    }
  }

  return { from: from.toISOString(), to: to.toISOString() };
};
