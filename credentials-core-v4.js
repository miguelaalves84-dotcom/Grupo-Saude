/* «Credenciais» (menu Operação) — regras puras, usadas no navegador e no servidor.
   - Administrativas pedem: nome do utente, subsistema (acordos ativos da clínica), até 5 tratamentos prescritos (texto + nº de sessões)
     e se já foi pedido à seguradora (sim/não). Fica «À espera de aprovação».
   - Enquanto não estiver aprovada, as administrativas da clínica e a Administração/CEO podem editar (ver edit()).
   - CEO/Administração: aprovam ou recusam. Ao recusar marcam campo a campo o que está certo e escrevem o motivo; a administrativa só
     pode alterar o que ficou marcado como errado e volta a pedir.
   - Ao aprovar recebe um número único: SIGLA-ANO-NNNN (ex.: ABR-2026-0001). A sigla é da clínica que emitiu; o contador é por sigla e
     ano, nunca se repete e nunca volta atrás (nem quando uma credencial é anulada).
   - Só CEO/Administração anulam uma credencial aprovada (com motivo); o número não volta a ser usado.
   - Prazos: as administrativas veem as aprovadas durante 1 mês; CEO/Administração durante 2 meses. Depois de 2 meses, o nome do
     utente e os tratamentos são apagados; fica o número, a clínica e as datas.
   Dados em state.credentials = { seq: { 'ABR-2026': 3 }, items: [ … ] }. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSCredentialsCore=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const LINES=5,KEEP_STAFF_DAYS=30,KEEP_MANAGER_DAYS=60,DAY=864e5;
const CODES={abranfir:'ABR',loures:'LOU',lagoa:'LAG',medisobral:'MED',portimao:'ALG',algarfisio:'ALG'};
const FIELDS=['patient','agreement','insurerAsked',...Array.from({length:LINES},(_,i)=>'line'+i)];
const LABEL={patient:'Nome do utente',agreement:'Subsistema',insurerAsked:'Pedido à seguradora',...Object.fromEntries(Array.from({length:LINES},(_,i)=>['line'+i,'Tratamento '+(i+1)]))};
const fail=m=>{throw Object.assign(Error(m),{credentialsDomain:true})};
const copy=x=>JSON.parse(JSON.stringify(x));
const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const text=(v,max)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
function role(a){if(a?.away)return null;const r=norm(a?.role);if(r==='CEO'||r==='ADMINISTRACAO')return'manager';if(r==='ADMINISTRATIVA'||r==='ADMINISTRATIVO')return'clerk';return null}
const isManager=a=>role(a)==='manager',canUse=a=>!!role(a)&&a?.active!==false;
const ids=p=>[...(p?.clinics||[]),...(p?.clinicIds||[]),p?.clinic,p?.clinicId].filter(Boolean).map(String);
function operational(s){return(s.clinics||[]).filter(c=>c&&c.active!==false&&c.operational!==false&&!c.virtual&&!/^administra/i.test(String(c.id)))}
/* CEO: todas as clínicas. Administração e Administrativas: as suas (Administração sem clínicas atribuídas = todas). */
function clinicsOf(s,a){if(!canUse(a))return[];const all=operational(s);if(norm(a.role)==='CEO')return all;const mine=new Set(ids(a));if(isManager(a)&&!mine.size)return all;return all.filter(c=>mine.has(String(c.id)))}
const canClinic=(s,a,id)=>clinicsOf(s,a).some(c=>String(c.id)===String(id));
function code(clinic){const id=String(clinic?.id??clinic??'');if(clinic?.credentialCode&&/^[A-Z]{2,5}$/.test(clinic.credentialCode))return clinic.credentialCode;if(CODES[id])return CODES[id];const l=norm(clinic?.name||id).replace(/[^A-Z]/g,'');return(l+'XXX').slice(0,3)}
function agreements(s,clinic){const list=s.agreements?.[clinic];return(Array.isArray(list)?list:[]).filter(x=>x&&x.active!==false&&String(x.name||'').trim()).map(x=>({id:String(x.id),name:String(x.name).trim()}))}
function block(s){const b=s.credentials&&typeof s.credentials==='object'&&!Array.isArray(s.credentials)?s.credentials:{};if(!b.seq||typeof b.seq!=='object'||Array.isArray(b.seq))b.seq={};if(!Array.isArray(b.items))b.items=[];s.credentials=b;return b}
const find=(s,id)=>block(s).items.find(x=>String(x.id)===String(id))||fail('Credencial não encontrada.');
const year=at=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric'}).format(new Date(at))}catch{return String(at).slice(0,4)}};
const pad=n=>String(n).padStart(4,'0');
/* Campos do pedido: valida e devolve {patient, agreementId, agreementName, insurerAsked, lines:[{text,sessions}] ×5}. */
function clean(s,clinicId,input){const patient=text(input?.patient,120);if(patient.length<3)fail('Indique o nome do utente.');
 const ag=agreements(s,clinicId).find(x=>x.id===String(input?.agreementId??''));if(!ag)fail('Escolha o subsistema (só os acordos desta clínica).');
 if(input?.insurerAsked!==true&&input?.insurerAsked!==false)fail('Indique se já foi pedido à seguradora (sim ou não).');
 const raw=Array.isArray(input?.lines)?input.lines:[];if(raw.length>LINES)fail('No máximo '+LINES+' tratamentos.');const lines=[];
 for(let i=0;i<LINES;i++){const t=text(raw[i]?.text,200),v=raw[i]?.sessions;if(!t){if(v!==''&&v!=null&&Number(v)!==0&&String(v).trim()!=='')fail('Tratamento '+(i+1)+': escreva o tratamento ou apague o nº de sessões.');lines.push({text:'',sessions:null});continue}
  const n=Number(v);if(!Number.isInteger(n)||n<1||n>99)fail('Tratamento '+(i+1)+': nº de sessões entre 1 e 99.');lines.push({text:t,sessions:n})}
 if(!lines.some(l=>l.text))fail('Escreva pelo menos um tratamento prescrito.');
 return{patient,agreementId:ag.id,agreementName:ag.name,insurerAsked:input.insurerAsked,lines}}
