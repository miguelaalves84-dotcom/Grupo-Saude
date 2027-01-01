'use strict';
/* Emails marcados para uma hora certa (app_settings «mail:scheduled»): saem só do noreply, no agendamento de 15 em 15 minutos.
   Cada linha: {id, at, userId, name?, subject, text} ou {id, at, userId, kind:'access'} (o mesmo texto do botão «Enviar email de acesso»).
   Para empresas de fora: {id, at, to, replyTo, subject, text} — um só destino e endereço de resposta obrigatório.
   Para a equipa, o destino é sempre o email da conta ativa nesse momento. A linha é marcada antes do envio: nunca sai duas vezes; se falhar, não repete sozinha. */
const KEY='mail:scheduled',MAX=10;
const parse=v=>typeof v==='string'?JSON.parse(v):v;
async function read(s){const r=(await s.query('select value from app_settings where key=$1',[KEY]))[0];return r?parse(r.value):null}
async function mark(s,id,from,patch){for(let i=0;i<5;i++){const cur=await read(s),x=cur?.items?.find(x=>x.id===id);if(!x||x.status!==from)return false;const next={...cur,items:cur.items.map(y=>y===x?{...y,...patch}:y)};
  if((await s.query('update app_settings set value=$2::jsonb,updated_at=now() where key=$1 and value=$3::jsonb returning key',[KEY,JSON.stringify(next),JSON.stringify(cur)])).length)return true}return false}
const ONE=/^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i;
async function message(s,x,env){if(x.to){if(!ONE.test(x.to)||!ONE.test(String(x.replyTo||'')))throw Error('Indique um só destino e o endereço de resposta.');if(!x.subject||!x.text)throw Error('Email sem assunto ou texto.');return{to:x.to,replyTo:x.replyTo,subject:x.subject,text:x.text}}
const u=(await s.query('select id,name,lower(email) email,role,active from users where id=$1',[String(x.userId)]))[0];
 if(!u?.active||!u.email)throw Error('Pessoa sem conta ativa ou sem email.');
 if(x.kind==='access'){const clinics=(await s.query('select c.name from user_clinics uc join clinics c on c.id=uc.clinic_id where uc.user_id=$1 order by c.name',[u.id])).map(r=>r.name).filter(Boolean);return{to:u.email,...require('./access-email').compose({name:u.name,email:u.email,role:u.role,clinics,origin:env.GS_PUBLIC_ORIGIN})}}
 if(!x.subject||!x.text)throw Error('Email sem assunto ou texto.');
 return{to:u.email,subject:x.subject,text:x.text.replaceAll('[nome]',x.name||String(u.name||'').trim().split(/\s+/)[0])}}
async function run(s,env,now=new Date(),deps={}){const N=require('./noreply-mail');if(!N.config(env).ready)return{status:'Não configurado',sent:0,failed:0};
 const due=((await read(s))?.items||[]).filter(x=>!x.status&&Date.parse(x.at)<=now.getTime()).slice(0,MAX),out={status:'OK',sent:0,failed:0};if(!due.length)return out;const clinics=await N.clinicsOf(s);
 for(const x of due){if(!await mark(s,x.id,undefined,{status:'A enviar'}))continue;let error='';
  try{await N.send(env,await message(s,x,env),{clinics,deps})}catch(e){error=String(e?.message||e).replace(/\S+@\S+/g,'[email]').slice(0,160)}
  await mark(s,x.id,'A enviar',error?{status:'Falhou',error}:{status:'Enviado',sentAt:new Date().toISOString()});out[error?'failed':'sent']++;
  await s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values(null,'Emails',$1,$4,$2,$3::jsonb)",[error?'EMAIL_AGENDADO_FALHOU':x.kind==='access'?'EMAIL_ACESSO_ENVIADO':'EMAIL_AGENDADO_ENVIADO',String(x.to?x.id:x.userId),JSON.stringify({id:x.id}),x.to?'email':'user']).catch(()=>{})}
 return out}
module.exports={run,KEY};
