'use strict';
/* Avaliador de entrevistas: critérios por função, nota A/B/C ponderada, estados, IA desligada sem configuração. */
const assert=require('node:assert/strict'),C=require('../interview-eval-core-v4');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS interview-eval: '+name)};
const base=()=>({currentUser:'u1',users:[{id:'u1',role:'CEO'},{id:'adm',role:'ADMINISTRATIVA'}],candidates:[{id:'c1',name:'Ana Costa',profession:'Fisioterapeuta'}]});
test('critérios por função (fisioterapia com raciocínio clínico)',()=>{assert(C.criteriaFor('Fisioterapeuta').some(c=>c.id==='clin'));assert(!C.criteriaFor('Motorista').some(c=>c.id==='clin'))});
test('nota A/B/C ponderada e estados',()=>{const s=base(),ev=C.create(s,{candidateId:'c1'});assert.equal(ev.status,'Em progresso');assert.equal(ev.role,'Fisioterapeuta');
 C.score(s,ev.id,{scores:{tech:5,comm:4}});assert.equal(ev.status,'Em progresso');const all=Object.fromEntries(ev.criteria.map(c=>[c.id,4]));C.score(s,ev.id,{scores:all});assert.equal(ev.grade,'A');assert.equal(ev.status,'Concluída');
 C.score(s,ev.id,{scores:Object.fromEntries(ev.criteria.map(c=>[c.id,3]))});assert.equal(ev.grade,'B');C.score(s,ev.id,{scores:Object.fromEntries(ev.criteria.map(c=>[c.id,2]))});assert.equal(ev.grade,'C');
 assert.throws(()=>C.score(s,ev.id,{scores:{tech:6}}),/1 a 5/);const k=C.list(s).kpis;assert.deepEqual([k.total,k.done,k.C],[1,1,1])});
test('IA desligada até fornecedor, chave no servidor e aviso de privacidade',()=>{const s=base();assert.equal(C.aiStatus(s).enabled,false);assert.equal(C.aiStatus(s).missing.length,3);s.interviewAI={provider:'Anthropic',serverKeyConfigured:true,privacyNotice:true};assert.equal(C.aiStatus(s).enabled,true)});
test('só CEO e Administração',()=>{const s=base();s.currentUser='adm';assert.throws(()=>C.create(s,{name:'X Y'}),/CEO e à Administração/)});
console.log(JSON.stringify({passed:n}));
