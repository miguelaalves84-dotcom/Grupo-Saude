'use strict';
/* Cópia de segurança antes de apagar: cada documento que o programa apaga (arquivo automático, apagados à mão,
   limpezas RGPD) é primeiro enviado, um email por documento, para a caixa de backup (gruposaude.backup), a partir
   da própria caixa. Só depois de o Gmail aceitar o envio é que o documento é apagado; se falhar, não se apaga.
   Ligar: GS_BACKUP_MAIL_ENABLED=true, GS_BACKUP_MAIL_USER, GS_BACKUP_MAIL_APP_PASSWORD (palavra-passe de aplicação). */
const {createHash}=require('node:crypto');
function config(env){const user=String(env?.GS_BACKUP_MAIL_USER||'').trim().toLowerCase(),pass=String(env?.GS_BACKUP_MAIL_APP_PASSWORD||'').replace(/\s+/g,'');return{user,pass,enabled:env?.GS_BACKUP_MAIL_ENABLED==='true',ready:/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(user)&&pass.length>=16}}
const active=env=>{const c=config(env);return c.enabled};
const fail=m=>Object.assign(Error(m),{status:409,backup:true});
const MAX=20*1024*1024;
const dateTxt=d=>{const x=new Date(d||Date.now());return Number.isFinite(x.getTime())?x.toISOString().replace('T',' ').slice(0,16)+' UTC':''};
const clean=v=>String(v??'').replace(/[\r\n]+/g,' ').slice(0,200);
/* Ficheiros dentro de dados («data:…;base64,…»): devolve [{path,name,mime,bytes,hash}] */
function filesIn(value){const out=[],seen=new Set();const walk=(v,path,owner)=>{if(typeof v==='string'){const m=/^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(v);if(m&&m[2].length>64){const bytes=Buffer.from(m[2],'base64'),hash=createHash('sha256').update(bytes).digest('hex');if(!seen.has(hash)){seen.add(hash);out.push({path,mime:m[1],bytes,hash,name:String(owner?.name||owner?.filename||owner?.fileName||owner?.title||path.split('.').pop()||'documento').slice(0,120)})}}return}
 if(Array.isArray(v))v.forEach((x,i)=>walk(x,path+'['+i+']',v));else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))walk(x,path?path+'.'+k:k,v)};walk(value,'',null);return out}
/* Ficheiros que existiam no valor antigo e deixam de existir no novo */
function removedFiles(oldValue,newValue){if(oldValue==null)return[];const oldText=JSON.stringify(oldValue);if(!oldText.includes(';base64,'))return[];const keep=new Set(filesIn(newValue).map(f=>f.hash));return filesIn(oldValue).filter(f=>!keep.has(f.hash))}
async function smtpSend(c,msg){const nodemailer=require('nodemailer');const t=nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:c.user,pass:c.pass}});const r=await t.sendMail({from:{name:'Grupo Saúde — Backup',address:c.user},to:c.user,...msg});return{id:r.messageId||''}}
/* Envia 1 email com 1 documento. meta: {kind, person, who, why, source, at}. Lança se não for possível (o chamador não apaga). */
async function backupFile(env,{bytes,filename,mime='application/octet-stream',meta={}},deps={}){const c=config(env);if(!c.enabled)return{skipped:true};if(!c.ready)throw fail('Cópia de segurança não configurada (falta a palavra-passe da caixa de backup): o documento não foi apagado.');
 const buf=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes||[]);if(!buf.length)return{skipped:true,empty:true};if(buf.length>MAX)throw fail('Documento demasiado grande para a cópia por email (máx. 20 MB): não foi apagado.');
 const hash=createHash('sha256').update(buf).digest('hex'),name=clean(filename)||'documento',at=meta.at||new Date().toISOString();
 const subject=`[Backup] ${clean(meta.kind)||'Documento'}${meta.person?' · '+clean(meta.person):''} · ${at.slice(0,10)} · ${name}`;
 const text=`Cópia de segurança de um documento apagado pelo programa Grupo Saúde.\n\nDocumento: ${name}\nTipo: ${clean(meta.kind)||'—'}\nColaborador/pessoa: ${clean(meta.person)||'—'}\nApagado por: ${clean(meta.who)||'—'}\nQuando: ${dateTxt(at)}\nMotivo: ${clean(meta.why)||'—'}\nOrigem: ${clean(meta.source)||'—'}\nSHA-256 (verificação): ${hash}\n\nGuardar de acordo com o plano de conservação. Não responder.`;
 try{const r=await (deps.smtp||smtpSend)(c,{subject,text,attachments:[{filename:name,content:buf,contentType:mime}]});return{sent:true,hash,id:r.id}}catch(e){throw fail('A cópia de segurança não foi enviada (Gmail recusou ou sem ligação): o documento não foi apagado. Tente de novo mais tarde.')}}
module.exports={config,active,backupFile,filesIn,removedFiles,smtpSend};
