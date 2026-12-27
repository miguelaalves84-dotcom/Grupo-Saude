'use strict';
/* Caixa de documentos (faturas dos colaboradores prestadores e recibos de vencimento).
   De 10 em 10 minutos lê os emails novos (Gmail com palavra-passe de aplicação) e, para cada PDF:
   - lê o texto do PDF (só PDFs de texto: fotografias e digitalizações vão sempre para a fila);
   - distingue recibo de vencimento de fatura e encontra o colaborador pelo NIF;
   - quando há certeza (tipo, pessoa e dados obrigatórios sem dúvidas) coloca-o logo no sítio certo;
   - quando há dúvidas, fica na fila «Documentos por classificar» para o CEO/Administração.
   Ligar: GS_DOCS_MAIL_ENABLED=true, GS_DOCS_MAIL_USER, GS_DOCS_MAIL_APP_PASSWORD. Chaves só no servidor. */
const Batch=require('../payslip-batch-core-v4.js');
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const MONTHS=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function config(env){const user=String(env.GS_DOCS_MAIL_USER||'').trim().toLowerCase(),pass=String(env.GS_DOCS_MAIL_APP_PASSWORD||'').replace(/\s+/g,'');return{user,pass,enabled:env.GS_DOCS_MAIL_ENABLED==='true',ready:/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(user)&&pass.length>=16}}
function status(env){const c=config(env);return{address:c.user||null,enabled:c.enabled,configured:c.ready}}
/* ---- leitura do PDF (texto) ---- */
async function pdfText(bytes,maxPages=3){/* o «worker» é carregado explicitamente para ir no pacote do servidor */if(!globalThis.pdfjsWorker)globalThis.pdfjsWorker=await import('pdfjs-dist/legacy/build/pdf.worker.mjs');const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');const doc=await pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,verbosity:0}).promise;
 const out=[];for(let i=1;i<=Math.min(doc.numPages,maxPages);i++){const pg=await doc.getPage(i);const tc=await pg.getTextContent();let line=[],lastY=null;for(const it of tc.items){const y=Math.round(it.transform?.[5]||0);if(lastY!==null&&Math.abs(y-lastY)>2){out.push(line.join(' '));line=[]}line.push(it.str);lastY=y}out.push(line.join(' '))}
 await doc.destroy();return out.join('\n').replace(/[ \t]+/g,' ').trim()}
/* ---- análise (sem rede; testável) ---- */
function amount(s){const m=String(s).match(/(\d{1,3}(?:[ .]\d{3})*|\d+),(\d{2})(?!\d)/);return m?Number(m[1].replace(/[ .]/g,'')+'.'+m[2]):null}
function lastAmountAfter(text,rx){let v=null;for(const line of text.split('\n'))if(rx.test(norm(line))){const a=amount(line);if(a!=null)v=a}return v}
function dates(text){const out=[];for(const m of text.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g))out.push(`${m[1]}-${m[2]}-${m[3]}`);for(const m of text.matchAll(/(?<!\d)(\d{2})[-/.](\d{2})[-/.](\d{4})(?!\d)/g))out.push(`${m[3]}-${m[2]}-${m[1]}`);return out.filter(d=>{const t=Date.parse(d+'T12:00:00Z');return Number.isFinite(t)&&d.slice(0,4)>='2000'})}
function payslipPeriod(text){const t=norm(text),found=new Set();
 for(const m of t.matchAll(new RegExp('\\b('+MONTHS.join('|')+')\\b\\s*(?:de\\s*)?[/-]?\\s*(20\\d{2})\\b','g')))found.add(m[2]+'-'+String(MONTHS.indexOf(m[1])+1).padStart(2,'0'));
 for(const m of t.matchAll(/(?:periodo|mes|referente\s+a|processamento)[^\n\d]{0,20}(\d{1,2})\s*[/-]\s*(20\d{2})\b/g))found.add(m[2]+'-'+String(Number(m[1])).padStart(2,'0'));
 for(const m of t.matchAll(/(?:periodo|mes|referente\s+a|processamento)[^\n\d]{0,20}(20\d{2})\s*[/-]\s*(\d{1,2})\b/g))found.add(m[1]+'-'+String(Number(m[2])).padStart(2,'0'));
 const ok=[...found].filter(x=>{const mm=Number(x.slice(5));return mm>=1&&mm<=12});return ok.length===1?{year:Number(ok[0].slice(0,4)),month:Number(ok[0].slice(5))}:null}
