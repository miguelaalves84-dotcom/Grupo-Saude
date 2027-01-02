'use strict';
/* Lançamento — base de PRODUÇÃO gs_v4_producao (projeto Neon grupo-saude-v4-testes, UE).
   Recebe a ligação já aberta como gs_prod_migrator (dono da base); nunca imprime palavras-passe nem ligações.
   1. Papel gs_prod_runtime (só LOGIN, sem privilégios elevados) e CONNECT só para ele; PUBLIC sem acesso.
   2. Esquema igual ao de testes (schema.sql + finance 002–006 + security-p0-001), mas a migração de segurança aceita
      apenas gs_v4_producao e grava a marca «production» (o programa recusa usar esta base fora de produção).
   3. Runtime só com DML nas tabelas/sequências/funções do esquema public. */
const fs=require('node:fs'),path=require('node:path');
const DB='gs_v4_producao',RUNTIME='gs_prod_runtime';
const ident=s=>{if(!/^[a-z][a-z0-9_]{1,62}$/.test(s))throw Error('IDENTIFIER_INVALID');return'"'+s+'"'},lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
function productionSecurityMigration(root){
 const src=fs.readFileSync(path.join(root,'db/migrations/security-p0-001.sql'),'utf8');
 const out=src.replace("IF current_database() NOT IN ('gs_v4_security_synthetic','gs_v4_security_restore_synthetic','gs_v4_identity_test') THEN","IF current_database()<>'"+DB+"' THEN")
  .replace("RAISE EXCEPTION 'SECURITY_MIGRATION_REQUIRES_DISPOSABLE_SYNTHETIC_DATABASE';","RAISE EXCEPTION 'PRODUCTION_MIGRATION_REQUIRES_gs_v4_producao';")
  .replace("CHECK(environment='synthetic-only')","CHECK(environment='production')")
  .replace("INSERT INTO gs_security_environment VALUES('isolation','synthetic-only')","INSERT INTO gs_security_environment VALUES('isolation','production')");
 if(out.includes("'synthetic-only'")||!out.includes("current_database()<>'"+DB+"'"))throw Error('PRODUCTION_MIGRATION_TRANSFORM_FAILED');
 return out}
async function runtimeRole(db,runtimePassword){
 if((await db.query('select current_database() d')).rows[0].d!==DB)throw Error('WRONG_DATABASE');
 const exists=(await db.query('select 1 from pg_roles where rolname=$1',[RUNTIME])).rowCount===1;
 await db.query(`${exists?'ALTER':'CREATE'} ROLE ${ident(RUNTIME)} WITH LOGIN NOINHERIT NOCREATEDB NOCREATEROLE PASSWORD ${lit(runtimePassword)}`);
 const r=(await db.query('select rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls from pg_roles where rolname=$1',[RUNTIME])).rows[0];
 if(r.rolsuper||r.rolcreatedb||r.rolcreaterole||r.rolreplication||r.rolbypassrls)throw Error('ROLE_ATTRIBUTES_UNSAFE');
 await db.query(`REVOKE ALL ON DATABASE ${ident(DB)} FROM PUBLIC`);await db.query(`GRANT CONNECT ON DATABASE ${ident(DB)} TO ${ident(RUNTIME)}`)}
async function schema(db,root){
 const has=(await db.query("select to_regclass('public.gs_security_environment') t")).rows[0].t;
 if(!has){await db.query(fs.readFileSync(path.join(root,'db/schema.sql'),'utf8'));for(const n of ['finance-v4-002.sql','finance-v4-003.sql','finance-v4-004.sql','finance-v4-005.sql','finance-v4-006.sql','partner-role-001.sql','basic-role-001.sql'])await db.query(fs.readFileSync(path.join(root,'db/migrations',n),'utf8'));await db.query(productionSecurityMigration(root))}
 if((await db.query("select environment from gs_security_environment where id='isolation'")).rows[0]?.environment!=='production')throw Error('PRODUCTION_MARKER_MISSING');
 return{applied:!has}}
async function grants(db){const r=ident(RUNTIME);
 for(const sql of [`REVOKE ALL ON SCHEMA public FROM PUBLIC`,`GRANT USAGE ON SCHEMA public TO ${r}`,`GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO ${r}`,`GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO ${r}`,`GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${r}`,`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO ${r}`,`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE,SELECT ON SEQUENCES TO ${r}`])await db.query(sql)}
module.exports={DB,RUNTIME,productionSecurityMigration,runtimeRole,schema,grants};
