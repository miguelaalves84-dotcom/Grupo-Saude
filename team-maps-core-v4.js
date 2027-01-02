/* Mapas da equipa — regras (sem ecrã).
   Quem vê: CEO e Administração veem todas as clínicas; Administrativas só as clínicas a que estão atribuídas.
   Saldos de férias e alterações aos saldos: só CEO e Administração. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSTeamMaps=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const ISO=/^\d{4}-\d{2}-\d{2}$/;
function fail(m){throw Error(m)}
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
const clinicsOf=p=>[...new Set([...(p.clinics||[]),...(p.clinicIds||[]),p.clinicId,p.clinic].filter(Boolean).map(String))];
const allClinics=s=>(s.clinics||[]).filter(c=>c&&c.active!==false).map(c=>String(c.id));
/* acesso do utilizador atual */
function access(s){const me=person(s,s.currentUser),role=N(me.role||me.kind);if(me.active===false)return{ok:false,full:false,clinics:[]};
 /* a permissão «Mapas da equipa» pode ser retirada em Permissões */const perm=globalThis.RoleAccessAdminV4?.permission;if(perm&&String(s.currentUser)!=='u1'){let ok=true;try{ok=perm(s,'teamMaps')!==false}catch{}if(!ok)return{ok:false,full:false,clinics:[],role}}
 if(String(s.currentUser)==='u1'||role==='CEO'||role==='ADMINISTRACAO')return{ok:true,full:true,clinics:allClinics(s),role};
 if(role==='ADMINISTRATIVA'){const mine=clinicsOf(me),cl=allClinics(s).filter(c=>mine.includes(c));return{ok:cl.length>0,full:false,clinics:cl,role}}
 return{ok:false,full:false,clinics:[],role}}
function guard(s,needFull=false){const a=access(s);if(!a.ok)fail('Mapas da equipa: acesso reservado ao CEO, Administração e Administrativas.');if(needFull&&!a.full)fail('Só o CEO e a Administração podem ver e alterar saldos de férias.');return a}
const __notPartner=p=>String(p?.role||p?.kind||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase()!=='SOCIO'; /* perfil Sócio não é colaborador */function people(s,a,clinicId=''){return __people0(s,a,clinicId).filter(__notPartner)}
function __people0(s,a,clinicId=''){if(clinicId&&!a.clinics.includes(String(clinicId)))fail('Clínica não autorizada.');const want=clinicId?[String(clinicId)]:a.clinics,ids=[...new Set([...(s.users||[]).map(p=>String(p.id)),...Object.keys(s.employees||{})])];
 return ids.map(id=>person(s,id)).filter(p=>p.active!==false&&!p._new&&N(p.role||p.kind)!=='CEO'&&String(p.id)!=='u1'&&clinicsOf(p).some(c=>want.includes(c))).map(p=>({...p,clinicList:clinicsOf(p).filter(c=>want.includes(c))})).sort((x,y)=>String(x.name||'').localeCompare(String(y.name||''),'pt-PT'))}
/* datas */
const D=d=>{if(!ISO.test(String(d)))fail('Data inválida.');return new Date(d+'T12:00:00Z')};
const iso=t=>t.toISOString().slice(0,10);
function range(a,b){const out=[],last=D(b);if(last<D(a))fail('A data final é anterior à inicial.');if((last-D(a))/864e5>400)fail('Período máximo: 400 dias.');for(let t=D(a);t<=last;t.setUTCDate(t.getUTCDate()+1))out.push(iso(t));return out}
const monday=d=>{const t=D(d),w=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-w);return iso(t)};
const addDays=(d,n)=>{const t=D(d);t.setUTCDate(t.getUTCDate()+n);return iso(t)};
function holidays(s,cid,year){try{return(globalThis.GSAttendanceCore?.holidays(s,cid,year))||new Set()}catch{return new Set()}}
const weekday=d=>{const w=D(d).getUTCDay();return w!==0&&w!==6};
const workday=(s,cid,d)=>weekday(d)&&!holidays(s,cid,d.slice(0,4)).has(d);
/* ausências */
const owner=x=>String(x.employeeId||x.userId||x.user||'');
const leaveDays=x=>Array.isArray(x.days)?[...new Set(x.days)].filter(d=>ISO.test(d)):x.start&&ISO.test(x.start)?(()=>{try{return range(x.start,ISO.test(x.end||'')?x.end:x.start)}catch{return[]}})():[];
const changeReq=x=>!!x.changeOf||N(x.type).includes('ALTERACAO DE FERIAS');
function kind(x){const t=N(x.type||'Férias');if(/SEM VENCIMENTO|LSV/.test(t))return'lsv';if(/BAIXA/.test(t))return'sick';if(/FERIAS/.test(t))return'vacation';return'other'}
const LABEL={vacation:'Férias',sick:'Baixa',lsv:'Licença sem vencimento',other:'Ausência'};
function absenceMap(s,ids){const m=new Map(),want=new Set(ids.map(String));for(const x of s.leave||[]){if(changeReq(x)||N(x.status||'Pendente')!=='APROVADO')continue;const id=owner(x);if(!want.has(id))continue;for(const d of leaveDays(x)){const k=id+'|'+d;if(!m.has(k)||kind(x)==='sick')m.set(k,{kind:kind(x),label:LABEL[kind(x)],type:x.type||LABEL[kind(x)],id:x.id})}}return m}
/* horário de um dia: escala do mês, horário semanal ou horário fixo da ficha */
function shift(s,p,cid,d){const core=globalThis.GSAttendanceCore;if(core?.schedule){try{const v=core.schedule(s,p,cid,d);return v.off?{off:true}:{start:v.startTime,end:v.endTime,lunch:v.lunchStart?v.lunchStart+'–'+v.lunchEnd:''}}catch{return null}}
 const h=p.hr||{},r=s.monthlyRosters?.[d.slice(0,7)+'|'+cid]?.[p.id]?.days||{},v=r[d]??r[d.slice(8)]??r[Number(d.slice(8))]??h.weeklySchedule?.[D(d).getUTCDay()]??h.schedulesByClinic?.[cid]??h;
 if(v?.off===true)return{off:true};return v?.startTime&&v?.endTime?{start:v.startTime,end:v.endTime,lunch:v.lunchStart?v.lunchStart+'–'+v.lunchEnd:''}:null}
