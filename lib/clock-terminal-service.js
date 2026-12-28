'use strict';
/* Entrada das marcações dos terminais de ponto (Hikvision, «HTTP listening»).
   - Cada terminal tem um código e uma chave própria; no programa só fica o resumo (SHA-256) da chave.
   - Lê só o número, a data e a hora. Fotografias que venham no pedido são ignoradas e nunca guardadas.
   - Desligado por omissão: responde 503 e o terminal guarda as marcações para enviar depois.
   - Responde 200 só depois de gravar (ou de deixar o caso em «Por resolver»). */
const {createHash,timingSafeEqual}=require('node:crypto');
const T=require('../clock-terminal-core-v4'),C=require('../attendance-core-v4'),St=require('./app-state-service')._service;
const SEEN_EVERY=10*6e4,TRIES=12,pause=n=>new Promise(r=>setTimeout(r,Math.random()*Math.min(200,15*n)));
const fail=(m,status)=>{throw Object.assign(Error(m),{status,terminal:true})};
const sha=x=>createHash('sha256').update(String(x)).digest('hex'),same=(a,b)=>{a=Buffer.from(a);b=Buffer.from(b);return a.length===b.length&&timingSafeEqual(a,b)};
/* O corpo vem em JSON ou em partes (multipart: uma parte JSON e, às vezes, uma fotografia). */
function readBody(type,buf){type=String(type||'');const json=t=>{try{return JSON.parse(t)}catch{return null}};
 const m=/^multipart\/form-data;.*boundary="?([^";]{1,200})"?/i.exec(type);if(!m)return json(buf.toString('utf8'));
 const sep=Buffer.from('--'+m[1]);let i=buf.indexOf(sep);while(i>=0){const next=buf.indexOf(sep,i+sep.length);if(next<0)return null;const part=buf.subarray(i+sep.length,next),h=part.indexOf('\r\n\r\n');if(h>=0&&!/content-type:\s*image/i.test(part.subarray(0,h).toString('latin1'))){const v=json(part.subarray(h+4).toString('utf8').trim());if(v&&typeof v==='object')return v}i=next}return null}
/* Chave: no endereço (?t=…&k=…) ou em «Authorization: Basic» (utilizador = código do terminal). */
function credentials(req){const b=/^Basic ([A-Za-z0-9+/=]{1,400})$/.exec(String(req.headers?.authorization||''));if(b){const [t,...k]=Buffer.from(b[1],'base64').toString('utf8').split(':');return{t,k:k.join(':')}}return{t:String(req.query?.t||''),k:String(req.query?.k||'')}}
const value=async(s,k,d)=>(await St.get(s,k))?.v??d;
async function patch(s,key,empty,fn){for(let i=0;i<TRIES;i++){if(i)await pause(i);const cur=await St.get(s,key),next=fn(JSON.parse(JSON.stringify(cur?.v??empty)));if(next===undefined)return;if(await St.put(s,key,next,Number(cur?.rev||0))!==null)return}fail('Ocupado. Tente de novo.',503)}
const append=rows=>list=>{const ids=new Set(list.map(x=>x.id)),add=rows.filter(x=>!ids.has(x.id));return add.length?[...list,...add]:undefined};
async function receive(s,req,buf,now=new Date()){const {t:tid,k}=credentials(req),config=await value(s,'clockTerminals',{}),v=T.conf({clockTerminals:config}),t=v.terminals.find(x=>x.id===tid);
 if(!same(sha(k),t?.keyHash||sha('sem terminal'))||!t||!k)fail('Sem autorização.',401);if(!v.enabled||!t.active)fail('Terminal desligado no programa.',503);
 const at=now.toISOString(),ev=T.parse(readBody(req.headers?.['content-type'],buf));
 const seen=(await value(s,'clockTerminalLog',{})).seen?.[t.id];if(!seen||now-Date.parse(seen)>=SEEN_EVERY)await patch(s,'clockTerminalLog',{},l=>({...l,seen:{...l.seen,[t.id]:at}}));
 if(ev.kind==='ping'||ev.kind==='ignore')return{ok:true,result:ev.kind};
 const id='term-'+sha([t.id,ev.serial,ev.at,ev.number].join('|')).slice(0,32);
 const issue=async(reason,user)=>{await patch(s,'clockTerminalLog',{},l=>{const list=l.issues||[];return list.some(x=>x.id===id)?undefined:{...l,issues:[{id,at:ev.at,receivedAt:at,terminal:t.id,clinic:t.clinic,number:ev.number,user:user||null,reason},...list].slice(0,T.MAX_ISSUES)}});return{ok:true,result:'issue',reason}};
 if(ev.kind==='unknown')return issue('Tipo de marcação por confirmar (código '+ev.code+')',T.personOf({clockTerminals:config,users:await value(s,'users',[])},ev.number)?.id);
 for(let i=0;i<TRIES;i++){if(i)await pause(i);
  const entries=await St.get(s,'timeEntries'),state={clockTerminals:config,clinics:await value(s,'clinics',[]),users:await value(s,'users',[]),employees:{},timeEntries:entries?.v||[],timeOccurrences:await value(s,'timeOccurrences',[]),leave:await value(s,'leave',[]),monthlyRosters:await value(s,'monthlyRosters',{}),audit:[]};
  const uid=Object.entries(v.numbers).find(([,n])=>n===ev.number)?.[0];if(uid){const e=await value(s,'employees/'+uid,null);if(e)state.employees[uid]=e}
  /* reenvio do mesmo aviso: as ocorrências e a auditoria podem ter ficado por gravar */
  const prior=state.timeEntries.find(x=>x.id===id),base=prior?{...state,timeEntries:state.timeEntries.filter(x=>String(x.at)<String(prior.at))}:state,r=T.punch(base,t,ev,{id,receivedAt:prior?.recordedAt||at});
  if(!r.ok)return prior?{ok:true,result:'repeat'}:issue(r.reason,r.user);if(r.ignored||prior&&prior.type!==r.entry.type)return{ok:true,result:prior?'repeat':'ignored'};
  if(!prior&&await St.put(s,'timeEntries',[...(entries?.v||[]),r.entry],Number(entries?.rev||0))===null)continue;
  const known=new Set(state.timeOccurrences.map(x=>x.id)),extra=r.state.timeOccurrences.filter(x=>!known.has(x.id));
  if(extra.length)await patch(s,'timeOccurrences',[],append(extra));
  await patch(s,'audit',[],list=>list.some(x=>x.id===r.state.audit[0].id)?undefined:[{...r.state.audit[0],action:'terminal',terminal:t.id},...list]);
  return{ok:true,result:prior?'repeat':'saved',type:r.entry.type}}
 fail('Ocupado. Tente de novo.',503)}
module.exports={receive,readBody,sha};
