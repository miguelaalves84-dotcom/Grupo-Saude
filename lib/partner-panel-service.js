'use strict';
/* Painel do Sócio no servidor: o sócio nunca recebe os dados do programa, só estes totais.
   - Só quem tem o perfil Sócio (permissão fixa «partnerPanel»).
   - Só as clínicas associadas à conta do sócio (user_clinics/ficha), ativas, operacionais e não virtuais.
   - Lê apenas os dias necessários (período + o mesmo período do ano anterior) e devolve números, sem nomes de pessoas. */
const A=require('./authorization-service'),C=require('../partner-panel-core-v4');
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):x}catch{return null}};
const lisbonToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fail=(m,status)=>{throw Object.assign(Error(m),{extDomain:true,status})};
function allowedClinics(list,a){const mine=new Set((a.clinics||[]).map(String)),active=a.activeClinicIds?new Set(a.activeClinicIds.map(String)):null;
 return(Array.isArray(list)?list:[]).filter(c=>c&&c.id!=null&&c.active!==false&&c.operational!==false&&!c.virtual&&String(c.id)!=='administracao'&&mine.has(String(c.id))&&(!active||active.has(String(c.id)))).map(c=>({id:String(c.id),name:String(c.name||c.id)}))}
async function read(s,a,q={}){
 if(!A.has(a,'partnerPanel'))fail('Sem acesso ao Painel do Sócio.',403);
 const today=lisbonToday(),date=q.date?String(q.date):today,mode=q.mode==='month'?'month':'7d';
 if(!C.okDate(date)||date>today)fail('Data inválida.',400);
 const row=(await s.query('select value from app_settings where key=$1',['appstate:clinics']))[0],clinics=allowedClinics(parse(row?.value)?.v,a);
 const keys=C.keys(clinics.map(c=>c.id),date,mode).map(k=>'appstate:days/'+k),days={};
 if(keys.length)for(const r of await s.query('select key,value from app_settings where key = any($1::text[])',[keys])){const v=parse(r.value);if(v&&!v.deleted&&v.v)days[String(r.key).slice('appstate:days/'.length)]=v.v}
 return{ok:true,today,...C.build({days,clinics,date,mode})}}
module.exports={read,allowedClinics};
