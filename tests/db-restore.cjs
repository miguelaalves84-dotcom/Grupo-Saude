'use strict';
/* Cópia de segurança → base nova: faz a cópia cifrada de uma base verdadeira (temporária, dados SYN), repõe-na noutra vazia e compara tudo. */
const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const B=require('../lib/db-backup-service'),S=require('../lib/db-structure'),pg=require('./pg-temp.cjs').start();
if(!pg){if(process.env.CI)throw Error('O CI tem de ter PostgreSQL para este teste.');console.log('SALTADO db-restore: não há PostgreSQL neste computador');process.exit(0)}
const DDL=`create extension if not exists pgcrypto;
create table people(id uuid primary key default gen_random_uuid(),name text not null,score numeric(12,4),born date,at timestamptz default now(),info jsonb default '{}'::jsonb,ok boolean,constraint nome_ok check(length(name)>1));
create table notes(id bigserial primary key,person uuid not null references people(id) on delete cascade,"Texto livre" text,unique(person,"Texto livre"));
create index notes_i on notes(person) where "Texto livre" is not null;
create table app_settings(key text primary key,value jsonb);
create function no_change() returns trigger language plpgsql as $$begin raise exception 'imutavel';end$$;
create trigger notes_guard before update or delete on notes for each row execute function no_change();`;
const rowsOf=async(c,t)=>(await c.query(`select to_jsonb(t)::text as r from "${t}" t order by 1`)).rows.map(x=>x.r),as=c=>({query:async(q,p)=>(await c.query(q,p)).rows});
(async()=>{const open=[];try{let n=0;const ok=m=>{n++;console.log('PASS db-restore: '+m)};
 const a=await pg.create('origem');open.push(a);await a.query(DDL);
 await a.query(`insert into people(name,score,born,at,info,ok) select 'SYN ção '||g,g+0.1234,'1980-02-29','2026-10-25 01:30:00.123456+00',jsonb_build_object('l',jsonb_build_array(1,null,'"aspas"')),g%2=0 from generate_series(1,450) g`);
 await a.query(`insert into notes(person,"Texto livre") select id,'nota' from people`);await a.query("select nextval('notes_id_seq')");await a.query(`insert into app_settings values('a','{"v":"ç"}'),('onlinefile:x','{"data":"SEGREDO"}')`);
 const env={GS_BACKUP_ENCRYPTION_KEY:randomBytes(32).toString('base64')},data=await B.dump(as(a)),p=B.pack(env,data,new Date().toISOString()),back=B.unpack(env,p.parts);
 const b=await pg.create('destino');open.push(b);const r=await S.restore(b,back);assert.equal(r.tabelas,3);assert.equal(r.registos,901);
 for(const t of ['people','notes'])assert.deepEqual(await rowsOf(b,t),await rowsOf(a,t),t);assert.deepEqual((await rowsOf(b,'app_settings')).length,1);ok('dados iguais, com acentos, decimais e microssegundos; exames das consultas online ficam de fora');
 assert.deepEqual(await S.read(as(b)),await S.read(as(a)));ok('estrutura igual: tabelas, regras, índices, sequências, funções e gatilhos');
 await assert.rejects(b.query("update notes set \"Texto livre\"='x'"),/imutavel/);await assert.rejects(b.query("insert into notes(person) values(gen_random_uuid())"),/foreign key/);assert.equal((await b.query('insert into notes(person) select id from people limit 1 returning id')).rows[0].id,'453');ok('a base reposta trabalha: regras ligadas e numeração continua');
 await assert.rejects(S.restore(b,back),/não está vazia/);await assert.rejects(S.restore(b,{tables:{}}),/antiga/);ok('recusa base com dados e cópias antigas sem estrutura');
 const c=await pg.create('falha');open.push(c);await assert.rejects(S.restore(c,{...back,tables:{...back.tables,people:{rows:[{id:'x'}]}}}));assert.equal((await c.query("select count(*)::int n from information_schema.tables where table_schema='public'")).rows[0].n,0);ok('se falhar a meio, a base fica vazia como estava');
 const d=await pg.create('guiao');open.push(d);const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gscopia-')),f=path.join(dir,'c.gsbk');try{fs.writeFileSync(f,p.file);const out=execFileSync(process.execPath,[path.join(__dirname,'../scripts/restore-backup.cjs'),'--base',f],{env:{...process.env,...env,GS_RESTORE_URL:pg.url('guiao')}}).toString();assert.equal(JSON.parse(out).reposto.registos,901)}finally{fs.rmSync(dir,{recursive:true,force:true})}assert.deepEqual(await rowsOf(d,'people'),await rowsOf(a,'people'));ok('o comando do guião repõe a cópia a partir do ficheiro');
 console.log(JSON.stringify({passed:n}))}finally{for(const c of open)await c.end().catch(()=>{});pg.stop()}})().catch(e=>{console.error(e);process.exitCode=1});
