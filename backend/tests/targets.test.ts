import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { startTestApp } from "./helpers.js";

describe("monitor targets", () => {
  let app: Awaited<ReturnType<typeof startTestApp>>;

  before(async () => {
    app = await startTestApp({ ALLOW_PRIVATE_TARGETS: "false" });
  });
  after(() => app.close());

  it("refuses private and local addresses, however they are written", async () => {
    const { httpCheck, isBlockedAddress } = await import("../src/utils/http-check.js");

    for (const address of [
      "127.0.0.1",
      "10.1.2.3",
      "172.20.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "0.0.0.0",
      "::1",
      "::ffff:127.0.0.1",
      "fd00::1",
      "fe80::1",
    ]) {
      assert.equal(isBlockedAddress(address), true, address);
    }
    assert.equal(isBlockedAddress("93.184.215.14"), false);

    for (const url of [
      "http://127.0.0.1/",
      "http://localhost/",
      "http://[::1]/",
      "http://2130706433/",
      app.url,
    ]) {
      const result = await httpCheck({
        url,
        method: "GET",
        expectedStatus: null,
        keyword: null,
        timeoutMs: 3000,
      });
      assert.equal(result.ok, false, url);
      assert.match(result.error ?? "", /private or local/, url);
    }
  });
});
