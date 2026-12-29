type ErrorAction = "refresh" | "login";

interface ErrorBody {
  message?: string;
  code?: string;
  action?: ErrorAction;
  errors?: { field: string; message: string }[];
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly action: ErrorAction | undefined;
  // Validation messages by form field.
  readonly fields: Record<string, string>;

  constructor(status: number, body: ErrorBody) {
    // "Validation failed" alone says nothing, so the first problem is used.
    super(
      body.errors?.[0]?.message ??
        body.message ??
        "Something went wrong. Please try again.",
    );
    this.status = status;
    this.code = body.code ?? "UNKNOWN";
    this.action = body.action;
    this.fields = Object.fromEntries(
      (body.errors ?? []).map((error) => [error.field, error.message]),
    );
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// The tokens are httpOnly cookies: the browser attaches them, and this code
// never sees them.
const send = async <T>(method: Method, path: string, body?: unknown): Promise<T> => {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body !== undefined && {
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new ApiError(0, {
      message: "Could not reach the server. Check your connection.",
    });
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) throw new ApiError(response.status, data);

  return data as T;
};

let onSignedOut = () => {};

export const setSignedOutHandler = (handler: () => void) => {
  onSignedOut = handler;
};

// Requests that fail together share one refresh call.
let refreshing: Promise<unknown> | null = null;

const refresh = () => {
  refreshing ??= send("POST", "/auth/refresh").finally(() => {
    refreshing = null;
  });

  return refreshing;
};

// Follows the backend's `action`: refresh and retry once, or go to sign in.
export const request = async <T>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<T> => {
  try {
    try {
      return await send<T>(method, path, body);
    } catch (error) {
      if (!(error instanceof ApiError) || error.action !== "refresh") throw error;

      await refresh();
      return await send<T>(method, path, body);
    }
  } catch (error) {
    if (error instanceof ApiError && error.action === "login") onSignedOut();
    throw error;
  }
};

// Pickers need every row, so this walks through all the pages of a list.
export const requestAll = async <T>(path: string, key: string) => {
  const rows: T[] = [];

  for (let page = 1; ; page++) {
    const body = await request<Record<string, unknown>>(
      "GET",
      `${path}?perPage=100&page=${page}`,
    );
    rows.push(...(body[key] as T[]));
    if (page >= (body.pages as number)) return rows;
  }
};