const value=(c,f)=>f==='patient'?c.patient:f==='agreement'?c.agreementId:f==='insurerAsked'?c.insurerAsked:JSON.stringify(c.lines?.[Number(f.slice(4))]||{text:'',sessions:null});
/* Campos presentes no pedido (as linhas vazias não contam). */
const present=c=>FIELDS.filter(f=>!f.startsWith('line')||c.lines?.[Number(f.slice(4))]?.text);
function request(s,a,input,meta={}){if(!canUse(a))fail('Só Administrativas, Administração e CEO pedem credenciais.');const clinicId=String(input?.clinicId||'');if(!canClinic(s,a,clinicId))fail('Só pode pedir credenciais das suas clínicas.');
 const at=meta.at||new Date().toISOString(),id=String(meta.id||'');if(!/^[A-Za-z0-9_-]{6,80}$/.test(id))fail('Identificador inválido.');if(block(s).items.some(x=>String(x.id)===id))fail('Pedido repetido.');
 const c={id,clinicId,...clean(s,clinicId,input),status:'Pendente',by:String(a.id),byName:text(a.name,120),at,updatedAt:at,round:1,locked:[],review:null,history:[{at,by:String(a.id),byName:text(a.name,120),action:'Pedido'}]};
 block(s).items.unshift(c);return c}
