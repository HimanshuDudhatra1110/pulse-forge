// Uptime is worked out from incidents: all the time that was not an outage.

interface Outage {
  startedAt: Date;
  resolvedAt: Date | null;
}

const DAY = 86_400_000;

// A percentage, or null when the monitor did not exist in that span.
export const uptime = (outages: Outage[], from: Date, to: Date, createdAt: Date) => {
  const start = Math.max(from.getTime(), createdAt.getTime());
  const length = to.getTime() - start;
  if (length <= 0) return null;

  const down = outages.reduce((sum, outage) => {
    const begin = Math.max(outage.startedAt.getTime(), start);
    const end = Math.min(outage.resolvedAt?.getTime() ?? to.getTime(), to.getTime());
    return sum + Math.max(0, end - begin);
  }, 0);

  return Math.floor((1 - Math.min(down, length) / length) * 10_000) / 100;
};

// One entry per UTC day, oldest first, ending with today.
export const dailyUptime = (
  outages: Outage[],
  days: number,
  now: Date,
  createdAt: Date,
) => {
  const today = Math.floor(now.getTime() / DAY) * DAY;

  return Array.from({ length: days }, (_, index) => {
    const from = today - (days - 1 - index) * DAY;
    const to = Math.min(from + DAY, now.getTime());
    return {
      date: new Date(from).toISOString().slice(0, 10),
      uptime: uptime(outages, new Date(from), new Date(to), createdAt),
    };
  });
};
