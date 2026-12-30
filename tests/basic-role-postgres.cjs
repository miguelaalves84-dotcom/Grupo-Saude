'use strict';
/* Perfil Básico numa base de dados a sério: antes da mudança a conta é recusada; depois é criada, e as contas que já existem ficam iguais. */
if(process.env.CI!=='true'||process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='gs_v4_synthetic')throw Error('Disposable synthetic CI database only.');
const assert=require('node:assert/strict'),fs=require('fs'),{Pool}=require('pg'),{randomUUID}=require('node:crypto'),P=require('../lib/access-provision');
const file=n=>fs.readFileSync(require('path').join(__dirname,'../db/migrations',n),'utf8');
(async()=>{const pool=new Pool({host:'127.0.0.1',database:'gs_v4_synthetic',user:'gs_synthetic',password:process.env.PGPASSWORD,connectionTimeoutMillis:5000}),c=await pool.connect();
 try{await c.query('begin');const s={query:async(q,p=[])=>(await c.query(q,p)).rows};
  const ceo={id:randomUUID(),role:'CEO',active:true,permissions:{hrManage:true}},id=randomUUID(),rec={name:'SYN Limpeza',email:'syn.limpeza@exemplo-sintetico.pt',role:'BASICO',clinics:['basico-a'],active:true};
  await s.query("insert into clinics(id,name,active) values('basico-a','SYN Básico',true)");await s.query("insert into users(id,name,email,role,active) values($1,'SYN CEO','syn.ceo.basico@exemplo-sintetico.pt','CEO',true)",[ceo.id]);
  await c.query(file('partner-role-001.sql'));const before=await s.query('select id,email,name,role,active from users order by id');
  await c.query('savepoint antes');await assert.rejects(()=>P.provision(s,ceo,id,rec),e=>e.code==='23514');await c.query('rollback to savepoint antes');
  await c.query(file('basic-role-001.sql'));await c.query(file('basic-role-001.sql'));
  assert.deepEqual(await s.query('select id,email,name,role,active from users order by id'),before);
  assert.equal((await P.provision(s,ceo,id,rec)).status,'created');
  const u=(await s.query('select role,active from users where id=$1',[id]))[0];assert.deepEqual(u,{role:'Básico',active:true});
  assert.deepEqual((await s.query('select clinic_id from user_clinics where user_id=$1',[id])).map(x=>x.clinic_id),['basico-a']);
  await c.query('savepoint outra');await assert.rejects(()=>s.query("insert into users(name,email,role) values('X','x.y@exemplo-sintetico.pt','Outra')"),e=>e.code==='23514');await c.query('rollback to savepoint outra');
  console.log('basic-role-postgres: OK')}finally{await c.query('rollback').catch(()=>{});c.release();await pool.end()}})().catch(e=>{console.error(e);process.exit(1)});
