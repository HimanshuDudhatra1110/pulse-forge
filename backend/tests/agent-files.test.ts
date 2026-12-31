import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { startTestApp } from "./helpers.js";

describe("agent downloads", () => {
  let app: Awaited<ReturnType<typeof startTestApp>>;

  before(async () => {
    app = await startTestApp();
  });

  after(() => app.close());

  it("hands out the script and the guide without signing in", async () => {
    for (const [path, name, start] of [
      ["script", "server-monitor.sh", "#!/usr/bin/env bash\n"],
      ["guide", "pulseforge-agent-setup.md", "# PulseForge server agent"],
    ] as const) {
      const response = await fetch(`${app.url}/api/v1/agent/${path}`);
      assert.equal(response.status, 200);
      assert.ok(response.headers.get("content-disposition")?.includes(name));
      const text = await response.text();
      assert.ok(text.startsWith(start));
      assert.ok(!text.includes("\r"));
    }
  });
});
