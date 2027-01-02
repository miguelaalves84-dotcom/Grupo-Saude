'use strict';
/* Documentos da ficha do colaborador (contratos, certificados, identificação…) guardados no servidor, fora dos dados
   partilhados (que só guardam a referência «hrdoc-…»). Cada ficheiro: linha própria em app_settings «hrdoc:<id>», cifrada com
   GS_DOCUMENT_ENCRYPTION_KEYS (só no servidor), como os PDFs do Financeiro. Sem a chave de cifra nada é guardado.
   - Carregar: o próprio colaborador ou o CEO/Administração (como o resto dos documentos da ficha). PDF, PNG ou JPEG até 3 MB.
   - Consultar: o próprio colaborador ou quem gere RH (hrManage).
   - Ficha arquivada ou apagada: cada documento segue primeiro para a caixa de backup (1 email por documento) e só depois
     é apagado do programa; se a cópia falhar, nada é apagado. */
const A=require('./authorization-service'),Env=require('./private-storage-envelope.cjs');
const KEY='hrdoc:',MAX=3*1024*1024;
const fail=(m,status=400)=>{throw Object.assign(Error(m),{extDomain:true,status})};
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):x}catch{return null}};
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().trim();
function mimeOf(b){if(b.subarray(0,5).toString()==='%PDF-')return'application/pdf';if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return'image/jpeg';if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return'image/png';return''}
const manager=a=>['CEO','ADMINISTRACAO'].includes(norm(a?.role))&&A.has(a,'hrManage');
const ID=/^hrdoc-[A-Za-z0-9-]{8,80}$/,EMP=/^[A-Za-z0-9_.:-]{1,120}$/;
function session(a){if(!a?.id||a.active===false)fail('Sessão inválida.',401);if(a.readOnly)fail('Simulação apenas de leitura.',403)}
const NOKEY='Guardar documentos no servidor não está ligado (falta a chave de cifra).';
/* «data» é o formato antigo, sem cifra: só se lê */
async function bytesOf(env,key,f){if(!f.enc)return Buffer.from(String(f.data||''),'base64');if(!Env.ready(env))fail(NOKEY,503);return Env.unseal(env,key,f.enc)}
async function put(s,a,b,env=s.env||process.env,now=Date.now()){session(a);
 const id=String(b?.id||''),employeeId=String(b?.employeeId||'');if(!ID.test(id)||!EMP.test(employeeId))fail('Documento inválido.');
 if(String(a.id)!==employeeId&&!manager(a))fail('Carregar documentos de outra pessoa está reservado ao CEO e à Administração.',403);
 const m=/^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(b?.dataUrl||''));if(!m)fail('Ficheiro inválido.');
 const bytes=Buffer.from(m[2],'base64');if(!bytes.length||bytes.length>MAX)fail('Ficheiro até 3 MB.',413);const mime=mimeOf(bytes);if(!mime)fail('Só PDF, PNG ou JPEG.',415);
 if(!Env.ready(env))fail(NOKEY,503);
 if((await s.query('select 1 from app_settings where key=$1',[KEY+id])).length)fail('Documento repetido.',409);
 const value={employeeId,name:String(b.name||'documento').split(/[\\/]/).at(-1).slice(0,200),mime,size:bytes.length,enc:await Env.seal(env,KEY+id,bytes,mime),uploadedBy:String(a.id),at:new Date(now).toISOString()};
 await s.query("insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now())",[KEY+id,JSON.stringify(value)]);
 return{ok:true,id,mime,size:bytes.length}}
async function get(s,a,id,env=s.env||process.env){session(a);if(!ID.test(String(id||'')))fail('Documento inválido.');
 const f=parse((await s.query('select value from app_settings where key=$1',[KEY+id]))[0]?.value);if(!f)fail('Documento não encontrado.',404);
 const clinic=/^clinic:(.+)$/.exec(String(f.employeeId))?.[1];/* documentos da clínica: quem tem «Clínicas» e trabalha nela */
 if(clinic){if(!manager(a)&&!(A.has(a,'clinics')&&(a.clinics||[]).map(String).includes(clinic)))fail('Sem autorização para consultar este documento.',403)}
 else if(String(a.id)!==String(f.employeeId)&&!A.has(a,'hrManage'))fail('Sem autorização para consultar este documento.',403);
 return{name:f.name,mime:f.mime,data:await bytesOf(env,KEY+id,f)}}
/* Ficha arquivada/apagada: backup de cada documento e só depois apaga. Devolve {removed}. Lança (status 409) se a cópia falhar. */
async function purgeEmployee(s,a,employeeId,{why='Ficha arquivada',person='',env=process.env}={},deps={}){
 const Backup=require('./backup-mail-service');
 const rows=await s.query("select key,value from app_settings where key like 'hrdoc:%' and value->>'employeeId'=$1",[String(employeeId)]);let removed=0;
 for(const r of rows){const f=parse(r.value)||{};
  if(Backup.active(env))await (deps.backupFile||Backup.backupFile)(env,{bytes:await bytesOf(env,r.key,f),filename:f.name,mime:f.mime,meta:{kind:'Documento da ficha',person,who:a?.name||String(a?.id||''),why,source:'Documentos da ficha · '+r.key}},{smtp:s.backupSmtp});
  await s.query('delete from app_settings where key=$1',[r.key]);removed++}
 return{removed}}
module.exports={put,get,purgeEmployee,MAX,KEY};
