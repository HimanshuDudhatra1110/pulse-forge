import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { report, send } from "./agent.js";
import { signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let pid: string;
let credentials: any;
let checkServers: (now?: Date) => Promise<void>;

before(async () => {
  app = await startTestApp();
  const monitor = await import("../src/services/monitor.service.js");
  const queue = await import("../src/services/alertQueue.service.js");
  checkServers = async (now) => {
    await monitor.checkServers(now);
    await queue.sendPendingAlerts(now);
  };
  const { ensureTemplates } = await import("../src/services/emailTemplate.service.js");
  await ensureTemplates();

  owner = await signUp(app.url, "Ada");
  const created = await owner.browser.post("/api/servers", { name: "db-1" });
  pid = created.body.server.pid;
  credentials = created.body.credentials;
});
after(() => app.close());

const alerts = async () =>
  (await owner.browser.get(`/api/alerts?serverPid=${pid}&perPage=100`)).body
    .rows as any[];
const forRule = async (rule: string | null) =>
  (await alerts()).filter((a) => a.rule === rule).reverse();
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);

// Three reports a minute apart, enough to judge a few minutes.
const sendRun = async (values: Record<string, unknown>) => {
  for (const minutes of [2, 1, 0]) {
    const at = new Date(Date.now() - minutes * 60_000).toISOString();
    assert.equal(
      (await send(app.url, credentials, report(pid, { ...values, timestamp: at })))
        .status,
      200,
    );
  }
};
const clearReports = () => app.pool.query("DELETE FROM server_reports");

