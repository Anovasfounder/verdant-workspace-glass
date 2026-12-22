import {neon} from '@neondatabase/serverless';
import {readMigrationFiles} from 'drizzle-orm/migrator';
import {loadEnvFile} from 'node:process';
import {readFileSync} from 'node:fs';
const url=readFileSync(".env.local","utf8");
const env=(await import("node:util")).parseEnv(url);
const sql=neon(env.DATABASE_URL_MIGRATE);
const migrations=readMigrationFiles({migrationsFolder:'drizzle'});
const entries=JSON.parse(readFileSync('drizzle/meta/_journal.json')).entries;
const target=migrations[27];
if(entries[27].tag!=='0027_support')throw Error('Unexpected migration');
try{
const rows=await sql`select hash,created_at from drizzle.__drizzle_migrations order by created_at`;
const missing=migrations.slice(0,27).flatMap((m,i)=>rows.some(r=>Number(r.created_at)===m.folderMillis)?[]:[i]);
const diff=migrations.slice(0,27).flatMap((m,i)=>rows.some(r=>r.hash===m.hash)?[]:[i]);
console.log({count:rows.length,missing,diff,latest:rows.at(-1)?.created_at,applied:rows.some(r=>r.hash===target.hash)});
if(process.argv.includes('--apply')){
 if(missing.length||rows.length!==27||Number(rows.at(-1).created_at)!==migrations[26].folderMillis) throw Error('Earlier migrations not verified');
 await sql.transaction([
 sql`lock table drizzle.__drizzle_migrations in exclusive mode`,
 sql`select 1/(case when count(*)=27 and max(created_at)=${migrations[26].folderMillis} then 1 else 0 end) from drizzle.__drizzle_migrations`,
 ...target.sql.filter(s=>s.trim()).map(stmt=>sql.query(stmt)),
 sql`insert into drizzle.__drizzle_migrations(hash,created_at) values(${target.hash},${target.folderMillis})`
 ]);
 console.log(await sql`select exists(select 1 from drizzle.__drizzle_migrations where hash=${target.hash}) as recorded,to_regclass('app.support_files') is not null as files,has_function_privilege('app_user','app.create_support(jsonb,text)','EXECUTE') as can_submit`);
}
}catch(e){console.log(e.code??'',e.message?.slice(0,125));process.exitCode=1;}
