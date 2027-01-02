'use strict';
/* Registo de erros e avisos: SQL real em Postgres local (CI). */
const assert=require('node:assert'),{Client}=require('pg'),L=require('../lib/error-log'),B=require('../lib/db-backup-service'),{randomBytes}=require('node:crypto');
(async()=>{const c=new Client({host:process.env.PGHOST||'127.0.0.1',user:process.env.PGUSER||'gs_synthetic',password:process.env.PGPASSWORD,database:process.env.PGDATABASE||'gs_v4_synthetic'});await c.connect();const db={query:async(q,p)=>(await c.query(q,p)).rows};const ok=[];const ck=(n,v)=>{ok.push(n);assert.ok(v,n)};await c.query('drop schema if exists errlog_t cascade');await c.query('create schema errlog_t');await c.query('set search_path to errlog_t');
 await db.query("create table if not exists users(id serial primary key,email text,role text,active boolean default true)");await db.query("create table if not exists app_settings(key text primary key,value jsonb not null default '{}'::jsonb,updated_at timestamptz not null default now())");
 await db.query("insert into users(email,role) values('ceo@exemplo.pt','CEO'),('adm@exemplo.pt','Administração')");
 for(let i=0;i<55;i++)await L.record(Object.assign(Error('falha '+i+' de ana@exemplo.pt nif 123456789'),{}),'rota-'+i,{},{db});
 await L.record(Object.assign(Error('sem acesso'),{authStatus:403}),'x',{},{db});
 const items=(await db.query("select value from app_settings where key='errlog'"))[0].value.items;
 ck('guarda só os 50 mais recentes, o mais novo primeiro',items.length===50&&items[0].where==='rota-54'&&items[49].where==='rota-5');
 ck('não guarda emails nem números longos',!JSON.stringify(items).includes('ana@')&&!JSON.stringify(items).includes('123456789'));
 ck('ignora recusas de acesso',!items.some(x=>x.where==='x'));
 const sent=[];const deps={db,send:async(to,s,t)=>sent.push({to,s,t})};
 let r=await L.alertRun({GS_ALERT_EMAILS:'dono@exemplo.pt, ceo@exemplo.pt'},deps);ck('avisa os dois (sem repetir)',r.status==='Avisado'&&sent.length===1&&sent[0].to.length===2&&sent[0].to.includes('dono@exemplo.pt')&&sent[0].to.includes('ceo@exemplo.pt'));
 r=await L.alertRun({GS_ALERT_EMAILS:'dono@exemplo.pt'},deps);ck('não volta a avisar os mesmos erros',r.novos===0&&sent.length===1);
 await new Promise(x=>setTimeout(x,5));await L.record(Error('nova'),'rota-nova',{},{db});r=await L.alertRun({},deps);ck('avisa quando há erro novo',r.novos===1&&sent.length===2&&/1 erro/.test(sent[1].s));
 ck('saúde: base responde',(await L.health({},{db})).ok===true);
 // erros do navegador com SQL real: guardados à parte, agrupados por semana e incluídos no aviso
 for(let i=0;i<3;i++)await L.recordClient({msg:'x is undefined (ana@exemplo.pt)',src:'https://gruposaude.online/app.js?v=2',line:7,view:'agenda'},{role:'Técnico/a'},{},{db});
 await L.recordClient({msg:'ResizeObserver loop limit exceeded'},{role:'CEO'},{},{db});
 const lst=await L.list({},{db});ck('navegador: 3 guardados, ruído ignorado, sem email',lst.client.length===3&&!JSON.stringify(lst.client).includes('ana@'));
 ck('agrupa o mesmo erro na mesma semana',lst.weeks.some(g=>g.kind==='navegador'&&g.count===3&&g.where==='agenda · app.js:7'));
 await new Promise(x=>setTimeout(x,5));await L.recordClient({msg:'falha nova no ecrã',view:'hr'},{role:'CEO'},{},{db});r=await L.alertRun({},deps);ck('aviso inclui erros do navegador',r.novos>=1&&/navegador/.test(sent.at(-1).t||sent.at(-1).text||JSON.stringify(sent.at(-1))));
 // cópia diária com SQL real
 const env={GS_BACKUP_ENCRYPTION_KEY:randomBytes(32).toString('base64'),GS_BACKUP_MAIL_ENABLED:'true',GS_BACKUP_MAIL_USER:'b@exemplo.pt',GS_BACKUP_MAIL_APP_PASSWORD:'abcdefghijklmnop'};const mails=[];
 r=await B.run(db,env,{smtp:async(cfg,m)=>{mails.push(m);return{}},prune:async()=>0});ck('cópia diária lê as tabelas reais',r.status==='OK'&&r.tabelas>=2);
 const back=B.unpack(env,[mails[0].attachments[0].content]);ck('cópia contém os utilizadores',back.tables.users.rows.some(u=>u.email==='ceo@exemplo.pt'));
 r=await B.run(db,env,{smtp:async()=>{throw Error('x')},prune:async()=>0});ck('marca o dia (não repete)',r.status==='Já feito hoje');
 await c.query('set search_path to public');await c.query('drop schema errlog_t cascade');await c.end();console.log(JSON.stringify({passed:ok.length,scope:'Registo de erros, avisos e cópia diária (Postgres)'}))})().catch(e=>{console.error(e);process.exit(1)});
