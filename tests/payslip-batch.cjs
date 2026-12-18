'use strict';
/* Recibos em lote: NIF válido, pessoa pelo NIF do recibo (ignora o da empresa), pelo nome do ficheiro, e agrupamento de páginas. */
const assert=require('node:assert/strict'),C=require('../payslip-batch-core-v4');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS payslip-batch: '+name)};
const s={currentUser:'u1',clinics:[{id:'c1',name:'Lagoa',company:{nif:'500000000'}}],users:[{id:'u1',name:'CEO',role:'CEO'},{id:'adm',name:'Rita',role:'ADMINISTRATIVA',active:true},
 {id:'ana',name:'Ana Isabel Mouta Duarte',active:true,hr:{nif:'123456789',employeeNumber:'TALHA-6'}},{id:'afo',name:'Afonso Romana da Costa',active:true,hr:{nif:'234567899',employeeNumber:'TALHA-26'}},{id:'car',name:'Carla Pinto',active:true,hr:{}}]};
test('NIF português com dígito de controlo',()=>{assert(C.nifValid('123456789'));assert(C.nifValid('500000000'));assert(!C.nifValid('123456788'));assert.deepEqual(C.findNifs('NIF: 123 456 789 / Empresa 500.000.000 / tel 912345678'),['123456789','500000000'])});
test('pessoa pelo NIF no recibo; o NIF da empresa não conta',()=>{const m=C.match(s,{fileName:'scan001.pdf',text:'Grupo Saúde NIF 500000000 Recibo de Ana — Contribuinte 123456789'});assert.equal(m.employeeId,'ana');assert.equal(m.method,'NIF no recibo');assert(m.sure)});
test('pelo nome do ficheiro: NIF, n.º de colaborador ou nome completo',()=>{assert.equal(C.match(s,{fileName:'recibo_234567899_out.pdf'}).employeeId,'afo');assert.equal(C.match(s,{fileName:'TALHA-6 outubro.pdf'}).employeeId,'ana');assert.equal(C.match(s,{fileName:'Outubro - Carla Pinto.pdf'}).employeeId,'car');
 const none=C.match(s,{fileName:'recibos.pdf',text:'NIF 999999990'});assert.equal(none.employeeId,'');assert.equal(none.sure,false)});
test('dois NIF de colaboradores no mesmo recibo: fica de fora',()=>{const m=C.match(s,{text:'123456789 e 234567899'});assert.equal(m.sure,false);assert.match(m.method,/Vários/)});
test('um só PDF com todos: agrupa páginas por pessoa; página sem NIF junta-se à anterior',()=>{const g=C.group(s,'todos.pdf',[{index:0,text:'NIF 123456789'},{index:1,text:'continuação'},{index:2,text:'NIF 234567899'},{index:3,text:'NIF 999999990'}]);
 assert.deepEqual(g.map(x=>[x.employeeId,x.pages.join(',')]),[['ana','0,1'],['afo','2'],['','3']])});
test('só CEO e Administração',()=>{assert.throws(()=>C.guard({...s,currentUser:'adm'}),/CEO e à Administração/);C.guard(s)});
console.log(JSON.stringify({passed:n}));
