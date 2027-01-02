/* Pessoas — regras (sem ecrã): cédulas em falta, fichas incompletas, datas comemorativas e último acesso.
   Datas comemorativas: mensagem só à própria pessoa, por email, às 08:00 (o email de saída ainda está por definir). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSPeople=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const ISO=/^\d{4}-\d{2}-\d{2}$/;
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
function all(s){return[...new Set([...(s.users||[]).map(p=>String(p.id)),...Object.keys(s.employees||{})])].map(id=>person(s,id)).filter(p=>p.active!==false&&!p._new&&String(p.id)!=='u1'&&N(p.role||p.kind)!=='CEO').sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-PT'))}
const manager=a=>a?.active!==false&&['CEO','ADMINISTRACAO'].includes(N(a?.role||a?.kind));
function me(s){return person(s,s.currentUser)}
function guard(s){const a=me(s);if(!(String(s.currentUser)==='u1'||manager(a)))throw Error('Gestão de pessoas: reservada ao CEO e à Administração.');return a}
/* cédula profissional: obrigatória para quem presta cuidados de saúde */
const CLINICAL=/M[EÉ]DIC|FISIOTER|ENFERM|NUTRIC|PSIC|TERAPEUT|OSTEOPAT|FISIATR|PODOLOG|DENTIST|HIGIENISTA|TECNICO|T[EÉ]CNICO/;
const needsLicense=p=>p.hr?.licenseRequired===false?false:p.hr?.licenseRequired===true||CLINICAL.test(N(p.role||p.kind))||CLINICAL.test(N(p.profession||p.hr?.profession));
function licenseIssues(s,today=new Date().toISOString().slice(0,10)){const soon=new Date(Date.parse(today+'T12:00:00Z')+60*864e5).toISOString().slice(0,10);
 return all(s).filter(needsLicense).map(p=>{const h=p.hr||{},exp=ISO.test(h.professionalLicenseExpiry||'')?h.professionalLicenseExpiry:'';const issue=!String(h.professionalLicense||'').trim()?'missing':exp&&exp<today?'expired':exp&&exp<=soon?'expiring':'';return issue?{id:p.id,name:p.name||'Colaborador',role:p.profession||p.hr?.profession||p.role||'',issue,expiry:exp}:null}).filter(Boolean)}
const ISSUE={missing:'Cédula em falta',expired:'Cédula fora de validade',expiring:'Cédula a caducar (60 dias)'};
/* semana ISO, para o lembrete semanal voltar a aparecer cada segunda-feira */
function isoWeek(d){const t=new Date(d+'T12:00:00Z'),w=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-w+3);const y=t.getUTCFullYear(),first=new Date(Date.UTC(y,0,4));return y+'-W'+String(1+Math.round(((t-first)/864e5-3+((first.getUTCDay()+6)%7))/7)).padStart(2,'0')}
/* ficha incompleta («sem ficha» no VitalSoft) */
const FIELDS=[['email','Email'],['phone','Telemóvel'],['nif','NIF'],['birthDate','Data de nascimento'],['contractType','Tipo de contrato'],['admissionDate','Data de admissão'],['iban','IBAN']];
function missingFields(p){const h=p.hr||{};return FIELDS.filter(([k])=>!String(h[k]??p[k]??'').trim()).map(([,l])=>l)}
/* datas comemorativas */
const DEFAULTS={enabled:true,hour:'08:00',birthday:'Parabéns, {nome}! Toda a equipa do Grupo Saúde deseja-lhe um feliz aniversário.',anniversary:'Parabéns, {nome}! Hoje faz {anos} {anos_texto} que trabalha connosco. Obrigado por fazer parte do Grupo Saúde!'};
const settings=s=>({...DEFAULTS,...(s.celebrationSettings||{})});
function saveSettings(s,b){guard(s);const t=(v,l)=>{v=String(v??'').trim();if(v.length<5||v.length>600)throw Error(l+': entre 5 e 600 caracteres.');return v};const hour=String(b.hour||'08:00');if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hour))throw Error('Hora inválida.');
 s.celebrationSettings={enabled:b.enabled!==false,hour,birthday:t(b.birthday,'Mensagem de aniversário'),anniversary:t(b.anniversary,'Mensagem de anos de contrato')};return s.celebrationSettings}
function fill(tpl,p,years){const first=String(p.name||'').trim().split(/\s+/)[0]||'colega';return String(tpl).replace(/\{nome\}/g,first).replace(/\{nome_completo\}/g,String(p.name||'')).replace(/\{anos\}/g,String(years??'')).replace(/\{anos_texto\}/g,years===1?'ano':'anos')}
function celebrations(s,{from=new Date().toISOString().slice(0,10),days=30}={}){const cfg=settings(s),out=[],start=Date.parse(from+'T12:00:00Z');
 for(const p of all(s)){const h=p.hr||{},birth=ISO.test(h.birthDate||p.birthDate||'')?(h.birthDate||p.birthDate):'',adm=ISO.test(h.admissionDate||p.admissionDate||'')?(h.admissionDate||p.admissionDate):'';
  for(let i=0;i<=days;i++){const d=new Date(start+i*864e5).toISOString().slice(0,10),md=d.slice(5);const leapOk=x=>x.slice(5)===md||x.slice(5)==='02-29'&&md==='02-28'&&!isLeap(+d.slice(0,4));
   if(birth&&leapOk(birth))out.push({date:d,kind:'birthday',id:p.id,name:p.name,email:p.email||h.email||'',years:+d.slice(0,4)-+birth.slice(0,4),message:fill(cfg.birthday,p,null)});
   if(adm&&leapOk(adm)&&+d.slice(0,4)>+adm.slice(0,4)){const y=+d.slice(0,4)-+adm.slice(0,4);out.push({date:d,kind:'anniversary',id:p.id,name:p.name,email:p.email||h.email||'',years:y,message:fill(cfg.anniversary,p,y)})}}}
 return out.sort((a,b)=>a.date.localeCompare(b.date)||String(a.name).localeCompare(String(b.name),'pt-PT'))}
const isLeap=y=>y%4===0&&(y%100!==0||y%400===0);
/* emails do dia (para quando o email de saída estiver definido): um por pessoa e ocasião, só à própria pessoa */
function dueEmails(s,today,now){const cfg=settings(s);if(!cfg.enabled)return[];if(now&&String(now).slice(11,16)<cfg.hour)return[];return celebrations(s,{from:today,days:0}).filter(x=>x.email).map(x=>({id:'cel:'+x.kind+':'+x.id+':'+today,to:x.email,subject:x.kind==='birthday'?'Feliz aniversário!':'Parabéns pelos '+x.years+' '+(x.years===1?'ano':'anos')+' connosco!',text:x.message,kind:x.kind,employeeId:x.id}))}
/* último acesso: cada pessoa só regista o seu */
function touch(s,id,at=new Date().toISOString()){s.lastAccess||={};const prev=Date.parse(s.lastAccess[id]||0);if(Number.isFinite(prev)&&Date.parse(at)-prev<3600e3)return false;s.lastAccess[String(id)]=at;return true}
return{person,all,manager,guard,needsLicense,licenseIssues,ISSUE,isoWeek,FIELDS,missingFields,DEFAULTS,settings,saveSettings,fill,celebrations,dueEmails,touch}});
