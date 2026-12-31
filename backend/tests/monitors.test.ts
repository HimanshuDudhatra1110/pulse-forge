import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import { Browser, hasInternalId, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let member: Awaited<ReturnType<typeof signUp>>;
let outsider: Awaited<ReturnType<typeof signUp>>;
let base: string;
let runDueChecks: (now?: Date) => Promise<number>;

// The API being watched.
let answer = { status: 200, body: "all good" };
const target = http.createServer((req, res) => {
  if (req.url === "/moved") {
    res.writeHead(302, { location: "/health" }).end();
  } else {
    res.writeHead(answer.status).end(answer.body);
  }
});
let targetUrl: string;

before(async () => {
  target.listen(0);
  await once(target, "listening");
  targetUrl = `http://127.0.0.1:${(target.address() as AddressInfo).port}`;

  app = await startTestApp({ ALLOW_PRIVATE_TARGETS: "true" });
  ({ runDueChecks } = await import("../src/services/checkRunner.service.js"));
  const { ensureTemplates } = await import("../src/services/emailTemplate.service.js");
  await ensureTemplates();

  owner = await signUp(app.url, "Ada");
  member = await signUp(app.url, "Mia");
  outsider = await signUp(app.url, "Oto");
  const project = await owner.browser.post("/api/projects", { name: "Shop" });
  base = `/api/projects/${project.body.project.pid}`;
  await owner.browser.post(`${base}/members`, { email: member.email, role: "member" });
});

after(async () => {
  target.close();
  await app.close();
});

const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);
const get = async (pid: string) =>
  (await owner.browser.get(`${base}/monitors/${pid}`)).body;
const incidents = async (pid: string) =>
  (await owner.browser.get(`${base}/incidents?monitorPid=${pid}`)).body.rows as any[];
const emails = async () =>
  ((await member.browser.get("/api/alerts")).body.rows as any[])
    .map((a) => a.subject)
    .reverse();
const create = async (values: Record<string, unknown>) => {
  const made = await owner.browser.post(`${base}/monitors`, values);
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.equal(hasInternalId(made.body), false);
  return made.body.monitor;
};

describe("API monitors", () => {
  let pid: string;

  it("can be added by owners only, and are hidden from outsiders", async () => {
    const values = {
      kind: "http",
      name: "Health",
      url: `${targetUrl}/health`,
      keyword: "good",
    };
    assert.equal((await member.browser.post(`${base}/monitors`, values)).status, 403);
    assert.equal((await outsider.browser.get(`${base}/monitors`)).status, 404);
    for (const url of ["ftp://example.com", "http://user:pw@example.com", "nope"]) {
      const bad = await owner.browser.post(`${base}/monitors`, { ...values, url });
      assert.equal(bad.status, 400, url);
    }

    pid = (await create(values)).pid;
    const list = await member.browser.get(`${base}/monitors`);
    assert.equal(list.body.total, 1);
    assert.equal(list.body.monitors[0].state, "pending");
  });

  it("opens one incident after two failures and closes it on recovery", async () => {
    assert.equal(await runDueChecks(), 1);
    assert.equal((await get(pid)).monitor.state, "up");
    // Not due again yet.
    assert.equal(await runDueChecks(), 0);

    answer = { status: 500, body: "broken" };
    await runDueChecks(later(10));
    assert.equal((await get(pid)).monitor.state, "up", "one failure is not enough");
    await runDueChecks(later(20));
    await runDueChecks(later(30));
    assert.equal((await get(pid)).monitor.state, "down");
    let list = await incidents(pid);
    assert.equal(list.length, 1);
    assert.equal(list[0].cause, "Answered with status 500");
    assert.equal(list[0].resolvedAt, null);

    answer = { status: 200, body: "all good" };
    await runDueChecks(later(40));
    list = await incidents(pid);
    assert.ok(list[0].resolvedAt);
    assert.deepEqual(await emails(), [
      "[Down] Health (Shop)",
      "[Recovered] Health (Shop)",
    ]);
  });

  it("follows redirects and looks for the keyword", async () => {
    const moved = await create({
      kind: "http",
      name: "Moved",
      url: `${targetUrl}/moved`,
      keyword: "missing words",
      failureThreshold: 1,
    });
    await runDueChecks(later(50));
    const { monitor } = await get(moved.pid);
    assert.equal(monitor.lastError, "The expected text is not in the response");
    assert.equal(monitor.state, "down");
  });

  it("never gives one check to two workers", async () => {
    const [first, second] = await Promise.all([
      runDueChecks(later(100)),
      runDueChecks(later(100)),
    ]);
    assert.equal(first + second, 2);
  });

  it("pausing closes the incident without an email", async () => {
    const list = (await owner.browser.get(`${base}/monitors`)).body.monitors;
    const moved = list.find((m: any) => m.name === "Moved");
    const before = (await emails()).length;

    const paused = await owner.browser.put(`${base}/monitors/${moved.pid}/status`, {
      status: "paused",
    });
    assert.equal(paused.body.monitor.state, "pending");
    assert.ok((await incidents(moved.pid))[0].resolvedAt);
    assert.equal((await emails()).length, before);
    assert.equal(await runDueChecks(later(200)), 1);
  });
});

