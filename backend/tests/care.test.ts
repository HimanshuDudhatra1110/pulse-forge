import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, describe, it } from "node:test";

import { Browser, hasInternalId, PASSWORD, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let member: Awaited<ReturnType<typeof signUp>>;
let outsider: Awaited<ReturnType<typeof signUp>>;
let base: string;

before(async () => {
  app = await startTestApp({
    REQUIRE_EMAIL_VERIFICATION: "false",
    DOMAIN_LOOKUP_URL: "",
    // Nothing is called; this only lets the made-up addresses be saved.
    ALLOW_PRIVATE_TARGETS: "true",
  });
  const { ensureTemplates } = await import("../src/services/emailTemplate.service.js");
  await ensureTemplates();

  owner = await signUp(app.url, "Ada");
  member = await signUp(app.url, "Mia");
  outsider = await signUp(app.url, "Oto");
  const project = await owner.browser.post("/api/projects", { name: "Shop" });
  base = `/api/projects/${project.body.project.pid}`;
  await owner.browser.post(`${base}/members`, { email: member.email, role: "member" });
});

after(() => app.close());

const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);
const create = async (values: Record<string, unknown>) =>
  (await owner.browser.post(`${base}/monitors`, values)).body.monitor;
const alerts = async () => (await owner.browser.get("/api/alerts")).body.rows as any[];
const findRow = async (pid: string) => {
  const { db } = await import("../src/config/database.js");
  const { monitors } = await import("../src/models/monitor.model.js");
  const rows = await db.select().from(monitors);
  return rows.find((m) => m.pid === pid) as (typeof rows)[number];
};
const fail = async (pid: string) => {
  const { recordResult } = await import("../src/services/monitorState.service.js");
  await recordResult(
    await findRow(pid),
    { ok: false, error: "Answered with status 500", statusCode: 500, latencyMs: 5 },
    new Date(),
    () => true,
  );
};
const window = (from: number, to: number) => ({
  title: "Database upgrade",
  startsAt: later(from).toISOString(),
  endsAt: later(to).toISOString(),
});

describe("maintenance windows", () => {
  it("are planned by owners and seen by members", async () => {
    const url = `${base}/maintenance`;
    assert.equal((await member.browser.post(url, window(0, 60))).status, 403);
    assert.equal((await outsider.browser.get(url)).status, 404);
    for (const bad of [window(60, 0), window(-120, -60), window(0, 60 * 24 * 40)]) {
      assert.equal((await owner.browser.post(url, bad)).status, 400);
    }

    assert.equal((await owner.browser.post(url, window(-1, 60))).status, 201);
    const list = await member.browser.get(url);
    assert.equal(list.body.total, 1);
    assert.equal(hasInternalId(list.body), false);
  });

  it("stop incidents and emails until removed", async () => {
    const monitor = await create({
      kind: "http",
      name: "Orders",
      url: "http://127.0.0.1:1/health",
      failureThreshold: 1,
    });
    await fail(monitor.pid);
    assert.equal((await findRow(monitor.pid)).state, "pending");
    assert.equal((await alerts()).length, 0);

    const list = await owner.browser.get(`${base}/maintenance`);
    const pid = list.body.rows[0].pid;
    assert.equal((await owner.browser.delete(`${base}/maintenance/${pid}`)).status, 200);
    await fail(monitor.pid);
    assert.equal((await findRow(monitor.pid)).state, "down");
    assert.equal((await alerts()).length, 1);
  });

  it("can be planned for a server too", async () => {
    const server = await owner.browser.post("/api/servers", { name: "db-1" });
    const url = `/api/servers/${server.body.server.pid}/maintenance`;
    assert.equal((await owner.browser.post(url, window(0, 60))).status, 201);
    assert.equal((await owner.browser.get(url)).body.total, 1);
    assert.equal((await member.browser.get(url)).status, 404);
  });
});

describe("incident follow-up", () => {
  it("lets members acknowledge and add notes", async () => {
    const [row] = (await member.browser.get(`${base}/incidents`)).body.rows;
    const url = `${base}/incidents/${row.pid}`;
    assert.equal((await outsider.browser.get(url)).status, 404);

    const taken = await member.browser.post(`${url}/acknowledge`);
    assert.equal(taken.body.incident.acknowledgedBy, "Mia");
    // The first to take it keeps it.
    const again = await owner.browser.post(`${url}/acknowledge`);
    assert.equal(again.body.incident.acknowledgedBy, "Mia");

    assert.equal((await owner.browser.post(`${url}/notes`, { body: " " })).status, 400);
    const noted = await owner.browser.post(`${url}/notes`, { body: "Disk was full" });
    assert.equal(noted.body.notes[0].author, "Ada");
    assert.equal(hasInternalId(noted.body), false);
  });

  it("shows up on the dashboard of members only", async () => {
    const mine = (await member.browser.get("/api/dashboard")).body;
    assert.equal(mine.monitors.down, 1);
    assert.equal(mine.incidents[0].monitorName, "Orders");
    assert.equal(hasInternalId(mine), false);

    const theirs = (await outsider.browser.get("/api/dashboard")).body;
    assert.deepEqual([theirs.monitors.total, theirs.incidents.length], [0, 0]);
    assert.equal(theirs.alerts.length, 0);
    assert.equal((await new Browser(app.url).get("/api/dashboard")).status, 401);
  });
});