/* Corrigir uma recusada: só os campos que não foram validados; volta a ficar à espera de aprovação. */
function resubmit(s,a,id,input,meta={}){const c=find(s,id);if(!canUse(a)||!canClinic(s,a,c.clinicId))fail('Sem acesso a esta credencial.');if(c.status!=='Recusada')fail('Só se corrigem credenciais recusadas.');
 const next=clean(s,c.clinicId,input),at=meta.at||new Date().toISOString();for(const f of c.locked||[])if(value(next,f)!==value(c,f))fail(LABEL[f]+' já foi validado pela Administração/CEO e não se altera.');
 if(FIELDS.every(f=>value(next,f)===value(c,f)))fail('Corrija o que foi assinalado antes de voltar a pedir.');
 Object.assign(c,next,{status:'Pendente',updatedAt:at,round:(c.round||1)+1});c.history=[...(c.history||[]),{at,by:String(a.id),byName:text(a.name,120),action:'Corrigida e enviada de novo'}];return c}
/* Editar antes de aprovar: administrativas da clínica e Administração/CEO, enquanto estiver «À espera de aprovação» ou «Recusada».
   Administrativas: os campos já validados não mudam e, numa recusada, editar é corrigir e voltar a pedir (resubmit).
   Administração/CEO: podem corrigir qualquer campo; o estado não muda. Fica no histórico quem mudou o quê. */
function edit(s,a,id,input,meta={}){const c=find(s,id);if(!canUse(a)||!canClinic(s,a,c.clinicId))fail('Sem acesso a esta credencial.');if(c.status!=='Pendente'&&c.status!=='Recusada')fail('Só se editam credenciais que ainda não foram aprovadas.');
 if(!isManager(a)&&c.status==='Recusada')return resubmit(s,a,id,input,meta);
 const next=clean(s,c.clinicId,input),at=meta.at||new Date().toISOString();if(!isManager(a))for(const f of c.locked||[])if(value(next,f)!==value(c,f))fail(LABEL[f]+' já foi validado pela Administração/CEO e não se altera.');
 const changed=FIELDS.filter(f=>value(next,f)!==value(c,f));if(!changed.length)fail('Não alterou nada.');
 Object.assign(c,next,{updatedAt:at});c.history=[...(c.history||[]),{at,by:String(a.id),byName:text(a.name,120),action:'Editada',fields:changed}];return c}
/* Recusar: ok = {campo:true|false}. Pelo menos um campo errado e motivo obrigatório. Os campos certos ficam bloqueados. */
function refuse(s,a,id,{ok={},reason}={},meta={}){if(!isManager(a)||!canClinic(s,a,find(s,id).clinicId))fail('Só a Administração/CEO recusam credenciais.');const c=find(s,id);if(c.status!=='Pendente')fail('Esta credencial já não está à espera de aprovação.');
 const why=text(reason,500);if(why.length<3)fail('Escreva o motivo da recusa.');const fields=present(c),wrong=fields.filter(f=>!(c.locked||[]).includes(f)&&ok[f]!==true);if(!wrong.length)fail('Assinale o que está errado ou incompleto.');
 const at=meta.at||new Date().toISOString();c.locked=[...new Set([...(c.locked||[]),...fields.filter(f=>!wrong.includes(f))])];
 Object.assign(c,{status:'Recusada',updatedAt:at,review:{at,by:String(a.id),byName:text(a.name,120),reason:why,wrong}});c.history=[...(c.history||[]),{at,by:String(a.id),byName:text(a.name,120),action:'Recusada',reason:why,wrong}];return c}
function approve(s,a,id,meta={}){const b=block(s),c=find(s,id);if(!isManager(a)||!canClinic(s,a,c.clinicId))fail('Só a Administração/CEO aprovam credenciais.');if(c.status!=='Pendente')fail('Esta credencial já não está à espera de aprovação.');
 const at=meta.at||new Date().toISOString(),clinic=(s.clinics||[]).find(x=>String(x.id)===String(c.clinicId))||{id:c.clinicId},key=code(clinic)+'-'+year(at);
 let n=(Number(b.seq[key])||0)+1;const used=new Set(b.items.map(x=>x.number).filter(Boolean));while(used.has(key+'-'+pad(n)))n++;b.seq[key]=n;
 Object.assign(c,{status:'Aprovada',number:key+'-'+pad(n),approvedAt:at,approvedBy:String(a.id),approvedByName:text(a.name,120),updatedAt:at,locked:present(c),review:null});c.history=[...(c.history||[]),{at,by:String(a.id),byName:text(a.name,120),action:'Aprovada',number:c.number}];return c}
