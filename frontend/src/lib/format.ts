const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export const formatDate = (value: string) => date.format(new Date(value));

export const timeAgo = (value: string) => {
  const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);

  if (minutes > -60) return relative.format(Math.min(minutes, 0), "minute");
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), "hour");
  return relative.format(Math.round(minutes / 60 / 24), "day");
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

const dateTime = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export const formatDateTime = (value: string | number | Date) =>
  dateTime.format(new Date(value));

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const formatNumber = (value: number) => number.format(value);

export const formatPercent = (value: number | null | undefined) =>
  value === null || value === undefined ? "–" : `${number.format(value)}%`;

export const formatBytes = (bytes: number) => {
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const power = Math.min(
    units.length - 1,
    Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)),
  );
  return `${number.format(bytes / 1024 ** power)} ${units[power]}`;
};

export const formatUptime = (seconds: number | null | undefined) => {
  if (seconds === null || seconds === undefined) return "–";
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days) return `${days}d ${hours}h`;
  return `${hours}h ${Math.floor((seconds % 3600) / 60)}m`;
};

// How long something lasted, e.g. "4 min" or "2 h 5 min".
export const formatSpan = (from: string, to: string) => {
  const minutes = Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
};

export const formatEvery = (seconds: number) => {
  const [size, unit] =
    seconds % 86_400 === 0
      ? [86_400, "day"]
      : seconds % 3600 === 0
        ? [3600, "hour"]
        : [60, "minute"];
  const count = Math.round(seconds / size);
  return count === 1 ? `Every ${unit}` : `Every ${count} ${unit}s`;
};

export const formatUptimePercent = (value: number | null) =>
  value === null ? "–" : `${value}%`;
