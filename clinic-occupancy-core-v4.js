/* «Ocupação da clínica» — regras (puras, testáveis no navegador e no servidor).
   - A ficha da clínica diz quantos gabinetes médicos e zonas de fisioterapia tem (com nome opcional) e o horário.
   - A ocupação divide o horário da clínica em espaços de 30 minutos.
   - Zonas de fisioterapia: só técnicos; horário igual todas as semanas (um por dia da semana, sem alterações por dia).
   - Gabinetes médicos: médicos e técnicos; semana tipo + alterações num dia concreto.
   - CEO/Administração gravam logo. Administrativas e Call Center enviam pedidos que ficam «Pendente» até o
     CEO/Administração aprovar (até lá vale a ocupação anterior).
   - Pessoa em dois espaços à mesma hora, ou ausente (férias/ausência aprovadas): só avisa, não bloqueia.
   Dados: state.clinicOccupancy = { [clínica]: { week:{ '1':{ 'office:1':{ '08:00':'id' } } }, days:{ 'aaaa-mm-dd':{…} }, requests:[…] } } */
(function(root){'use strict';
const SLOT=30,DAYKEYS=['sun','mon','tue','wed','thu','fri','sat'],WEEK=[1,2,3,4,5,6,0],WEEKDAY_LABEL=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''));
const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const toMin=t=>{const m=/^(\d{2}):(\d{2})$/.exec(String(t||''));return m?Number(m[1])*60+Number(m[2]):NaN};
const fail=m=>{throw Object.assign(Error(m),{occupancy:true})};
/* «8h às 20h», «08:00-13:00 e 14:00-20:00», «9h30 – 19h», «Encerrado» → [[início,fim] em minutos]. */
function parseHours(text){const t=String(text||'').toLowerCase();if(!t.trim()||/encerrad|fechad/.test(t))return[];const times=[];const re=/(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?)?/g;let m;while((m=re.exec(t))){const h=Number(m[1]),mi=Number(m[2]||0);if(h<=24&&mi<60)times.push(h*60+mi)}const out=[];for(let i=0;i+1<times.length;i+=2){const a=times[i],b=times[i+1];if(b>a)out.push([a,b])}return out}
function weekday(date){return new Date(String(date)+'T12:00:00Z').getUTCDay()}
function clinicOf(s,cid){return(s.clinics||[]).find(c=>String(c.id)===String(cid))||null}
function hoursFor(clinic,wd){return parseHours(clinic?.hours?.[DAYKEYS[wd]])}
/* Espaços de 30 min dentro do horário da clínica nesse dia da semana. */
function slots(clinic,wd){const out=[];for(const [a,b] of hoursFor(clinic,wd))for(let m=Math.ceil(a/SLOT)*SLOT;m+SLOT<=b;m+=SLOT)out.push(hhmm(m));return out}
const count=v=>Math.max(0,Math.min(30,Math.floor(Number(v)||0)));
function spaces(clinic){const r=clinic?.rooms||{},out=[];for(let i=1;i<=count(r.offices);i++)out.push({id:'office:'+i,type:'office',n:i,label:String(r.officeNames?.[i-1]||'').trim()||'Gabinete '+i});for(let i=1;i<=count(r.zones);i++)out.push({id:'zone:'+i,type:'zone',n:i,label:String(r.zoneNames?.[i-1]||'').trim()||'Zona '+i});return out}
function kind(p){const r=norm(p?.role||p?.kind);return /MEDIC|DOCTOR/.test(r)?'doctor':/TECNIC|THERAP|TERAPEUT|FISIOTER|ENFERM|OSTEOPAT|NUTRI|PSIC/.test(r)?'therapist':null}
function clinicIds(p){return[...(p?.clinics||[]),...(p?.clinicIds||[]),p?.clinic,p?.clinicId].filter(Boolean).map(String)}
function people(s){return[...new Map([...(s.users||[]),...Object.entries(s.employees||{}).map(([id,p])=>({...p,id:p?.id||id}))].filter(p=>p&&p.id!=null).map(p=>[String(p.id),{...(s.users||[]).find(x=>String(x.id)===String(p.id)),...p}])).values()]}
/* Quem pode ocupar: gabinetes → médicos e técnicos; zonas → só técnicos. Só pessoas ativas da clínica. */
function eligible(s,cid,type){return people(s).filter(p=>p.active!==false&&!p._new&&norm(p.role)!=='SOCIO'&&clinicIds(p).includes(String(cid))&&(type==='zone'?kind(p)==='therapist':!!kind(p))).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt'))}
function bucket(s,cid){s.clinicOccupancy||={};const b=s.clinicOccupancy[cid]||={};b.week||={};b.days||={};b.requests||=[];return b}
function peek(s,cid){const b=s.clinicOccupancy?.[cid]||{};return{week:b.week||{},days:b.days||{},requests:b.requests||[]}}
/* Ocupação em vigor num dia: zonas da semana tipo; gabinetes com a alteração do dia (se houver), senão a semana tipo. */
function effective(s,cid,date){const c=clinicOf(s,cid),b=peek(s,cid),wd=weekday(date),wk=b.week[wd]||{},day=b.days[date]||{},out={};for(const sp of spaces(c)){const base=wk[sp.id]||{};out[sp.id]=sp.type==='office'&&day[sp.id]?{...day[sp.id]}:{...base}}return out}
function weekGrid(s,cid,wd){const c=clinicOf(s,cid),wk=peek(s,cid).week[wd]||{},out={};for(const sp of spaces(c))out[sp.id]={...(wk[sp.id]||{})};return out}
function onLeave(s,emp,date){return(s.leave||[]).some(x=>String(x?.employeeId??x?.userId)===String(emp)&&norm(x?.status)==='APROVADO'&&(Array.isArray(x.days)&&x.days.length?x.days.includes(date):(isDate(x.start)&&String(x.start)<=date&&date<=String(x.end||x.start))))}
/* Avisos (não bloqueiam): mesma pessoa em dois espaços à mesma hora; pessoa ausente nesse dia; pessoa fora do perfil do espaço. */
function warnings(s,cid,grid,date){const c=clinicOf(s,cid),sp=new Map(spaces(c).map(x=>[x.id,x])),out=[],seen=new Map(),names=new Map(people(s).map(p=>[String(p.id),p.name||String(p.id)]));
 for(const [space,cells] of Object.entries(grid||{}))for(const [slot,emp] of Object.entries(cells||{})){if(!emp)continue;const k=emp+'@'+slot;if(seen.has(k)&&seen.get(k)!==space)out.push({type:'double',employeeId:emp,slot,text:names.get(String(emp))+' está em '+sp.get(seen.get(k))?.label+' e '+sp.get(space)?.label+' às '+slot});else seen.set(k,space)}
 /* outras clínicas no mesmo dia */
 if(date)for(const [ocid] of Object.entries(s.clinicOccupancy||{})){if(String(ocid)===String(cid))continue;const other=effective(s,ocid,date),oc=clinicOf(s,ocid);for(const cells of Object.values(other))for(const [slot,emp] of Object.entries(cells||{}))if(emp&&seen.has(emp+'@'+slot))out.push({type:'double',employeeId:emp,slot,text:names.get(String(emp))+' também está em '+(oc?.name||ocid)+' às '+slot})}
 if(date){const used=new Set([...seen.keys()].map(k=>k.split('@')[0]));for(const emp of used)if(onLeave(s,emp,date))out.push({type:'leave',employeeId:emp,text:names.get(String(emp))+' está de férias/ausência aprovada neste dia'})}
 const uniq=new Map();for(const w of out)uniq.set(w.text,w);return[...uniq.values()]}
function managerRole(a){return['CEO','ADMINISTRACAO'].includes(norm(a?.role))}
function requesterRole(a){const r=norm(a?.role);return /ADMINISTRATIV/.test(r)&&r!=='ADMINISTRACAO'||/CALL ?CENTER|CALLCENTER|RECE[CP]/.test(r)}
/* 'direct' = grava logo; 'request' = envia para aprovação; null = só ver. */
function editMode(a,cid){if(!a||a.active===false||a.readOnly)return null;if(managerRole(a))return norm(a.role)==='CEO'||!cid||!clinicIds(a).length||clinicIds(a).includes(String(cid))?'direct':null;if(requesterRole(a)&&(!cid||clinicIds(a).includes(String(cid))))return'request';return null}
function cleanCells(s,cid,cells,{scope}){const c=clinicOf(s,cid);if(!c)fail('Clínica desconhecida.');const sp=new Map(spaces(c).map(x=>[x.id,x])),ok={};
 for(const [space,row] of Object.entries(cells||{})){const x=sp.get(space);if(!x)fail('Espaço inexistente na ficha da clínica.');if(scope==='day'&&x.type==='zone')fail('As zonas de fisioterapia têm o mesmo horário todas as semanas: altere-as na semana tipo.');const allowed=new Set(eligible(s,cid,x.type).map(p=>String(p.id)));ok[space]={};
  for(const [slot,emp] of Object.entries(row||{})){if(!/^\d{2}:\d{2}$/.test(slot)||toMin(slot)%SLOT)fail('Hora inválida: os espaços são de 30 em 30 minutos.');if(emp&&!allowed.has(String(emp)))fail(x.type==='zone'?'Nas zonas de fisioterapia só podem estar técnicos desta clínica.':'Nos gabinetes só podem estar médicos e técnicos desta clínica.');ok[space][slot]=emp?String(emp):''}}
 return ok}
function target(s,cid,ch){const b=bucket(s,cid);if(ch.scope==='week'){if(!WEEK.includes(Number(ch.weekday)))fail('Dia da semana inválido.');return b.week[ch.weekday]||={}}if(!isDate(ch.date))fail('Data inválida.');return b.days[ch.date]||={}}
function write(s,cid,ch,cells){const t=target(s,cid,ch);for(const [space,row] of Object.entries(cells)){t[space]||={};for(const [slot,emp] of Object.entries(row)){if(emp)t[space][slot]=emp;else delete t[space][slot]}if(!Object.keys(t[space]).length)delete t[space]}
 /* gabinetes num dia: se ficar igual à semana tipo, deixa de ser alteração */
 if(ch.scope==='day'){const b=bucket(s,cid),wk=b.week[weekday(ch.date)]||{};for(const space of Object.keys(t))if(JSON.stringify(t[space])===JSON.stringify(wk[space]||{}))delete t[space];if(!Object.keys(t).length)delete b.days[ch.date]}}
/* Alteração: {clinicId, scope:'week'|'day', weekday|date, cells:{espaço:{hora:pessoa|''}}, note} */
function change(s,actor,ch,{now=new Date().toISOString(),id}={}){const cid=String(ch?.clinicId||''),mode=editMode(actor,cid);if(!mode)fail('Sem autorização para alterar a ocupação desta clínica.');const scope=ch.scope==='day'?'day':'week';const cells=cleanCells(s,cid,ch.cells,{scope});if(!Object.keys(cells).length)fail('Não há alterações.');const base={clinicId:cid,scope,...(scope==='week'?{weekday:Number(ch.weekday)}:{date:ch.date})};
 if(mode==='direct'){write(s,cid,base,cells);audit(s,actor,'Ocupação alterada',{...base});return{status:'Aplicado'}}
 const b=bucket(s,cid);if(scope==='week')target(s,cid,base);else if(!isDate(base.date))fail('Data inválida.');const r={id:id||'occ-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),...base,cells,note:String(ch.note||'').slice(0,300),status:'Pendente',by:String(actor.id),at:now};b.requests.unshift(r);b.requests=b.requests.slice(0,300);audit(s,actor,'Pedido de alteração da ocupação',{...base,request:r.id});return{status:'Pendente',request:r}}
function decide(s,actor,cid,reqId,approve,{now=new Date().toISOString(),reason=''}={}){if(editMode(actor,cid)!=='direct')fail('Só o CEO/Administração aprova alterações da ocupação.');const b=bucket(s,cid),r=b.requests.find(x=>x.id===reqId);if(!r)fail('Pedido não encontrado.');if(r.status!=='Pendente')fail('Este pedido já foi decidido.');const why=String(reason||'').trim().slice(0,500);if(!approve&&why.length<3)fail('Indique o motivo da recusa.');if(approve){const cells=cleanCells(s,cid,r.cells,{scope:r.scope});write(s,cid,r,cells)}r.status=approve?'Aprovado':'Recusado';r.decidedBy=String(actor.id);r.decidedAt=now;if(why)r.decisionNote=why;audit(s,actor,approve?'Pedido de ocupação aprovado':'Pedido de ocupação recusado',{clinicId:cid,request:reqId});return r}
function pending(s,actor){const out=[];for(const [cid,b] of Object.entries(s.clinicOccupancy||{}))if(editMode(actor,cid)==='direct')for(const r of b.requests||[])if(r.status==='Pendente')out.push({...r,clinicId:cid});return out}
function audit(s,actor,action,detail){s.audit||=[];s.audit.unshift({at:new Date().toISOString(),by:String(actor?.id||''),module:'Ocupação da clínica',action,detail})}
/* Onde está uma pessoa num dia (para «O meu horário»): blocos contínuos por espaço. */
function personDay(s,emp,date){const out=[];for(const cid of Object.keys(s.clinicOccupancy||{})){const c=clinicOf(s,cid);if(!c)continue;const sp=new Map(spaces(c).map(x=>[x.id,x])),grid=effective(s,cid,date);for(const [space,cells] of Object.entries(grid)){const mine=Object.keys(cells).filter(t=>String(cells[t])===String(emp)).sort();let cur=null;for(const t of mine){const m=toMin(t);if(cur&&cur.end===m)cur.end=m+SLOT;else{cur={clinicId:cid,clinicName:c.name||cid,space,label:sp.get(space)?.label||space,start:m,end:m+SLOT};out.push(cur)}}}}return out.map(x=>({...x,from:hhmm(x.start),to:hhmm(x.end)})).sort((a,b)=>a.start-b.start)}
const api={SLOT,DAYKEYS,WEEK,WEEKDAY_LABEL,parseHours,weekday,slots,spaces,eligible,effective,weekGrid,warnings,onLeave,editMode,change,decide,pending,personDay,hhmm,toMin,kind};
root.GSClinicOccupancyCore=api;if(typeof module!=='undefined')module.exports=api})(typeof window!=='undefined'?window:globalThis);