function cancel(s,a,id,reason,meta={}){const c=find(s,id);if(!isManager(a)||!canClinic(s,a,c.clinicId))fail('Só a Administração/CEO anulam credenciais.');if(c.status!=='Aprovada')fail('Só se anulam credenciais aprovadas.');const why=text(reason,500);if(why.length<3)fail('Escreva o motivo da anulação.');
 const at=meta.at||new Date().toISOString();Object.assign(c,{status:'Anulada',cancelledAt:at,cancelledBy:String(a.id),cancelledByName:text(a.name,120),cancelReason:why,updatedAt:at});c.history=[...(c.history||[]),{at,by:String(a.id),byName:text(a.name,120),action:'Anulada',reason:why}];return c}
const age=(c,now)=>(new Date(now)-new Date(c.approvedAt||c.updatedAt||c.at))/DAY;
/* O que cada pessoa vê: recusadas e à espera sempre; aprovadas/anuladas 1 mês (administrativas) ou 2 meses (CEO/Administração). */
function visible(s,a,now){if(!canUse(a))return[];const keep=isManager(a)?KEEP_MANAGER_DAYS:KEEP_STAFF_DAYS,mine=new Set(clinicsOf(s,a).map(c=>String(c.id)));
 return block(s).items.filter(c=>mine.has(String(c.clinicId))&&!c.purged&&((c.status==='Pendente'||c.status==='Recusada')||age(c,now)<=keep))}
