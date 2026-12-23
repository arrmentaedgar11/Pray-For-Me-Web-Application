
import { createClient } from "@supabase/supabase-js";
import { createBrowserAuthStorage } from "./browserAuthStorage";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    "Missing Supabase environment variables. Check your .env.local file."
  );
}

// Capture authentication redirects before Supabase clears the URL.
const initialLocation = globalThis.location;

const initialHash = new URLSearchParams(
  initialLocation?.hash.slice(1) ?? ""
);

const initialSearch = new URLSearchParams(
  initialLocation?.search ?? ""
);

// Detect signup confirmation redirects.
export const hasSignupConfirmationRedirect =
  /^\/auth\/confirm\/?$/i.test(initialLocation?.pathname ?? "") &&
  Boolean(initialHash.get("access_token")) &&
  !initialSearch.has("access_token");

// Detect password recovery redirects.
const recoveryAccessToken =
  /^\/reset-password\/?$/i.test(initialLocation?.pathname ?? "") &&
  initialHash.get("type") === "recovery" &&
  Boolean(initialHash.get("refresh_token")) &&
  !initialHash.has("error") &&
  !initialSearch.has("error") &&
  !initialSearch.has("access_token")
    ? initialHash.get("access_token")
    : null;

// Keep the existing Supabase namespace so current sign-ins and Auth links
// continue to use the same storage keys.
const authStorageKey =
  `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;

export const browserAuthStorage =
  createBrowserAuthStorage(authStorageKey);

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      storageKey: authStorageKey,
      storage: browserAuthStorage.storage,
    },
  }
);

// Validate the recovery redirect against the initialized session.
export async function getPasswordRecoveryUser() {
  if (!recoveryAccessToken) {
    return null;
  }

  const { error: initializationError } =
    await supabase.auth.initialize();

  if (initializationError) {
    return null;
  }

  const { data, error } = await supabase.auth.getSession();

  if (
    error ||
    !data.session ||
    data.session.access_token !== recoveryAccessToken
  ) {
    return null;
  }

  const { data: userData, error: userError } =
    await supabase.auth.getUser(recoveryAccessToken);

  if (userError || !userData.user) {
    return null;
  }

  return userData.user;
}
