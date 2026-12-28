// The name of the unique index an insert collided with, if that is why it failed.
export const duplicateKey = (error: unknown): string | undefined => {
  const cause = (error as { cause?: unknown })?.cause ?? error;
  const { code, message } = cause as { code?: string; message?: string };

  if (code !== "ER_DUP_ENTRY") return undefined;

  return /for key '(?:[^'.]*\.)?([^']+)'/.exec(message ?? "")?.[1];
};
