import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { report, send } from "./agent.js";
import { hasInternalId, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let member: Awaited<ReturnType<typeof signUp>>;
let outsider: Awaited<ReturnType<typeof signUp>>;
let pid: string;
let credentials: {
  serverId: string;
  apiToken: string;
  appSecret: string;
  endpoint: string;
};

const day = () =>
  `from=${new Date(Date.now() - 3_600_000).toISOString()}&to=${new Date(Date.now() + 3_600_000).toISOString()}`;

before(async () => {
  app = await startTestApp();
  owner = await signUp(app.url, "Olive");
  member = await signUp(app.url, "Mandy");
  outsider = await signUp(app.url, "Oscar");
});
after(() => app.close());

describe("servers", () => {
  it("adds a server and shows its credentials once", async () => {
    const { status, body } = await owner.browser.post("/api/servers", {
      name: "Web one",
      timezone: "Asia/Kolkata",
    });
    assert.equal(status, 201, JSON.stringify(body));
    credentials = body.credentials;
    pid = body.server.pid;
    assert.match(pid, /^[a-z0-9]{8}$/);
    assert.equal(credentials.appSecret.length, 64);
    assert.equal(credentials.endpoint, `http://localhost:5173/api/v1/ingest/${pid}`);
    assert.equal(body.server.health, "pending");
    assert.deepEqual(body.server.alertEmails, [owner.email]);
    assert.ok(!hasInternalId(body.server));

    const again = await owner.browser.get(`/api/servers/${pid}`);
    assert.ok(!JSON.stringify(again.body).includes(credentials.apiToken));
    assert.ok(!JSON.stringify(again.body).includes(credentials.appSecret));
    const [rows] = await app.pool.query<any[]>(
      "SELECT api_secret, api_token_hash FROM servers",
    );
    assert.ok(!rows[0].api_secret.includes(credentials.appSecret));
    assert.notEqual(rows[0].api_token_hash, credentials.apiToken);
  });

  it("is invisible to outsiders and read-only for members", async () => {
    assert.equal((await outsider.browser.get(`/api/servers/${pid}`)).status, 404);
    assert.equal(
      (await outsider.browser.get(`/api/servers/${pid}/metrics?${day()}`)).status,
      404,
    );

    const added = await owner.browser.post(`/api/servers/${pid}/members`, {
      email: member.email,
    });
    assert.equal(added.status, 201);
    assert.equal((await member.browser.get(`/api/servers/${pid}`)).status, 200);
    assert.equal(
      (await member.browser.patch(`/api/servers/${pid}`, { name: "Mine" })).status,
      403,
    );
    assert.equal(
      (await member.browser.post(`/api/servers/${pid}/credentials`)).status,
      403,
    );
    assert.equal((await member.browser.delete(`/api/servers/${pid}`)).status, 403);
    assert.equal(
      (await member.browser.put(`/api/servers/${pid}/alert-rules`, { rules: {} })).status,
      403,
    );
  });

  it("links projects without showing the server to project members", async () => {
    const project = await owner.browser.post("/api/projects", { name: "Shop" });
    const projectPid = project.body.project.pid;
    await owner.browser.post(`/api/projects/${projectPid}/members`, {
      email: outsider.email,
    });

    const linked = await owner.browser.post(`/api/servers/${pid}/projects`, {
      projectPid,
    });
    assert.equal(linked.status, 201, JSON.stringify(linked.body));
    assert.deepEqual(linked.body.projects, [{ pid: projectPid, name: "Shop" }]);

    assert.equal((await outsider.browser.get(`/api/servers/${pid}`)).status, 404);
    const seen = await outsider.browser.get(`/api/projects/${projectPid}`);
    assert.ok(!JSON.stringify(seen.body).includes(pid));

    assert.equal(
      (await owner.browser.delete(`/api/servers/${pid}/projects/${projectPid}`)).status,
      200,
    );
  });
});

describe("agent reports", () => {
  it("refuses what it cannot trust", async () => {
    const payload = report(pid);
    assert.equal(
      (await send(app.url, credentials, payload, { token: "x".repeat(32) })).status,
      401,
    );
    assert.equal(
      (await send(app.url, credentials, payload, { secret: "0".repeat(64) })).status,
      401,
    );
    assert.equal(
      (await send(app.url, { ...credentials, serverId: "nothere1" }, payload)).status,
      401,
    );
    assert.equal((await send(app.url, credentials, report("other123"))).status, 422);
    const ahead = report(pid, {
      timestamp: new Date(Date.now() + 3_600_000).toISOString(),
    });
    assert.equal((await send(app.url, credentials, ahead)).status, 422);

    const noToken = await fetch(`${app.url}/api/v1/ingest/${pid}`, {
      method: "POST",
      body: "{}",
    });
    assert.equal(noToken.status, 400);
    // Nothing is read from someone who has no token.
    const stranger = await fetch(`${app.url}/api/v1/ingest/${pid}`, {
      method: "POST",
      body: "x".repeat(5_000_000),
    });
    assert.equal(stranger.status, 400);
  });

  // The agent retries its oldest report until it gets a 2xx.
  it("acknowledges what it can never store, so the agent's queue moves", async () => {
    const stored = async () => {
      const [rows] = await app.pool.query<any[]>(
        "SELECT COUNT(*) AS n FROM server_reports",
      );
      return rows[0].n;
    };
    const before = await stored();

    for (const days of [-2, 2]) {
      const timestamp = new Date(Date.now() + days * 86_400_000).toISOString();
      const answer = await send(app.url, credentials, report(pid, { timestamp }));
      assert.equal(answer.status, 200);
      assert.equal(answer.body.discarded, "outside_time_window");
    }

    const huge = await fetch(`${app.url}/api/v1/ingest/${pid}`, {
      method: "POST",
      headers: { authorization: `Bearer ${credentials.apiToken}` },
      body: "x".repeat(5_000_000),
    });
    assert.equal(huge.status, 200);
    assert.equal(((await huge.json()) as any).discarded, "payload_too_large");

    assert.equal(await stored(), before);
  });

  it("stores a report once and works out the rates", async () => {
    const first = report(pid, { timestamp: new Date(Date.now() - 60_000).toISOString() });
    const stored = await send(app.url, credentials, first);
    assert.equal(stored.status, 200, JSON.stringify(stored.body));
    assert.equal(stored.body.duplicate, false);
    assert.equal((await send(app.url, credentials, first)).body.duplicate, true);

    const second = report(pid, {
      apache: { "Total Accesses": 1120 },
      network: [{ interface: "eth0", rx: 61_000, tx: 2000 }],
      failed_services: "nginx.service",
    });
    await send(app.url, credentials, second);

    const { body } = await owner.browser.get(`/api/servers/${pid}`);
    assert.equal(body.server.health, "online");
    assert.equal(body.server.cpu, 12.5);
    assert.equal(body.server.disk, 40, "loop devices are ignored");
    assert.equal(body.server.latest.payload.hostname, "web-1");

    const metrics = await owner.browser.get(`/api/servers/${pid}/metrics?${day()}`);
    assert.equal(metrics.status, 200, JSON.stringify(metrics.body));
    assert.equal(metrics.body.summary.reports, 2);
    assert.ok(metrics.body.points.length >= 1);
    const rx = metrics.body.points
      .map((p: any) => p.rx)
      .filter((v: unknown) => v !== null);
    assert.ok(rx[0] > 900 && rx[0] < 1100, `rx rate ${rx[0]}`);
    const times = metrics.body.points.map((p: any) => p.t * 1000);
    assert.ok(Math.abs(times.at(-1) - Date.now()) < 180_000, "bucket times are UTC");

    const list = await owner.browser.get(
      `/api/servers/${pid}/reports?${day()}&flag=issues`,
    );
    assert.equal(list.body.total, 1);
    const raw = await owner.browser.get(`/api/servers/${pid}/reports/${first.report_id}`);
    assert.equal(raw.body.payload.report_id, first.report_id);

    const servers = await owner.browser.get("/api/servers");
    assert.equal(servers.body.servers[0].trend.cpu.length, 48);
    assert.ok(servers.body.servers[0].trend.cpu.some((v: unknown) => v !== null));
  });

  it("records file changes and SSH logins", async () => {
    const login = {
      username: "root",
      source_ip: "203.0.113.9",
      source_port: 50000,
      authentication_method: "PublicKey",
      timestamp: new Date(Date.now() - 5000).toISOString(),
      status: "accepted",
    };
    const extra = {
      file_monitor: {
        watcher_running: true,
        has_changes: true,
        event_count: 2,
        events: [
          {
            path: "/var/www/a.php",
            event: "CREATE",
            time: new Date().toISOString(),
            code_like: true,
          },
          {
            path: "/var/www/b.log",
            event: "CLOSE_WRITE",
            time: new Date().toISOString(),
            code_like: false,
          },
        ],
      },
      ssh_monitor: {
        connections: [login, login, { ...login, status: "failed", source_port: 1 }],
      },
    };
    assert.equal((await send(app.url, credentials, report(pid, extra))).status, 200);
    // The same connection in a later report is not stored twice.
    assert.equal(
      (
        await send(
          app.url,
          credentials,
          report(pid, { ssh_monitor: { connections: [login] } }),
        )
      ).status,
      200,
    );

    const files = await owner.browser.get(
      `/api/servers/${pid}/file-events?${day()}&code=1`,
    );
    assert.equal(files.body.total, 1);
    const modified = await owner.browser.get(
      `/api/servers/${pid}/file-events?${day()}&kind=modified`,
    );
    assert.equal(modified.body.rows[0].path, "/var/www/b.log");
    const percent = await owner.browser.get(
      `/api/servers/${pid}/file-events?${day()}&q=%25`,
    );
    assert.equal(percent.body.total, 0, "% is searched as a character");

    const withLogins = await owner.browser.get(
      `/api/servers/${pid}/reports?${day()}&flag=ssh`,
    );
    assert.equal(withLogins.body.total, 1);
    assert.equal(withLogins.body.rows[0].sshLoginCount, 2);

    const logins = await owner.browser.get(`/api/servers/${pid}/ssh-logins?${day()}`);
    assert.equal(logins.body.total, 2, JSON.stringify(logins.body));
    assert.equal(
      logins.body.rows.find((l: any) => l.status === "accepted").authMethod,
      "publickey",
    );
  });

  it("drops reports while the server is disabled", async () => {
    await owner.browser.patch(`/api/servers/${pid}`, { status: "disabled" });
    const dropped = await send(app.url, credentials, report(pid));
    assert.equal(dropped.status, 200);
    assert.equal(dropped.body.discarded, "server_disabled");
    await owner.browser.patch(`/api/servers/${pid}`, { status: "active" });
    const stored = await send(app.url, credentials, report(pid));
    assert.equal(stored.body.duplicate, false);
  });

  it("takes a full batch of file events and odd numbers", async () => {
    const events = Array.from({ length: 1000 }, (_, i) => ({
      path: `/var/www/bulk/${i}.txt`,
      event: "CREATE",
      code_like: false,
    }));
    const answer = await send(
      app.url,
      credentials,
      report(pid, {
        schema_version: 1e12,
        file_monitor: { watcher_running: true, event_count: 1000, events },
      }),
    );
    assert.equal(answer.status, 200, JSON.stringify(answer.body));
    const files = await owner.browser.get(
      `/api/servers/${pid}/file-events?${day()}&q=bulk`,
    );
    assert.equal(files.body.total, 1000);
  });

  it("accepts an update that changes nothing", async () => {
    const answer = await owner.browser.patch(`/api/servers/${pid}`, {});
    assert.equal(answer.status, 200, JSON.stringify(answer.body));
  });

  it("stops emailing someone who is removed", async () => {
    await owner.browser.patch(`/api/servers/${pid}`, {
      alertEmails: [owner.email, member.email],
    });
    assert.equal(
      (await owner.browser.delete(`/api/servers/${pid}/members/${member.user.pid}`))
        .status,
      200,
    );
    const { body } = await owner.browser.get(`/api/servers/${pid}`);
    assert.deepEqual(body.server.alertEmails, [owner.email]);
  });

  it("replaces the credentials", async () => {
    const old = credentials;
    const rotated = await owner.browser.post(`/api/servers/${pid}/credentials`);
    credentials = rotated.body.credentials;
    assert.equal((await send(app.url, old, report(pid))).status, 401);
    assert.equal((await send(app.url, credentials, report(pid))).status, 200);
  });
});