describe("scheduled job checks", () => {
  let pid: string;
  let path: string;
  const call = async (suffix = "") => {
    const response = await new Browser(app.url).get(path + suffix);
    return response.status;
  };

  it("gives owners an address for the job to call", async () => {
    const monitor = await create({
      kind: "heartbeat",
      name: "Nightly backup",
      intervalSeconds: 3600,
      graceSeconds: 60,
    });
    pid = monitor.pid;
    path = new URL(monitor.pingUrl).pathname;
    const seen = await member.browser.get(`${base}/monitors/${pid}`);
    assert.equal(seen.body.monitor.pingUrl, null);
    assert.equal((await new Browser(app.url).get("/api/v1/ping/wrong")).status, 404);
  });

  it("goes down when the call is late and up when it arrives", async () => {
    assert.equal(await call(), 200);
    await runDueChecks(later(30));
    assert.equal((await get(pid)).monitor.state, "up");

    await runDueChecks(later(62));
    assert.equal((await get(pid)).monitor.state, "down");
    await runDueChecks(later(200));
    assert.equal((await incidents(pid)).length, 1);

    assert.equal(await call(), 200);
    assert.equal((await get(pid)).monitor.state, "up");
    assert.ok((await incidents(pid))[0].resolvedAt);
  });

  it("goes down at once when the job says it failed", async () => {
    assert.equal(await call("/fail"), 200);
    const { monitor } = await get(pid);
    assert.equal(monitor.state, "down");
    assert.equal(monitor.lastError, "The job reported that it failed");
    assert.equal((await incidents(pid)).length, 2);
  });
});

describe("status page", () => {
  it("shows members each monitor with 30 days, and nobody else", async () => {
    const { body } = await member.browser.get(`${base}/status`);
    assert.equal(body.monitors.length, 3);
    assert.equal(body.monitors[0].days.length, 30);
    assert.equal(typeof body.monitors[0].uptime, "number");
    assert.equal(hasInternalId(body), false);
    assert.equal(JSON.stringify(body).includes("/api/v1/ping"), false);
    assert.equal((await outsider.browser.get(`${base}/status`)).status, 404);
  });

  it("takes a removed member off the alert lists", async () => {
    const made = await create({
      kind: "heartbeat",
      name: "Report job",
      intervalSeconds: 3600,
      alertEmails: [owner.email, member.email],
    });
    await owner.browser.delete(`${base}/members/${member.user.pid}`);
    assert.deepEqual((await get(made.pid)).monitor.alertEmails, [owner.email]);
  });
});
