'use strict';
/* Exames enviados pelos utentes para as consultas online.
   - Cada exame fica numa chave própria (app_settings «onlinefile:<id>»), cifrado com AES-256-GCM. A chave é derivada de
     GS_ONLINE_FILES_KEY ou, se não existir, de GS_BACKUP_ENCRYPTION_KEY. Sem chave não se aceitam exames.
   - Não entram na cópia de segurança diária (lib/db-backup-service.js) nem na caixa de backup: apagar é mesmo apagar.
   - Só o médico da consulta os abre; cada abertura fica registada.
   - purge(): corre uma vez por dia e apaga os que passaram do prazo (regras em online-care-core-v4.js). */
const {randomBytes,createCipheriv,createDecipheriv,hkdfSync,randomUUID}=require('node:crypto');
const C=require('../online-care-core-v4'),{mimeOf}=require('./chat-files-service');
const PREFIX='onlinefile:',MAX=3*1024*1024;
const fail=(m,status=400)=>{throw Object.assign(Error(m),{extDomain:true,siteDomain:true,status})};
const parse=x=>typeof x==='string'?JSON.parse(x):x;
function key(env){const raw=Buffer.from(String(env.GS_ONLINE_FILES_KEY||env.GS_BACKUP_ENCRYPTION_KEY||'').trim(),'base64');if(raw.length!==32)fail('O envio de exames ainda não está disponível. Fale com a clínica.',503);return Buffer.from(hkdfSync('sha256',raw,'','gs-online-exams-v1',32))}
function seal(env,id,bytes){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(env),iv);c.setAAD(Buffer.from(id));const body=Buffer.concat([c.update(bytes),c.final()]);return{iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:body.toString('base64')}}
function unseal(env,id,v){const d=createDecipheriv('aes-256-gcm',key(env),Buffer.from(v.iv,'base64'));d.setAAD(Buffer.from(id));d.setAuthTag(Buffer.from(v.tag,'base64'));return Buffer.concat([d.update(Buffer.from(v.data,'base64')),d.final()])}
const P=()=>require('./site-public-service');
/* Utente: b = { code, consent, name, dataUrl } */
async function upload(s,b,env,now=new Date()){if(b.consent!==true)fail('É preciso autorizar o envio dos exames ao médico.');const at=now.toISOString();
 const m=/^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.dataUrl||''));if(!m)fail('Ficheiro inválido.');const bytes=Buffer.from(m[2],'base64');if(!bytes.length||bytes.length>MAX)fail('Cada ficheiro pode ter até 3 MB.',413);const mime=mimeOf(bytes);if(!mime||mime!==m[1])fail('Só PDF ou fotografia (JPEG ou PNG).',415);
 const check=state=>{const v=C.patientView(state,b.code,at);if(!v.ok)fail('Esta ligação já não é válida. Fale com a clínica.');if(!v.accepted)fail('Primeiro, leia e aceite a consulta online nesta página.');if(!v.paid)fail('Falta confirmar o pagamento. Depois já pode enviar os exames.');const c=C.byCode(state,b.code);if((c.files||[]).length>=C.MAX_FILES)fail('Já enviou o máximo de '+C.MAX_FILES+' ficheiros.');return c};
 const c0=check((await P().readState(s)).state),id=randomUUID(),k=PREFIX+id;
 await s.query("insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now())",[k,JSON.stringify({consultId:c0.id,mime,at,...seal(env,id,bytes)})]);
 try{return await P().mutate(s,['onlineConsults'],state=>{const c=check(state);c.files=[...(c.files||[]),{id,name:String(b.name||'exame').split(/[\\/]/).at(-1).replace(/[\u0000-\u001f"]/g,'').slice(0,120),mime,size:bytes.length,at}];c.consent=c.consent||{at,channel:'site'};c.updatedAt=at;return{ok:true,files:c.files.length}})}
 catch(e){await s.query('delete from app_settings where key=$1',[k]).catch(()=>{});throw e}}
/* Utente aceita a consulta à distância: b = { code, consent, priceCents } */
const accept=(s,b,now=new Date())=>P().mutate(s,['onlineConsults'],state=>{try{return{ok:true,accepted:C.accept(state,b.code,{consent:b.consent===true,priceCents:b.priceCents},now.toISOString()).care.at}}catch(e){if(e.onlineDomain)fail(e.message);throw e}});
const own=async(s,a)=>{const St=require('./app-state-service');return St.withRecord(s,a)};
async function consultOf(s,a,match){if(!a?.id||a.active===false)fail('Sessão inválida.',401);const c=((await P().readState(s)).state.onlineConsults||[]).find(match);if(!c)fail('Exame não encontrado.',404);return{c,me:await own(s,a)}}
async function get(s,a,id,env,now=new Date()){const {c,me}=await consultOf(s,a,x=>(x.files||[]).some(f=>f.id===String(id||'')));if(a.simulatedBy||!C.canOpenFiles(me,c,now.toISOString()))fail('Só o médico da consulta abre os exames, e só até ao prazo.',403);
 const f=c.files.find(x=>x.id===String(id)),r=(await s.query('select value from app_settings where key=$1',[PREFIX+f.id]))[0];if(!r)fail('Exame já apagado.',410);
 await s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values($1,'Consultas online','EXAM_OPEN','onlineConsult',$2,$3::jsonb)",[String(a.id),c.id,JSON.stringify({file:f.id})]);
 return{name:f.name,mime:f.mime,data:unseal(env,f.id,parse(r.value))}}
/* Apaga os ficheiros e só depois regista a data; fica na consulta quantos eram, sem os nomes. */
async function erase(s,ids,now){const at=now.toISOString();const {state}=await P().readState(s),files=(state.onlineConsults||[]).filter(c=>ids.includes(c.id)).flatMap(c=>c.files||[]);
 for(const f of files)await s.query('delete from app_settings where key=$1',[PREFIX+f.id]);
 await P().mutate(s,['onlineConsults'],st=>{for(const c of st.onlineConsults||[])if(ids.includes(c.id)&&!c.filesPurgedAt){c.filesErased=(c.files||[]).length;c.files=[];c.filesPurgedAt=at;c.updatedAt=at}});return files.length}
async function eraseNow(s,a,id,now=new Date()){const {c,me}=await consultOf(s,a,x=>x.id===String(id||''));if(a.readOnly||!C.isDoctor(me)||String(c.doctorId)!==String(a.id))fail('Só o médico da consulta apaga os exames.',403);if(c.status!=='Terminada')fail('Dê primeiro a consulta como terminada.');if(c.filesPurgedAt)fail('Os exames já foram apagados.');return{ok:true,erased:await erase(s,[c.id],now)}}
async function purge(s,now=new Date()){const at=now.toISOString(),{state}=await P().readState(s),all=state.onlineConsults||[],due=all.filter(c=>!c.filesPurgedAt&&(c.files||[]).length&&C.expired(c,at)).map(c=>c.id);
 const erased=due.length?await erase(s,due,now):0;
 /* ficheiros sem consulta (envio interrompido) há mais de 1 dia */
 const known=new Set(all.flatMap(c=>(c.files||[]).map(f=>PREFIX+f.id)));let orphans=0;for(const r of await s.query("select key,value->>'at' as at from app_settings where key like 'onlinefile:%'",[]))if(!known.has(r.key)&&now-Date.parse(r.at)>864e5){await s.query('delete from app_settings where key=$1',[r.key]);orphans++}
 return{consults:due.length,erased,orphans}}
/* Lembretes por email (de 15 em 15 minutos, com as outras tarefas de email). Marca antes de enviar, para nunca sair repetido;
   se o envio falhar, tira a marca e tenta de novo, no máximo 3 vezes. */
async function remind(s,env,now=new Date(),deps={}){const at=now.toISOString(),raw=(await require('./app-state-service')._service.get(s,'onlineConsults'))?.v||[];if(!raw.some(c=>C.remindDue(c,at)))return{status:'OK',sent:0};
 const N=require('./noreply-mail');if(!N.config(env).ready)return{status:'Não configurado',sent:0};const site=String(env.GS_SITE_PUBLIC_URL||'').replace(/\/$/,'')||'https://'+N.SITE,{state}=await P().readState(s);let sent=0,failed=0;
 for(const {id} of (state.onlineConsults||[]).filter(c=>C.remindDue(c,at))){
  const job=await P().mutate(s,['onlineConsults'],st=>{const c=(st.onlineConsults||[]).find(x=>x.id===id);if(!c||!C.remindDue(c,at))return null;c.reminder={startsAt:c.startsAt,tries:(c.reminder?.startsAt===c.startsAt?c.reminder.tries||0:0)+1,at};c.updatedAt=at;return{to:c.email,text:C.message(st,c,site,{remind:true})}});if(!job)continue;
  try{await N.send(env,{to:job.to,subject:'Lembrete da sua consulta online',text:job.text},{clinics:state.clinics||[],deps});sent++}
  catch(e){failed++;await P().mutate(s,['onlineConsults'],st=>{const c=(st.onlineConsults||[]).find(x=>x.id===id);if(c?.reminder)delete c.reminder.at})}}
 return{status:failed?'Erro':'OK',sent,failed}}
module.exports={PREFIX,MAX,upload,accept,get,eraseNow,purge,remind};
