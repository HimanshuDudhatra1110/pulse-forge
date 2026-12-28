const SECONDS = { s: 1, m: 60, h: 3600, d: 86400 } as const;

export const toSeconds = (value: string) =>
  Number(value.slice(0, -1)) * SECONDS[value.slice(-1) as keyof typeof SECONDS];
