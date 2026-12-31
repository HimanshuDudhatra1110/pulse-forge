import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { Browser, hasInternalId, PASSWORD, signUp, startTestApp } from "./helpers.js";

let app: Awaited<ReturnType<typeof startTestApp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let friend: Awaited<ReturnType<typeof signUp>>;
let project: string;
let server: string;

before(async () => {
  app = await startTestApp();
  const { ensureTemplates } = await import("../src/services/emailTemplate.service.js");
  await ensureTemplates();
  owner = await signUp(app.url, "Gayatri");
  friend = await signUp(app.url, "Harshil");
  project = (await owner.browser.post("/api/projects", { name: "Shop" })).body.project
    .pid;
  server = (await owner.browser.post("/api/servers", { name: "web-1" })).body.server.pid;
});
after(() => app.close());

// Without a mail server the link comes back to the inviter.
const tokenOf = (link: string) => new URL(link).hash.slice("#token=".length);

const accept = (email: string, inviteToken: string) =>
  new Browser(app.url).post("/api/auth/register", {
    name: "New person",
    email,
    password: PASSWORD,
    inviteToken,
  });

const people = async () =>
  (await owner.browser.get("/api/people")).body.people.map((p: any) => [
    p.email,
    p.status,
  ]);

describe("people", () => {
  test("lists those with and without an account", async () => {
    const known = await owner.browser.post("/api/people", { email: friend.email });
    assert.deepEqual([known.status, known.body.invitation], [201, null]);

    const unknown = await owner.browser.post("/api/people", {
      email: "Ira@Example.test",
    });
    assert.equal(unknown.body.invitation.email, "ira@example.test");
    assert.match(unknown.body.invitation.link, /\/invite#token=[a-f0-9]{64}$/);

    assert.deepEqual(await people(), [
      [friend.email, "joined"],
      ["ira@example.test", "invited"],
    ]);
    assert.equal(
      (await owner.browser.post("/api/people", { email: friend.email })).body.code,
      "ALREADY_ADDED",
    );
    assert.equal(
      (await owner.browser.post("/api/people", { email: owner.email })).body.code,
      "OWN_EMAIL",
    );
  });

  test("is private to its owner", async () => {
    const list = await owner.browser.get("/api/people");
    assert.equal(hasInternalId(list.body), false);
    assert.deepEqual((await friend.browser.get("/api/people")).body.people, []);
    const pid = list.body.people[1].pid;
    assert.equal((await friend.browser.delete(`/api/people/${pid}`)).status, 404);
    assert.equal((await friend.browser.post(`/api/people/${pid}/invite`)).status, 404);
  });
});

describe("invitations", () => {
  test("add the new account to the project and the server", async () => {
    const email = "jiya@example.test";
    const first = await owner.browser.post(`/api/projects/${project}/members`, {
      email,
      role: "member",
    });
    const second = await owner.browser.post(`/api/servers/${server}/members`, { email });

    const pending = await owner.browser.get(`/api/projects/${project}/invitations`);
    assert.deepEqual(
      pending.body.invitations.map((i: any) => [i.email, i.role, i.expired]),
      [[email, "member", false]],
    );
    assert.equal(hasInternalId(pending.body), false);

    const token = tokenOf(first.body.invitation.link);
    const shown = await new Browser(app.url).post("/api/auth/invitation", { token });
    assert.deepEqual(
      [shown.body.invitation.email, shown.body.invitation.project],
      [email, "Shop"],
    );

    const wrong = await accept("someone.else@example.test", token);
    assert.equal(wrong.body.code, "LINK_INVALID");
    assert.equal((await accept(email, token)).status, 201);
    // The link works once.
    assert.equal(
      (await new Browser(app.url).post("/api/auth/invitation", { token })).status,
      400,
    );

    // With no mail server the address is unproven, so one link opens one door.
    const members = async (base: string) =>
      (await owner.browser.get(`${base}/members`)).body.members.map((m: any) => m.email);
    assert.ok((await members(`/api/projects/${project}`)).includes(email));
    assert.ok(!(await members(`/api/servers/${server}`)).includes(email));

    await accept(email, tokenOf(second.body.invitation.link));
    assert.ok(!(await members(`/api/servers/${server}`)).includes(email));
  });

  test("can be sent again or cancelled by an owner only", async () => {
    const email = "kian@example.test";
    const sent = await owner.browser.post(`/api/projects/${project}/members`, { email });
    const base = `/api/projects/${project}/invitations`;
    const [invitation] = (await owner.browser.get(base)).body.invitations.filter(
      (i: any) => i.email === email,
    );

    for (const response of [
      await friend.browser.get(base),
      await friend.browser.post(`${base}/${invitation.pid}/resend`),
      await friend.browser.delete(`${base}/${invitation.pid}`),
    ]) {
      assert.equal(response.status, 404);
    }

    const again = await owner.browser.post(`${base}/${invitation.pid}/resend`);
    const token = tokenOf(again.body.invitation.link);
    const old = tokenOf(sent.body.invitation.link);
    assert.notEqual(token, old);
    assert.equal((await accept(email, old)).body.code, "LINK_INVALID");

    assert.equal((await owner.browser.delete(`${base}/${invitation.pid}`)).status, 200);
    assert.equal((await accept(email, token)).body.code, "LINK_INVALID");
  });

  test("are dropped when the person is removed", async () => {
    const email = "lavanya@example.test";
    const sent = await owner.browser.post(`/api/servers/${server}/members`, { email });
    const person = (await owner.browser.get("/api/people")).body.people.find(
      (p: any) => p.email === email,
    );

    assert.equal((await owner.browser.delete(`/api/people/${person.pid}`)).status, 200);
    const token = tokenOf(sent.body.invitation.link);
    assert.equal((await accept(email, token)).body.code, "LINK_INVALID");
  });
});
