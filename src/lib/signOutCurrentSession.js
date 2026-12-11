export async function signOutCurrentSession(auth) {
  const result = await auth.signOut({ scope: "local" }).catch(() => null);
  if (result && !result.error) return "signed-out";

  // Supabase can clear local auth even when server revocation fails.
  const session = await auth.getSession().catch(() => null);
  if (session && !session.error && !session.data.session) {
    return "signed-out-with-warning";
  }

  return "failed";
}
