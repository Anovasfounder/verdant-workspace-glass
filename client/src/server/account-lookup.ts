/**
 * Whether an email already has an account, asked with the server-only Supabase secret.
 * `null` means we couldn't tell (no secret configured, or Supabase didn't answer).
 */
export async function accountExists(email: string): Promise<boolean | null> {
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  const key = process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return null;
  const wanted = email.toLowerCase();
  const endpoint = new URL("/auth/v1/admin/users", url);
  // `filter` is a partial match, so compare each result exactly.
  endpoint.searchParams.set("filter", wanted);
  endpoint.searchParams.set("per_page", "100");
  try {
    const response = await fetch(endpoint, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const { users } = (await response.json()) as { users?: { email?: string }[] };
    return Array.isArray(users) ? users.some((user) => user.email?.toLowerCase() === wanted) : null;
  } catch {
    return null;
  }
}
