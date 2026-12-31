import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import jwt from "jsonwebtoken";

import { Browser, hasInternalId, PASSWORD, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
before(async () => {
  app = await startTestApp();
});
after(() => app.close());

const scalar = async (sql: string) => {
  const [rows] = await app.pool.query(sql);
  return Object.values((rows as Record<string, unknown>[])[0] ?? {})[0];
};

const login = async (browser: Browser, email: string) =>
  browser.post("/api/auth/login", { email, password: PASSWORD });

describe("tables", () => {
  test("are all InnoDB", async () => {
    const other = await scalar(
      "select count(*) from information_schema.tables where table_schema = database() and engine <> 'InnoDB'",
    );
    assert.equal(other, 0);
  });
});

describe("sign up and sign in", () => {
  test("returns a pid and sets httpOnly cookies on the right paths", async () => {
    const { browser, user, response } = await signUp(app.url, "Asha");

    assert.equal(response.status, 201);
    assert.match(user.pid, /^[a-z0-9]{8}$/);
    assert.equal(hasInternalId(response.body), false);
    assert.equal("password" in user, false);

    const scopes = Object.fromEntries(
      [...browser.cookies].map(([name, cookie]) => [name, cookie.path]),
    );
    assert.deepEqual(scopes, {
      accessToken: "/api",
      refreshToken: "/api/auth",
      deviceId: "/api/auth",
    });
    for (const cookie of browser.cookies.values()) {
      assert.match(cookie.attributes, /HttpOnly/);
      assert.match(cookie.attributes, /SameSite=Lax/);
    }
  });

  test("puts no numeric ids in the token", async () => {
    const { browser, user } = await signUp(app.url, "Tarun");
    const claims = jwt.decode(
      browser.cookies.get("accessToken")!.value,
    ) as jwt.JwtPayload;

    assert.equal(claims.sub, user.pid);
    assert.match(claims.sid, /^[a-z0-9]{16}$/);
    assert.equal(claims.exp! - claims.iat!, 5 * 60 * 60);
  });

  test("rejects a duplicate email, a wrong password and bad input", async () => {
    const { email } = await signUp(app.url, "Ravi");
    const browser = new Browser(app.url);

    const duplicate = await browser.post("/api/auth/register", {
      name: "Ravi",
      email: email.toUpperCase(),
      password: PASSWORD,
    });
    assert.deepEqual([duplicate.status, duplicate.body.code], [409, "EMAIL_TAKEN"]);

    const wrong = await browser.post("/api/auth/login", {
      email,
      password: "wrong-password",
    });
    assert.deepEqual([wrong.status, wrong.body.code], [401, "INVALID_CREDENTIALS"]);

    const invalid = await browser.post("/api/auth/register", { email: "no" });
    assert.deepEqual([invalid.status, invalid.body.code], [400, "VALIDATION_FAILED"]);

    const broken = await browser.post("/api/auth/login", "{not json");
    assert.deepEqual([broken.status, broken.body.code], [400, "BAD_REQUEST"]);
  });
});

describe("tokens", () => {
  test("a missing or expired access token asks for a refresh", async () => {
    const { browser, user } = await signUp(app.url, "Meera");
    const { sid } = jwt.decode(
      browser.cookies.get("accessToken")!.value,
    ) as jwt.JwtPayload;

    browser.cookies.get("accessToken")!.value = jwt.sign(
      { sid, exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_ACCESS_SECRET!,
      { subject: user.pid, jwtid: "old" },
    );
    const expired = await browser.get("/api/auth/me");
    assert.deepEqual(
      [expired.status, expired.body.code, expired.body.action],
      [401, "ACCESS_TOKEN_EXPIRED", "refresh"],
    );

    browser.cookies.delete("accessToken");
    const missing = await browser.get("/api/auth/me");
    assert.deepEqual([missing.status, missing.body.action], [401, "refresh"]);
  });

  test("refresh gives a new access token and keeps the refresh token", async () => {
    const { browser } = await signUp(app.url, "Kabir");
    const access = browser.cookies.get("accessToken")!.value;
    const refresh = browser.cookies.get("refreshToken")!.value;

    for (let i = 0; i < 2; i++) {
      assert.equal((await browser.post("/api/auth/refresh")).status, 200);
    }

    assert.notEqual(browser.cookies.get("accessToken")!.value, access);
    assert.equal(browser.cookies.get("refreshToken")!.value, refresh);
    assert.equal((await browser.get("/api/auth/me")).status, 200);
  });

  test("refresh without a valid token asks for sign in", async () => {
    const browser = new Browser(app.url);
    const none = await browser.post("/api/auth/refresh");
    assert.deepEqual([none.status, none.body.action], [401, "login"]);

    browser.cookies.set("refreshToken", {
      value: "junk",
      path: "/api/auth",
      attributes: "",
    });
    const junk = await browser.post("/api/auth/refresh");
    assert.deepEqual([junk.status, junk.body.action], [401, "login"]);
    assert.equal(browser.cookies.has("refreshToken"), false);
  });

  test("an expired session cannot be refreshed", async () => {
    const { browser } = await signUp(app.url, "Nila");
    await app.pool.query(
      "update sessions set expires_at = utc_timestamp(3) - interval 1 minute",
    );

    const response = await browser.post("/api/auth/refresh");
    assert.deepEqual([response.status, response.body.action], [401, "login"]);
  });
});

describe("sessions", () => {
  const phone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

  test("lists each device and logs one out at once from another", async () => {
    const { browser: laptop, email } = await signUp(app.url, "Dev");
    const mobile = new Browser(app.url, phone);
    await login(mobile, email);

    const list = await laptop.get("/api/auth/sessions");
    assert.equal(list.body.sessions.length, 2);
    assert.equal(hasInternalId(list.body), false);
    const other = list.body.sessions.find((session: any) => !session.current);
    assert.deepEqual(
      [other.device.browser, other.device.os, other.device.type],
      ["Safari", "iOS", "mobile"],
    );

    assert.equal((await laptop.delete(`/api/auth/sessions/${other.pid}`)).status, 200);

    // Its access token has hours left, and is refused all the same.
    const after = await mobile.get("/api/auth/me");
    assert.deepEqual(
      [after.status, after.body.code, after.body.action],
      [401, "SESSION_ENDED", "login"],
    );
    assert.equal((await mobile.post("/api/auth/refresh")).body.action, "login");
    assert.equal((await laptop.get("/api/auth/me")).status, 200);
  });

  test("logs out every other device and keeps this one", async () => {
    const { browser: laptop, email } = await signUp(app.url, "Bhairavi");
    const mobile = new Browser(app.url, phone);
    await login(mobile, email);
    const { browser: stranger } = await signUp(app.url, "Kartikeya");

    // The phone signed in last, and this device is still listed first.
    const before = (await laptop.get("/api/auth/sessions")).body.sessions;
    assert.deepEqual(
      before.map((session: any) => session.current),
      [true, false],
    );

    assert.equal((await laptop.delete("/api/auth/sessions")).status, 200);

    assert.equal((await mobile.get("/api/auth/me")).body.code, "SESSION_ENDED");
    assert.equal((await laptop.get("/api/auth/sessions")).body.sessions.length, 1);
    assert.equal((await stranger.get("/api/auth/me")).status, 200);
  });

  test("stays logged out after a restart", async () => {
    const { browser } = await signUp(app.url, "Sana");
    const stolen = new Browser(app.url);
    stolen.cookies = new Map(browser.cookies);

    await browser.post("/api/auth/logout");

    const { clearRevocations, loadRevokedSessions } = await import(
      "../src/services/revocation.service.js"
    );
    clearRevocations();
    await loadRevokedSessions();

    assert.equal((await stolen.get("/api/auth/me")).body.code, "SESSION_ENDED");
    assert.equal((await stolen.post("/api/auth/refresh")).body.action, "login");
  });

  test("logout works twice and keeps the device id", async () => {
    const { browser } = await signUp(app.url, "Tara");

    assert.equal((await browser.post("/api/auth/logout")).status, 200);
    assert.deepEqual([...browser.cookies.keys()], ["deviceId"]);
    assert.equal((await browser.post("/api/auth/logout")).status, 200);
  });

  test("signing in again on a device keeps one session and one device", async () => {
    const { browser, email } = await signUp(app.url, "Uma");
    await browser.post("/api/auth/logout");
    await login(browser, email);
    await login(browser, email);

    const { sessions } = (await browser.get("/api/auth/sessions")).body;
    assert.equal(sessions.length, 1);
    assert.equal(
      await scalar(
        "select count(*) from devices join users on users.id = devices.user_id where users.email = 'uma@example.test'",
      ),
      1,
    );
  });

  test("nobody can log out another user's session", async () => {
    const { browser: owner } = await signUp(app.url, "Omar");
    const { browser: stranger } = await signUp(app.url, "Zed");
    const [session] = (await owner.get("/api/auth/sessions")).body.sessions;

    assert.equal(
      (await stranger.delete(`/api/auth/sessions/${session.pid}`)).status,
      404,
    );
    assert.equal((await owner.get("/api/auth/me")).status, 200);
  });

  test("cleanup removes dead sessions only", async () => {
    const { cleanUpSessions } = await import("../src/services/session.service.js");
    const { browser } = await signUp(app.url, "Yash");
    await app.pool.query(
      "update sessions set revoked_at = utc_timestamp(3) - interval 6 hour where revoked_at is not null",
    );

    await cleanUpSessions();

    assert.equal(
      await scalar(
        "select count(*) from sessions where revoked_at is not null or expires_at < utc_timestamp(3)",
      ),
      0,
    );
    assert.equal((await browser.get("/api/auth/me")).status, 200);
  });
});
