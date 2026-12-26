'use strict';
/* PDFs do Financeiro (recibos de vencimento, faturas, comprovativos de caixa) guardados no programa, cifrados.
   - Ficam na base de dados (app_settings «findoc:<id>»), cifrados com a chave GS_DOCUMENT_ENCRYPTION_KEYS (só no servidor).
     Os dados partilhados só guardam a referência «findoc-…». Abrem em qualquer aparelho com sessão.
   - Quem abre: CEO/Administração, a própria pessoa (dona do documento), quem o carregou e, nos comprovativos de caixa,
     quem tem acesso à clínica.
   - Caixa de documentos (email): tudo entra em «Documentos por classificar» com sugestão (tipo, pessoa, mês, valor).
     Nada é colocado sem aprovação do CEO/Administração.
   - Ao fim de 6 meses desde a chegada: cópia para a caixa de backup e só depois o PDF sai do programa; a linha fica.
     Se a cópia falhar, nada é apagado. Aplica-se a faturas e recibos (os comprovativos de caixa ficam). */
const {randomUUID}=require('node:crypto');
const A=require('./authorization-service'),Env=require('./private-storage-envelope.cjs');
const KEY='findoc:',MAX=3*1024*1024,RETAIN_DAYS=183,DAY=86400000;
const ID=/^findoc-[A-Za-z0-9-]{8,80}$/,EMP=/^[A-Za-z0-9_.:-]{1,120}$/,KINDS=['payslip','invoice','cash'];
const fail=(m,status=400)=>{throw Object.assign(Error(m),{extDomain:true,status})};
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):x}catch{return null}};
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().trim();
const isManager=a=>['CEO','ADMINISTRACAO'].includes(norm(a?.role));
function mimeOf(b){if(b.subarray(0,5).toString()==='%PDF-')return'application/pdf';if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return'image/jpeg';if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return'image/png';return''}
/* PDFs com código ativo (JavaScript, ações automáticas, ficheiros embutidos) são recusados. */
function unsafePdf(b){if(mimeOf(b)!=='application/pdf')return false;const t=b.toString('latin1');return/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/.test(t)}
function ready(env){try{Env.keys(env||{});return true}catch{return false}}
function session(a){if(!a?.id||a.active===false)fail('Sessão inválida.',401);if(a.readOnly)fail('Simulação apenas de leitura.',403)}
/* armazenamento cifrado sobre a base de dados (o envelope cifra com AES-256-GCM e liga o conteúdo à chave do registo) */
function vault(env){const box={},store={put:async(key,data)=>{box[key]=Buffer.from(data).toString('base64');return{key}},get:async key=>({bytes:Buffer.from(box[key]||'','base64')}),remove:async key=>{delete box[key]}};return{box,env:Env.envelope(store,env)}}
async function seal(env,id,bytes,mime){const v=vault(env);await v.env.put(KEY+id,bytes,mime);return v.box[KEY+id]}
async function open(env,id,sealed){const v=vault(env);v.box[KEY+id]=sealed;return(await v.env.get(KEY+id)).bytes}
const row=async(s,id)=>parse((await s.query('select value from app_settings where key=$1',[KEY+id]))[0]?.value);
const save=(s,id,value,insert=false)=>s.query(insert?"insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now())":"update app_settings set value=$2::jsonb,updated_at=now() where key=$1",[KEY+id,JSON.stringify(value)]);
const meta=f=>({id:f.id,kind:f.kind,owner:f.owner||null,clinicId:f.clinicId||null,name:f.name,mime:f.mime,size:f.size,at:f.at,queue:!!f.queue,removedAt:f.removedAt||null,source:f.source||'upload',from:f.from||'',subject:f.subject||'',suggestion:f.suggestion||null});
function canRead(a,f){if(isManager(a))return true;if(f.queue)return false;if(f.owner&&String(f.owner)===String(a.id))return true;if(String(f.uploadedBy||'')===String(a.id))return true;if(f.kind==='cash'&&f.clinicId){try{A.clinic(a,f.clinicId);return true}catch{return false}}return false}
async function store(s,env,{id=randomUUID(),bytes,name,kind,owner=null,clinicId=null,uploadedBy,source='upload',extra={}},now=Date.now()){
 if(!ready(env))fail('Guardar documentos no servidor não está ligado (falta a chave de cifra).',503);
 if(!bytes?.length||bytes.length>MAX)fail('Ficheiro até 3 MB.',413);const mime=mimeOf(bytes);if(!mime)fail('Só PDF, PNG ou JPEG.',415);if(unsafePdf(bytes))fail('Este PDF tem conteúdo ativo (JavaScript, programas ou anexos escondidos) e foi recusado por segurança.',415);
 const fid=String(id).startsWith('findoc-')?String(id):'findoc-'+id;if(!ID.test(fid))fail('Documento inválido.');if(await row(s,fid))fail('Documento repetido.',409);
 const value={id:fid,kind,owner:owner?String(owner):null,clinicId:clinicId?String(clinicId):null,name:String(name||'documento').split(/[\\/]/).at(-1).slice(0,200),mime,size:bytes.length,enc:await seal(env,fid,bytes,mime),uploadedBy:String(uploadedBy||''),at:new Date(now).toISOString(),source,...extra};
 await save(s,fid,value,true);return meta(value)}
