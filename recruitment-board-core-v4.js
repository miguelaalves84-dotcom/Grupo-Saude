/* Recrutamento — quadro (regras). Colunas Novas → Entrevista → Proposta → Admitido e «Recusado / Desistiu»,
   sobre as etapas que já existem (Candidatos, Entrevista marcada, Em análise, Contratado, Recusado). Vagas por clínica. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSRecruitmentBoard=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
function fail(m){throw Error(m)}
const COLUMNS=[{key:'new',label:'Novas',stage:'Candidatos'},{key:'interview',label:'Entrevista',stage:'Entrevista marcada'},{key:'offer',label:'Proposta',stage:'Em análise'},{key:'hired',label:'Admitido',stage:'Contratado'}];
const CLOSED={key:'closed',label:'Recusado / Desistiu',stage:'Recusado'};
const LEGACY={Novo:'Candidatos',Recebido:'Candidatos',Candidato:'Candidatos',Contacto:'Em análise',Contactado:'Em análise',Entrevista:'Entrevista marcada',Entrevistado:'Em análise',Proposta:'Em análise',Documentação:'Em análise',Aprovado:'Em análise','Contratação/Admissão':'Contratado',Ativo:'Contratado',Convertido:'Contratado',Desistiu:'Recusado'};
const stageOf=c=>{const st=String(c.stage||'Candidatos');return LEGACY[st]||st};
const column=c=>{const st=stageOf(c);if(st==='Recusado')return'closed';return(COLUMNS.find(x=>x.stage===st)||COLUMNS[0]).key};
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function openingOf(s,c){return(s.jobOpenings||[]).find(o=>(o.candidateIds||[]).map(String).includes(String(c.id)))||null}
function board(s,{openingId='',clinicId='',q='',now=new Date().toISOString()}={},list=s.candidates||[]){const qq=N(q),cands=list.filter(c=>!c.archived&&!c.deletedAt).map(c=>({...c,column:column(c),opening:openingOf(s,c)}))
  .filter(c=>(!openingId||c.opening?.id===openingId)&&(!clinicId||String(c.clinic||c.clinicId||'')===String(clinicId))&&(!qq||N([c.name,c.email,c.role,c.profession,c.city,c.location].filter(Boolean).join(' ')).includes(qq)));
 const cols=[...COLUMNS,CLOSED].map(col=>({...col,items:cands.filter(c=>c.column===col.key)}));
 const all=list.filter(c=>!c.archived&&!c.deletedAt),kpis={openings:(s.jobOpenings||[]).filter(o=>o.status==='Aberta').length,candidates:all.length,active:all.filter(c=>!['Contratado','Recusado'].includes(stageOf(c))).length,interviews:all.filter(c=>stageOf(c)==='Entrevista marcada'&&(!c.interview?.at||String(c.interview.at)>=now.slice(0,16))).length};
 return{columns:cols,kpis}}
function guard(s){const id=String(s.currentUser),u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{},r=N(e.role||u.role);if(!(id==='u1'||['CEO','ADMINISTRACAO'].includes(r)))fail('Recrutamento: reservado ao CEO e à Administração.')}
function saveOpening(s,{id,title,role,clinicId,description,status}){guard(s);const t=String(title||'').trim();if(t.length<3)fail('Dê um título à vaga.');if(clinicId&&!(s.clinics||[]).some(c=>String(c.id)===String(clinicId)))fail('Clínica desconhecida.');s.jobOpenings||=[];let o=id?s.jobOpenings.find(x=>x.id===id):null;if(id&&!o)fail('Vaga não encontrada.');
 if(!o){o={id:uid('vaga'),candidateIds:[],createdAt:new Date().toISOString(),createdBy:String(s.currentUser)};s.jobOpenings.push(o)}Object.assign(o,{title:t.slice(0,120),role:String(role||'').slice(0,80),clinicId:String(clinicId||''),description:String(description||'').slice(0,2000),status:status==='Fechada'?'Fechada':'Aberta',updatedAt:new Date().toISOString()});return o}
function assign(s,candidateId,openingId){guard(s);for(const o of s.jobOpenings||[])o.candidateIds=(o.candidateIds||[]).filter(x=>String(x)!==String(candidateId));if(!openingId)return null;const o=(s.jobOpenings||[]).find(x=>x.id===openingId);if(!o)fail('Vaga não encontrada.');o.candidateIds.push(String(candidateId));return o}
return{COLUMNS,CLOSED,stageOf,column,board,saveOpening,assign,guard}});
