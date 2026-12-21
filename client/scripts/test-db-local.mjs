// Preloaded only for test:db:local. Keep the same parameterized queries and RLS role
// as the Neon suite, running them against an in-memory database with no network access.
import { mock } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const db = new PGlite();
const files = readdirSync("drizzle").filter((file) => file.endsWith(".sql")).sort();
for (const file of files) await db.exec(readFileSync("drizzle/" + file, "utf8"));
await db.exec("set role app_user");

// Like the Neon tag, defer execution until the query is awaited or included in a transaction.
function sql(parts, ...values) {
  const text = parts.reduce((s, part, i) => s + (i ? "$" + i : "") + part, "");
  const run = async (connection) => (await connection.query(text, values)).rows;
  return { run, then: (ok, fail) => run(db).then(ok, fail) };
}
sql.transaction = (queries) => db.transaction(async (tx) => {
  const results = [];
  for (const query of queries) results.push(await query.run(tx));
  return results;
});
mock.module("@neondatabase/serverless", () => ({ neon: () => sql }));
process.env.DATABASE_URL_TEST = "local-only";
