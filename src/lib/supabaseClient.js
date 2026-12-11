import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    "Missing Supabase environment variables. Check your .env.local file.",
  );
}

// Record whether signup returned session tokens before Supabase clears the fragment.
const initialLocation = globalThis.location;
export const hasSignupConfirmationRedirect =
  /^\/auth\/confirm\/?$/i.test(initialLocation?.pathname ?? "") &&
  Boolean(new URLSearchParams(initialLocation.hash.slice(1)).get("access_token")) &&
  !new URLSearchParams(initialLocation.search).has("access_token");

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
);