function invoiceNumber(text){const ms=[...String(text).matchAll(/\b(FR|FT|FS)\s+([A-Z0-9]{1,20})\s*\/\s*(\d{1,10})\b/g)];const uniq=[...new Set(ms.map(m=>m[1]+' '+m[2]+'/'+m[3]))];if(uniq.length!==1)return null;const m=ms[0];return{series:m[1]+' '+m[2],number:m[3]}}
function analyse(text,{people=[],companyNifs=[]}={}){const t=norm(text),reasons=[];
 const isPayslip=/recibo\s+de\s+(vencimento|remuneracao|remuneracoes)|processamento\s+de\s+salario/.test(t),isInvoice=/\bfatura(?:-|\s)?recibo\b|\bfatura\b|\bfactura\b/.test(t)&&!isPayslip;
 const kind=isPayslip?'payslip':isInvoice?'invoice':null;if(!kind)reasons.push('Não se percebe se é recibo de vencimento ou fatura.');
 const nifs=Batch.findNifs(text),company=new Set(companyNifs.map(n=>String(n).replace(/\D/g,''))),byNif=new Map();for(const p of people){const n=String(p.taxId||p.nif||'').replace(/\D/g,'');if(n&&p.active!==false&&!company.has(n))byNif.set(n,p)}
 const matched=[...new Set(nifs.filter(n=>byNif.has(n)))].map(n=>byNif.get(n));
 if(matched.length!==1)reasons.push(matched.length?'Há mais do que um colaborador com NIF neste documento.':'Nenhum NIF de colaborador ativo encontrado.');
 const person=matched.length===1?matched[0]:null,fields={};
 if(kind==='payslip'){const per=payslipPeriod(text);if(!per)reasons.push('Mês do recibo não encontrado (ou há mais do que um).');else Object.assign(fields,per);const v=lastAmountAfter(text,/liquido|a receber|total a pagar/);if(v!=null)fields.value=v;const d=dates(text);if(d.length)fields.documentDate=d[0]}
 if(kind==='invoice'){if(!nifs.some(n=>company.has(n)))reasons.push('O NIF do Grupo (cliente) não aparece na fatura.');const num=invoiceNumber(text);if(!num)reasons.push('Número da fatura não encontrado (ou há mais do que um).');else Object.assign(fields,num);const d=dates(text);if(!d.length)reasons.push('Data da fatura não encontrada.');else fields.invoiceDate=d[0];const v=lastAmountAfter(text,/total|importancia recebida|valor a receber|valor base/);if(!(v>0))reasons.push('Valor da fatura não encontrado.');else fields.value=v}
 return{kind,employeeId:person?String(person.id):null,employeeName:person?.name||'',fields,certain:!!kind&&!!person&&!reasons.length,reasons}}
