// A LIKE pattern that finds `term` as typed, wildcards and all.
export const contains = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;
