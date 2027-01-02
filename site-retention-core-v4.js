/* Prazos dos dados recebidos pelo site (regras, sem ecrã nem servidor). Cumprem o que a política de privacidade promete:
   - Pedidos de consulta feitos no site: 90 dias depois de recebidos, os dados da pessoa são apagados se não houve marcação
     (os marcados já são limpos 72 h depois por requests-core). O pedido fica sem nome nem contacto, para as contagens.
   - Candidaturas feitas no site: 1 ano depois da última candidatura, a ficha é apagada, exceto se a pessoa foi contratada.
     As que têm documentos ou vieram também de outra origem (ex.: email) não são apagadas sozinhas: a gestão decide.
   «plan» só conta; «apply» apaga. No servidor só corre se o CEO ligar (siteRetention.auto). */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./requests-core-v4'):root.GSRequestsCore);if(typeof module==='object'&&module.exports)module.exports=api;root.GSSiteRetention=api})(typeof globalThis==='undefined'?this:globalThis,RQ=>{'use strict';
const REQUEST_DAYS=90,CANDIDATE_DAYS=365,SOON_DAYS=14,DAY=864e5,ERASED='Utente (dados apagados ao fim de 90 dias)';
const N=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const arr=x=>Array.isArray(x)?x:[];
function fail(m){throw Object.assign(Error(m),{siteRetention:true})}
const older=(iso,days,now)=>{const t=Date.parse(iso||'');return Number.isFinite(t)&&now-t>=days*DAY};
const fromSite=r=>String(r?.id||'').startsWith('r_site_')||r?.createdBy==='site';
const requestOpen=r=>!!r&&fromSite(r)&&!r.purgedAt&&!r.anonymizedAt&&RQ.normalizeStage(r.stage)!=='Marcado';
/* data da última candidatura feita no site (uma pessoa pode candidatar-se mais de uma vez) */
function appliedAt(c){const dates=[...arr(c?.history).filter(h=>h?.by==='Site').map(h=>h.at),c?.source==='Site'?c.receivedAt||c.createdAt:''].filter(x=>Number.isFinite(Date.parse(x||'')));return dates.sort((a,b)=>Date.parse(b)-Date.parse(a))[0]||''}
const hired=c=>N(c?.stage)==='CONTRATADO'||!!c?.employeeId;
const byHand=c=>c.source!=='Site'||arr(c.documents).length>0||JSON.stringify(c).includes('"data:');
function plan(s,at=new Date().toISOString()){const now=Date.parse(at),out={requests:[],requestsSoon:[],candidates:[],candidatesSoon:[],candidatesByHand:[]};
 for(const r of arr(s?.requests)){if(!requestOpen(r))continue;const c=r.created||r.createdAt;if(older(c,REQUEST_DAYS,now))out.requests.push(String(r.id));else if(older(c,REQUEST_DAYS-SOON_DAYS,now))out.requestsSoon.push(String(r.id))}
 for(const c of arr(s?.candidates)){const d=appliedAt(c);if(!d||hired(c))continue;if(older(d,CANDIDATE_DAYS,now))(byHand(c)?out.candidatesByHand:out.candidates).push(String(c.id));else if(older(d,CANDIDATE_DAYS-SOON_DAYS,now)&&!byHand(c))out.candidatesSoon.push(String(c.id))}
 return out}
/* Apaga o que «plan» indica. Devolve as contagens e os blocos alterados (só esses são gravados). */
function apply(s,at=new Date().toISOString()){const p=plan(s,at),keys=new Set();
 if(p.requests.length){const ids=new Set(p.requests);keys.add('requests');s.requests=s.requests.map(r=>{if(!ids.has(String(r.id)))return r;const x={...RQ.anonymize(r,at),name:ERASED,recontactAt:'',purgedAt:at};if(x.deleted)x.deleted={...x.deleted,reason:''};return x})}
 if(p.candidates.length){const ids=new Set(p.candidates),gone=s.candidates.filter(c=>ids.has(String(c.id))),mails=new Set(gone.map(c=>String(c.email||'').trim().toLowerCase()).filter(Boolean));
  keys.add('candidates');s.candidates=s.candidates.filter(c=>!ids.has(String(c.id)));
  if(arr(s.jobOpenings).some(o=>arr(o.candidateIds).some(x=>ids.has(String(x))))){keys.add('jobOpenings');s.jobOpenings=s.jobOpenings.map(o=>({...o,candidateIds:arr(o.candidateIds).filter(x=>!ids.has(String(x)))}))}
  if(arr(s.interviewEvaluations).some(e=>ids.has(String(e.candidateId)))){keys.add('interviewEvaluations');s.interviewEvaluations=s.interviewEvaluations.filter(e=>!ids.has(String(e.candidateId)))}
  const log=arr(s.rhMail?.log),keep=log.filter(l=>!ids.has(String(l.candidateId))&&!mails.has(String(l.to||'').trim().toLowerCase()));if(keep.length!==log.length){keys.add('rhMail');s.rhMail={...s.rhMail,log:keep}}
  const mine=e=>[...ids].some(id=>String(e?.id||'').startsWith('recruitment:'+encodeURIComponent(id)+':'));if(arr(s.agendaEvents).some(mine)){keys.add('agendaEvents');s.agendaEvents=s.agendaEvents.filter(e=>!mine(e))}}
 return{requests:p.requests.length,candidates:p.candidates.length,byHand:p.candidatesByHand.length,keys:[...keys]}}
/* Ligar/desligar: só o CEO (o servidor confirma). Desligado, nada é apagado. */
function isCeo(s){const id=String(s?.currentUser||''),u=arr(s?.users).find(x=>String(x.id)===id)||{},e=(s?.employees||{})[id]||{};return !s?.ceoViewingAs&&(id==='u1'||N(e.role||u.role)==='CEO')}
function setAuto(s,on,at=new Date().toISOString()){if(!isCeo(s))fail('Só o CEO liga ou desliga a eliminação automática.');s.siteRetention={...(s.siteRetention||{}),auto:on===true,changedAt:at,changedBy:String(s.currentUser)};return s.siteRetention}
return{REQUEST_DAYS,CANDIDATE_DAYS,SOON_DAYS,ERASED,plan,apply,appliedAt,isCeo,setAuto}});
