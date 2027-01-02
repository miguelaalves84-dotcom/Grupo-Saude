/* Contabilidade — resumo mensal para a contabilidade (de 26 do mês anterior a 25) e pacote com comprovativos.
   Só CEO e Administração. Cada clínica tem a sua contabilidade (nome + email), definida aqui. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSAccounting=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const ISO=/^\d{4}-\d{2}-\d{2}$/,MONTH=/^\d{4}-\d{2}$/;
function fail(m){throw Error(m)}
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
const clinicsOf=p=>[...new Set([...(p.clinics||[]),...(p.clinicIds||[]),p.clinicId,p.clinic].filter(Boolean).map(String))];
const manager=s=>{const me=person(s,s.currentUser);return String(s.currentUser)==='u1'||me.active!==false&&['CEO','ADMINISTRACAO'].includes(N(me.role||me.kind))};
function guard(s){if(!manager(s))fail('Contabilidade: reservada ao CEO e à Administração.')}
/* período: de 26 do mês anterior a 25 do mês escolhido */
function period(month){if(!MONTH.test(String(month)))fail('Mês inválido.');const y=+month.slice(0,4),m=+month.slice(5,7),py=m===1?y-1:y,pm=m===1?12:m-1,p=n=>String(n).padStart(2,'0');return{month,from:`${py}-${p(pm)}-26`,to:`${y}-${p(m)}-25`}}
const T=d=>new Date(d+'T12:00:00Z');
function days(a,b){const out=[];for(let t=T(a);t<=T(b);t.setUTCDate(t.getUTCDate()+1))out.push(t.toISOString().slice(0,10));return out}
/* contabilidades: s.clinicAccounting = {clinicId:{name,email}} */
function accountants(s){const list=new Map();for(const c of(s.clinics||[]).filter(c=>c.active!==false)){const a=(s.clinicAccounting||{})[c.id]||{},key=String(a.name||'').trim()||'Sem contabilidade definida';if(!list.has(key))list.set(key,{name:key,email:String(a.email||''),clinics:[]});const g=list.get(key);g.clinics.push(String(c.id));if(!g.email&&a.email)g.email=a.email}return[...list.values()]}
function setAccountant(s,clinicId,{name,email}){guard(s);if(!(s.clinics||[]).some(c=>String(c.id)===String(clinicId)))fail('Clínica desconhecida.');const n=String(name||'').trim(),e=String(email||'').trim();if(n.length>120)fail('Nome demasiado longo.');if(e&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))fail('Email da contabilidade inválido.');(s.clinicAccounting||={})[String(clinicId)]={name:n,email:e,updatedAt:new Date().toISOString(),by:String(s.currentUser)};return s.clinicAccounting[clinicId]}
/* ausências aprovadas */
const owner=x=>String(x.employeeId||x.userId||x.user||'');
const leaveDays=x=>Array.isArray(x.days)?x.days.filter(d=>ISO.test(d)):x.start&&ISO.test(x.start)?days(x.start,ISO.test(x.end||'')?x.end:x.start):[];
function kind(x){const t=N(x.type||'Férias');if(N(x.status||'Pendente')!=='APROVADO'||x.changeOf||t.includes('ALTERACAO'))return'';if(/SEM VENCIMENTO|LSV/.test(t))return'lsv';if(/BAIXA/.test(t))return'sick';if(/FERIAS/.test(t))return'vacation';if(/INJUSTIFIC/.test(t))return'unjustified';return'justified'}
const fmt=d=>d.slice(8,10)+'/'+d.slice(5,7);
function ranges(list){list=[...new Set(list)].sort();const out=[];for(const d of list){const l=out.at(-1);if(l&&T(l[1]).getTime()+864e5===T(d).getTime())l[1]=d;else out.push([d,d])}return out.map(([a,b])=>a===b?fmt(a):fmt(a)+' a '+fmt(b)).join(', ')}
/* resumo por colaborador */
function summary(s,{month,accountant='',clinicId=''},now=new Date().toISOString()){guard(s);const P=period(month),inP=new Set(days(P.from,P.to)),today=now.slice(0,10),core=globalThis.GSAttendanceCore,acc=accountants(s);
 let want=(s.clinics||[]).filter(c=>c.active!==false).map(c=>String(c.id));if(accountant){const g=acc.find(a=>a.name===accountant);if(!g)fail('Contabilidade desconhecida.');want=g.clinics}if(clinicId)want=want.filter(c=>c===String(clinicId));
 const ids=[...new Set([...(s.users||[]).map(p=>String(p.id)),...Object.keys(s.employees||{})])],people=ids.map(id=>person(s,id)).filter(p=>!p._new&&String(p.id)!=='u1'&&N(p.role||p.kind)!=='CEO'&&clinicsOf(p).some(c=>want.includes(c))).filter(p=>{const h=p.hr||{},adm=h.admissionDate||p.admissionDate||'',dep=h.departureDate||p.departureDate||'';if(adm&&adm>P.to)return false;if(dep&&dep<P.from)return false;return p.active!==false||dep&&dep>=P.from}).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-PT'));
 const rows=people.map(p=>{const cid=clinicsOf(p).find(c=>want.includes(c)),h=p.hr||{},hol=y=>{try{return core?.holidays(s,cid,y)||new Set()}catch{return new Set()}},workday=d=>{const w=T(d).getUTCDay();return w!==0&&w!==6&&!hol(d.slice(0,4)).has(d)};
  const by={vacation:[],lsv:[],sick:[],justified:[],unjustified:[]};for(const x of s.leave||[]){if(owner(x)!==p.id)continue;const k=kind(x);if(!k)continue;for(const d of leaveDays(x))if(inP.has(d))by[k].push(d)}
  const absent=new Set([...by.vacation,...by.lsv,...by.sick,...by.justified,...by.unjustified]),entries=(s.timeEntries||[]).filter(x=>owner(x)===p.id&&inP.has(String(x.at||'').slice(0,10))),worked=new Set(entries.map(x=>String(x.at).slice(0,10)));
  const admD=h.admissionDate||p.admissionDate||'',depD=h.departureDate||p.departureDate||'';let minutes=0,expected=0,pending=[];for(const d of inP){if(worked.has(d)){try{minutes+=Number(core?.summary(s,p,'',d,now)?.minutes)||0}catch{}}if(!workday(d)||absent.has(d)||admD&&d<admD||depD&&d>depD)continue;let sh=null;try{sh=core?.schedule(s,p,cid,d)}catch{}if(sh&&!sh.off){expected+=Number(sh.expectedMinutes)||0;if(d<today&&!worked.has(d))pending.push(d)}}
  const plus=(s.timeOccurrences||[]).filter(x=>owner(x)===p.id&&N(x.status)==='APROVADA'&&Number(x.approvedExtraMinutes)>0&&inP.has(String(x.at).slice(0,10))).reduce((n,x)=>n+Number(x.approvedExtraMinutes),0);
  const used=(s.hourBank?.uses||[]).filter(x=>String(x.employeeId)===p.id&&x.status==='Aprovado'&&inP.has(String(x.date||x.at||'').slice(0,10))).reduce((n,x)=>n+Number(x.minutes||0),0);
  const away=(core?.extraordinary?core.extraordinary(s,p.id):[]).filter(x=>inP.has(x.date)).reduce((n,x)=>n+x.discountMinutes,0);
  const adm=h.admissionDate||p.admissionDate||'',dep=h.departureDate||p.departureDate||'',notes=[];if(adm&&inP.has(adm))notes.push('Admissão a '+fmt(adm)+'/'+adm.slice(0,4));if(dep&&inP.has(dep))notes.push('Saída a '+fmt(dep)+'/'+dep.slice(0,4));const duo=h.duodecimos===true||h.duodecimos==='Sim'?'Sim':h.duodecimos===false||h.duodecimos==='Não'?'Não':'—';if(duo==='Sim'&&notes.length)notes.push('subsídios em duodécimos');
  const wd=l=>l.filter(workday).length,sickDays=[...new Set(by.sick)];
  return{id:p.id,name:p.name||'Colaborador',number:h.employeeNumber||p.employeeNumber||'',nif:h.nif||p.nif||'',clinicId:cid,duodecimos:duo,daysWorked:worked.size,hoursWorked:Math.round(minutes/6)/10,hoursExpected:Math.round(expected/6)/10,bankPlus:Math.round(plus/6)/10,bankMinus:Math.round((used+away)/6)/10,vacation:wd(by.vacation),vacationRange:ranges(by.vacation),lsv:wd(by.lsv),lsvRange:ranges(by.lsv),justified:wd(by.justified),justifiedRange:ranges(by.justified),unjustified:wd(by.unjustified),unjustifiedRange:ranges(by.unjustified),discountHours:Math.round(away/6)/10,sick:sickDays.length,sickRange:ranges(sickDays),pending:pending.length,pendingRange:ranges(pending),notes:notes.join('; ')}});
 return{...P,rows,count:rows.length,changes:rows.filter(r=>r.notes).length}}
