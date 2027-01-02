/* Segurança e Saúde no Trabalho — regras (sem ecrã). Só CEO e Administração.
   Medicina do Trabalho: só contratos de trabalho (a termo e sem termo). Periodicidade pela Lei 102/2009, art. 108.º:
   de 2 em 2 anos; anual para menores de 18 e maiores de 50; o médico do trabalho pode fixar outra (intervalMonths na ficha).
   Documentos da empresa: «X de Y tomaram conhecimento», lembrar quem falta (manual) e lembrete semanal automático. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSSST=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const ISO=/^\d{4}-\d{2}-\d{2}$/;
function fail(m){throw Error(m)}
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
const clinicsOf=p=>[...new Set([...(p.clinics||[]),...(p.clinicIds||[]),p.clinicId,p.clinic].filter(Boolean).map(String))];
const manager=s=>{const me=person(s,s.currentUser);return String(s.currentUser)==='u1'||me.active!==false&&['CEO','ADMINISTRACAO'].includes(N(me.role||me.kind))};
function guard(s){if(!manager(s))fail('Segurança e Saúde no Trabalho: reservado ao CEO e à Administração.')}
function regime(s,p){const name=p.hr?.contractType||p.contractType||'',t=(s.contractTypes||[]).find(x=>x.name===name||String(x.id)===String(name));if(t?.regime)return t.regime;const n=String(name).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();return/presta/.test(n)?'independent':/sem termo/.test(n)?'employment':/termo/.test(n)?'fixed':''}
const everyone=s=>[...new Set([...(s.users||[]).map(p=>String(p.id)),...Object.keys(s.employees||{})])].map(id=>person(s,id)).filter(p=>p.active!==false&&!p._new&&String(p.id)!=='u1'&&N(p.role||p.kind)!=='CEO');
const addMonths=(d,m)=>{const t=new Date(d+'T12:00:00Z'),day=t.getUTCDate();t.setUTCDate(1);t.setUTCMonth(t.getUTCMonth()+m);const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();t.setUTCDate(Math.min(day,last));return t.toISOString().slice(0,10)};
function age(birth,today){if(!ISO.test(birth||''))return null;let a=+today.slice(0,4)-+birth.slice(0,4);if(today.slice(5)<birth.slice(5))a--;return a}
/* periodicidade em meses: a do médico do trabalho, senão a da lei */
function interval(p,record,today){const fixed=Number(record?.intervalMonths);if(Number.isInteger(fixed)&&fixed>0)return{months:fixed,source:'Fixada pelo médico do trabalho'};const a=age(p.hr?.birthDate||p.birthDate,today);if(a!==null&&(a<18||a>50))return{months:12,source:a<18?'Lei: menor de 18 — anual':'Lei: mais de 50 anos — anual'};return{months:24,source:a===null?'Lei: bienal (sem data de nascimento na ficha)':'Lei: bienal'}}
const STATES=['Sem ficha','Em atraso','A expirar','Agendado','Válido'];
function health(s,{today=new Date().toISOString().slice(0,10),clinicId='',state='',q=''}={}){guard(s);const soon=addMonths(today,2),recs=s.hrOccupational||[];
 const rows=everyone(s).filter(p=>['employment','fixed'].includes(regime(s,p))).filter(p=>!clinicId||clinicsOf(p).includes(String(clinicId))).map(p=>{
  const mine=recs.filter(r=>String(r.employeeId)===p.id).sort((a,b)=>String(b.lastDate||b.appointmentDate||'').localeCompare(String(a.lastDate||a.appointmentDate||''))),r=mine[0]||null,iv=interval(p,r,today),last=ISO.test(r?.lastDate||'')?r.lastDate:'',next=ISO.test(r?.nextDate||'')?r.nextDate:last?addMonths(last,iv.months):'',appt=ISO.test(r?.appointmentDate||'')&&r.appointmentDate>=today?r.appointmentDate:'';
  let st;if(!r||!last&&!appt)st=appt?'Agendado':'Sem ficha';else if(appt)st='Agendado';else if(next&&next<today)st='Em atraso';else if(next&&next<=soon)st='A expirar';else st='Válido';if(!last&&appt)st='Agendado';
  const days=next?Math.round((Date.parse(next+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/864e5):null;
  return{id:p.id,name:p.name||'Colaborador',number:p.hr?.employeeNumber||'',role:p.profession||p.hr?.profession||p.role||'',clinics:clinicsOf(p),state:st,last,next,appointment:appt,aptitude:r?.aptitude||'',months:iv.months,periodicity:iv.months===12?'anual':iv.months===24?'bienal':iv.months+' meses',source:iv.source,days,recordId:r?.id||''}});
 const counts=Object.fromEntries(STATES.map(x=>[x,rows.filter(r=>r.state===x).length])),qq=N(q);
 const order=x=>STATES.indexOf(x.state);return{counts,rows:rows.filter(r=>(!state||r.state===state)&&(!qq||N(r.name+' '+r.number).includes(qq))).sort((a,b)=>order(a)-order(b)||String(a.name).localeCompare(String(b.name),'pt-PT'))}}
/* documentos da empresa: quem tomou conhecimento da versão em vigor */
function targeted(s,d,p){const active=new Set((s.clinics||[]).filter(c=>c.active!==false).map(c=>String(c.id)));return(d.clinicIds||[]).some(c=>clinicsOf(p).includes(String(c))&&active.has(String(c)))&&(!(d.roles||[]).length||d.roles.includes(N(p.role||p.kind)==='ADMINISTRACAO'?'ADMINISTRAÇÃO':String(p.role||p.kind).toUpperCase())||d.roles.map(N).includes(N(p.role||p.kind)))&&(!(d.employeeIds||[]).length||d.employeeIds.map(String).includes(p.id))}
const needsAnswer=d=>d.required===true||['regulation','questionnaire'].includes(d.kind);
function documents(s){guard(s);const people=everyone(s);return(s.hrCompanyDocuments||[]).filter(d=>!d.archivedAt&&!d.deletedAt&&needsAnswer(d)&&(d.versions||[]).length).map(d=>{const v=d.versions.at(-1).responseVersion,aud=people.filter(p=>targeted(s,d,p)),done=new Set((s.hrCompanyResponses||[]).filter(r=>r.documentId===d.id&&r.version===v).map(r=>String(r.employeeId))),reminders=(s.hrDocReminders||[]).filter(r=>r.documentId===d.id);
  return{id:d.id,title:d.title,kind:d.kind,category:d.category||'',clinicIds:d.clinicIds||[],version:v,publishedAt:d.versions.at(-1).at||'',total:aud.length,done:aud.filter(p=>done.has(p.id)).map(p=>({id:p.id,name:p.name})),missing:aud.filter(p=>!done.has(p.id)).map(p=>({id:p.id,name:p.name})),lastReminder:reminders.at(-1)||null}}).sort((a,b)=>b.missing.length-a.missing.length)}
function remind(s,documentId){guard(s);const d=documents(s).find(x=>x.id===documentId);if(!d)fail('Documento não encontrado.');if(!d.missing.length)fail('Toda a gente já tomou conhecimento.');const r={id:'drem_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),documentId,employeeIds:d.missing.map(p=>p.id),by:String(s.currentUser),at:new Date().toISOString()};(s.hrDocReminders||=[]).push(r);(s.audit||=[]).unshift({id:r.id,at:r.at,by:r.by,userId:r.by,module:'Documentos da empresa',action:'Lembrete enviado a quem falta',detail:`${d.title}: ${r.employeeIds.length} pessoa(s)`});return r}
/* chave do lembrete no sino: volta todas as semanas e sempre que a gestão lembra */
function isoWeek(d){const t=new Date(d+'T12:00:00Z'),w=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-w+3);const y=t.getUTCFullYear(),first=new Date(Date.UTC(y,0,4));return y+'-W'+String(1+Math.round(((t-first)/864e5-3+((first.getUTCDay()+6)%7))/7)).padStart(2,'0')}
function reminderKey(s,documentId,employeeId,today=new Date().toISOString().slice(0,10)){const last=(s.hrDocReminders||[]).filter(r=>r.documentId===documentId&&(r.employeeIds||[]).map(String).includes(String(employeeId))).at(-1);return isoWeek(today)+(last?':'+last.id:'')}
return{guard,manager,interval,health,STATES,documents,remind,reminderKey,isoWeek,addMonths,regime}});