describe("alert settings", () => {
  it("lists every rule, all off, and validates choices", async () => {
    const { body } = await owner.browser.get(`/api/servers/${pid}/alert-rules`);
    assert.equal(body.rules.length, 13);
    assert.ok(body.rules.every((r: any) => r.defaults.enabled === false));

    const save = (rules: unknown) =>
      owner.browser.put(`/api/servers/${pid}/alert-rules`, { rules });
    assert.equal((await save({ nonsense: { enabled: true } })).status, 400);
    assert.equal((await save({ cpu_usage: { threshold: 500 } })).status, 400);
    assert.equal(
      (await save({ disk_used: { threshold: 90, thresholdCrit: 80 } })).status,
      400,
    );
    assert.equal((await save({ cpu_usage: { duration: 0 } })).status, 400);

    const saved = await save({
      cpu_usage: { enabled: true, threshold: 70, duration: 3 },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const cpu = saved.body.rules.find((r: any) => r.key === "cpu_usage");
    assert.equal(cpu.choices.threshold, 70);
  });
});

describe("alerts", () => {
  it("says nothing while every alert is off", async () => {
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, { rules: {} });
    await sendRun({ cpu: { usage_pct: 99, cores: 2 } });
    await checkServers();
    await checkServers(later(30));
    assert.deepEqual(await alerts(), []);
    await clearReports();
  });

  it("warns of high CPU, once, then reports recovery", async () => {
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: { cpu_usage: { enabled: true, threshold: 70, duration: 3 } },
    });
    await sendRun({ cpu: { usage_pct: 95, cores: 2 } });
    await checkServers();
    await checkServers();
    let sent = await forRule("cpu_usage");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].subject, "[Alert] High CPU usage on db-1");
    assert.equal(sent[0].status, "failed", "no SMTP server in tests");

    await clearReports();
    await sendRun({ cpu: { usage_pct: 5, cores: 2 } });
    await checkServers();
    sent = await forRule("cpu_usage");
    assert.deepEqual(
      sent.map((a) => a.type),
      ["alert", "recovery"],
    );

    const one = await owner.browser.get(`/api/alerts/${sent[0].pid}`);
    assert.match(one.body.alert.body, /CPU usage averaged 95% over the last 3 minutes/);
    await clearReports();
  });

  it("does not recover while the value hovers just under the limit", async () => {
    await app.pool.query("DELETE FROM alerts");
    await app.pool.query("DELETE FROM alert_states");
    const step = async (usage_pct: number) => {
      await sendRun({ cpu: { usage_pct } });
      await checkServers();
      await clearReports();
      return (await forRule("cpu_usage")).map((a) => a.type);
    };

    assert.deepEqual(await step(72), ["alert"]);
    assert.deepEqual(await step(68), ["alert"]);
    assert.deepEqual(await step(72), ["alert"]);
    assert.deepEqual(await step(60), ["alert", "recovery"]);
  });

  it("has warning and critical levels for each disk", async () => {
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: { disk_used: { enabled: true } },
    });
    const disk = (pct: number) => ({
      disks: [{ device: "/dev/sda1", mount: "/data", pct }],
    });
    await sendRun(disk(88));
    await checkServers();
    await clearReports();
    await sendRun(disk(97));
    await checkServers();
    await clearReports();
    // Just under the critical limit and back again: no second critical email.
    for (const pct of [93, 97]) {
      await sendRun(disk(pct));
      await checkServers();
      await clearReports();
    }
    await sendRun(disk(20));
    await checkServers();

    const sent = await forRule("disk_used");
    assert.deepEqual(
      sent.map((a) => a.subject),
      [
        "[Alert] Disk /data is almost full on db-1",
        "[Critical] CRITICAL: disk /data is nearly out of space on db-1",
        "[Recovered] Disk /data has enough space again on db-1",
      ],
    );
    await clearReports();
  });

  it("emails new file changes and accepted SSH logins, not history", async () => {
    const enable = () =>
      owner.browser.put(`/api/servers/${pid}/alert-rules`, {
        rules: { file_changes: { enabled: true }, ssh_login: { enabled: true } },
      });
    const changes = (name: string, status = "accepted") => ({
      file_monitor: {
        watcher_running: true,
        has_changes: true,
        event_count: 1,
        events: [{ path: `/var/www/${name}.php`, event: "MODIFY", code_like: true }],
      },
      ssh_monitor: {
        connections: [{ username: name, source_ip: "198.51.100.1", status }],
      },
    });
    // Seen while the alerts are off: history, not to be emailed later.
    await send(app.url, credentials, report(pid, changes("old")));
    await checkServers();
    await enable();
    await checkServers();
    assert.equal((await forRule("file_changes")).length, 0);
    assert.equal((await forRule("ssh_login")).length, 0);

    await send(app.url, credentials, report(pid, changes("intruder")));
    await checkServers();
    const files = await forRule("file_changes");
    const logins = await forRule("ssh_login");
    assert.equal(files.length, 1);
    assert.equal(logins.length, 1);
    const body = (await owner.browser.get(`/api/alerts/${logins[0].pid}`)).body.alert
      .body;
    assert.match(body, /intruder/);
    assert.doesNotMatch(body, />old</);

    // A failed attempt is recorded but not emailed.
    await send(
      app.url,
      credentials,
      report(pid, {
        ssh_monitor: {
          connections: [{ username: "bot", source_ip: "192.0.2.1", status: "failed" }],
        },
      }),
    );
    await checkServers(later(2));
    assert.equal((await forRule("ssh_login")).length, 1);
    await clearReports();
  });

  it("does not judge a backlog as if it were happening now", async () => {
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: {
        cpu_usage: { enabled: true, threshold: 70, duration: 3 },
        disk_used: { enabled: true },
      },
    });
    await app.pool.query("DELETE FROM alerts");
    await app.pool.query("DELETE FROM alert_states");
    // One live report, then what was queued hours ago.
    await send(app.url, credentials, report(pid, { cpu: { usage_pct: 5 } }));
    for (const minutes of [302, 301, 300]) {
      const timestamp = new Date(Date.now() - minutes * 60_000).toISOString();
      await send(
        app.url,
        credentials,
        report(pid, {
          timestamp,
          cpu: { usage_pct: 99, cores: 2 },
          disks: [{ device: "/dev/sda1", mount: "/", pct: 99 }],
        }),
      );
    }
    await checkServers();
    assert.deepEqual(await alerts(), []);
    await clearReports();
  });

  it("closes open incidents when the server is disabled", async () => {
    await sendRun({ cpu: { usage_pct: 95, cores: 2 } });
    await checkServers();
    const open = async () =>
      (await owner.browser.get(`/api/servers/${pid}`)).body.server.openAlerts;
    assert.equal(await open(), 1);
    await owner.browser.patch(`/api/servers/${pid}`, { status: "disabled" });
    assert.equal(await open(), 0);
    await owner.browser.patch(`/api/servers/${pid}`, { status: "active" });
    await clearReports();
  });

  it("notices a reboot", async () => {
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: { reboot: { enabled: true } },
    });
    await send(app.url, credentials, report(pid, { uptime_seconds: 100_000 }));
    await checkServers();
    await send(app.url, credentials, report(pid, { uptime_seconds: 30 }));
    await checkServers();
    const sent = await forRule("reboot");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].subject, "[Alert] db-1 was rebooted");
    await clearReports();
  });

  it("reports silence, reminds, and reports the return", async () => {
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: { no_data: { enabled: true, repeat: 30, duration: 5 } },
    });
    await send(app.url, credentials, report(pid));
    await checkServers();
    assert.equal((await forRule(null)).length, 0);

    await checkServers(later(10));
    await checkServers(later(11));
    await checkServers(later(45));
    await send(app.url, credentials, report(pid));
    await app.pool.query("UPDATE servers SET last_seen_at = ?", [
      later(46).toISOString().slice(0, 23).replace("T", " "),
    ]);
    await checkServers(later(46));

    const sent = await forRule(null);
    assert.deepEqual(
      sent.map((a) => a.type),
      ["down", "reminder", "recovery"],
    );
    assert.equal(sent[0].subject, "[Alert] No data from db-1");
    const first = await owner.browser.get(`/api/alerts/${sent[0].pid}`);
    assert.match(first.body.alert.body, /limit: 5 minutes/);
    assert.match(first.body.alert.body, new RegExp(`/servers/${pid}`));
  });
});

