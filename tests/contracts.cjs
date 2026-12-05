'use strict';
/* Contratos: criar, a expirar, renovar (avisos legais), terminar, documento, modelo, ficha sincronizada, acesso. */
const assert=require('node:assert/strict'),C=require('../contracts-core-v4');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS contracts: '+name)};
const T='2026-11-29';
const base=()=>({currentUser:'u1',clinics:[{id:'c1',name:'Clínica de Lagoa',city:'Lagoa',company:{name:'Grupo Saúde, Lda.',nif:'500000000',address:'Rua A, Lagoa'}}],contractTypes:[{name:'Contrato a termo certo',regime:'fixed'},{name:'Contrato sem termo',regime:'employment'}],users:[{id:'u1',name:'CEO',role:'CEO',active:true},{id:'adm',name:'Rita',role:'ADMINISTRATIVA',clinics:['c1'],active:true},
 {id:'j',name:'Jucilene Nunes',role:'TECNICO/A',profession:'Fisioterapeuta',clinics:['c1'],active:true,hr:{nif:'123456789',address:'Rua B',city:'Lagoa',grossSalaryCents:120000}},{id:'g',name:'Glaucia Costa',role:'TECNICO/A',clinics:['c1'],active:true,hr:{}}]});
test('criar contrato a termo: exige fim; sem termo não tem fim; um ativo por pessoa; ficha sincronizada',()=>{const s=base();
 assert.throws(()=>C.save(s,{employeeId:'j',type:'Contrato a termo certo',start:'2026-09-14'}),/indique a data de fim/);assert.throws(()=>C.save(s,{employeeId:'g',type:'Contrato sem termo',start:'2026-11-09',end:'2027-11-08'}),/não tem data de fim/);
 const c=C.save(s,{employeeId:'j',type:'Contrato a termo certo',start:'2026-09-14',end:'2027-03-13'});assert.equal(s.users.find(u=>u.id==='j').hr.contractEnd,'2027-03-13');assert.equal(s.users.find(u=>u.id==='j').hr.admissionDate,'2026-09-14');
 assert.throws(()=>C.save(s,{employeeId:'j',type:'Contrato sem termo',start:'2026-12-01'}),/já tem um contrato ativo/);assert(s.audit.some(a=>a.module==='Contratos'))});
test('a expirar em 60 dias, expirados e sem contrato',()=>{const s=base();C.save(s,{employeeId:'j',type:'Contrato a termo certo',start:'2026-01-01',end:'2027-01-15'});let m=C.list(s,{today:T});assert.equal(m.counts.expiring,1);assert.equal(m.rows[0].state,'A expirar');assert.equal(m.counts.missing,2,'Rita e Glaucia sem contrato');
 m=C.list(s,{today:'2027-02-01'});assert.equal(m.rows[0].state,'Expirado')});
test('renovar: conta renovações e avisa dos limites legais do termo certo',()=>{const s=base(),c=C.save(s,{employeeId:'j',type:'Contrato a termo certo',start:'2025-01-01',end:'2025-12-31'});
 let r=C.renew(s,c.id,{months:12,reason:'Renovação'});assert.equal(c.end,'2026-12-31');assert.deepEqual(r.warnings,[]);r=C.renew(s,c.id,{months:6,reason:'Renovação'});assert.match(r.warnings.join(' '),/2 anos/);
 C.renew(s,c.id,{months:3,reason:'Renovação'});r=C.renew(s,c.id,{months:3,reason:'Renovação'});assert.match(r.warnings.join(' '),/3 renovações/);assert.equal(c.renewals.length,4);
 assert.throws(()=>C.renew(s,c.id,{end:'2020-01-01',reason:'x x x'}),/posterior/);assert.equal(s.users.find(u=>u.id==='j').hr.contractEnd,c.end)});
test('terminar, documento assinado e gerar de modelo com os dados da ficha',()=>{const s=base(),c=C.save(s,{employeeId:'j',type:'Contrato a termo certo',start:'2026-09-14',end:'2027-03-13'});
 assert.throws(()=>C.attach(s,c.id,{name:'x.exe',dataUrl:'data:application/x;base64,AA'}),/PDF/);C.attach(s,c.id,{name:'contrato.pdf',size:100,dataUrl:'data:application/pdf;base64,JVBERg=='});assert.equal(c.document.name,'contrato.pdf');
 const g=C.fill(s,c.id);assert.match(g.text,/Jucilene Nunes, NIF 123456789/);assert.match(g.text,/Grupo Saúde, Lda\./);assert.match(g.text,/termina em 13\/03\/2027/);assert.match(g.text,/1200,00/);assert(g.missing.includes('cc'),'CC em falta fica em branco');
 C.saveTemplate(s,{name:'Modelo curto',body:'Contrato de {nome} ({funcao}) desde {inicio}{fim_texto}.'});assert.equal(C.fill(s,c.id,s.contractTemplates[0].id).text,'Contrato de Jucilene Nunes (Fisioterapeuta) desde 14/09/2026 e termina em 13/03/2027.');
 C.terminate(s,c.id,{date:'2026-12-31',reason:'Caducidade'});assert.equal(C.list(s,{today:T}).rows[0].state,'Terminado');assert.throws(()=>C.renew(s,c.id,{months:3,reason:'abc'}),/terminado/)});
test('só CEO e Administração',()=>{const s=base();s.currentUser='adm';assert.throws(()=>C.list(s),/CEO e à Administração/)});
console.log(JSON.stringify({passed:n}));
