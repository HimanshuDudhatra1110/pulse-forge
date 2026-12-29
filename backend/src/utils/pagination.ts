// Every list the API returns is cut into pages the same way.
export interface Page {
  page: number;
  perPage: number;
}

export interface Window {
  limit: number;
  offset: number;
}

export const toWindow = ({ page, perPage }: Page): Window => ({
  limit: perPage,
  offset: (page - 1) * perPage,
});

export const pageMeta = (total: number, { page, perPage }: Page) => ({
  total,
  page,
  perPage,
  pages: Math.max(1, Math.ceil(total / perPage)),
});
