// Lets one existing account open the founder console (/admin).
// Usage: node scripts/add-founder.mjs <email>   (reads .env.local; apply migrations first)
import { neon } from "@neondatabase/serverless";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error("Usage: node scripts/add-founder.mjs <email>");

const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let user;
for (let page = 1; !user; page++) {
  const { data, error } = await auth.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email);
  if (data.users.length < 1000) break;
}
if (!user) throw new Error("No account with that email. Sign up in the app first.");
if (!user.email_confirmed_at) throw new Error("That account's email is not confirmed yet.");

const sql = neon(process.env.DATABASE_URL_MIGRATE);
await sql`insert into app.founders (user_id) values (${user.id}) on conflict do nothing`;
console.log("Founder added.");
