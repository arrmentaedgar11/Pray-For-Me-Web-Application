import { createClient } from "npm:@supabase/supabase-js@2.111.0";
import { createDeleteAccountHandler } from "./handler.js";

const url = Deno.env.get("SUPABASE_URL");
function projectKey(keySet: string, legacyKey: string) {
  const keys = Deno.env.get(keySet);
  return (keys ? JSON.parse(keys).default : undefined) ?? Deno.env.get(legacyKey);
}

const publishableKey = projectKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const serviceKey = projectKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
if (!url || !publishableKey || !serviceKey) {
  throw new Error("Supabase Edge Function credentials are missing");
}

const auth = { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false };
const verifier = createClient(url, publishableKey, { auth });
const admin = createClient(url, serviceKey, { auth });

Deno.serve(createDeleteAccountHandler({
  async verifyClaims(token: string) {
    const { data, error } = await verifier.auth.getClaims(token);
    return error ? null : data?.claims ?? null;
  },
  async deletionStep(userId: string, sessionId: string, finalize: boolean) {
    const { data, error } = await admin.rpc("permanently_delete_account", {
      p_user_id: userId,
      p_session_id: sessionId,
      p_finalize: finalize,
    });
    if (error?.code === "PDT01") return { status: "storage_review" };
    if (error) throw error;
    return data;
  },
}));