/* ---- emails que saem desta caixa (respostas vão para o email de apoio) ---- */
/* O endereço de apoio só existe nas definições do servidor (GS_DOCS_SUPPORT_EMAIL); nunca no código. */
const SUPPORT=env=>String(env?.GS_DOCS_SUPPORT_EMAIL||'').trim();
const helpLine=support=>'Para qualquer dúvida '+(support?'escreva para '+support:'fale com a sua clínica')+'.';
const supportHint=env=>SUPPORT(env)?{}:{hint:'Falta GS_DOCS_SUPPORT_EMAIL (email de apoio) nas definições do servidor.'};
async function smtp(c,msg,env={},clinics=[]){return require('./noreply-mail').send(env,msg,{fallback:{...c,name:'Grupo Saúde — Documentos'},clinics})}
function thanks({name,count,support}){const first=String(name||'').trim().split(/\s+/)[0]||'';return{subject:'Recebemos o seu email — Grupo Saúde',text:`Olá ${first},

Recebemos o seu email${count?` com ${count} documento${count>1?'s':''}`:''}. Obrigado!

Esta caixa é automática e não é lida por ninguém: por favor não responda a este email. ${helpLine(support)}

Grupo Saúde`}}
const ibanTail=v=>{const x=String(v||'').replace(/\s/g,'');return x.length>=4?x.slice(-4):''};
/* ---- ciclo ---- */
const CURSOR='docs-mail-cursor';
function systemActor(people){const ceo=people.find(p=>p.active!==false&&/^ceo$/i.test(String(p.role||'')));if(!ceo)throw Object.assign(Error('Sem conta de CEO ativa para registar a importação.'),{status:409});return{...ceo,active:true,permissions:{...(ceo.permissions||{}),financeManage:true,account:true}}}
async function companyNifsOf(s){const r=(await s.query("select value from app_settings where key='appstate:clinics'"))[0];const v=r?(typeof r.value==='string'?JSON.parse(r.value):r.value)?.v:null;const out=new Set();for(const c of Array.isArray(v)?v:[])for(const n of[c.nif,c.company?.nif,c.employer?.nif,c.billing?.nif])if(n)out.add(String(n).replace(/\D/g,''));return[...out].filter(n=>n.length===9)}
/* O cron-job.org espera no máximo 30 s. Lê poucos emails de cada vez e, passados ~20 s, pára e grava onde ficou;
   os restantes entram na execução seguinte (sem repetir nem perder emails). */
const BATCH=10,BUDGET_MS=20000;
async function run(s,env,deps={}){let clinicsForMail=null;const loadClinics=async()=>clinicsForMail??=(deps.smtp?[]:await require('./noreply-mail').clinicsOf(s));const c=config(env);const t0=Date.now(),budgetMs=deps.budgetMs??BUDGET_MS;let prev=null;if(!c.enabled)return{status:'Desligado'};if(!c.ready)return{status:'Não configurado',hint:'Falta GS_DOCS_MAIL_USER ou GS_DOCS_MAIL_APP_PASSWORD.'};
 const Queue=deps.queue||require('./finance-mail-queue'),people=await s.people(),actor=deps.actor||systemActor(people),companyNifs=await companyNifsOf(s);
 const cur=(await s.query('select value from app_settings where key=$1',[CURSOR]))[0],cursor=cur?(typeof cur.value==='string'?JSON.parse(cur.value):cur.value):{};
 const fetchMail=deps.imapFetch||require('./rh-mailbox-service')._imapFetch,got=await fetchMail({user:c.user,pass:c.pass},cursor.uid??0,BATCH);
 const out={status:'Concluído',...supportHint(env),messages:(got.messages||[]).length,placed:[],queued:[],ignored:0};
 const known=new Map(people.filter(p=>p.active!==false&&p.email).map(p=>[String(p.email).trim().toLowerCase(),p]));out.thanked=0;
 for(const m of got.messages||[]){if(prev!=null&&Date.now()-t0>=budgetMs){out.partial=true;break}prev=m.uid;let accepted=0;for(const [i,a] of (m.attachments||[]).entries()){const isPdf=/pdf$/i.test(a.mime)||/\.pdf$/i.test(a.filename||'');if(!isPdf&&!/^image\/(jpeg|png)$/.test(a.mime)){out.ignored++;continue}
  const sourceKey='docs:'+c.user+':'+(m.messageId||m.uid)+':'+i,context={provider:'gmail',mailbox:c.user,messageId:String(m.messageId||m.uid),from:m.from,subject:m.subject,receivedAt:m.date,filename:a.filename};
  const r=await Queue.ingest(s,actor,{sourceKey,context,functionId:'payslips',document:{name:a.filename,dataUrl:'data:'+(isPdf?'application/pdf':a.mime)+';base64,'+Buffer.from(a.data).toString('base64')}});
  if(r.duplicate){out.ignored++;continue}
  accepted++;
  let an={certain:false,reasons:['Não é PDF de texto (fotografia ou digitalização): classificar à mão.']};
  if(isPdf){try{const text=await (deps.pdfText||pdfText)(a.data);an=text.length>40?analyse(text,{people,companyNifs}):{certain:false,reasons:['PDF sem texto (digitalização): classificar à mão.']}}catch{an={certain:false,reasons:['Não foi possível ler o PDF.']}}}
  if(an.certain){try{await Queue.classify(s,actor,{id:r.item.id,revision:r.item.revision,kind:an.kind,employeeId:an.employeeId,confirmed:true,associationReason:'Automático: NIF '+(an.kind==='payslip'?'do colaborador':'do emissor')+' lido no PDF',...an.fields});out.placed.push({file:a.filename,kind:an.kind,employee:an.employeeName});continue}catch(e){an.reasons=['Colocação automática recusada: '+String(e.message||e).slice(0,160)]}}
  await s.query("update finance_mail_documents set association_basis=coalesce(association_basis,'{}'::jsonb)||$2::jsonb where id=$1",[r.item.id,JSON.stringify({autoAnalysis:{kind:an.kind||null,employeeId:an.employeeId||null,reasons:an.reasons||[]}})]).catch(()=>{});
  out.queued.push({file:a.filename,reasons:an.reasons})}
  /* resposta de agradecimento: só a colaboradores (email da ficha), uma por email recebido */
  const from=String(m.fromAddress||'').trim().toLowerCase(),who=known.get(from);
  /* o email de apoio nunca recebe emails do programa */
  if(who&&from!==c.user&&from!==SUPPORT(env).toLowerCase()){try{await (deps.smtp||(async(c,m2)=>smtp(c,m2,env,await loadClinics())))(c,{to:from,...thanks({name:who.name,count:accepted,support:SUPPORT(env)}),inReplyTo:m.messageId||undefined});out.thanked++}catch{out.thankFailed=(out.thankFailed||0)+1}}}
 /* avisos «foi pago» em fila (Financeiro › Registar pagamento) saem por esta caixa */
 try{out.payments=await (deps.paymentRun||require('./finance-payment-email').run)(s,actor,env)}catch(e){out.paymentsError=String(e.message||e).slice(0,160)}
 const nextUid=out.partial?prev:got.maxUid;if(nextUid!=null)await s.query("insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do update set value=excluded.value,updated_at=now()",[CURSOR,JSON.stringify({uid:nextUid,at:new Date().toISOString()})]);
 return out}

