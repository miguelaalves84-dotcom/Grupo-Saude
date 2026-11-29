'use strict';
/* Contabilidade: período 26→25, colunas do resumo, contabilidade por clínica, comprovativos e acesso. */
const assert=require('node:assert/strict');global.GSAttendanceCore=require('../attendance-core-v4');const C=require('../accounting-core-v4');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS accounting: '+name)};
const hr={startTime:'09:00',endTime:'17:00',lunchStart:'13:00',lunchEnd:'14:00'};
const base=()=>({currentUser:'u1',clinics:[{id:'c1',name:'Lagoa'},{id:'c2',name:'Portimão'}],users:[{id:'u1',name:'CEO',role:'CEO',active:true},{id:'ada',name:'Administrativa',role:'ADMINISTRATIVA',clinics:['c1'],active:true},
 {id:'ana',name:'Ana Rangel',role:'TECNICO/A',clinics:['c1'],active:true,hr:{...hr,employeeNumber:'LAGOA-119',nif:'123456789',duodecimos:true,admissionDate:'2026-11-16'}},
 {id:'rui',name:'Rui Porto',role:'TECNICO/A',clinics:['c2'],active:true,hr:{...hr}}],leave:[],timeEntries:[],timeOccurrences:[]});
test('período de 26 do mês anterior a 25',()=>{assert.deepEqual(C.period('2026-11'),{month:'2026-11',from:'2026-10-26',to:'2026-11-25'});assert.deepEqual(C.period('2026-01'),{month:'2026-01',from:'2025-12-26',to:'2026-01-25'});assert.throws(()=>C.period('2026-13x'),/inválido/)});
test('só CEO e Administração',()=>{const s=base();s.currentUser='ada';assert.throws(()=>C.summary(s,{month:'2026-11'}),/CEO e à Administração/)});
test('resumo: dias e horas trabalhados, férias, baixa em dias seguidos, faltas, por resolver, admissão e duodécimos',()=>{const s=base();
 s.timeEntries.push({user:'ana',clinic:'c1',type:'Entrada',at:'2026-11-17T09:00:00Z'},{user:'ana',clinic:'c1',type:'Saída',at:'2026-11-17T17:00:00Z'});
 s.leave.push({id:'v',employeeId:'ana',type:'Férias',status:'Aprovado',start:'2026-11-18',end:'2026-11-19'},{id:'b',employeeId:'ana',type:'Baixa',status:'Aprovado',start:'2026-11-20',end:'2026-11-23',document:{name:'cit.pdf',dataUrl:'data:application/pdf;base64,JVBERg=='}},{id:'j',employeeId:'ana',type:'Justificação de falta',status:'Aprovado',start:'2026-11-24'},{id:'x',employeeId:'ana',type:'Férias',status:'Pendente',start:'2026-11-25'});
 const m=C.summary(s,{month:'2026-11'},'2026-11-28T10:00:00Z'),a=m.rows.find(r=>r.id==='ana');
 assert.equal(m.from,'2026-10-26');assert.equal(a.daysWorked,1);assert.equal(a.hoursWorked,8);assert.equal(a.vacation,2);assert.equal(a.vacationRange,'18/11 a 19/11');
 assert.equal(a.sick,4,'baixa em dias seguidos (inclui fim de semana)');assert.equal(a.sickRange,'20/11 a 23/11');assert.equal(a.justified,1);
 assert.equal(a.pending,2,'16/11 e 25/11 (férias pendentes não justificam)');assert.match(a.notes,/Admissão a 16\/11\/2026/);assert.match(a.notes,/duodécimos/);assert.equal(a.duodecimos,'Sim');
 assert.equal(a.hoursExpected,7*3,'16, 17 e 25 nov com horário de 7 h');assert.equal(m.changes,1)});
test('contabilidade por clínica: agrupa clínicas com a mesma contabilidade e filtra',()=>{const s=base();C.setAccountant(s,'c1',{name:'Contas Sul',email:'sul@x.invalid'});C.setAccountant(s,'c2',{name:'Contas Sul',email:''});
 assert.deepEqual(C.accountants(s).map(a=>[a.name,a.clinics.join(',')]),[['Contas Sul','c1,c2']]);C.setAccountant(s,'c2',{name:'Portimão Contas',email:'p@x.invalid'});
 assert.deepEqual(C.summary(s,{month:'2026-11',accountant:'Portimão Contas'}).rows.map(r=>r.id),['rui']);assert.throws(()=>C.setAccountant(s,'c1',{name:'x',email:'mau'}),/inválido/)});
test('comprovativos do período para o pacote (não inclui férias)',()=>{const s=base();s.leave.push({id:'b',employeeId:'ana',type:'Baixa',status:'Aprovado',start:'2026-11-20',end:'2026-11-23',document:{name:'cit.pdf',dataUrl:'data:application/pdf;base64,JVBERg=='}},{id:'old',employeeId:'ana',type:'Baixa',status:'Aprovado',start:'2026-09-01',document:{name:'velha.pdf',dataUrl:'data:application/pdf;base64,JVBERg=='}});
 const d=C.documents(s,{month:'2026-11',ids:['ana','rui']});assert.equal(d.length,1);assert.equal(d[0].name,'cit.pdf')});
test('quem saiu antes do período não aparece; quem entra depois também não',()=>{const s=base();s.users.find(u=>u.id==='rui').hr.departureDate='2026-10-01';s.users.find(u=>u.id==='rui').active=false;s.users.find(u=>u.id==='ana').hr.admissionDate='2026-12-01';assert.deepEqual(C.summary(s,{month:'2026-11'}).rows.map(r=>r.id),['ada'])});
console.log(JSON.stringify({passed:n}));