function groups(s,a,now){const v=visible(s,a,now),by=(x,y)=>String(y.updatedAt||y.at).localeCompare(String(x.updatedAt||x.at));return{fix:v.filter(c=>c.status==='Recusada').sort(by),pending:v.filter(c=>c.status==='Pendente').sort(by),approved:v.filter(c=>c.status==='Aprovada'||c.status==='Anulada').sort((x,y)=>String(y.approvedAt).localeCompare(String(x.approvedAt)))}}
/* Ao fim de 2 meses: apaga nome do utente e tratamentos (aprovadas, anuladas e recusadas sem correção). Devolve quantas mudou. */
function purge(s,now){let n=0;for(const c of block(s).items){if(c.purged||c.status==='Pendente')continue;if(age(c,now)>KEEP_MANAGER_DAYS){c.patient='';c.lines=[];c.purged=true;c.review=c.review?{...c.review,reason:''}:null;c.history=(c.history||[]).map(h=>({...h,reason:h.reason?'(apagado)':h.reason}));n++}}return n}
/* Avisos: CEO/Administração — à espera de aprovação; administrativa — recusadas para corrigir (das suas clínicas). */
function pending(s,a){return isManager(a)?block(s).items.filter(c=>c.status==='Pendente'&&canClinic(s,a,c.clinicId)):[]}
function toFix(s,a){return canUse(a)&&!isManager(a)?block(s).items.filter(c=>c.status==='Recusada'&&canClinic(s,a,c.clinicId)):[]}
/* ---------- Servidor: não confia no navegador ---------- */
const deny=m=>{throw Object.assign(Error(m),{guard:true})};
const blockOf=v=>{const b=v&&typeof v==='object'&&!Array.isArray(v)?copy(v):{};return{seq:b.seq&&typeof b.seq==='object'&&!Array.isArray(b.seq)?b.seq:{},items:Array.isArray(b.items)?b.items.filter(x=>x&&typeof x==='object'&&x.id):[]}};
/* state: clínicas e acordos (para validar). Administrativas: cada pedido novo ou correção é refeito aqui com as regras; o resto fica como estava. */
function guard(state,a,old,next,at=new Date().toISOString()){if(!canUse(a))deny('Sem acesso às credenciais.');const o=blockOf(old),n=blockOf(next),byId=new Map(o.items.map(x=>[String(x.id),x]));
 if(isManager(a)){const numbers=new Set(),seq={...o.seq};
  for(const [k,v] of Object.entries(n.seq)){if(!/^[A-Z]{2,5}-\d{4}$/.test(k)||!Number.isInteger(v)||v<0)deny('Contador de credenciais inválido.');seq[k]=Math.max(Number(o.seq[k])||0,v)}
  const items=[...n.items];for(const x of o.items)if(!n.items.some(y=>String(y.id)===String(x.id)))items.push(x);
  for(const x of items){const p=byId.get(String(x.id));if(p?.number&&x.number!==p.number)deny('O número de uma credencial não se altera.');if(x.number){if(!/^[A-Z]{2,5}-\d{4}-\d{4,}$/.test(x.number))deny('Número de credencial inválido.');if(numbers.has(x.number))deny('Número de credencial repetido: '+x.number+'.');numbers.add(x.number);const key=x.number.replace(/-\d+$/,''),num=Number(x.number.split('-').pop());if(!p?.number&&num<=(Number(o.seq[key])||0)&&!o.items.some(y=>y.number===x.number))deny('Número de credencial já usado: '+x.number+'.');if(num>(seq[key]||0))seq[key]=num}}
  return{seq,items:items.slice(0,5000)}}
 const s={...state,credentials:copy(o)};
 for(const x of n.items){const p=byId.get(String(x.id));
  if(!p){if(String(x.by)!==String(a.id)||x.status!=='Pendente'||x.number)deny('Só pode enviar pedidos seus, à espera de aprovação.');try{request(s,a,{clinicId:x.clinicId,patient:x.patient,agreementId:x.agreementId,insurerAsked:x.insurerAsked,lines:x.lines},{id:x.id,at})}catch(e){if(!e.credentialsDomain)throw e;deny(e.message)}continue}
  if(JSON.stringify(p)===JSON.stringify(x))continue;
  if(!canClinic(s,a,p.clinicId))continue;/* de outra clínica: o navegador não a recebeu; fica como estava */
  if(p.status==='Pendente'&&x.status==='Pendente'&&!x.number){if(FIELDS.every(f=>value(x,f)===value(p,f)))continue;/* só metadados diferentes: fica como estava */try{edit(s,a,x.id,{patient:x.patient,agreementId:x.agreementId,insurerAsked:x.insurerAsked,lines:x.lines},{at})}catch(e){if(!e.credentialsDomain)throw e;deny(e.message)}continue}
  if(p.status==='Recusada'&&x.status==='Pendente'&&!x.number){try{resubmit(s,a,x.id,{patient:x.patient,agreementId:x.agreementId,insurerAsked:x.insurerAsked,lines:x.lines},{at})}catch(e){if(!e.credentialsDomain)throw e;deny(e.message)}continue}
  deny('Só a Administração/CEO aprovam, recusam ou anulam credenciais.')}
 return s.credentials}
/* Servidor, ao ler: cada pessoa recebe só o que pode ver (as administrativas só as suas clínicas e 1 mês das aprovadas). */
function redact(state,a,v,now=new Date().toISOString()){const b=blockOf(v);if(!canUse(a))return{seq:{},items:[]};const s={...state,credentials:b},keep=new Set(visible(s,a,now).map(c=>String(c.id)));
 return{seq:isManager(a)?b.seq:{},items:b.items.filter(c=>keep.has(String(c.id))).map(c=>age(c,now)>KEEP_MANAGER_DAYS&&c.status!=='Pendente'?{...c,patient:'',lines:[]}:c)}}
return{LINES,KEEP_STAFF_DAYS,KEEP_MANAGER_DAYS,CODES,FIELDS,LABEL,role,isManager,canUse,clinicsOf,canClinic,code,agreements,block,clean,request,resubmit,edit,refuse,approve,cancel,visible,groups,purge,pending,toFix,present,guard,redact}});