/* carregar pelo programa (recibos em lote, faturas, comprovativos de caixa) */
async function put(s,a,b,env=process.env,now=Date.now()){session(a);
 const kind=String(b?.kind||''),owner=b?.owner?String(b.owner):null,clinicId=b?.clinicId?String(b.clinicId):null;if(!KINDS.includes(kind))fail('Tipo de documento inválido.');if(owner&&!EMP.test(owner)||clinicId&&!EMP.test(clinicId))fail('Documento inválido.');
 if(kind==='cash'){if(!clinicId)fail('Indique a clínica.');if(!isManager(a))A.clinic(a,clinicId)}
 else if(owner&&owner!==String(a.id)&&!isManager(a))fail('Carregar documentos de outra pessoa está reservado ao CEO e à Administração.',403);
 const m=/^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(b?.dataUrl||''));if(!m)fail('Ficheiro inválido.');
 return{ok:true,...await store(s,env,{id:b?.id||randomUUID(),bytes:Buffer.from(m[2],'base64'),name:b?.name,kind,owner,clinicId,uploadedBy:a.id},now)}}
async function get(s,a,id,env=process.env){session(a);if(!ID.test(String(id||'')))fail('Documento inválido.');const f=await row(s,id);if(!f)fail('Documento não encontrado.',404);if(!canRead(a,f))fail('Sem autorização para consultar este documento.',403);
 if(f.removedAt)fail('O PDF saiu do programa ao fim de 6 meses. A cópia está na caixa de backup (gruposaude.backup).',410);
 if(!ready(env))fail('Guardar documentos no servidor não está ligado (falta a chave de cifra).',503);
 return{name:f.name,mime:f.mime,data:await open(env,f.id,f.enc)}}
/* lista «Documentos por classificar» (só CEO/Administração) */
async function queue(s,a){session(a);if(!isManager(a))fail('Reservado ao CEO e à Administração.',403);return{items:(await s.query("select value from app_settings where key like 'findoc:%' and value->>'queue'='true' order by updated_at desc limit 200")).map(r=>meta(parse(r.value)))}}
/* depois de aprovado no Financeiro: passa a pertencer à pessoa e sai da fila; também usado ao mudar a associação */
async function assign(s,a,b){session(a);if(!isManager(a))fail('Reservado ao CEO e à Administração.',403);const id=String(b?.id||''),f=ID.test(id)&&await row(s,id);if(!f)fail('Documento não encontrado.',404);
 const owner=String(b?.owner||'');if(!EMP.test(owner))fail('Indique a pessoa.');const kind=['payslip','invoice'].includes(b?.kind)?b.kind:f.kind;
 const next={...f,owner,kind,queue:false,approvedBy:String(a.id),approvedAt:new Date().toISOString()};await save(s,id,next);return{ok:true,...meta(next)}}