describe("expiry warnings", () => {
  it("warn once at each mark, and again after a renewal", async () => {
    const { checkExpiry } = await import("../src/services/expiry.service.js");
    const monitor = await create({
      kind: "http",
      name: "Shop site",
      url: "https://127.0.0.1:1/",
    });
    const day = 86_400_000;
    const now = new Date();
    const run = async (days: number) =>
      checkExpiry(await findRow(monitor.pid), now, {
        certificate: async () => new Date(now.getTime() + days * day + 1000),
        domain: async () => null,
      });
    const warnings = async () =>
      (await alerts()).filter((a) => a.subject.startsWith("[Expiring]")).length;

    await run(90);
    assert.equal(await warnings(), 0);
    await run(20);
    await run(19);
    assert.equal(await warnings(), 1);
    await run(6);
    assert.equal(await warnings(), 2);
    await run(90);
    await run(13);
    assert.equal(await warnings(), 3);
    assert.ok((await findRow(monitor.pid)).sslExpiresAt);
  });

  it("uses the days chosen for the monitor", async () => {
    const { checkExpiry } = await import("../src/services/expiry.service.js");
    const monitor = await create({
      kind: "http",
      name: "Blog",
      url: "https://127.0.0.1:1/blog",
      expiryDays: [3, 60, 3],
    });
    assert.deepEqual(monitor.expiryDays, [60, 3]);
    const url = `${base}/monitors/${monitor.pid}`;
    assert.equal((await owner.browser.patch(url, { expiryDays: [] })).status, 400);

    const now = new Date();
    const run = async (days: number) =>
      checkExpiry(await findRow(monitor.pid), now, {
        certificate: async () => new Date(now.getTime() + days * 86_400_000 + 1000),
        domain: async () => null,
      });
    const warnings = async () =>
      (await alerts()).filter((a) => a.subject.includes("Blog")).length;

    await run(45);
    assert.equal(await warnings(), 1);
    await run(20);
    assert.equal(await warnings(), 1, "30 was not chosen");
    await run(2);
    assert.equal(await warnings(), 2);
  });
});

describe("account links", () => {
  const token = "a".repeat(64);
  const plant = (kind: string, email: string) =>
    app.pool.query(
      `REPLACE INTO user_tokens (user_id, kind, token_hash, expires_at)
       SELECT id, ?, ?, UTC_TIMESTAMP(3) + INTERVAL 1 HOUR FROM users WHERE email = ?`,
      [kind, createHash("sha256").update(token).digest("hex"), email],
    );

  it("answers the same for a known and an unknown address", async () => {
    const browser = new Browser(app.url);
    const known = await browser.post("/api/auth/forgot-password", {
      email: member.email,
    });
    const unknown = await browser.post("/api/auth/forgot-password", {
      email: "nobody@example.test",
    });
    assert.deepEqual([known.status, known.body], [unknown.status, unknown.body]);
  });

  it("resets a password once, and signs every device out", async () => {
    await plant("reset", member.email);
    const browser = new Browser(app.url);
    const body = { token, password: "another-made-up-1" };
    assert.equal((await browser.post("/api/auth/reset-password", body)).status, 200);
    const reused = await browser.post("/api/auth/reset-password", body);
    assert.equal(reused.body.code, "LINK_INVALID");
    assert.equal((await member.browser.get("/api/auth/me")).status, 401);

    const login = (password: string) =>
      browser.post("/api/auth/login", { email: member.email, password });
    assert.equal((await login(PASSWORD)).status, 401);
    assert.equal((await login(body.password)).status, 200);
  });

  it("keeps new accounts out until the address is confirmed", async () => {
    const { env } = await import("../src/config/env.js");
    env.REQUIRE_EMAIL_VERIFICATION = true;
    const browser = new Browser(app.url);
    const account = { email: "new@example.test", password: PASSWORD };

    const made = await browser.post("/api/auth/register", { name: "Nia", ...account });
    assert.deepEqual(made.body, { user: null, verify: true });
    assert.equal(browser.cookies.size, 0);
    const early = await browser.post("/api/auth/login", account);
    assert.equal(early.body.code, "EMAIL_NOT_VERIFIED");

    // Let the email being sent in the background save its token first.
    await new Promise((resolve) => setTimeout(resolve, 500));
    await plant("verify", account.email);
    const verified = await browser.post("/api/auth/verify-email", { token });
    assert.equal(verified.status, 200);
    assert.equal((await browser.post("/api/auth/login", account)).status, 200);
    env.REQUIRE_EMAIL_VERIFICATION = false;
  });
});
