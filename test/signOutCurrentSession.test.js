import assert from "node:assert/strict";
import { test } from "node:test";

import { signOutCurrentSession } from "../src/lib/signOutCurrentSession.js";

test("signs out only the current session", async (t) => {
  const signOut = t.mock.fn(async () => ({ error: null }));
  const getSession = t.mock.fn();

  assert.equal(await signOutCurrentSession({ signOut, getSession }), "signed-out");
  assert.equal(signOut.mock.callCount(), 1);
  assert.deepEqual(signOut.mock.calls[0].arguments, [{ scope: "local" }]);
  assert.equal(getSession.mock.callCount(), 0);
});

test("reports a warning when server revocation fails after local sign-out", async () => {
  const auth = {
    signOut: async () => ({ error: new Error("Server unavailable") }),
    getSession: async () => ({ data: { session: null }, error: null }),
  };

  assert.equal(await signOutCurrentSession(auth), "signed-out-with-warning");
});

test("reports a failure when the session is still present", async () => {
  const auth = {
    signOut: async () => ({ error: new Error("Unable to read auth state") }),
    getSession: async () => ({ data: { session: { user: { id: "test-user" } } }, error: null }),
  };

  assert.equal(await signOutCurrentSession(auth), "failed");
});

test("does not report sign-out when session lookup returns an error", async () => {
  const auth = {
    signOut: async () => { throw new Error("Unexpected sign-out error"); },
    getSession: async () => ({ data: { session: null }, error: new Error("Unavailable") }),
  };

  assert.equal(await signOutCurrentSession(auth), "failed");
});
