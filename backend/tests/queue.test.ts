import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { signUp, startTestApp } from "./helpers.js";

// A mail server that refuses every connection.
process.env.SMTP_HOST = "127.0.0.1";
process.env.SMTP_PORT = "1";
process.env.SMTP_SECURE = "none";

describe("alert email queue", () => {
  let app: Awaited<ReturnType<typeof startTestApp>>;

  before(async () => {
    app = await startTestApp({ REQUIRE_EMAIL_VERIFICATION: "false" });
    const owner = await signUp(app.url, "Ada");
    await owner.browser.post("/api/servers", { name: "db-1" });
  });

  after(() => app.close());

  const row = async () => {
    const [rows] = await app.pool.query<any[]>(
      "SELECT status, attempts, error FROM alerts",
    );
    return rows[0];
  };

  it("tries a failed email again, and gives up in the end", async () => {
    const { RETRY_AFTER, sendPendingAlerts } = await import(
      "../src/services/alertQueue.service.js"
    );
    await app.pool.query(
      `INSERT INTO alerts (pid, server_id, type, recipients, subject, status, body, created_at, next_attempt_at)
       SELECT 'queuetst', id, 'down', '["ops@example.test"]', 'Down', 'pending', '<p>Down</p>', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) - INTERVAL 1 DAY
       FROM servers LIMIT 1`,
    );

    let now = new Date();
    await sendPendingAlerts(now);
    assert.equal((await row()).status, "pending");
    assert.ok((await row()).error);

    // Not due yet.
    await sendPendingAlerts(now);
    assert.equal((await row()).attempts, 1);

    for (const minutes of RETRY_AFTER) {
      now = new Date(now.getTime() + minutes * 60_000);
      await sendPendingAlerts(now);
    }
    assert.equal((await row()).status, "failed");
    assert.equal((await row()).attempts, RETRY_AFTER.length + 1);
  });
});