describe("email templates", () => {
  it("are only for the platform admin", async () => {
    assert.equal((await owner.browser.get("/api/admin/email-templates")).status, 403);
    await app.pool.query("UPDATE users SET role = 'ADMIN' WHERE email = ?", [
      owner.email,
    ]);
    const { status, body } = await owner.browser.get("/api/admin/email-templates");
    assert.equal(status, 200);
    assert.equal(body.templates.length, 14);
  });

  it("strips scripts, keeps styles and variables, and checks variables", async () => {
    const { body } = await owner.browser.get("/api/admin/email-templates");
    const rule = body.templates.find((t: any) => t.slug === "rule-alert");
    const path = `/api/admin/email-templates/${rule.pid}`;
    const draft = { name: "Mine", subject: "{{headline}}", status: "active" };

    const saved = await owner.browser.patch(path, {
      ...draft,
      body: '<p style="color:{{colour}}" onclick="x()">{{lead}}</p><script>alert(1)</script><a href="http://{{link}}">go</a><a href="javascript:alert(1)">bad</a>',
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const html = saved.body.template.body;
    assert.match(html, /style="color:\{\{colour\}\}"/);
    assert.match(html, /href="\{\{link\}\}"/);
    assert.doesNotMatch(html, /script|onclick|javascript:/);

    const unknown = await owner.browser.patch(path, {
      ...draft,
      body: "<p>{{nope}}</p>",
    });
    assert.equal(unknown.status, 400);
    assert.match(unknown.body.errors[0].message, /Unknown variable/);
    const table = await owner.browser.patch(path, {
      ...draft,
      subject: "{{details}}",
      body: "<p>x</p>",
    });
    assert.equal(table.status, 400);

    const preview = await owner.browser.post("/api/admin/email-templates/preview", {
      event: "rule_alert",
      rule: "disk_used",
      subject: "{{headline}}",
      body: "<p>{{lead}}</p>{{details}}",
    });
    assert.equal(preview.status, 200, JSON.stringify(preview.body));
    assert.equal(preview.body.subject, "Disk / is almost full on web-1");
    assert.match(preview.body.html, /<!doctype html>/);

    const reset = await owner.browser.post(`${path}/reset`);
    assert.match(reset.body.template.body, /Alert settings/);
    assert.equal((await owner.browser.delete(path)).status, 400);
  });

  it("refuses names that only exist on every object", async () => {
    const preview = await owner.browser.post("/api/admin/email-templates/preview", {
      event: "rule_alert",
      rule: "disk_used",
      subject: "{{constructor}}",
      body: "<p>{{__proto__}}</p>",
    });
    assert.equal(preview.status, 400, JSON.stringify(preview.body));
  });

  it("lists SSH logins even with only the general wording", async () => {
    const { body } = await owner.browser.get("/api/admin/email-templates");
    const ssh = body.templates.find((t: any) => t.rule === "ssh_login");
    await owner.browser.delete(`/api/admin/email-templates/${ssh.pid}`);
    await app.pool.query("DELETE FROM alerts");
    await app.pool.query("DELETE FROM alert_states");
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: { ssh_login: { enabled: true } },
    });
    await send(app.url, credentials, report(pid));
    await checkServers();
    await send(
      app.url,
      credentials,
      report(pid, {
        ssh_monitor: {
          connections: [{ username: "deployer", source_ip: "198.51.100.7" }],
        },
      }),
    );
    await checkServers();
    const [sent] = await forRule("ssh_login");
    const email = await owner.browser.get(`/api/alerts/${sent.pid}`);
    assert.match(email.body.alert.body, /deployer/);
  });

  it("writes a plain-text copy of an email", async () => {
    const { toText } = await import("../src/services/mail.service.js");
    const text = toText(
      '<html><head><title>T</title></head><body><h1>Disk &amp; load</h1><table><tr><td>CPU</td><td>95%</td></tr></table><p><a href="https://a.test/x">View</a></p></body></html>',
    );
    assert.equal(text, "Disk & load\nCPU 95%\nView (https://a.test/x)");
  });

  it("escapes what the server owner typed", async () => {
    await app.pool.query("DELETE FROM alerts");
    await owner.browser.patch(`/api/servers/${pid}`, { name: "<img src=x>" });
    await owner.browser.put(`/api/servers/${pid}/alert-rules`, {
      rules: { reboot: { enabled: true } },
    });
    await send(app.url, credentials, report(pid, { uptime_seconds: 90_000 }));
    await checkServers();
    await send(app.url, credentials, report(pid, { uptime_seconds: 10 }));
    await checkServers();
    const [sent] = await forRule("reboot");
    const body = (await owner.browser.get(`/api/alerts/${sent.pid}`)).body.alert.body;
    assert.doesNotMatch(body, /<img src=x>/);
    assert.match(body, /&lt;img src=x&gt;/);
  });
});
