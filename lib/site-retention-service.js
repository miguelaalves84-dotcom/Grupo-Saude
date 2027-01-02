'use strict';
/* Eliminação automática dos dados recebidos pelo site (90 dias os pedidos, 1 ano as candidaturas). Corre uma vez por dia com a
   tarefa agendada da Vercel. Só apaga se o CEO tiver ligado (bloco siteRetention, gravável só pelo CEO); desligado, só conta. */
const C=require('../site-retention-core-v4'),St=require('./app-state-service'),{systemActor}=require('./site-public-service');
async function run(s,now=new Date()){const at=now.toISOString();
 for(let i=0;i<5;i++){const a=systemActor(await s.people()),r=await St.read(s,a,0),state=r.state||{},rev=r.revisions||{};
  if(state.siteRetention?.auto!==true){const p=C.plan(state,at);return{auto:false,requests:p.requests.length,candidates:p.candidates.length,byHand:p.candidatesByHand.length}}
  const out=C.apply(state,at);state.siteRetention={...state.siteRetention,lastRun:at,...(out.requests||out.candidates?{lastErased:{at,requests:out.requests,candidates:out.candidates}}:{})};
  const w=await St.write(s,a,{changes:[...out.keys,'siteRetention'].map(k=>({key:k,value:state[k],rev:Number(rev[k]||0)}))});
  if((w.denied||[]).length)throw Error('Eliminação recusada: '+w.denied.join(', '));
  if(!(w.conflicts||[]).length)return{auto:true,requests:out.requests,candidates:out.candidates,byHand:out.byHand}}
 throw Error('Os dados estavam a ser alterados. Volta a tentar amanhã.')}
module.exports={run};
