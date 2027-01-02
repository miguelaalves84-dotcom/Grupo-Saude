'use strict';
/* Histórico dos dias da Operação: guarda só o que mudou, não segue com os dados dos dias antigos e nunca se perde ao gravar. */
const assert=require('assert'),zlib=require('zlib'),O=require('../operation-core-v4'),St=require('../lib/app-state-service'),J=require('../lib/send-json'),fake=require('./appstate-fake-db.cjs');
let n=0;const pass=l=>{n++;console.log('PASS day-history: '+l)};
(async()=>{
 const team=v=>({professionals:Array.from({length:10},(_,i)=>({rowId:'r'+i,employeeId:'e'+i,name:'Pessoa '+i,kind:'therapist',capacity:8,booked:i===3?v:1,notes:'x'.repeat(200)}))});
 let [a,b]=O.changesOnly({open:team(1),closed:false},{open:team(5),closed:false});
 assert.deepEqual(a,{open:{professionals:[{rowId:'r3',employeeId:'e3',name:'Pessoa 3',kind:'therapist',booked:1}]}});assert.equal(b.open.professionals[0].booked,5);assert.equal(b.closed,undefined);
 [a,b]=O.changesOnly({rows:[{id:'1',x:1},{id:'2',x:1}]},{rows:[{id:'2',x:1},{id:'3',x:9}]});assert.deepEqual([a,b],[{rows:[{id:'1',x:1}]},{rows:[{id:'3',x:9}]}]);
 [a,b]=O.changesOnly({l:[1,2]},{l:[1,3]});assert.deepEqual([a,b],[{l:[1,2]},{l:[1,3]}]);
 [a,b]=O.changesOnly({l:[{id:'1',x:1},{id:'1',x:2}]},{l:[{id:'1',x:1}]});assert.equal(a.l.length,2,'códigos repetidos: guarda tudo');
 pass('guarda só o que mudou e mantém a identificação de quem mudou; linhas acrescentadas e retiradas ficam');
 const old='2026-01-05_x',today=new Date().toISOString().slice(0,10),recent=today+'_x',ev=i=>({id:old+':'+i,at:'2026-01-05T10:00:00Z',by:'u',action:'Ação '+i,before:null,after:{i}});
 const day=(d,h)=>({date:d,clinic:'x',open:{saved:true,professionals:[]},revision:1,history:h});
 const db=fake({clinics:[{id:'x',name:'Faro',active:true}]}),ceo={id:'ceo',name:'CEO',role:'CEO',clinics:['x'],active:true,permissions:{}},adm={id:'adm',name:'Ana',role:'Administrativa',clinics:['x'],active:true,permissions:{openClinic:true,closeClinic:true,clinicTasks:true}};
 let r=await St.write(db.s,ceo,{changes:[{key:'clinics',value:[{id:'x',name:'Faro',active:true}],rev:0},{key:'days',sub:old,value:day('2026-01-05',[ev(0),ev(1)])},{key:'days',sub:recent,value:day(today,[ev(0)])}]});assert.deepEqual(r.denied,[]);
 r=await St.read(db.s,ceo,0);assert.deepEqual(r.state.days[old].history,[]);assert.equal(r.state.days[old].historyOmitted,2);assert.equal(r.state.days[recent].history.length,1);assert.equal(r.state.days[recent].historyOmitted,undefined);
 pass('os dias com mais de uma semana seguem sem histórico, com o número de registos; os recentes seguem completos');
 for(const who of[ceo,adm]){const base=(await St.read(db.s,who,0)).state.days[old],before=db.settings.get('appstate:days/'+old).v.history.length;
  if(who===ceo)O.prepare({days:{[old]:base},clinics:[],tasks:[]},'x','2026-01-05',false);
  r=await St.write(db.s,who,{changes:[{key:'days',sub:old,value:{...base,revision:9,history:[ev(before)]}}]});assert.deepEqual(r.denied,[],who.role);const kept=db.settings.get('appstate:days/'+old).v;assert.equal(kept.history.length,before+1);assert.deepEqual(kept.history.slice(0,2),[ev(0),ev(1)]);assert.equal(kept.historyOmitted,undefined);assert.equal(kept.revision,9);
  await St.write(db.s,who,{changes:[{key:'days',sub:old,value:{...base,revision:9,history:[ev(before)]}}]});assert.equal(db.settings.get('appstate:days/'+old).v.history.length,before+1,'repetir não duplica')}
 pass('gravar num dia antigo repõe o histórico guardado e junta só o novo, sem duplicar');
 r=await St.write(db.s,adm,{changes:[{key:'days',sub:recent,value:day(today,[])}]});assert.match(r.denied.join(),/histórico do dia não pode ser apagado/);pass('apagar o histórico continua proibido');
 {const ctx={date:'2026-01-05',clinic:'x',actor:'ceo',at:'2026-01-05T12:00:00Z',clinics:['x'],can:()=>true},s={clinics:[{id:'x',name:'Faro',active:true}],users:[],tasks:[],days:{[old]:{...day('2026-01-05',[]),closed:false,open:{saved:true,professionals:[{rowId:'t:treatments',employeeId:'t',name:'T',kind:'therapist',category:'treatments',selected:true}]},historyOmitted:7}}},d=O.prepare(s,'x','2026-01-05'),t=O.command(s,ctx,'period',{revision:d.revision,entries:[{rowId:'t:treatments',done:1}]});assert.equal(t.days[old].history[0].id,old+':7');pass('num dia antigo, a numeração do histórico continua onde ia')}
 let x=await St.readDay(db.s,ceo,old);assert.equal(x.value.history.length,4);await assert.rejects(()=>St.readDay(db.s,{...ceo,active:false},old));await assert.rejects(()=>St.readDay(db.s,{...adm,role:'Sócio',permissions:{}},old));await assert.rejects(()=>St.readDay(db.s,ceo,'../users'),/Dia inválido/);await assert.rejects(()=>St.readDay(db.s,ceo,'2026-01-06_x'),/não encontrado/);
 pass('o histórico pede-se dia a dia, só com acesso à Operação');
 const res=()=>{const o={h:{},setHeader(k,v){o.h[k]=v},status(c){o.c=c;return o},json(v){o.j=v;return o},end(v){o.b=v;return o}};return o},big={t:'á'.repeat(100000)};let o=res();J.send({headers:{'accept-encoding':'gzip, br'}},o,big);assert.equal(o.h['content-encoding'],'gzip');assert.deepEqual(JSON.parse(zlib.gunzipSync(o.b)),big);
 o=res();J.send({headers:{'accept-encoding':'gzip'}},o,{a:1});assert.deepEqual(o.j,{a:1});o=res();J.send({headers:{}},o,big);assert.deepEqual(o.j,big);pass('respostas grandes seguem comprimidas; pequenas e sem suporte seguem como antes');
 console.log(JSON.stringify({passed:n}))})().catch(e=>{console.error(e);process.exit(1)});
