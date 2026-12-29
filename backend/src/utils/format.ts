// Plain text for alert emails.

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const formatDuration = (seconds: number) => {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return plural(minutes, "minute");

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return [plural(hours, "hour"), minutes % 60 ? plural(minutes % 60, "minute") : ""]
      .filter(Boolean)
      .join(" ");
  }

  const days = Math.floor(hours / 24);
  return [plural(days, "day"), hours % 24 ? plural(hours % 24, "hour") : ""]
    .filter(Boolean)
    .join(" ");
};

export const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

export const formatTime = (time: Date, zone: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(time);

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ENTITIES[character] ?? character);
