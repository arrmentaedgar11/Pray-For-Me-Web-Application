import assert from "node:assert/strict";
import { test } from "node:test";

import { createBrowserAuthStorage } from "../src/lib/browserAuthStorage.js";
import { signOutCurrentSession } from "../src/lib/signOutCurrentSession.js";

const key = "sb-example-auth-token";
const deleted = "deleted-user";
const other = "different-user";
const session = (id) => JSON.stringify({ user: { id }, access_token: "fixture-token" });
const confirmed = { response: new Response(null, { status: 200 }), error: null, data: { code: "deleted" } };

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

function fixture(localStorage = memoryStorage()) {
  const redirects = [];
  const browser = {
    localStorage,
    sessionStorage: memoryStorage(),
    location: { replace: (path) => redirects.push(path) },
  };
  return { browser, redirects, authStorage: createBrowserAuthStorage(key, browser) };
}

test("a verified deletion clears local auth and replaces the document even after sign-out fails", async () => {
  const { browser, redirects, authStorage } = fixture();
  authStorage.storage.setItem(key, session(deleted));
  authStorage.storage.setItem(`${key}-user`, JSON.stringify({ user: { id: deleted } }));
  authStorage.storage.setItem(`${key}-code-verifier`, "recovery-verifier");

  const auth = {
    signOut: async () => { throw new Error("Logout unavailable"); },
    getSession: async () => ({ data: { session: JSON.parse(authStorage.storage.getItem(key)) }, error: null }),
  };
  assert.equal(await signOutCurrentSession(auth), "failed");

  assert.equal(authStorage.completeDeletion(confirmed, deleted), true);
  assert.equal(browser.localStorage.getItem(key), null);
  assert.equal(browser.localStorage.getItem(`${key}-user`), null);
  assert.equal(authStorage.storage.getItem(`${key}-code-verifier`), "recovery-verifier");
  assert.deepEqual(redirects, ["/login"]);

  const reloaded = createBrowserAuthStorage(key, browser);
  assert.equal(reloaded.consumeDeletionNotice(), true);
  assert.equal(reloaded.consumeDeletionNotice(), false);
  assert.equal((await auth.getSession()).data.session, null);
});

test("a deleted account remains blocked across reloads and late writes in another tab", () => {
  const { browser, authStorage } = fixture();
  const second = fixture(browser.localStorage).authStorage;
  second.storage.setItem(key, session(deleted));
  authStorage.completeDeletion(confirmed, deleted);
  assert.equal(second.isDeletedAccount(deleted), true);

  second.storage.setItem(key, session(deleted));
  assert.equal(browser.localStorage.getItem(key), null);

  // Simulate a stale tab that still uses the old, unfiltered storage adapter.
  browser.localStorage.setItem(key, session(deleted));
  assert.equal(createBrowserAuthStorage(key, browser).storage.getItem(key), null);

  second.storage.setItem(key, session(other));
  assert.equal(authStorage.storage.getItem(key), session(other));
});

test("finishing a deletion does not remove another user's session or another project's keys", () => {
  const { browser, authStorage } = fixture();
  browser.localStorage.setItem(key, session(other));
  browser.localStorage.setItem("sb-second-auth-token", session(deleted));
  authStorage.completeDeletion(confirmed, deleted);
  assert.equal(authStorage.storage.getItem(key), session(other));
  assert.equal(browser.localStorage.getItem("sb-second-auth-token"), session(deleted));
});

test("the current tab stays blocked when localStorage refuses to persist the deletion marker", () => {
  const readOnly = {
    getItem: (name) => name === key ? session(deleted) : null,
    setItem() { throw new Error("Storage read-only"); },
    removeItem() { throw new Error("Storage read-only"); },
  };
  const { browser, redirects, authStorage } = fixture(readOnly);
  assert.equal(authStorage.completeDeletion(confirmed, deleted), true);
  assert.equal(createBrowserAuthStorage(key, browser).storage.getItem(key), null);
  assert.deepEqual(redirects, ["/login"]);
});

test("only an explicit HTTP 200 deletion confirmation can clear the session or show success", () => {
  const { authStorage, redirects } = fixture();
  authStorage.storage.setItem(key, session(deleted));
  for (const result of [null, {}, { ...confirmed, response: null },
    { ...confirmed, response: new Response(null, { status: 202 }) },
    { ...confirmed, error: new Error("Connection lost") },
    { ...confirmed, data: { code: "storage_review" } }]) {
    assert.equal(authStorage.completeDeletion(result, deleted), false);
  }
  assert.equal(authStorage.storage.getItem(key), session(deleted));
  assert.deepEqual(redirects, []);
  assert.equal(authStorage.consumeDeletionNotice(), false);
});
