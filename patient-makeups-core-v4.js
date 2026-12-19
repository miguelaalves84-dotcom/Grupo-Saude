/* Utentes a compensar — regras (sem ecrã).
   - Só as 3 primeiras faltas contam para compensar (as seguintes ficam registadas, sem direito).
   - No dia a seguir a uma falta, o utente só pode fazer 1 compensação.
   - Depois do visto «terminou o tratamento», as compensações só podem ser feitas até 15 dias corridos.
   - A linha sai quando tudo foi compensado (compensações já realizadas) ou 15 dias corridos após o visto. */
(()=>{'use strict';const root=typeof window!=='undefined'?window:globalThis;if(root.GSMakeups)return;
const MAX_ABSENCES=3,AFTER_END_DAYS=15;
const ISO=/^\d{4}-\d{2}-\d{2}$/;
const day=d=>{if(!ISO.test(String(d||'')))throw Error('Data inválida.');return String(d)};
const add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const diff=(a,b)=>Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/86400000);
const clean=(v,n)=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
const list=s=>(s.patientMakeups=Array.isArray(s.patientMakeups)?s.patientMakeups:[]);
const uid=()=>'pm_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function info(r,today){const absences=[...(r.absences||[])].sort(),makeups=[...(r.makeups||[])].sort(),counted=Math.min(absences.length,MAX_ABSENCES),pending=Math.max(0,counted-makeups.length);
 const limit=r.endDate?add(r.endDate,AFTER_END_DAYS):null,daysLeft=limit&&today?diff(today,limit):null;
 return{absences,makeups,counted,extra:Math.max(0,absences.length-MAX_ABSENCES),pending,limit,daysLeft}}
function find(s,id){const r=list(s).find(x=>String(x.id)===String(id));if(!r)throw Error('Utente não encontrado na lista.');return r}
function create(s,{clinicId,name,process,notes,date},by){const n=clean(name,120);if(!n)throw Error('Indique o nome do utente.');if(!clinicId)throw Error('Escolha a clínica.');
 const p=clean(process,40),d=day(date);if(p&&list(s).some(x=>String(x.clinicId)===String(clinicId)&&x.process&&x.process===p))throw Error('Este n.º de processo já está na lista. Acrescente a falta na linha existente.');
 const r={id:uid(),clinicId:String(clinicId),name:n,process:p,notes:clean(notes,500),absences:[d],makeups:[],endDate:null,createdAt:new Date().toISOString(),by:String(by||'')};list(s).push(r);return r}
function addAbsence(s,id,date){const r=find(s,id),d=day(date);r.absences=[...(r.absences||[]),d];return info(r)}
function addMakeup(s,id,date){const r=find(s,id),d=day(date),i=info(r);if(i.pending<=0)throw Error(i.extra?'Já não há faltas a compensar (só as 3 primeiras faltas contam).':'Já não há faltas a compensar.');
 if(i.limit&&d>i.limit)throw Error('Fora do prazo: depois do fim do tratamento só pode compensar até '+i.limit.split('-').reverse().join('/')+'.');
 if(i.absences.some(a=>add(a,1)===d)&&i.makeups.includes(d))throw Error('No dia a seguir à falta só é permitida 1 compensação.');
 if(i.absences.includes(d))throw Error('Nesse dia o utente faltou.');
 r.makeups=[...(r.makeups||[]),d];return info(r)}
function removeMakeup(s,id,date){const r=find(s,id),k=(r.makeups||[]).lastIndexOf(date);if(k<0)throw Error('Compensação não encontrada.');r.makeups.splice(k,1);return info(r)}
function finish(s,id,date){const r=find(s,id);r.endDate=date?day(date):null;return info(r)}
function setNotes(s,id,notes){find(s,id).notes=clean(notes,500)}
function remove(s,id){const before=list(s).length;s.patientMakeups=list(s).filter(x=>String(x.id)!==String(id));if(s.patientMakeups.length===before)throw Error('Utente não encontrado na lista.')}
/* Apaga as linhas que já não são precisas: tudo compensado (e realizado) ou prazo de 15 dias após o fim do tratamento ultrapassado. */
function purge(s,today){today=day(today);const gone=[];s.patientMakeups=list(s).filter(r=>{const i=info(r,today),done=i.counted>0&&i.pending===0&&i.makeups.every(m=>m<=today),expired=i.limit&&today>i.limit;if(done||expired){gone.push({id:r.id,reason:done?'compensado':'prazo'});return false}return true});return gone}
function rows(s,clinicId,today){return list(s).filter(r=>!clinicId||String(r.clinicId)===String(clinicId)).map(r=>({...r,...info(r,today)})).sort((a,b)=>(a.daysLeft??999)-(b.daysLeft??999)||b.pending-a.pending||a.name.localeCompare(b.name,'pt'))}
root.GSMakeups={MAX_ABSENCES,AFTER_END_DAYS,info,create,addAbsence,addMakeup,removeMakeup,finish,setNotes,remove,purge,rows,add};
if(typeof module!=='undefined')module.exports=root.GSMakeups;})();
