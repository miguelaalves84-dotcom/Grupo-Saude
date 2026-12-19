'use strict';
/* O que a Administração e o CEO fazem não precisa de autorização (decidem os seus próprios pedidos) e quem pediu recebe a resposta no sino. */
const assert=require('node:assert/strict');let count=0;
function test(name,run){run();count++;console.log('PASS Próprio pedido: '+name)}
const H=require('../hour-bank-core-v4'),G=require('../hr-growth-core-v4'),T=require('../training-core-v4'),R=require('../rgpd-core-v4'),O=require('../clinic-occupancy-core-v4'),At=require('../attention-core-v4');
const ceo={id:'u1',name:'CEO',role:'CEO',active:true,clinics:['a']},boss={id:'boss',name:'Ana Administração',role:'ADMINISTRAÇÃO',active:true,clinics:['a']},boss2={id:'boss2',name:'Rui Administração',role:'ADMINISTRAÇÃO',active:true,clinics:['a']},tec={id:'tec',name:'Tiago Técnico',role:'TECNICO/A',active:true,clinics:['a']};
const base=()=>({users:[ceo,boss,boss2,tec],employees:{},clinics:[{id:'a',name:'A',active:true}]});

test('bolsa de horas: a Administração decide a sua diretamente',()=>{const s=base();s.hourBank={uses:[{id:'h1',employeeId:'boss',date:'2027-01-04',minutes:30,status:'Pendente',history:[]}]};H.decide(s,boss,'h1',false,'Já não preciso');assert.equal(s.hourBank.uses[0].status,'Recusado')});
test('alteração de dados: a Administração decide a sua',()=>{const s=base(),x=G.requestData(s,boss,{changes:{phone:'912345678'}});G.decideData(s,boss,x.id,true);assert.equal(s.hrDataRequests[0].status,'Aprovado')});
test('formação: a Administração valida a sua',()=>{const s=base();s.currentUser='boss';const x=T.submit(s,{title:'Curso X',hours:2,date:'2026-11-01',provider:'p',file:{name:'c.pdf',size:10,dataUrl:'data:application/pdf;base64,AAAA'}});T.decide(s,x.id,{status:'Validada',hours:2});assert.equal(s.trainingSubmissions[0].status,'Validada')});
test('RGPD: a Administração responde ao seu pedido',()=>{const s=base();s.currentUser='boss';const x=R.request(s,{type:R.TYPES?.[0]||'Acesso',text:'quero os meus dados'});R.decide(s,x.id,{status:'Respondido',answer:'feito ok'});assert.equal(s.dataRequests[0].status,'Respondido')});
test('ocupação: recusar exige motivo e o motivo fica guardado',()=>{const s=base();s.clinicOccupancy={a:{week:{},days:{},requests:[{id:'r1',by:'tec',status:'Pendente',scope:'week',weekday:1,cells:{}}]}};assert.throws(()=>O.decide(s,ceo,'a','r1',false),/motivo/);O.decide(s,ceo,'a','r1',false,{reason:'Sala em obras'});assert.equal(s.clinicOccupancy.a.requests[0].decisionNote,'Sala em obras')});
const bell=(s,me,can=()=>true)=>At.collect({...s,currentUser:me},{active:true,can,employee:()=>true,clinic:()=>true});
test('sino: pedidos pendentes chegam a quem decide (CEO e Administração)',()=>{const s=base();s.hourBank={uses:[{id:'h1',employeeId:'boss',status:'Pendente'}]};s.hrDataRequests=[{id:'d1',employeeId:'tec',status:'Pendente'}];s.trainingSubmissions=[{id:'t1',employeeId:'tec',status:'Pendente'}];s.dataRequests=[{id:'g1',employeeId:'tec',status:'Pendente'}];s.leave=[{id:'l1',employeeId:'boss',type:'Férias',status:'Pendente'}];
 const kinds=me=>bell(s,me).map(x=>x.kind+':'+x.entityId).sort();
 assert.deepEqual(kinds('boss2').filter(k=>!/^(incomplete|licenses)/.test(k)),['data-request:d1','hour-bank:h1','leave:l1','rgpd-request:g1','training-submission:t1']);
 assert.ok(kinds('u1').includes('hour-bank:h1'));assert.ok(!kinds('tec').some(k=>/hour-bank|data-request|training-submission|rgpd-request/.test(k)),'o técnico não vê pedidos dos outros')});
test('sino: quem pediu recebe «aprovado» ou «recusado — motivo» até abrir',()=>{const s=base(),now=new Date().toISOString();s.leave=[{id:'l1',employeeId:'tec',type:'Férias',status:'Recusado',decisionNote:'Equipa incompleta',reviewedBy:'boss',reviewedAt:now}];s.hourBank={uses:[{id:'h1',employeeId:'tec',status:'Aprovado',decidedBy:'boss',decidedAt:now}]};s.clinicOccupancy={a:{requests:[{id:'r1',by:'tec',status:'Recusado',decidedBy:'u1',decidedAt:now,decisionNote:'Sala em obras'}]}};s.stockLedgers={a:{products:[],balances:[],orders:[],requests:[{id:'m1',requestedBy:'tec',status:'Recusado',decidedBy:'boss',decidedAt:now,decisionReason:'Sem orçamento'}]}};
 const mine=bell(s,'tec').filter(x=>x.kind==='request-decision').map(x=>x.title).sort();
 assert.deepEqual(mine,['Pedido da bolsa de horas aprovado','Pedido de férias recusado — Equipa incompleta','Pedido de material recusado — Sem orçamento','Pedido de ocupação recusado — Sala em obras']);
 const id=bell(s,'tec').find(x=>x.kind==='request-decision').id;s.attentionRead={tec:{[id]:{readAt:now,resolvedAt:now}}};assert.equal(bell(s,'tec').filter(x=>x.kind==='request-decision').length,3,'sai do sino depois de aberto');
 assert.equal(bell(s,'boss').filter(x=>x.kind==='request-decision').length,0,'quem decidiu não recebe o aviso')});
console.log(JSON.stringify({passed:count}));
