import assert from "node:assert/strict";
import { test } from "node:test";

import { createDeleteAccountHandler } from "../supabase/functions/delete-account/handler.js";

const userId = "10000000-0000-4000-8000-000000000001";
const sessionId = "10000000-0000-4000-8000-000000000002";
const time = 1_800_000_000;
const avatar = `${userId}/avatar.png`;

function fixture({ claims = {}, plan, final, onFinalize, onRemove } = {}) {
  const calls = [];
  const handler = createDeleteAccountHandler({
    now: () => time * 1000,
    async verifyClaims(token) {
      calls.push(["verify", token]);
      return {
        role: "authenticated",
        sub: userId,
        session_id: sessionId,
        amr: [{ method: "password", timestamp: time - 2 }],
        ...claims,
      };
    },
    async deletionStep(user, session, finalize) {
      calls.push(["step", user, session, finalize]);
      if (finalize) return onFinalize ? onFinalize() : final ?? { status: "deleted" };
      return plan ?? { status: "ready" };
    },
    async removeAvatars(token, paths) {
      calls.push(["remove", token, paths]);
      onRemove?.(paths);
    },
  });

  return { handler, calls };
}

function request(body = { confirmation: "DELETE" }, authorization = "Bearer stub-token") {
  return new Request("https://fixture.example.invalid/delete-account", {
    method: "POST",
    headers: { authorization },
    body: JSON.stringify(body),
  });
}

test("rejects a missing bearer, the wrong confirmation, and any supplied account ID", async () => {
  const { handler, calls } = fixture();
  assert.equal((await handler(request(undefined, ""))).status, 401);
  assert.equal((await handler(request({ confirmation: "Delete" }))).status, 400);
  assert.equal((await handler(request({ confirmation: "DELETE", userId: sessionId }))).status, 400);
  assert.deepEqual(calls, []);
});

test("requires recent password authentication rather than a newly issued refresh token", async () => {
  const { handler, calls } = fixture({ claims: {
    iat: time,
    amr: [{ method: "password", timestamp: time - 301 }, { method: "token_refresh", timestamp: time }],
  } });
  const response = await handler(request());
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { code: "reauthentication_required" });
  assert.deepEqual(calls, [["verify", "stub-token"]]);
});

test("uses the verified account and session and reports success after the final step", async () => {
  const { handler, calls } = fixture();
  const response = await handler(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { code: "deleted" });
  assert.deepEqual(calls, [
    ["verify", "stub-token"],
    ["step", userId, sessionId, false],
    ["step", userId, sessionId, true],
  ]);
});

test("stops before Storage cleanup when the session ended or shared media needs review", async () => {
  for (const [status, responseStatus] of [["session_ended", 401], ["storage_review", 409]]) {
    const { handler, calls } = fixture({ plan: { status } });
    const response = await handler(request());
    assert.equal(response.status, responseStatus);
    assert.deepEqual(await response.json(), { code: status });
    assert.deepEqual(calls, [["verify", "stub-token"], ["step", userId, sessionId, false]]);
  }
});

test("files that changed owner or were replaced at an inventoried path stay untouched", async () => {
  for (const object of [
    { owner: "another-user", version: "original" },
    { owner: userId, version: "replacement" },
  ]) {
    const files = new Map([[avatar, object]]);
    const { handler, calls } = fixture({
      plan: { status: "ready", avatar_paths: [avatar] },
      onRemove: (paths) => paths.forEach((path) => files.delete(path)),
    });
    const response = await handler(request());
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { code: "storage_review" });
    assert.equal(files.get(avatar), object);
    assert.deepEqual(calls, [["verify", "stub-token"], ["step", userId, sessionId, false]]);
  }
});

test("an interrupted final response reports an unconfirmed outcome and permits a fresh retry", async () => {
  const { handler, calls } = fixture({ onFinalize: () => { throw new Error("Connection lost"); } });
  const response = await handler(request());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { code: "deletion_unconfirmed" });
  assert.deepEqual(calls.at(-1), ["step", userId, sessionId, true]);

  const retry = fixture({ plan: { status: "ready", avatar_paths: [] } });
  assert.equal((await retry.handler(request())).status, 200);
  assert.deepEqual(retry.calls.at(-1), ["step", userId, sessionId, true]);
});

test("a delayed upload found during finalization or a revoked session blocks success", async () => {
  for (const [status, expected] of [
    ["storage_review", "storage_review"],
    ["avatars_remaining", "storage_review"],
    ["session_ended", "session_ended"],
  ]) {
    const { handler } = fixture({ final: { status } });
    const response = await handler(request());
    assert.equal(response.ok, false);
    assert.deepEqual(await response.json(), { code: expected });
  }
});