/* Produção: tudo entra em «Documentos por classificar» (PDF cifrado no programa) com sugestão; nada é colocado sem aprovação. */
async function employeesOf(s){const rows=await s.query("select key,value from app_settings where key like 'appstate:employees/%'");const out=[];for(const r of rows){const x=typeof r.value==='string'?JSON.parse(r.value):r.value,v=x?.v;if(!v||typeof v!=='object'||x.deleted)continue;out.push({id:String(v.id||r.key.split('/').pop()),name:v.name||v.fullName||'',email:v.email||'',taxId:v.hr?.nif||v.nif||v.taxId||v.NIF||'',active:v.active!==false&&!v.archived&&v.status!=='Inativo'})}return out}
async function runInbox(s,env,deps={}){let clinicsForMail=null;const loadClinics=async()=>clinicsForMail??=(deps.smtp?[]:await require('./noreply-mail').clinicsOf(s));const c=config(env);const t0=Date.now(),budgetMs=deps.budgetMs??BUDGET_MS;let prev=null;if(!c.enabled)return{status:'Desligado'};if(!c.ready)return{status:'Não configurado',hint:'Falta GS_DOCS_MAIL_USER ou GS_DOCS_MAIL_APP_PASSWORD.'};
 const Files=deps.files||require('./finance-files-service'),{createHash}=require('node:crypto'),people=deps.people||await employeesOf(s),companyNifs=await companyNifsOf(s);
 const Sup=require('../supplier-invoices-core-v4'),SupSvc=require('./supplier-invoices-service'),clinicList=deps.clinics||await SupSvc.clinicsOf(s),employeeNifs=people.map(p=>String(p.taxId||'').replace(/\D/g,'')).filter(n=>n.length===9);
 let supplierActor=deps.supplierActor||null;if(!supplierActor&&!deps.people)try{supplierActor=systemActor(await s.people())}catch{supplierActor=null}
 const cur=(await s.query('select value from app_settings where key=$1',[CURSOR]))[0],cursor=cur?(typeof cur.value==='string'?JSON.parse(cur.value):cur.value):{};
 const fetchMail=deps.imapFetch||require('./rh-mailbox-service')._imapFetch,got=await fetchMail({user:c.user,pass:c.pass},cursor.uid??0,BATCH);
 const out={status:'Concluído',...supportHint(env),messages:(got.messages||[]).length,placed:[],queued:[],ignored:0,refused:0,thanked:0};
 const known=new Map(people.filter(p=>p.active!==false&&p.email).map(p=>[String(p.email).trim().toLowerCase(),p]));
 for(const m of got.messages||[]){if(prev!=null&&Date.now()-t0>=budgetMs){out.partial=true;break}prev=m.uid;let accepted=0;for(const [i,a] of (m.attachments||[]).entries()){const isPdf=/pdf$/i.test(a.mime)||/\.pdf$/i.test(a.filename||'');if(!isPdf&&!/^image\/(jpeg|png)$/.test(a.mime)){out.ignored++;continue}
  const sourceKey='docs:'+c.user+':'+(m.messageId||m.uid)+':'+i,id='findoc-mail-'+createHash('sha256').update(sourceKey).digest('hex').slice(0,40),bytes=Buffer.from(a.data);
  let an={certain:false,reasons:['Não é PDF de texto (fotografia ou digitalização): classificar à mão.']};
  if(isPdf){try{const text=await (deps.pdfText||pdfText)(a.data);an=text.length>40?analyse(text,{people,companyNifs}):{certain:false,reasons:['PDF sem texto (digitalização): classificar à mão.']};
   /* fatura sem colaborador: é de um fornecedor (clínica pelo NIF do cliente + nome/morada) */
   if(an.kind==='invoice'&&!an.employeeId&&text.length>40)an=Sup.analyse(text,{clinics:clinicList,companyNifs,employeeNifs,fields:an.fields||{}})}catch{an={certain:false,reasons:['Não foi possível ler o PDF.']}}}
  /* fornecedor com leitura certa: guarda o PDF na clínica e junta à conta corrente do fornecedor (cria-o se for novo) */
  if(an.kind==='supplier'&&an.certain&&supplierActor){try{await Files.store(s,env,{id,bytes,name:a.filename,kind:'supplier-invoice',owner:null,clinicId:an.clinicId,uploadedBy:'caixa-documentos',source:'email',extra:{queue:false,from:String(m.from||'').slice(0,200),subject:String(m.subject||'').slice(0,200),receivedAt:m.date||null,supplier:{nif:an.nif,name:an.name}}})}catch(e){if(e.status===409){out.ignored++;continue}if(e.status===415||e.status===413){out.refused++;continue}throw e}
   try{const r=await (deps.placeSupplier||SupSvc.place)(s,supplierActor,{clinicId:an.clinicId,nif:an.nif,name:an.name,invoice:{number:an.fields.number,series:an.fields.series,date:an.fields.invoiceDate,value:an.fields.value,fileId:id}},{auto:true,by:'caixa-documentos'});accepted++;out.placed.push({file:a.filename,fornecedor:r.supplier.name,novo:!!r.created,repetida:!!r.duplicate});continue}
   catch(e){/* não conseguiu juntar à conta: volta para a fila para decidir à mão */await s.query("update app_settings set value=value||$2::jsonb,updated_at=now() where key=$1",['findoc:'+id,JSON.stringify({queue:true,kind:'invoice',suggestion:{kind:'supplier',clinicId:an.clinicId,nif:an.nif,name:an.name,fields:an.fields||{},reasons:['Não foi possível juntar à conta do fornecedor: '+String(e.message||e).slice(0,120)],certain:false}})]).catch(()=>{});accepted++;out.queued.push({file:a.filename,sugestao:'com dúvidas'});continue}}
  const who=an.employeeId?people.find(p=>p.id===String(an.employeeId)):null;
  try{await Files.store(s,env,{id,bytes,name:a.filename,kind:an.kind||'invoice',owner:null,uploadedBy:'caixa-documentos',source:'email',extra:{queue:true,from:String(m.from||'').slice(0,200),subject:String(m.subject||'').slice(0,200),receivedAt:m.date||null,suggestion:{kind:an.kind||null,employeeId:an.employeeId||null,employeeName:who?.name||an.employeeName||null,...(an.kind==='supplier'?{clinicId:an.clinicId||null,nif:an.nif||null,name:an.name||''}:{}),fields:an.fields||{},reasons:an.reasons||[],certain:!!an.certain}}})}
  catch(e){if(e.status===409){out.ignored++;continue}if(e.status===415||e.status===413){out.refused++;continue}throw e}
  accepted++;out.queued.push({file:a.filename,sugestao:an.certain?'certa':'com dúvidas'})}
  const from=String(m.fromAddress||'').trim().toLowerCase(),who=known.get(from);
  if(accepted&&who&&from!==c.user&&from!==SUPPORT(env).toLowerCase()){try{await (deps.smtp||(async(c,m2)=>smtp(c,m2,env,await loadClinics())))(c,{to:from,...thanks({name:who.name,count:accepted,support:SUPPORT(env)}),inReplyTo:m.messageId||undefined});out.thanked++}catch{out.thankFailed=(out.thankFailed||0)+1}}}
 const nextUid=out.partial?prev:got.maxUid;if(nextUid!=null)await s.query("insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do update set value=excluded.value,updated_at=now()",[CURSOR,JSON.stringify({uid:nextUid,at:new Date().toISOString()})]);
 if(out.partial)out.retencao={status:'Fica para a próxima execução'};else try{out.retencao=await Files.retention(s,env,deps)}catch(e){out.retencao={status:'Falhou',erro:String(e.message||e).slice(0,160)}}
 return out}
