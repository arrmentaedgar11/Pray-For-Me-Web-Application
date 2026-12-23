const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const RECENT_AUTH_SECONDS = 5 * 60;

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

function reply(status, code) {
  return Response.json({ code }, { status, headers });
}

function recentlyUsedPassword(amr, now) {
  return Array.isArray(amr) && amr.some((entry) =>
    entry?.method === "password" && Number.isInteger(entry.timestamp) &&
    entry.timestamp >= now - RECENT_AUTH_SECONDS && entry.timestamp <= now + 30
  );
}

export function createDeleteAccountHandler({ verifyClaims, deletionStep, now = Date.now }) {
  return async function deleteAccount(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return reply(405, "method_not_allowed");

    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
    if (!token) return reply(401, "session_ended");

    const body = await request.json().catch(() => null);
    if (body?.confirmation !== "DELETE" || Object.keys(body).length !== 1) {
      return reply(400, "invalid_confirmation");
    }

    try {
      const claims = await verifyClaims(token);
      if (claims?.role !== "authenticated" || claims.is_anonymous === true ||
        !UUID.test(claims.sub) || !UUID.test(claims.session_id)) {
        return reply(401, "session_ended");
      }
      if (!recentlyUsedPassword(claims.amr, Math.floor(now() / 1000))) {
        return reply(403, "reauthentication_required");
      }

      const plan = await deletionStep(claims.sub, claims.session_id, false);
      if (plan.status === "storage_review") return reply(409, "storage_review");
      if (plan.status === "session_ended") return reply(401, "session_ended");
      if (plan.status !== "ready") {
        return reply(503, "deletion_unconfirmed");
      }
      // Fail closed if the function briefly sees the old inventory response.
      if (Object.hasOwn(plan, "avatar_paths") &&
        (!Array.isArray(plan.avatar_paths) || plan.avatar_paths.length > 0)) {
        return reply(409, "storage_review");
      }

      const result = await deletionStep(claims.sub, claims.session_id, true);
      if (result.status === "deleted") return reply(200, "deleted");
      if (result.status === "storage_review" || result.status === "avatars_remaining") {
        return reply(409, "storage_review");
      }
      if (result.status === "session_ended") return reply(401, "session_ended");
      return reply(503, "deletion_unconfirmed");
    } catch {
      return reply(503, "deletion_unconfirmed");
    }
  };
}
