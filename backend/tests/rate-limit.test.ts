import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { Browser, PASSWORD, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
before(async () => {
  app = await startTestApp({ AUTH_RATE_LIMIT: "3" });
});
after(() => app.close());

test("repeated wrong passwords are slowed down", async () => {
  const { email } = await signUp(app.url, "Limit");
  const browser = new Browser(app.url);
  const attempt = (password: string) =>
    browser.post("/api/auth/login", { email, password });

  // Successful sign-ins do not count.
  for (let i = 0; i < 4; i++) assert.equal((await attempt(PASSWORD)).status, 200);
  for (let i = 0; i < 3; i++) assert.equal((await attempt("wrong-password")).status, 401);

  const blocked = await attempt("wrong-password");
  assert.deepEqual([blocked.status, blocked.body.code], [429, "RATE_LIMITED"]);
});