/* Mapa de horários (semana) */
function week(s,{start,clinicId=''}={}){const a=guard(s),first=monday(start||new Date().toISOString().slice(0,10)),days=Array.from({length:7},(_,i)=>addDays(first,i)),ps=people(s,a,clinicId),abs=absenceMap(s,ps.map(p=>p.id));
 const rows=ps.map(p=>{const cid=clinicId||p.clinicList[0];return{id:p.id,name:p.name||'Colaborador',role:p.profession||p.hr?.profession||p.role||'',clinicId:cid,days:days.map(d=>{const ab=abs.get(p.id+'|'+d);if(ab)return{date:d,kind:'absence',absence:ab.kind,text:ab.label};if(holidays(s,cid,d.slice(0,4)).has(d))return{date:d,kind:'holiday',text:'Feriado'};const sh=shift(s,p,cid,d);if(!sh)return{date:d,kind:'none',text:p.hr?.scheduleExempt===true?'Isento':'Sem horário'};if(sh.off)return{date:d,kind:'off',text:'Folga'};return{date:d,kind:'work',text:sh.start+'–'+sh.end,lunch:sh.lunch}})}});
 const totals=days.map((d,i)=>rows.filter(r=>r.days[i].kind==='work').length);
 return{start:first,end:days[6],days,rows,totals}}
/* Mapa de ausências por período */
function absences(s,{from,to,clinicId=''}={}){const a=guard(s);const days=range(from,to),ps=people(s,a,clinicId),abs=absenceMap(s,ps.map(p=>p.id)),entries=new Set((s.timeEntries||[]).filter(x=>x.type==='Entrada'&&x.at).map(x=>owner(x)+'|'+String(x.at).slice(0,10)));
 const rows=ps.map(p=>{const cid=clinicId||p.clinicList[0],r={id:p.id,name:p.name||'Colaborador',role:p.profession||p.hr?.profession||p.role||'',clinicId:cid,workDays:0,worked:0,vacation:0,lsv:0,sick:0,other:0,total:0};
  for(const d of days){if(!workday(s,cid,d))continue;r.workDays++;const ab=abs.get(p.id+'|'+d);if(ab){r[ab.kind]++;r.total++}else if(entries.has(p.id+'|'+d))r.worked++}return r});
 const sum=k=>rows.reduce((n,r)=>n+r[k],0),totals={workDays:sum('workDays'),worked:sum('worked'),vacation:sum('vacation'),lsv:sum('lsv'),sick:sum('sick'),other:sum('other'),total:sum('total')};
 return{from,to,rows,totals}}
