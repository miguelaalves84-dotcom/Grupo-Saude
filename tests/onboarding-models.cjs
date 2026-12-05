'use strict';
/* Modelos de onboarding: 15 tarefas por defeito, «só para» funções, editar/ordenar, modelo ativo usado no acolhimento e na saída. */
const assert=require('node:assert/strict'),M=require('../onboarding-models-core-v4');global.GSOnboardingModels=M;const L=require('../hr-lifecycle-core-v4');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS onboarding-models: '+name)};
const ceo={id:'u1',role:'CEO',active:true,permissions:{hrManage:true,personal:true}};
const base=()=>({currentUser:'u1',users:[{id:'u1',name:'CEO',role:'CEO',active:true},{id:'adm',name:'Rita',role:'ADMINISTRATIVA',active:true,clinics:['a'],profession:'Rececionista',hr:{admissionDate:'2026-12-01'}},{id:'fis',name:'Joana',role:'TECNICO/A',profession:'Fisioterapeuta',active:true,clinics:['a'],hr:{admissionDate:'2026-12-01'}}],clinics:[{id:'a',name:'A'}]});
test('modelos por defeito: Admissão com 15 tarefas e Rescisão',()=>{const ms=M.models(base());assert.equal(ms.find(m=>m.name==='Admissão').tasks.length,15);assert.equal(ms.find(m=>m.kind==='offboarding').tasks[0].title,'Documentação de cessação')});
test('«só fisioterapeutas»: a cédula entra para a fisioterapeuta e não para a rececionista',()=>{const s=base();const f=M.tasksFor(s,s.users[2]),r=M.tasksFor(s,s.users[1]);assert(f.some(t=>/Cédula/.test(t.title)));assert(!r.some(t=>/Cédula/.test(t.title)));assert.equal(f.length,15);assert.equal(r.length,14)});
test('editar: acrescentar, ordenar, apagar; validações; só CEO/Administração',()=>{const s=base();const t=M.addTask(s,'mdl-admissao',{title:'Entregar farda',days:2,category:'Geral',owner:'manager',roles:'',required:false});assert.equal(s.hrOnboardingModels[0].tasks.length,16);
 M.moveTask(s,'mdl-admissao',t.id,-1);assert.equal(s.hrOnboardingModels[0].tasks.at(-2).id,t.id);M.removeTask(s,'mdl-admissao',t.id);assert.equal(s.hrOnboardingModels[0].tasks.length,15);
 assert.throws(()=>M.addTask(s,'mdl-admissao',{title:'x',days:0,category:'RH',owner:'rh'}),/3 e 200/);assert.throws(()=>M.addTask(s,'mdl-admissao',{title:'Algo',days:1.5,category:'RH',owner:'rh'}),/inteiro/);
 s.currentUser='adm';assert.throws(()=>M.addTask(s,'mdl-admissao',{title:'Algo',days:1,category:'RH',owner:'rh'}),/CEO e à Administração/)});
test('acolhimento usa o modelo: prazos antes da admissão; novo modelo ativo substitui',()=>{const s=base();const p=L.startOnboarding(s,ceo,'fis','2026-11-20T10:00:00Z');assert.equal(p.tasks[0].due,'2026-11-26','5 dias antes de 1/12');assert(p.tasks.some(t=>t.title==='Avaliação do período experimental'&&t.due==='2027-03-01'));
 const m=M.saveModel(s,{kind:'onboarding',name:'Admissão curta',active:true});M.addTask(s,m.id,{title:'Só isto',days:0,category:'RH',owner:'rh'});assert.equal(s.hrOnboardingModels.find(x=>x.name==='Admissão').active,false);
 const p2=L.startOnboarding(s,ceo,'adm','2026-11-20T10:00:00Z');assert.deepEqual(p2.tasks.map(t=>t.title),['Só isto'])});
test('saída acrescenta as tarefas do modelo Rescisão',()=>{const s=base();const p=L.startOffboarding(s,ceo,'adm',{lastDay:'2026-12-31',initiative:'Colaborador'},'2026-12-01T10:00:00Z');assert(p.tasks.some(t=>t.title==='Documentação de cessação'&&t.due==='2026-12-31'))});
console.log(JSON.stringify({passed:n}));