/* fatura de fornecedor aprovada na fila: passa a pertencer à clínica (só CEO/Administração a abrem) */
async function toSupplier(s,a,b){session(a);if(!isManager(a))fail('Reservado ao CEO e à Administração.',403);const id=String(b?.id||''),f=ID.test(id)&&await row(s,id);if(!f)fail('Documento não encontrado.',404);
 const next={...f,kind:'supplier-invoice',owner:null,clinicId:String(b?.clinicId||''),queue:false,approvedBy:String(a.id),approvedAt:new Date().toISOString()};await save(s,id,next);return{ok:true,...meta(next)}}
/* apagar: recusar da fila (com cópia para o backup antes) ou desfazer um carregamento que falhou (logo a seguir, sem cópia) */
async function remove(s,a,b,env=process.env,deps={},now=Date.now()){session(a);const id=String(b?.id||''),f=ID.test(id)&&await row(s,id);if(!f)return{ok:true,removed:0};
 const fresh=String(f.uploadedBy)===String(a.id)&&now-Date.parse(f.at)<15*60000&&!f.queue&&f.source==='upload';
 if(!fresh){if(!isManager(a))fail('Reservado ao CEO e à Administração.',403);await backupThenDrop(s,env,f,{who:a.name||String(a.id),why:String(b?.reason||'Recusado em Documentos por classificar').slice(0,200)},deps)}
 else await s.query('delete from app_settings where key=$1',[KEY+id]);return{ok:true,removed:1}}
async function backupThenDrop(s,env,f,{who,why},deps={},keepRow=false){const Backup=require('./backup-mail-service');
 if(f.enc&&!f.removedAt){const bytes=await open(env,f.id,f.enc);if(Backup.active(env))await (deps.backupFile||Backup.backupFile)(env,{bytes,filename:f.name,mime:f.mime,meta:{kind:f.kind==='payslip'?'Recibo de vencimento':f.kind==='invoice'?'Fatura':'Documento financeiro',person:f.ownerName||'',who,why,source:'Financeiro · '+f.id}},{smtp:s.backupSmtp})}
 if(keepRow){const next={...f,enc:null,removedAt:new Date().toISOString(),removedWhy:why};await save(s,f.id,next);return next}
 await s.query('delete from app_settings where key=$1',[KEY+f.id]);return null}
/* 6 meses: corre com a caixa de documentos, uma vez por dia */
async function retention(s,env,deps={},now=Date.now()){const Backup=require('./backup-mail-service');
 const mark=parse((await s.query("select value from app_settings where key='findoc-retention'"))[0]?.value);if(mark?.at&&now-Date.parse(mark.at)<20*3600000)return{status:'Já corrido hoje'};
 if(!Backup.active(env))return{status:'Sem caixa de backup: nada é retirado.'};
 const limit=new Date(now-RETAIN_DAYS*DAY).toISOString(),rows=await s.query("select value from app_settings where key like 'findoc:%' and value->>'kind' in ('payslip','invoice') and value->>'removedAt' is null and value->>'at' < $1 limit 50",[limit]);
 const out={status:'OK',retirados:0,falhas:0};for(const r of rows){const f=parse(r.value);try{await backupThenDrop(s,env,f,{who:'Programa (automático)',why:'6 meses desde a chegada'},deps,true);out.retirados++}catch{out.falhas++}}
 await s.query("insert into app_settings(key,value,updated_at) values('findoc-retention',$1::jsonb,now()) on conflict(key) do update set value=excluded.value,updated_at=now()",[JSON.stringify({at:new Date(now).toISOString(),...out})]);return out}
module.exports={put,get,queue,assign,toSupplier,remove,retention,store,ready,unsafePdf,mimeOf,KEY,MAX,RETAIN_DAYS};
