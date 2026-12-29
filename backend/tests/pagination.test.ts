import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { signUp, startTestApp } from "./helpers.js";

describe("pagination", () => {
  let app: Awaited<ReturnType<typeof startTestApp>>;
  let owner: Awaited<ReturnType<typeof signUp>>;

  before(async () => {
    app = await startTestApp();
    owner = await signUp(app.url, "Pager");
    for (const name of ["One", "Two", "Three"]) {
      await owner.browser.post("/api/projects", { name });
      await owner.browser.post("/api/servers", { name });
    }
  });

  after(() => app.close());

  it("every list is paged, 50 at a time unless asked", async () => {
    await app.pool.query("UPDATE users SET role = 'ADMIN' WHERE email = ?", [
      owner.email,
    ]);
    const project = (await owner.browser.get("/api/projects")).body.projects[0].pid;
    const server = (await owner.browser.get("/api/servers")).body.servers[0].pid;
    const lists = {
      "/api/projects": "projects",
      "/api/servers": "servers",
      "/api/auth/sessions": "sessions",
      "/api/alerts": "rows",
      "/api/admin/users": "rows",
      "/api/admin/email-templates": "templates",
      [`/api/projects/${project}/members`]: "members",
      [`/api/servers/${server}/members`]: "members",
    };

    for (const [path, key] of Object.entries(lists)) {
      const { status, body } = await owner.browser.get(path);
      assert.equal(status, 200, path);
      assert.equal(body.perPage, 50, path);
      assert.equal(body.page, 1, path);
      assert.equal(body.total, body[key].length, path);
    }
  });

  it("cuts pages in a steady order", async () => {
    for (const [path, key] of [
      ["/api/projects", "projects"],
      ["/api/servers", "servers"],
    ] as const) {
      const first = (await owner.browser.get(`${path}?perPage=2`)).body;
      const second = (await owner.browser.get(`${path}?perPage=2&page=2`)).body;
      assert.deepEqual([first.pages, first.total], [2, 3]);
      assert.deepEqual(
        [...first[key], ...second[key]].map((row: any) => row.name),
        ["One", "Two", "Three"],
      );
      assert.deepEqual((await owner.browser.get(`${path}?page=9`)).body[key], []);
    }
    assert.equal((await owner.browser.get("/api/projects?perPage=101")).status, 400);
  });
});