/* atalhos de período */
function period(key,today=new Date().toISOString().slice(0,10)){const y=+today.slice(0,4),m=+today.slice(5,7),pad=n=>String(n).padStart(2,'0'),last=(yy,mm)=>new Date(Date.UTC(yy,mm,0)).getUTCDate();
 if(key==='month')return{from:`${y}-${pad(m)}-01`,to:`${y}-${pad(m)}-${pad(last(y,m))}`};
 if(key==='prev'){const yy=m===1?y-1:y,mm=m===1?12:m-1;return{from:`${yy}-${pad(mm)}-01`,to:`${yy}-${pad(mm)}-${pad(last(yy,mm))}`}}
 if(key==='quarter'){const q=Math.floor((m-1)/3)*3+1;return{from:`${y}-${pad(q)}-01`,to:`${y}-${pad(q+2)}-${pad(last(y,q+2))}`}}
 if(key==='year')return{from:`${y}-01-01`,to:`${y}-12-31`};
 fail('Período desconhecido.')}
/* exportação para Excel (CSV com ; e BOM, abre direto no Excel em português) */
function csv(head,rows){const q=v=>{const t=String(v??'');const safe=/^[=+\-@\t\r]/.test(t)?"'"+t:t;return/[;"\n]/.test(safe)?'"'+safe.replace(/"/g,'""')+'"':safe};return'﻿'+[head,...rows].map(r=>r.map(q).join(';')).join('\r\n')}
/* ===== Saldos de férias e férias coletivas (só CEO/Administração) ===== */
function regime(s,p){const name=p.hr?.contractType||p.contractType||'',t=(s.contractTypes||[]).find(x=>x.name===name||String(x.id)===String(name));if(t?.regime)return t.regime;const n=String(name).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();return/presta/.test(n)?'independent':/sem termo/.test(n)?'employment':/termo/.test(n)?'fixed':''}
const staff=(s,a,clinicId)=>people(s,a,clinicId).filter(p=>['employment','fixed'].includes(regime(s,p)));
const balFn=()=>{const f=globalThis.HRLeaveV4?.balance;if(!f)fail('Regras de férias indisponíveis.');return f};
function balances(s,{year=new Date().getFullYear(),clinicId=''}={},bal=balFn()){const a=guard(s,true),ps=people(s,a,clinicId);
 const rows=staff(s,a,clinicId).map(p=>{const b=bal(s,p.id,year);return{id:p.id,name:p.name||'Colaborador',role:p.profession||p.hr?.profession||p.role||'',contract:regime(s,p)==='fixed'?'A termo':'Sem termo',base:b.base??b.entitled,extra:b.extra||0,carried:b.carried||0,corrected:!!b.corrected,entitled:b.entitled,enjoyed:b.enjoyed,booked:b.booked,toEnjoy:b.toEnjoy,toBook:b.toBook,pending:b.pending}});
 return{year:String(year),rows,without:ps.filter(p=>!regime(s,p)).map(p=>({id:p.id,name:p.name}))}}
const KINDS={grant:'Dias concedidos',correct:'Direito corrigido',carry:'Saldo transitado'};
function uid(p){return p+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8)}
function audit(s,by,action,detail,employeeId=''){(s.audit||=[]).unshift({id:uid('aud'),at:new Date().toISOString(),by,userId:by,module:'Saldos de férias',action,detail,employeeId})}
function adjust(s,{employeeId,year,kind,days,reason}){const a=guard(s,true);if(!KINDS[kind])fail('Tipo de ajuste inválido.');const y=Number(year),d=Number(days);if(!Number.isInteger(y)||y<2000||y>2100)fail('Ano inválido.');
 if(!Number.isFinite(d)||Math.round(d*2)!==d*2)fail('Indique os dias (pode usar meios dias).');if(kind==='grant'&&(d===0||Math.abs(d)>30))fail('Dias concedidos: entre -30 e 30, diferente de zero.');if(kind!=='grant'&&(d<0||d>60))fail('Dias: entre 0 e 60.');
 const why=String(reason||'').trim();if(why.length<3)fail('Indique o motivo.');if(!staff(s,a).some(p=>p.id===String(employeeId)))fail('Colaborador fora do seu âmbito ou sem contrato de trabalho.');
 const x={id:uid('vadj'),employeeId:String(employeeId),year:String(y),kind,days:d,reason:why.slice(0,500),by:String(s.currentUser),at:new Date().toISOString()};((s.vacationAdmin||={}).adjustments||=[]).push(x);audit(s,x.by,KINDS[kind],`${d} dia(s) em ${y}: ${x.reason}`,x.employeeId);return x}
function history(s,employeeId,year){guard(s,true);return(s.vacationAdmin?.adjustments||[]).filter(x=>String(x.employeeId)===String(employeeId)&&(!year||String(x.year)===String(year))).sort((a,b)=>String(b.at).localeCompare(String(a.at))).map(x=>({...x,label:KINDS[x.kind]||x.kind}))}
/* transitar: o que ficou por gozar no ano anterior passa para o ano indicado (substitui uma transição anterior) */
function carryOver(s,{year,clinicId=''},bal=balFn()){const a=guard(s,true),y=Number(year);if(!Number.isInteger(y))fail('Ano inválido.');let n=0;const out=[];
 for(const p of staff(s,a,clinicId)){const prev=bal(s,p.id,y-1),left=Math.max(0,Number(prev.toEnjoy)||0),had=(s.vacationAdmin?.adjustments||[]).some(x=>x.kind==='carry'&&String(x.year)===String(y)&&String(x.employeeId)===p.id);if(!left&&!had)continue;out.push(adjust(s,{employeeId:p.id,year:y,kind:'carry',days:left,reason:`Transitado de ${y-1} (por gozar)`}));n++}
 return{count:n,records:out}}
/* férias coletivas: só contratos de trabalho das clínicas escolhidas; quem já tem ausência ou não tem saldo é saltado */
function collective(s,{name,start,end,clinicIds=[]},bal=balFn()){const a=guard(s,true),title=String(name||'').trim();if(title.length<3)fail('Dê um nome (ex.: Natal).');const all=range(start,end);if(all.length>31)fail('Máximo de 31 dias seguidos.');
 const cl=[...new Set(clinicIds.map(String))];if(!cl.length)fail('Escolha pelo menos uma clínica.');if(cl.some(c=>!a.clinics.includes(c)))fail('Clínica não autorizada.');
 const ACTIVE=['APROVADO','PENDENTE'],id=uid('coll'),created=[],skipped=[],at=new Date().toISOString(),seen=new Set();
 for(const c of cl)for(const p of staff(s,a,c)){if(seen.has(p.id))continue;seen.add(p.id);const cid=clinicsOf(p).find(x=>cl.includes(x))||c,days=all.filter(d=>workday(s,cid,d));if(!days.length){skipped.push({id:p.id,name:p.name,reason:'Sem dias úteis no período'});continue}
  const clash=(s.leave||[]).find(v=>owner(v)===p.id&&ACTIVE.includes(N(v.status||'Pendente'))&&!changeReq(v)&&leaveDays(v).some(d=>days.includes(d)));if(clash){skipped.push({id:p.id,name:p.name,reason:'Já tem '+String(clash.type||'ausência').toLowerCase()+' nesses dias'});continue}
  const years=[...new Set(days.map(d=>d.slice(0,4)))],short=years.find(y=>{const b=bal(s,p.id,y);return days.filter(d=>d.startsWith(y)).length>(Number(b.entitled)||0)-(Number(b.approved)||0)-(Number(b.pending)||0)});if(short){skipped.push({id:p.id,name:p.name,reason:'Saldo de férias insuficiente em '+short});continue}
  const x={id:uid('leave'),employeeId:p.id,userId:p.id,clinicId:cid,type:'Férias',days,start:days[0],end:days.at(-1),status:'Aprovado',collectiveId:id,reason:'Férias coletivas: '+title,createdAt:at,createdBy:String(s.currentUser),reviewedAt:at,reviewedBy:String(s.currentUser)};(s.leave||=[]).unshift(x);created.push({id:p.id,name:p.name,leaveId:x.id,days:days.length})}
 const rec={id,name:title.slice(0,120),start,end,clinicIds:cl,created,skipped,by:String(s.currentUser),at};((s.vacationAdmin||={}).collective||=[]).unshift(rec);audit(s,rec.by,'Férias coletivas marcadas',`${rec.name}: ${created.length} colaborador(es), ${skipped.length} saltado(s)`);return rec}
function cancelCollective(s,id,reason){guard(s,true);const r=(s.vacationAdmin?.collective||[]).find(x=>x.id===id);if(!r)fail('Férias coletivas não encontradas.');if(r.cancelledAt)fail('Já foram anuladas.');const why=String(reason||'').trim();if(why.length<3)fail('Indique o motivo.');const at=new Date().toISOString();let n=0;
 for(const v of s.leave||[])if(v.collectiveId===id&&N(v.status)==='APROVADO'){v.status='Cancelado';v.cancelledAt=at;v.cancelledBy=String(s.currentUser);v.cancelReason=why;n++}r.cancelledAt=at;r.cancelledBy=String(s.currentUser);r.cancelReason=why;audit(s,r.cancelledBy,'Férias coletivas anuladas',`${r.name}: ${n} marcação(ões) — ${why}`);return n}
/* ===== Painel de ponto da gestão ===== */
function clockPanel(s,{from,to,clinicId=''}={},now=new Date().toISOString()){const a=guard(s),days=range(from,to),ps=people(s,a,clinicId),abs=absenceMap(s,ps.map(p=>p.id)),core=globalThis.GSAttendanceCore,today=now.slice(0,10),inRange=new Set(days);
 const byPerson=new Map();for(const x of s.timeEntries||[]){const d=String(x.at||'').slice(0,10);if(!inRange.has(d))continue;const id=owner(x);if(!byPerson.has(id))byPerson.set(id,[]);byPerson.get(id).push(x)}
 const rows=ps.map(p=>{const cid=clinicId||p.clinicList[0],list=(byPerson.get(p.id)||[]).filter(x=>!clinicId||String(x.clinic||x.clinicId||'')===String(clinicId)),dset=new Set(list.map(x=>String(x.at).slice(0,10)));let minutes=0;
  for(const d of dset){try{minutes+=Number(core?.summary(s,p,clinicId||'',d,now)?.minutes)||0}catch{}}
  let missing=0;for(const d of days){if(d>=today||dset.has(d)||abs.has(p.id+'|'+d)||!workday(s,cid,d))continue;const sh=shift(s,p,cid,d);if(sh&&!sh.off)missing++}
  const manual=list.filter(x=>x.managerEntry||x.sourceOccurrenceId).length,ex=(core?.extraordinary?core.extraordinary(s,p.id):[]).filter(x=>inRange.has(x.date));
  return{id:p.id,name:p.name||'Colaborador',role:p.profession||p.hr?.profession||p.role||'',clinicId:cid,records:list.length,days:dset.size,minutes,avg:dset.size?Math.round(minutes/dset.size):0,missing,manual,exits:ex.length,exitMinutes:ex.reduce((n,x)=>n+x.minutes,0)}});
 const clinics={};for(const r of rows){const c=clinics[r.clinicId]||={clinicId:r.clinicId,people:0,records:0,minutes:0,missing:0};c.people++;c.records+=r.records;c.minutes+=r.minutes;c.missing+=r.missing}
 const sum=k=>rows.reduce((n,r)=>n+r[k],0),wd=sum('days');return{from,to,rows,byClinic:Object.values(clinics),totals:{records:sum('records'),minutes:sum('minutes'),days:wd,avg:wd?Math.round(sum('minutes')/wd):0,missing:sum('missing'),manual:sum('manual'),exits:sum('exits')}}}
/* saídas extraordinárias da equipa no período */
function exits(s,{from,to,clinicId=''}={}){const a=guard(s),inRange=new Set(range(from,to)),core=globalThis.GSAttendanceCore;if(!core?.extraordinary)return[];const out=[];
 for(const p of people(s,a,clinicId))for(const x of core.extraordinary(s,p.id))if(inRange.has(x.date))out.push({...x,employeeId:p.id,name:p.name||'Colaborador'});return out.sort((x,y)=>String(y.from).localeCompare(String(x.from)))}
const hm=m=>{m=Math.round(Number(m)||0);const sign=m<0?'-':'';m=Math.abs(m);return sign+Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')};
return{clockPanel,exits,hm,regime,balances,adjust,history,carryOver,collective,cancelCollective,KINDS,access,guard,people,person,clinicsOf,range,monday,addDays,workday,kind,LABEL,absenceMap,shift,week,absences,period,csv,owner,leaveDays}});
