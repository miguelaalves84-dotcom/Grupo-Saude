'use strict';
/* Avisos de prazos da Operação no sino e no telemóvel: CEO (todas) e Administração (as suas clínicas);
   só clínicas que já usam a Operação diária; desaparecem quando a tarefa fica feita; 1 envio por aviso por dia. */
const assert=require('assert'),O=require('../operation-core-v4'),A=require('../attention-core-v4'),Push=require('../lib/push-service'),St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs');
let n=0;const pass=l=>{n++;console.log('PASS operation-deadline-notices: '+l)};
const AT='2026-12-08T14:30:00Z',CLOSE='2026-12-08T19:30:00Z';
const base=()=>({users:[{id:'c',role:'CEO',active:true},{id:'a',role:'Administração',clinics:['x'],active:true},{id:'b',role:'ADMINISTRAÇÃO',clinics:['y'],active:true},{id:'m',role:'Médico/a',clinics:['x'],active:true}],
 clinics:[{id:'x',name:'Faro',active:true},{id:'y',name:'Lagoa',active:true},{id:'z',name:'Fechada',active:false},{id:'adm',name:'Administração',virtual:true}],days:{}});
const policy=now=>({active:true,can:()=>true,employee:()=>true,clinic:()=>true,rosterVisible:()=>false,documentEmployee:()=>false,now:()=>now});
(async()=>{
 let s=base();
 assert.deepEqual(O.deadlineNotices(s,'c',AT),[]);pass('clínicas que ainda não usam a Operação não geram avisos');
 s.days['2026-12-01_x']={date:'2026-12-01',clinic:'x',open:{saved:true}};
 let c=O.deadlineNotices(s,'c',AT);assert.equal(c.length,1);assert.equal(c[0].clinicName,'Faro');assert.equal(c[0].key,'open');assert.equal(c[0].due,'20:00');
 assert.equal(O.deadlineNotices(s,'a',AT).length,1);assert.equal(O.deadlineNotices(s,'b',AT).length,0,'Administração de outra clínica não vê');assert.equal(O.deadlineNotices(s,'m',AT).length,0,'outros perfis não veem');
 assert.equal(O.deadlineNotices(s,'c','2026-12-08T10:00:00Z').length,0,'antes das 13h não há avisos');
 s.days={'2026-10-01_x':{open:{saved:true}}};assert.equal(O.deadlineNotices(s,'c',AT).length,0,'uso com mais de 30 dias não conta');pass('CEO vê todas; Administração só as suas; só a partir das 13h; só clínicas em uso nos últimos 30 dias');
 s=base();s.days['2026-12-08_x']={date:'2026-12-08',clinic:'x',open:{saved:true},closed:false};
 const late=O.deadlineNotices(s,'c',CLOSE).map(x=>x.key);assert.ok(late.includes('close'),'fecho por fazer às 19h30');
 s.days['2026-12-08_x'].closed=true;assert.ok(!O.deadlineNotices(s,'c',CLOSE).map(x=>x.key).includes('close'));pass('o aviso desaparece quando a tarefa fica feita');
 s=base();s.days['2026-12-07_x']={open:{saved:true}};s.currentUser='c';
 let bell=A.collect(s,policy(AT)).filter(x=>x.kind==='op-deadline');assert.equal(bell.length,1);assert.equal(bell[0].module,'operation');assert.match(bell[0].title,/^Faro: Abertura da clínica ainda não guardada \(até às 20:00\)$/);
 s.currentUser='m';assert.equal(A.collect(s,policy(AT)).filter(x=>x.kind==='op-deadline').length,0);pass('o sino mostra o aviso com a clínica e a hora-limite, só a quem deve');
 {/* dias em que a clínica está fechada: sábado «Encerrado» e feriado do calendário; se alguém abriu, volta a contar */const H={sat:'Encerrado',tue:'8h às 20h'},z={...base(),days:{'2026-12-04_x':{open:{saved:true}}}};z.clinics=z.clinics.map(c=>c.id==='x'?{...c,hours:H}:c);
  assert.equal(O.deadlineNotices(z,'c','2026-12-05T14:30:00Z').length,0,'sábado encerrado');assert.equal(O.deadlineNotices(z,'c',AT).length,1,'terça normal');
  z.clinicCalendars={x:{2026:{national:[{date:'2026-12-08',name:'Feriado'}]}}};assert.equal(O.deadlineNotices(z,'c',AT).length,0,'feriado');z.clinicCalendars.x[2026].national[0].active=false;assert.equal(O.deadlineNotices(z,'c',AT).length,1,'feriado desligado');
  z.days['2026-12-05_x']={open:{saved:true}};assert.equal(O.closedDay(z,'x','2026-12-05'),false);assert.equal(O.closedDay({clinics:[{id:'x'}]},'x','2026-12-05'),false,'sem horário na ficha não se assume nada');pass('sem avisos nos dias em que a clínica está fechada')}
 /* Telemóvel: o agendamento envia ao CEO e à Administração da clínica, uma vez por dia; tocar abre a Operação */
 const db=fake({clinics:[{id:'x',name:'Faro',active:true}],people:[{id:'ceo',name:'CEO',role:'CEO',clinics:['x'],active:true},{id:'adm',name:'Ana',role:'ADMINISTRAÇÃO',clinics:['x'],active:true}]});
 const ceo={id:'ceo',name:'CEO',role:'CEO',clinics:['x'],active:true,permissions:{}};
 await St.write(db.s,ceo,{changes:[{key:'clinics',value:[{id:'x',name:'Faro',active:true}],rev:0},{key:'days',sub:'2026-12-07_x',value:{date:'2026-12-07',clinic:'x',open:{saved:true}},rev:0}]});
 const m=new Map(),store={async list(p){return[...m].filter(([k])=>k.startsWith(p)).map(([key,value])=>({key,value}))},async get(k){return m.get(k)??null},async put(k,v){m.set(k,JSON.parse(JSON.stringify(v)))},async del(k){m.delete(k)}};
 const sub=e=>({endpoint:'https://push.example.invalid/'+e,keys:{p256dh:'p'.repeat(87),auth:'a'.repeat(22)}}),env={GS_PUSH_VAPID_PUBLIC:'BPublicKeyForTests_x',GS_PUSH_VAPID_PRIVATE:'private-for-tests'};
 await Push.subscribe(db.s,{id:'ceo',role:'CEO',clinics:['x'],active:true},{subscription:sub('ceo-phone')},{store});await Push.subscribe(db.s,{id:'adm',role:'ADMINISTRAÇÃO',clinics:['x'],active:true},{subscription:sub('adm-phone')},{store});
 const sent=[],send=async(x,p)=>{sent.push({to:x.endpoint,...p})};
 await Push.run(db.s,env,{store,send,now:()=>AT});
 const dl=sent.filter(x=>/Prazo/.test(x.title));assert.ok(dl.some(x=>x.to.endsWith('ceo-phone'))&&dl.some(x=>x.to.endsWith('adm-phone')),'CEO e Administração recebem');
 assert.ok(dl.every(x=>x.url==='/#operation'&&/Faro/.test(x.title)&&/Abertura/.test(x.body)&&/20:00/.test(x.body)));
 const before=sent.length;await Push.run(db.s,env,{store,send,now:()=>'2026-12-08T14:40:00Z'});assert.equal(sent.filter(x=>/Prazo/.test(x.title)).length,dl.length,'não repete no mesmo dia');assert.ok(sent.length>=before);
 pass('telemóvel: CEO e Administração recebem «⏰ Prazo — clínica», uma vez por dia, e tocar abre a Operação');
 console.log(JSON.stringify({passed:n}))})().catch(e=>{console.error(e);process.exit(1)});
