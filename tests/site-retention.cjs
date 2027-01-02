'use strict';
/* Prazos dos dados do site: 90 dias (pedidos) e 1 ano (candidaturas); desligado não apaga; só o CEO liga; apagar comentários. */
const assert=require('node:assert/strict'),C=require('../site-retention-core-v4'),SA=require('../site-admin-core-v4'),RQ=require('../requests-core-v4'),Op=require('../operation-core-v4'),St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs');
let n=0;const T=async(name,fn)=>{await fn();n++;console.log('PASS site-retention: '+name)};
const NOW=new Date('2026-12-25T08:00:00.000Z'),AT=NOW.toISOString(),ago=d=>new Date(NOW-d*864e5).toISOString();
const rq=(id,days,x={})=>({id:'r_site_'+id,created:ago(days),clinic:'a',specialty:'Fisioterapia',name:'SYN Pessoa',phone:'912345678',email:'p@example.invalid',notes:'dor',stage:'Novo pedido',source:'Website',createdBy:'site',history:[{at:ago(days),by:'Site',action:'Pedido recebido pelo site',note:'dor'}],...x});
const cd=(id,days,x={})=>({id:'cand_'+id,name:'SYN '+id,email:id+'@example.invalid',stage:'Candidatos',source:'Site',receivedAt:ago(days),documents:[],history:[{at:ago(days),by:'Site',action:'Candidatura recebida pelo site'}],...x});
const base=()=>({currentUser:'u1',users:[{id:'u1',name:'CEO',role:'CEO',active:true},{id:'adm',name:'Adm',role:'Administração',active:true}],clinics:[{id:'a',name:'A',active:true}],
 requests:[rq('velho',90),rq('novo',89),rq('marcado',200,{stage:'Marcado',completed:ago(1)}),rq('cc',200,{id:'r_cc',createdBy:'adm'}),rq('espera',120,{stage:'Sem vaga'}),rq('eliminado',120,{deleted:{at:ago(100),by:'u1',reason:'SYN Pessoa desistiu'}})],
 candidates:[cd('velha',365),cd('nova',364),cd('contratada',500,{stage:'Contratado'}),cd('ficha',500,{employeeId:'e1'}),cd('comcv',500,{documents:[{name:'cv.pdf'}]}),cd('email',500,{source:'Email de recrutamento'}),cd('repetiu',500,{history:[{at:ago(500),by:'Site'},{at:ago(10),by:'Site'}]}),cd('soemail',900,{source:'Email de recrutamento',history:[]})],
 jobOpenings:[{id:'v',title:'Vaga',candidateIds:['cand_velha','cand_nova']}],interviewEvaluations:[{id:'i1',candidateId:'cand_velha',name:'SYN velha'},{id:'i2',candidateId:'cand_nova'}],
 rhMail:{log:[{to:'velha@example.invalid',candidateId:'cand_velha'},{to:'nova@example.invalid',candidateId:'cand_nova'}]},agendaEvents:[{id:'recruitment:cand_velha:s1'},{id:'outro'}],
 siteReviews:[{id:'rv1',clinic:'a',name:'SYN',stars:5,text:'texto do comentário',publish:true,status:'approved',at:ago(3)}]});