/* O Gmail às vezes demora a aceitar a ligação. Uma falha de ligação isolada não é erro: tenta de novo na execução seguinte.
   Só devolve erro (o agendador avisa por email) a partir da 3.ª falha seguida, ou logo se não for um problema de ligação. */
const RUNS='docs-mail-runs';
function transient(e){const t=[e?.code,e?.message,e?.responseText].filter(Boolean).join(' ');return !e?.authenticationFailed&&/ETIMEOUT|CONNECT_TIMEOUT|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|ENOTFOUND|EPIPE|timed? ?out|timeout|Socket closed|Connection (closed|not available)|Unexpected close|greeting/i.test(t)}
async function note(s,err){let n=0;try{const cur=(await s.query('select value from app_settings where key=$1',[RUNS]))[0],v=cur?(typeof cur.value==='string'?JSON.parse(cur.value):cur.value):{};n=err?Number(v.failures||0)+1:0;await s.query("insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do update set value=excluded.value,updated_at=now()",[RUNS,JSON.stringify({failures:n,at:new Date().toISOString(),...(err?{lastError:String(err.code||'')+' '+String(err.message||err).slice(0,200)}:{lastOk:new Date().toISOString(),lastError:v.lastError||null})})])}catch{}return n}
async function guarded(s,work){try{const r=await work();await note(s,null);return{code:200,body:r}}catch(e){if(e?.status)return{code:e.status,body:{error:e.message}};const n=await note(s,e);if(transient(e)&&n<3)return{code:200,body:{status:'Gmail não respondeu',aviso:'Tenta de novo na próxima execução.',falhasSeguidas:n}};return{code:500,body:{error:'Falha ao ler a caixa de documentos.',detalhe:String(e?.code||'')+' '+String(e?.message||'').slice(0,160),falhasSeguidas:n}}}}
module.exports={config,status,run,runInbox,guarded,transient,employeesOf,smtp,thanks,ibanTail,SUPPORT,helpLine,analyse,pdfText,payslipPeriod,invoiceNumber,_systemActor:systemActor};
