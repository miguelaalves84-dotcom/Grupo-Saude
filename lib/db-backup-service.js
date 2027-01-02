'use strict';
/* Cópia de segurança diária da base de dados (todas as tabelas do esquema public).
   Às 3h (Lisboa) o agendamento chama «db-backup-run»: lê todas as tabelas, comprime (gzip), cifra (AES-256-GCM,
   chave GS_BACKUP_ENCRYPTION_KEY, 32 bytes em base64) e envia para a caixa de backup (gruposaude.backup) a partir dela
   própria, em partes de até 18 MB. Depois apaga da caixa as cópias diárias com mais de 30 dias (vão para o Lixo).
   Formato do ficheiro: "GSBK1" + iv(12) + tag(16) + dados cifrados; dentro: gzip de JSON {version,createdAt,tables:{nome:{columns,rows}}}.
   Dentro vai também a estrutura da base (lib/db-structure.js), para se poder levantar uma base nova.
   Repor: scripts/restore-backup.cjs (instruções em docs/REPOR-COPIA.md). */
const {createCipheriv,createDecipheriv,randomBytes,createHash}=require('node:crypto'),zlib=require('node:zlib');
const MAGIC=Buffer.from('GSBK1'),PART=18*1024*1024,KEEP_DAYS=30,TAG='[Backup diário]';
function key(env){const raw=String(env?.GS_BACKUP_ENCRYPTION_KEY||'').trim();const k=raw?Buffer.from(raw,'base64'):Buffer.alloc(0);return k.length===32?k:null}
const ready=env=>!!key(env)&&require('./backup-mail-service').config(env).ready;
function encrypt(k,plain){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',k,iv),body=Buffer.concat([c.update(plain),c.final()]);return Buffer.concat([MAGIC,iv,c.getAuthTag(),body])}
function decrypt(k,buf){if(!buf.subarray(0,5).equals(MAGIC))throw Error('Ficheiro de cópia inválido.');const iv=buf.subarray(5,17),tag=buf.subarray(17,33),d=createDecipheriv('aes-256-gcm',k,iv);d.setAuthTag(tag);return Buffer.concat([d.update(buf.subarray(33)),d.final()])}
async function dump(db){const tabs=await db.query("select table_name from information_schema.tables where table_schema=current_schema() and table_type='BASE TABLE' order by table_name");const out={};let rows=0;
 for(const {table_name:t} of tabs){const cols=await db.query("select column_name from information_schema.columns where table_schema=current_schema() and table_name=$1 order by ordinal_position",[t]);/* os exames das consultas online ficam de fora: são apagados ao fim de 7 dias e não podem sobreviver nas cópias *//* to_jsonb: datas e números tal como estão na base, sem arredondar */const r=(await db.query(`select to_jsonb(t) as r from "${String(t).replace(/"/g,'""')}" t`+(t==='app_settings'?" where key not like 'onlinefile:%'":''))).map(x=>x.r);out[t]={columns:cols.map(c=>c.column_name),rows:r};rows+=r.length}
 /* a estrutura nunca impede a cópia dos dados; se falhar, o email e o resultado dizem-no */
 let structure=null,structureError='';try{structure=await require('./db-structure').read(db)}catch(e){structureError=String(e?.message||e).slice(0,200)}
 return{tables:out,structure,structureError,count:Object.keys(out).length,rows}}
function pack(env,data,at){const k=key(env);const json=Buffer.from(JSON.stringify({version:1,createdAt:at,structure:data.structure||null,tables:data.tables}));const file=encrypt(k,zlib.gzipSync(json,{level:9}));const parts=[];for(let i=0;i<file.length;i+=PART)parts.push(file.subarray(i,i+PART));return{file,parts,plainBytes:json.length,hash:createHash('sha256').update(file).digest('hex')}}
function unpack(env,parts){const k=key(env);if(!k)throw Error('Falta GS_BACKUP_ENCRYPTION_KEY.');return JSON.parse(zlib.gunzipSync(decrypt(k,Buffer.concat(parts))).toString('utf8'))}
const lisbonDay=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
async function prune(c,now,deps={}){if(deps.prune)return deps.prune(now);const {ImapFlow}=require('imapflow');const cl=new ImapFlow({host:'imap.gmail.com',port:993,secure:true,auth:{user:c.user,pass:c.pass},logger:false});await cl.connect();let moved=0;
 try{const lock=await cl.getMailboxLock('INBOX');try{const before=new Date(now.getTime()-KEEP_DAYS*864e5);const uids=await cl.search({subject:TAG,before},{uid:true});if(uids&&uids.length){const r=await cl.messageMove(uids,'[Gmail]/Trash',{uid:true}).catch(()=>cl.messageMove(uids,'\\Trash',{uid:true}));moved=uids.length}}finally{lock.release()}}finally{await cl.logout().catch(()=>{})}return moved}
async function run(s,env,deps={}){const Backup=require('./backup-mail-service'),c=Backup.config(env);if(!key(env))return{status:'Não configurado',hint:'Falta a chave de cifra da cópia (GS_BACKUP_ENCRYPTION_KEY).'};if(!c.ready)return{status:'Não configurado',hint:'A caixa de backup não está ligada.'};
 const now=deps.now?deps.now():new Date(),at=now.toISOString(),day=lisbonDay(now),db=s.db||s;
 const mark=await db.query("select value from app_settings where key='dbbackup:last'").catch(()=>[]);const last=mark?.[0]?.value;const lastDay=typeof last==='string'?(()=>{try{return JSON.parse(last).day}catch{return last}})():last?.day;
 if(lastDay===day&&!deps.force)return{status:'Já feito hoje',day};
 const data=await dump(db),p=pack(env,data,at),send=deps.smtp||Backup.smtpSend;
 for(let i=0;i<p.parts.length;i++){const n=p.parts.length>1?` · parte ${i+1}/${p.parts.length}`:'';
  await send(c,{subject:`${TAG} ${day}${n} · base de dados Grupo Saúde`,text:`Cópia de segurança diária (cifrada) da base de dados do programa Grupo Saúde.\n\nDia: ${day}\nTabelas: ${data.count} · registos: ${data.rows}\nEstrutura da base: ${data.structure?'incluída':'NÃO incluída ('+data.structureError+')'}\nTamanho: ${(p.file.length/1048576).toFixed(2)} MB${n?'\nParte '+(i+1)+' de '+p.parts.length+' — são precisas todas as partes para repor.':''}\nSHA-256 do ficheiro completo: ${p.hash}\n\nO ficheiro está cifrado: só o programa (com a chave guardada no servidor) o consegue abrir.\nAs cópias com mais de ${KEEP_DAYS} dias são apagadas automaticamente. Não responder.`,attachments:[{filename:`gruposaude-${day}${p.parts.length>1?'.part'+(i+1):''}.gsbk`,content:p.parts[i],contentType:'application/octet-stream'}]})}
 await db.query("insert into app_settings(key,value) values('dbbackup:last',$1::jsonb) on conflict (key) do update set value=excluded.value",[JSON.stringify({day,at,tables:data.count,rows:data.rows,bytes:p.file.length,parts:p.parts.length,structure:!!data.structure,hash:p.hash})]).catch(()=>{});
 let apagadas=0,aviso;try{apagadas=await prune(c,now,deps)}catch(e){aviso='Não foi possível apagar as cópias antigas: '+String(e.message||e).slice(0,120)}
 return{status:'OK',day,tabelas:data.count,registos:data.rows,estrutura:data.structure?'incluída':'Erro: '+data.structureError,mb:+(p.file.length/1048576).toFixed(2),partes:p.parts.length,antigas_apagadas:apagadas,...(aviso?{aviso}:{})}}
module.exports={run,dump,pack,unpack,encrypt,decrypt,key,ready,lisbonDay,KEEP_DAYS,TAG};