(async()=>{
await T('contar: só pedidos do site por marcar com 90 dias e candidaturas do site com 1 ano; as com documentos ficam para decidir à mão',()=>{const s=base(),before=JSON.stringify(s),p=C.plan(s,AT);
 assert.deepEqual(p.requests,['r_site_velho','r_site_espera','r_site_eliminado']);assert.deepEqual(p.requestsSoon,['r_site_novo']);assert.deepEqual(p.candidates,['cand_velha']);assert.deepEqual(p.candidatesSoon,['cand_nova']);assert.deepEqual(p.candidatesByHand,['cand_comcv','cand_email']);assert.equal(JSON.stringify(s),before,'contar não altera nada')});
await T('apagar: sai tudo o que identifica a pessoa, o pedido fica para as contagens e deixa as listas por tratar',()=>{const s=base(),o=C.apply(s,AT);assert.equal(o.requests,3);assert.equal(o.candidates,1);
 const r=s.requests.find(x=>x.id==='r_site_velho');assert.equal(r.name,C.ERASED);assert.equal(r.purgedAt,AT);assert.equal(r.clinic,'a');assert.equal(r.source,'Website');assert.equal(s.requests.length,6);
 for(const x of s.requests.filter(x=>x.purgedAt))assert(!/SYN|912345678|example|dor/.test(JSON.stringify(x)),JSON.stringify(x));
 assert.equal(RQ.pending(r),false);assert.equal(Op.requestPending(r),false);assert.equal(s.requests.find(x=>x.id==='r_cc').phone,'912345678');
 assert(!JSON.stringify(s.candidates).includes('cand_velha'));assert.equal(s.candidates.length,7);assert.deepEqual(s.jobOpenings[0].candidateIds,['cand_nova']);assert.deepEqual(s.interviewEvaluations.map(x=>x.id),['i2']);assert.equal(s.rhMail.log.length,1);assert.deepEqual(s.agendaEvents.map(x=>x.id),['outro']);
 assert.deepEqual(C.plan(s,AT).requests,[],'repetir não encontra mais nada')});
await T('ligar: só o CEO, e não em «Ver como»',()=>{const s=base();assert.equal(C.setAuto(s,true,AT).auto,true);s.currentUser='adm';assert.throws(()=>C.setAuto(s,true),/Só o CEO/);s.currentUser='u1';s.ceoViewingAs='adm';assert.throws(()=>C.setAuto(s,true),/Só o CEO/)});
await T('apagar comentário: CEO/Administração; fica o registo sem o texto',()=>{const s=base();s.currentUser='adm';SA.deleteReview(s,'rv1');assert.deepEqual(s.siteReviews,[]);assert.equal(s.audit[0].action,'Comentário apagado');assert(!JSON.stringify(s.audit).includes('texto do'));assert.throws(()=>SA.deleteReview(s,'rv1'),/não encontrado/);
 const t=base();t.users.push({id:'cc',role:'Call Center',active:true});t.currentUser='cc';assert.throws(()=>SA.deleteReview(t,'rv1'))});
await T('servidor: desligado só conta; ligado apaga e regista; a Administração não consegue ligar',async()=>{const perms={operation:true,bookings:true,hrManage:true,settings:true},ppl=[{id:'ceo',name:'CEO',role:'CEO',active:true,permissions:perms},{id:'adm',name:'Adm',role:'Administração',active:true,permissions:perms}];
 const svc=fake({people:ppl}).s;const {run}=require('../lib/site-retention-service'),s=base();
 for(const k of ['requests','candidates','jobOpenings','interviewEvaluations','rhMail','agendaEvents'])await St._service.put(svc,k,s[k],0);
 const st=async()=>(await St.read(svc,ppl[0],0)).state;
 assert.deepEqual(await run(svc,NOW),{auto:false,requests:3,candidates:1,byHand:2});assert.deepEqual((await st()).requests,s.requests);
 const w=(a,v)=>St.write(svc,a,{changes:[{key:'siteRetention',value:v,rev:0}]});assert.equal((await w(ppl[1],{auto:true})).denied.length,1);assert.equal((await run(svc,NOW)).auto,false);
 assert.equal((await w(ppl[0],{auto:true})).denied.length,0);const r=await run(svc,NOW);assert.deepEqual(r,{auto:true,requests:3,candidates:1,byHand:2});
 const z=await st();assert.equal(z.requests.filter(x=>x.purgedAt).length,3);assert.equal(z.candidates.length,7);assert.deepEqual(z.siteRetention.lastErased,{at:AT,requests:3,candidates:1});assert.equal((await run(svc,NOW)).requests,0)});
await T('tarefa diária: uma falha na eliminação não impede a pesquisa de preços',async()=>{require('../lib/stock-price-search').run=async()=>({skipped:true});const H=require('../api/v4-extensions'),go=retention=>new Promise(ok=>{const res={setHeader(){},status(c){this.c=c;return this},json(b){ok({c:this.c,b})}},e=console.error,l=console.log;console.error=console.log=()=>{};
  H.createHandler({env:{CRON_SECRET:'s'.repeat(32)},context:{},fileContext:{query:async()=>[]},retention,now:new Date('2026-12-20T06:23:00Z')})({method:'GET',query:{resource:'stock-prices-run'},headers:{authorization:'Bearer '+'s'.repeat(32)},body:{}},res).finally(()=>{console.error=e;console.log=l})});
 const a=await go(async()=>({auto:false}));assert.equal(a.c,200);assert.equal(a.b.retention.auto,false);const b=await go(async()=>{throw Error('x')});assert.equal(b.c,200);assert.equal(b.b.retention.error,'SITE_RETENTION_FAILED')});
console.log(JSON.stringify({passed:n,failed:0}))})().catch(e=>{console.error(e);process.exitCode=1});
