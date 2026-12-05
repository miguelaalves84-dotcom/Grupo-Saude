'use strict';
/* Registo de erros do servidor + verificação de saúde.
   record(): guarda os últimos 50 erros inesperados (sem dados pessoais: só onde, quando e o tipo de erro) em
   app_settings «errlog». health(): confirma que a base de dados responde. alertRun(): chamado de 5 em 5 minutos pelo
   agendamento; se houver erros novos ou a base não responder, envia um email (uma vez por cada lote) aos endereços de
   GS_ALERT_EMAILS e ao(s) CEO ativos. */
const KEY='errlog',MAX=50,MARK='errlog:alerted';
function dbUrl(env){return env?.GS_FINANCE_DATABASE_URL||env?.GS_IDENTITY_DATABASE_URL||env?.DATABASE_URL||''}
function sqlFor(env,deps={}){if(deps.db)return deps.db;const u=dbUrl(env);if(!u)return null;const {neon}=require('@neondatabase/serverless'),sql=neon(u);return{query:(q,p)=>sql.query(q,p)}}
const clean=v=>String(v??'').replace(/[\r\n\t]+/g,' ').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'[email]').replace(/\b\d{9,}\b/g,'[n.º]').slice(0,180);
async function record(e,where,env=process.env,deps={}){try{if(e&&(e.authStatus||e.financeDomain||e.extDomain||e.status&&e.status<500))return;const db=sqlFor(env,deps);if(!db)return;
 const item={at:new Date().toISOString(),where:clean(where),type:clean(e?.name||'Error'),msg:clean(e?.message||e)};
 await db.query("insert into app_settings(key,value,updated_at) values($1,jsonb_build_object('items',jsonb_build_array($2::jsonb)),now()) on conflict (key) do update set value=jsonb_build_object('items',(select coalesce(jsonb_agg(x order by n),'[]'::jsonb) from (select x,n from jsonb_array_elements(jsonb_build_array($2::jsonb)||coalesce(app_settings.value->'items','[]'::jsonb)) with ordinality t(x,n) order by n limit $3) s)),updated_at=now()",[KEY,JSON.stringify(item),MAX])}catch{}}
async function health(env=process.env,deps={}){const t=Date.now();try{const db=sqlFor(env,deps);if(!db)return{ok:false,db:false};await db.query('select 1');return{ok:true,db:true,ms:Date.now()-t}}catch{return{ok:false,db:false,ms:Date.now()-t}}}
async function recipients(db,env){const set=new Set(String(env?.GS_ALERT_EMAILS||'').split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(x=>/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(x)));
 try{for(const r of await db.query("select email from users where role='CEO' and active=true"))if(r.email)set.add(String(r.email).toLowerCase())}catch{}return[...set]}
async function send(env,to,subject,text,deps={}){if(deps.send)return deps.send(to,subject,text);const c=require('./backup-mail-service').config(env);if(!c.ready)throw Error('Sem caixa de envio.');const nodemailer=require('nodemailer');const t=nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:c.user,pass:c.pass}});await t.sendMail({from:{name:'Grupo Saúde — Avisos',address:c.user},to,subject,text})}
async function alertRun(env=process.env,deps={}){const h=await health(env,deps),db=sqlFor(env,deps);const when=new Date().toLocaleString('pt-PT',{timeZone:'Europe/Lisbon'});
 if(!h.ok){/* Sem base de dados: o próprio agendamento marca a falha (resposta 503) e avisa por email. */return{status:'Base de dados sem resposta',ok:false}}
 const rows=await db.query('select key,value from app_settings where key=any($1)',[[KEY,MARK]]);const log=rows.find(r=>r.key===KEY)?.value?.items||[],last=rows.find(r=>r.key===MARK)?.value?.at||'';
 const fresh=log.filter(x=>x.at>last);if(!fresh.length)return{status:'OK',ok:true,novos:0};
 const to=await recipients(db,env);if(!to.length)return{status:'OK',ok:true,novos:fresh.length,aviso:'Sem destinatários'};
 const lines=fresh.slice(0,15).map(x=>`• ${new Date(x.at).toLocaleString('pt-PT',{timeZone:'Europe/Lisbon'})} — ${x.where}: ${x.type} ${x.msg}`).join('\n');
 await send(env,to,`[Grupo Saúde] ${fresh.length} erro(s) no servidor`,`O programa Grupo Saúde registou ${fresh.length} erro(s) inesperado(s) no servidor desde o último aviso (${when}).\n\n${lines}${fresh.length>15?'\n…':''}\n\nSe os colaboradores não se queixarem, pode ser pontual. Se o aviso se repetir, peça para verificar.\nEste aviso só é enviado quando há erros novos.`,deps);
 await db.query("insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict (key) do update set value=excluded.value,updated_at=now()",[MARK,JSON.stringify({at:fresh[0].at})]);
 return{status:'Avisado',ok:true,novos:fresh.length,destinatarios:to.length}}
module.exports={record,health,alertRun,recipients,clean,KEY,MARK};
