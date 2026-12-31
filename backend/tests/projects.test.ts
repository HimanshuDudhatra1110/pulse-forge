import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { Browser, hasInternalId, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let friend: Awaited<ReturnType<typeof signUp>>;
let stranger: Awaited<ReturnType<typeof signUp>>;
let pid: string;

before(async () => {
  app = await startTestApp();
  owner = await signUp(app.url, "Owner");
  friend = await signUp(app.url, "Friend");
  stranger = await signUp(app.url, "Stranger");
});
after(() => app.close());

describe("projects", () => {
  test("need a signed-in user", async () => {
    const response = await new Browser(app.url).get("/api/projects");
    assert.deepEqual([response.status, response.body.action], [401, "refresh"]);
  });

  test("are created with the creator as owner", async () => {
    const created = await owner.browser.post("/api/projects", { name: "  Website  " });
    pid = created.body.project.pid;

    assert.equal(created.status, 201);
    assert.match(pid, /^[a-z0-9]{8}$/);
    assert.deepEqual(
      [created.body.project.name, created.body.project.role],
      ["Website", "owner"],
    );

    const list = await owner.browser.get("/api/projects");
    assert.deepEqual(
      list.body.projects.map((p: any) => [p.pid, p.role, p.memberCount]),
      [[pid, "owner", 1]],
    );
    assert.equal(hasInternalId(list.body), false);
    assert.equal((await owner.browser.post("/api/projects", { name: "a" })).status, 400);
  });

  test("are invisible to outsiders", async () => {
    assert.deepEqual((await stranger.browser.get("/api/projects")).body.projects, []);

    for (const response of [
      await stranger.browser.get(`/api/projects/${pid}`),
      await stranger.browser.get(`/api/projects/${pid}/members`),
      await stranger.browser.patch(`/api/projects/${pid}`, { name: "Taken" }),
      await stranger.browser.delete(`/api/projects/${pid}`),
      await stranger.browser.post(`/api/projects/${pid}/members`, {
        email: stranger.email,
      }),
      await stranger.browser.delete(`/api/projects/${pid}/members/${owner.user.pid}`),
    ]) {
      assert.equal(response.status, 404);
    }
  });

  test("let a member read but not manage", async () => {
    const added = await owner.browser.post(`/api/projects/${pid}/members`, {
      email: friend.email,
    });
    assert.equal(added.status, 201);
    assert.deepEqual(
      added.body.members.map((m: any) => m.role),
      ["owner", "member"],
    );
    assert.equal(hasInternalId(added.body), false);

    const again = await owner.browser.post(`/api/projects/${pid}/members`, {
      email: friend.email,
    });
    assert.equal(again.body.code, "ALREADY_MEMBER");
    const unknown = await owner.browser.post(`/api/projects/${pid}/members`, {
      email: "x@example.test",
    });
    // No account yet: invited instead.
    assert.deepEqual(
      [unknown.status, unknown.body.invitation.email, unknown.body.members],
      [201, "x@example.test", undefined],
    );

    assert.equal(
      (await friend.browser.get(`/api/projects/${pid}`)).body.project.role,
      "member",
    );
    for (const response of [
      await friend.browser.patch(`/api/projects/${pid}`, { name: "Mine" }),
      await friend.browser.delete(`/api/projects/${pid}`),
      await friend.browser.post(`/api/projects/${pid}/members`, {
        email: stranger.email,
      }),
      await friend.browser.delete(`/api/projects/${pid}/members/${owner.user.pid}`),
    ]) {
      assert.equal(response.status, 403);
    }
  });

  test("always keep an owner", async () => {
    const response = await owner.browser.delete(
      `/api/projects/${pid}/members/${owner.user.pid}`,
    );
    assert.deepEqual([response.status, response.body.code], [409, "LAST_OWNER"]);
  });

  test("let a member leave", async () => {
    const left = await friend.browser.delete(
      `/api/projects/${pid}/members/${friend.user.pid}`,
    );
    assert.equal(left.status, 200);
    assert.equal((await friend.browser.get(`/api/projects/${pid}`)).status, 404);
  });

  test("can be renamed and deleted by the owner", async () => {
    const renamed = await owner.browser.patch(`/api/projects/${pid}`, { name: "Shop" });
    assert.equal(renamed.body.project.name, "Shop");

    assert.equal((await owner.browser.delete(`/api/projects/${pid}`)).status, 200);
    assert.equal((await owner.browser.get(`/api/projects/${pid}`)).status, 404);
    const [rows] = await app.pool.query("select count(*) as n from project_members");
    assert.equal((rows as { n: number }[])[0]!.n, 0);
  });
});
