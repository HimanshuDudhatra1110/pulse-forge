import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import mysql from "mysql2/promise";

// Each test file gets its own database, dropped afterwards. `.env` is not read.
const SERVER = process.env.TEST_DATABASE_SERVER ?? "mysql://root@127.0.0.1:3306";

export const startTestApp = async (settings: Record<string, string> = {}) => {
  const database = `pulseforge_test_${randomBytes(4).toString("hex")}`;
  const admin = await mysql.createConnection(SERVER);
  await admin.query(`CREATE DATABASE ${database} CHARACTER SET utf8mb4`);

  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: `${SERVER}/${database}`,
    JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
    JWT_REFRESH_SECRET: randomBytes(32).toString("hex"),
    ACCESS_TOKEN_EXPIRES_IN: "5h",
    REFRESH_TOKEN_EXPIRES_IN: "30d",
    CLIENT_URL: "http://localhost:5173",
    AUTH_RATE_LIMIT: "1000",
    SECRETS_KEY: randomBytes(32).toString("hex"),
    ...settings,
  });

  // Imported only now, because the settings are read on import.
  const { runMigrations } = await import("../src/config/migrator.js");
  await runMigrations(`${SERVER}/${database}`);
  const { default: app } = await import("../src/app.js");
  const { closeDatabase, pool } = await import("../src/config/database.js");

  const server = app.listen(0);
  await once(server, "listening");

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    pool,
    close: async () => {
      server.close();
      await closeDatabase();
      await admin.query(`DROP DATABASE ${database}`);
      await admin.end();
    },
  };
};

interface Cookie {
  value: string;
  path: string;
  attributes: string;
}

// A minimal browser: keeps cookies and sends each only under its path.
export class Browser {
  cookies = new Map<string, Cookie>();

  constructor(
    private readonly url: string,
    private readonly userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
  ) {}

  async request(method: string, path: string, body?: unknown) {
    const cookie = [...this.cookies]
      .filter(([, { path: scope }]) => path === scope || path.startsWith(`${scope}/`))
      .map(([name, { value }]) => `${name}=${value}`)
      .join("; ");

    const response = await fetch(this.url + path, {
      method,
      headers: {
        "user-agent": this.userAgent,
        ...(cookie && { cookie }),
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      ...(body !== undefined && {
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    });

    for (const line of response.headers.getSetCookie()) {
      const [pair = "", ...attributes] = line.split("; ");
      const name = pair.slice(0, pair.indexOf("="));
      const value = pair.slice(pair.indexOf("=") + 1);
      const scope = attributes.find((a) => a.startsWith("Path="))?.slice(5) ?? "/";

      if (value) {
        this.cookies.set(name, { value, path: scope, attributes: attributes.join("; ") });
      } else {
        this.cookies.delete(name);
      }
    }

    const json: any = await response.json().catch(() => ({}));
    return { status: response.status, body: json };
  }

  get = (path: string) => this.request("GET", path);
  post = (path: string, body?: unknown) => this.request("POST", path, body);
  patch = (path: string, body?: unknown) => this.request("PATCH", path, body);
  put = (path: string, body?: unknown) => this.request("PUT", path, body);
  delete = (path: string) => this.request("DELETE", path);
}

export const PASSWORD = "made-up-pass-123";

export const signUp = async (url: string, name: string) => {
  const browser = new Browser(url);
  const email = `${name.toLowerCase()}@example.test`;
  const response = await browser.post("/api/auth/register", {
    name,
    email,
    password: PASSWORD,
  });

  assert.equal(response.status, 201, JSON.stringify(response.body));

  return { browser, email, user: response.body.user, response };
};

// The numeric id must never appear anywhere in a response.
export const hasInternalId = (value: unknown): boolean =>
  typeof value === "object" &&
  value !== null &&
  Object.entries(value).some(
    ([key, child]) =>
      /^(id|userId|projectId|deviceId|serverId_|reportId|apiSecret|apiTokenHash)$/.test(
        key,
      ) || hasInternalId(child),
  );