/* documentos do período (comprovativos) para o pacote */
function documents(s,{month,ids}){guard(s);const P=period(month),inP=new Set(days(P.from,P.to)),want=new Set(ids.map(String)),out=[];
 for(const x of s.leave||[]){if(!want.has(owner(x))||!kind(x)||kind(x)==='vacation')continue;if(!leaveDays(x).some(d=>inP.has(d)))continue;for(const f of[x.document,x.proof,...(x.documents||[])].filter(f=>f?.dataUrl))out.push({employeeId:owner(x),type:x.type||'Ausência',name:f.name||'documento.pdf',dataUrl:f.dataUrl})}
 for(const o of s.timeOccurrences||[]){if(!want.has(owner(o))||!o.evidence?.dataUrl||!inP.has(String(o.at||'').slice(0,10)))continue;out.push({employeeId:owner(o),type:'Comprovativo de ponto',name:o.evidence.name||'comprovativo.pdf',dataUrl:o.evidence.dataUrl})}
 return out}
const COLUMNS=[['name','Colaborador'],['number','N.º'],['nif','NIF'],['duodecimos','Duodécimos'],['daysWorked','Dias trabalhados'],['hoursWorked','Horas trabalhadas'],['hoursExpected','Horas esperadas'],['bankPlus','Banco + (h)'],['bankMinus','Banco − (h)'],['vacation','Férias (dias úteis)'],['lsv','Licença sem vencimento (dias úteis)'],['justified','Falta justificada'],['unjustified','Falta injustificada'],['discountHours','A descontar (h)'],['sick','Baixa (dias seguidos)'],['pending','Por resolver (dias sem registo)'],['notes','Observações']];
return{period,accountants,setAccountant,summary,documents,COLUMNS,manager,guard,ranges}});
