'use strict';
/* Perfil Básico (limpeza, auxiliares): as listas de funções do servidor, da base de dados e do programa dizem o mesmo,
   e a pessoa só chega ao que é seu: ponto, férias, conta corrente e stock (ver, consumir, pedir). */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const P=require('../access-policy-core-v4'),A=require('../lib/authorization-service'),Pr=require('../lib/access-provision'),M=require('../lib/access-matrix');
let n=0;const ok=(m,c)=>{assert.ok(c,m);n++;console.log('✓',m)};
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),lists=t=>[...t.matchAll(/(?:role in \(|roles=\[)([^)\]]+)[)\]]/g)].map(m=>m[1].split(',').map(x=>x.trim().replace(/'/g,'')).sort());
const want=P.ROLES.map(Pr.sqlRole);ok('todas as funções do programa podem ter conta',want.every(Boolean));want.sort();
for(const f of ['api/v4.js','db/migrations/basic-role-001.sql']){const l=lists(read(f)).filter(x=>x.includes('CEO'));ok(f+': aceita todas as funções do programa',l.length>0&&l.every(x=>x.join()===want.join()))}
ok('bases novas recebem a lista completa',read('scripts/launch-provision.cjs').includes("'partner-role-001.sql','basic-role-001.sql'"));
const a={id:'x',role:'Básico',active:true,clinics:['a'],activeClinicIds:['a','b'],permissions:M.effective({table:{},people:{}},'x','Básico')};
for(const k of ['personal','clock','account','leaveRequest','stockRead','stockConsume','stockRequest'])ok('Básico pode: '+k,A.has(a,k));
for(const [k] of P.actions)if(!['personal','clock','account','leaveRequest','performanceRead','peerReview','stockRead','stockConsume','stockRequest'].includes(k))assert.equal(A.has(a,k),false,'Básico não pode: '+k);
ok('Básico não pode mais nada (utentes, marcações, reclamações, financeiro, gestão)',true);
ok('Básico não gere acessos nem vê outra clínica',!A.manager(a,'hrManage')&&(()=>{try{A.clinic(a,'b');return false}catch{return true}})());
(async()=>{const St=require('../lib/app-state-service'),V=St._service,{s}=require('./appstate-fake-db.cjs')({clinics:[{id:'a',name:'A',active:true}],people:[{id:'x',name:'SYN',role:'Básico',clinics:['a'],active:true}]});
 const boss={id:'b',role:'CEO',active:true,permissions:{}},day=new Date().toISOString().slice(0,10);
 await V.put(s,'days/a_'+day,{clinic:'a',date:day,consultations:[{id:'c',patient:'SEGREDO-UTENTE',phone:'SEGREDO-TEL'}],patients:[{name:'SEGREDO-UTENTE'}]},0,boss);
 for(const k of ['requests','complaints','candidates','clientMakeups','treatmentEnds','agreements'])await V.put(s,k,[{id:k,clinic:'a',clinicId:'a',patient:'SEGREDO-'+k}],0,boss);
 await V.put(s,'employees/o',{id:'o',name:'SYN Colega',role:'Técnico/a',clinics:['a'],hr:{nif:'SEGREDO-NIF'}},0,boss);
 const mine=JSON.stringify(await St.read(s,a)),all=JSON.stringify(await St.read(s,{...boss,name:'CEO',clinics:['a'],activeClinicIds:['a']}));
 ok('o servidor não envia ao Básico utentes, pedidos, reclamações, candidaturas nem o NIF dos colegas',all.includes('SEGREDO-UTENTE')&&all.includes('SEGREDO-NIF')&&!mine.includes('SEGREDO'));
 console.log('basic-role: OK',n)})().catch(e=>{console.error(e);process.exit(1)});
