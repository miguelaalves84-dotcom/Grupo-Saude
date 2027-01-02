'use strict';
/* SST: periodicidade pela lei, estados do painel, só contratos de trabalho, documentos X de Y e lembretes. */
const assert=require('node:assert/strict'),C=require('../sst-core-v4');global.GSSST=C;let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS sst: '+name)};
const T='2026-11-29';
const base=()=>({currentUser:'u1',clinics:[{id:'c1',name:'Lagoa'}],users:[{id:'u1',name:'CEO',role:'CEO',active:true},
 {id:'a',name:'Ana',role:'TECNICO/A',clinics:['c1'],active:true,hr:{contractType:'Contrato sem termo',birthDate:'1990-01-01'}},
 {id:'b',name:'Bruno',role:'TECNICO/A',clinics:['c1'],active:true,hr:{contractType:'Contrato a termo',birthDate:'1970-05-05'}},
 {id:'c',name:'Carla',role:'MEDICO/A',clinics:['c1'],active:true,hr:{contractType:'Prestação de serviços'}},
 {id:'d',name:'Duarte',role:'ADMINISTRATIVA',clinics:['c1'],active:true,hr:{contractType:'Contrato sem termo'}},
 {id:'e',name:'Eva',role:'TECNICO/A',clinics:['c1'],active:true,hr:{contractType:'Contrato sem termo',birthDate:'2009-01-01'}},
 {id:'adm',name:'Rita',role:'ADMINISTRATIVA',clinics:['c1'],active:true}],hrOccupational:[]});
test('periodicidade: bienal; anual para mais de 50 e menores de 18; a do médico prevalece',()=>{const s=base(),P=id=>s.users.find(u=>u.id===id);
 assert.equal(C.interval(P('a'),null,T).months,24);assert.equal(C.interval(P('b'),null,T).months,12);assert.equal(C.interval(P('e'),null,T).months,12);assert.equal(C.interval(P('a'),{intervalMonths:6},T).months,6)});
test('painel: estados e só contratos de trabalho (prestador fora)',()=>{const s=base();
 s.hrOccupational.push({id:'r1',employeeId:'a',clinicId:'c1',lastDate:'2025-12-15',status:'Válido',aptitude:'Apto'},{id:'r2',employeeId:'b',clinicId:'c1',lastDate:'2025-06-01',status:'Válido'},{id:'r3',employeeId:'d',clinicId:'c1',lastDate:'2025-01-10',status:'Válido',appointmentDate:'2026-12-10'},{id:'r4',employeeId:'e',clinicId:'c1',lastDate:'2026-01-20',status:'Válido'});
 const m=C.health(s,{today:T}),st=id=>m.rows.find(r=>r.id===id)?.state;
 assert.equal(st('a'),'Válido');assert.equal(m.rows.find(r=>r.id==='a').next,'2027-12-15');assert.equal(st('b'),'Em atraso','mais de 50: anual');assert.equal(st('d'),'Agendado');assert.equal(st('e'),'A expirar','menor: anual, vence 20/01/2027');
 assert(!m.rows.some(r=>r.id==='c'),'prestador de serviços fora');assert.equal(m.counts['Sem ficha'],0);s.hrOccupational=[];assert.equal(C.health(s,{today:T}).counts['Sem ficha'],4)});
test('só CEO e Administração',()=>{const s=base();s.currentUser='adm';assert.throws(()=>C.health(s),/CEO e à Administração/);assert.throws(()=>C.documents(s),/CEO e à Administração/)});
test('documentos: X de Y, quem falta, lembrar e chave semanal do sino',()=>{const s=base();s.hrCompanyDocuments=[{id:'reg',kind:'regulation',title:'Regulamento interno',clinicIds:['c1'],roles:[],employeeIds:[],required:true,versions:[{version:1,responseVersion:1,at:'2026-10-19T10:00:00Z'}]},{id:'not',kind:'notice',title:'Jantar',clinicIds:['c1'],roles:[],employeeIds:[],required:false,versions:[{version:1,responseVersion:1}]}];
 s.hrCompanyResponses=[{documentId:'reg',version:1,employeeId:'a'},{documentId:'reg',version:1,employeeId:'b'}];
 const d=C.documents(s);assert.equal(d.length,1,'comunicado sem confirmação não conta');assert.equal(d[0].done.length,2);assert.equal(d[0].total,6);assert.equal(d[0].missing.length,4);
 const k1=C.reminderKey(s,'reg','c','2026-11-29'),r=C.remind(s,'reg');assert.equal(r.employeeIds.length,4);assert.notEqual(C.reminderKey(s,'reg','c','2026-11-29'),k1,'lembrete manual faz voltar o aviso');
 assert.notEqual(C.reminderKey(s,'reg','a','2026-11-29'),C.reminderKey(s,'reg','a','2026-12-07'),'volta todas as semanas');
 s.hrCompanyResponses.push(...['c','d','e','adm'].map(id=>({documentId:'reg',version:1,employeeId:id})));assert.throws(()=>C.remind(s,'reg'),/Toda a gente/)});
console.log(JSON.stringify({passed:n}));
