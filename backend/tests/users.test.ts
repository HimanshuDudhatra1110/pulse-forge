import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { Browser, hasInternalId, PASSWORD, signUp, startTestApp } from "./helpers.js";

describe("user management", () => {
  let app: Awaited<ReturnType<typeof startTestApp>>;
  let admin: Awaited<ReturnType<typeof signUp>>;
  let plain: Awaited<ReturnType<typeof signUp>>;
  let pid: string;
  let projectPid: string;
  const email = "newperson@example.test";

  const signIn = async (password = PASSWORD) => {
    const browser = new Browser(app.url);
    const response = await browser.post("/api/auth/login", { email, password });
    return { browser, ...response };
  };

  before(async () => {
    app = await startTestApp();
    admin = await signUp(app.url, "Boss");
    plain = await signUp(app.url, "Plain");
    await app.pool.query("UPDATE users SET role = 'ADMIN' WHERE email = ?", [
      admin.email,
    ]);
    const made = await admin.browser.post("/api/projects", { name: "Shop" });
    projectPid = made.body.project.pid;
  });

  after(() => app.close());

  it("is for platform admins only", async () => {
    assert.equal((await plain.browser.get("/api/admin/users")).status, 403);
    assert.equal((await new Browser(app.url).get("/api/admin/users")).status, 401);
    const made = await plain.browser.post("/api/admin/users", {
      name: "Sneaky",
      email,
      password: PASSWORD,
      role: "ADMIN",
    });
    assert.equal(made.status, 403);
  });

  it("creates a user who can sign in, and refuses a second one", async () => {
    const data = { name: "New Person", email, password: PASSWORD };
    const made = await admin.browser.post("/api/admin/users", data);
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.equal(made.body.user.role, "USER");
    assert.equal(hasInternalId(made.body), false);
    assert.equal(JSON.stringify(made.body).includes("password"), false);
    pid = made.body.user.pid;

    assert.equal((await admin.browser.post("/api/admin/users", data)).status, 409);
    assert.equal((await signIn()).status, 200);
  });

  it("lists and searches, treating wildcards as text", async () => {
    const all = await admin.browser.get("/api/admin/users");
    assert.equal(all.body.total, 3);
    const found = await admin.browser.get("/api/admin/users?search=newper");
    assert.equal(found.body.rows.length, 1);
    assert.equal((await admin.browser.get("/api/admin/users?search=%25")).body.total, 0);
  });

  it("adds to and removes from a project, keeping an owner", async () => {
    const path = `/api/admin/users/${pid}/projects`;
    const added = await admin.browser.post(path, { projectPid });
    assert.equal(added.status, 201);
    assert.deepEqual(added.body.projects, [
      { pid: projectPid, name: "Shop", role: "member" },
    ]);
    assert.equal((await admin.browser.post(path, { projectPid })).status, 409);
    assert.equal((await admin.browser.delete(`${path}/${projectPid}`)).status, 200);

    const own = `/api/admin/users/${admin.user.pid}/projects/${projectPid}`;
    assert.equal((await admin.browser.delete(own)).body.code, "LAST_OWNER");
  });

  it("disabling signs out at once, blocks sign-in and stops alert emails", async () => {
    const { browser } = await signIn();
    const server = await admin.browser.post("/api/servers", { name: "web" });
    const serverPath = `/api/servers/${server.body.server.pid}`;
    await admin.browser.patch(serverPath, { alertEmails: [email, "keep@example.test"] });

    const off = await admin.browser.patch(`/api/admin/users/${pid}`, {
      status: "disabled",
    });
    assert.equal(off.body.user.status, "disabled");
    assert.equal((await browser.get("/api/auth/me")).status, 401);
    assert.equal((await browser.post("/api/auth/refresh")).status, 401);
    assert.equal((await signIn()).body.code, "ACCOUNT_DISABLED");
    // A wrong password does not reveal that the account is disabled.
    assert.equal((await signIn("wrong-password")).body.code, "INVALID_CREDENTIALS");
    const after = await admin.browser.get(serverPath);
    assert.deepEqual(after.body.server.alertEmails, ["keep@example.test"]);

    await admin.browser.patch(`/api/admin/users/${pid}`, { status: "active" });
    assert.equal((await signIn()).status, 200);
  });

  it("a new password ends old sessions; short ones are refused", async () => {
    const { browser } = await signIn();
    const path = `/api/admin/users/${pid}/password`;
    assert.equal((await admin.browser.post(path, { password: "short" })).status, 400);
    assert.equal(
      (await admin.browser.post(path, { password: "another-made-up-1" })).status,
      200,
    );
    assert.equal((await browser.get("/api/auth/me")).status, 401);
    assert.equal((await signIn()).status, 401);
    assert.equal((await signIn("another-made-up-1")).status, 200);
  });

  it("an admin cannot lock themselves out, and can make another admin", async () => {
    const own = `/api/admin/users/${admin.user.pid}`;
    for (const changes of [{ role: "USER" }, { status: "disabled" }]) {
      assert.equal((await admin.browser.patch(own, changes)).body.code, "OWN_ACCOUNT");
    }

    await admin.browser.patch(`/api/admin/users/${plain.user.pid}`, { role: "ADMIN" });
    assert.equal((await plain.browser.get("/api/admin/users")).status, 200);
    await admin.browser.patch(`/api/admin/users/${plain.user.pid}`, { role: "USER" });
    assert.equal((await plain.browser.get("/api/admin/users")).status, 403);
  });
});
