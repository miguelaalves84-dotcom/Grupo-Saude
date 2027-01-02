'use strict';
/* Pessoas: cédulas (aviso semanal), ficha incompleta, datas comemorativas (mensagem à própria pessoa) e último acesso. */
const assert=require('node:assert/strict'),P=require('../people-core-v4');global.GSPeople=P;const Att=require('../attention-core-v4');let n=0;
const test=async(name,fn)=>{await fn();n++;console.log('PASS people: '+name)};
const base=()=>({currentUser:'u1',users:[{id:'u1',name:'CEO',role:'CEO',active:true},{id:'adm',name:'Ana Admin',role:'ADMINISTRAÇÃO',active:true},{id:'ada',name:'Rita Administrativa',role:'ADMINISTRATIVA',active:true,email:'rita@x.invalid',hr:{birthDate:'1990-12-05',admissionDate:'2021-12-10'}},
 {id:'med',name:'Dra. Joana Lima',role:'MEDICO/A',active:true,email:'joana@x.invalid',hr:{professionalLicense:'12345',professionalLicenseExpiry:'2027-01-10'}},
 {id:'tec',name:'Pedro Fisio',role:'TECNICO/A',profession:'Fisioterapeuta',active:true,hr:{}},
 {id:'old',name:'Inativo',role:'MEDICO/A',active:false}]});
(async()=>{
 await test('cédulas: em falta, a caducar em 60 dias; não clínicos e inativos ficam de fora',()=>{const s=base(),l=P.licenseIssues(s,'2026-12-01');assert.deepEqual(l.map(x=>[x.id,x.issue]).sort(),[['med','expiring'],['tec','missing']]);
  assert.equal(P.licenseIssues(s,'2027-02-01').find(x=>x.id==='med').issue,'expired');assert(!P.needsLicense(P.person(s,'ada')))});
 await test('lembrete semanal no sino só para CEO/Administração; volta na semana seguinte',()=>{const s=base(),pol={active:true,can:()=>true,employee:()=>true,clinic:()=>true,clinics:()=>[],manager:()=>false,canEmployee:()=>true,canClinic:()=>true};
  const it=Att.collect(s,pol).find(x=>x.kind==='licenses');assert(it&&/1 em falta/.test(it.title),'CEO vê');s.currentUser='adm';assert(Att.collect(s,pol).some(x=>x.kind==='licenses'));s.currentUser='ada';assert(!Att.collect(s,pol).some(x=>x.kind==='licenses'),'administrativa não');
  assert.notEqual(P.isoWeek('2026-11-30'),P.isoWeek('2026-12-07'));assert.equal(P.isoWeek('2026-11-30'),P.isoWeek('2026-12-06'));assert.equal(P.isoWeek('2026-12-31'),'2026-W53')});
 await test('ficha incompleta lista o que falta',()=>{const s=base();assert(P.missingFields(P.person(s,'tec')).includes('NIF'));assert(P.missingFields(P.person(s,'ada')).includes('IBAN'));assert(!P.missingFields(P.person(s,'ada')).includes('Data de nascimento'))});
 await test('datas comemorativas: aniversário e anos de contrato nos próximos 30 dias, com texto editável',()=>{const s=base();let l=P.celebrations(s,{from:'2026-12-01',days:30});
  const b=l.find(x=>x.kind==='birthday'),a=l.find(x=>x.kind==='anniversary');assert.equal(b.date,'2026-12-05');assert.match(b.message,/Parabéns, Rita!/);assert.equal(a.date,'2026-12-10');assert.equal(a.years,5);assert.match(a.message,/5 anos/);
  assert.throws(()=>{s.currentUser='ada';P.saveSettings(s,{birthday:'Olá {nome}!!',anniversary:'xxxxx',hour:'08:00'})},/CEO e à Administração/);s.currentUser='u1';P.saveSettings(s,{birthday:'Feliz dia, {nome_completo}!',anniversary:'Já são {anos} {anos_texto}, {nome}.',hour:'08:00'});
  l=P.celebrations(s,{from:'2026-12-01',days:30});assert.equal(l.find(x=>x.kind==='birthday').message,'Feliz dia, Rita Administrativa!');assert.equal(l.find(x=>x.kind==='anniversary').message,'Já são 5 anos, Rita.');
  s.users.find(u=>u.id==='ada').hr.admissionDate='2025-12-10';assert.match(P.celebrations(s,{from:'2026-12-10',days:0}).find(x=>x.kind==='anniversary').message,/1 ano,/)});
 await test('emails do dia: só à própria pessoa e só a partir da hora marcada',()=>{const s=base();assert.equal(P.dueEmails(s,'2026-12-05','2026-12-05T07:59:00').length,0);const e=P.dueEmails(s,'2026-12-05','2026-12-05T08:00:00');assert.equal(e.length,1);assert.equal(e[0].to,'rita@x.invalid');assert.equal(e[0].id,'cel:birthday:ada:2026-12-05');
  s.celebrationSettings={enabled:false};assert.equal(P.dueEmails(s,'2026-12-05','2026-12-05T09:00:00').length,0)});
 await test('último acesso: no máximo uma vez por hora',()=>{const s={};assert(P.touch(s,'tec','2026-12-01T09:00:00Z'));assert(!P.touch(s,'tec','2026-12-01T09:30:00Z'));assert(P.touch(s,'tec','2026-12-01T10:01:00Z'));assert.equal(s.lastAccess.tec,'2026-12-01T10:01:00Z')});
 await test('servidor: cada um só regista o seu acesso; gestão vê todos; textos só pela gestão RH',async()=>{const St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs');const Q=(id,role)=>({id,name:id,role,clinics:['a'],active:true,email:id+'@x.invalid'}),people=[Q('ceo','CEO'),Q('tec','TECNICO/A'),Q('med','MEDICO/A')],d=fake({clinics:[{id:'a',name:'A',active:true}],people}),act=p=>({...p,permissions:{}}),rev=async(p,k)=>(await St.read(d.s,act(p),0)).revisions[k]??0,w=async(p,k,v)=>St.write(d.s,act(p),{changes:[{key:k,value:v,rev:await rev(p,k)}]}),rd=async(p,k)=>(await St.read(d.s,act(p),0)).state[k];
  const now=new Date().toISOString();assert.equal((await w(people[1],'lastAccess',{tec:now})).denied.length,0);assert.equal((await w(people[2],'lastAccess',{med:now})).denied.length,0);
  assert.deepEqual(Object.keys(await rd(people[1],'lastAccess')),['tec']);assert.deepEqual(Object.keys(await rd(people[0],'lastAccess')).sort(),['med','tec']);
  assert.equal((await w(people[1],'lastAccess',{tec:now,med:'2020-01-01T00:00:00Z'})).denied.length,1,'não altera o de outro');
  assert.equal((await w(people[1],'lastAccess',{tec:'2999-01-01T00:00:00Z'})).denied.length,0);assert.ok(Date.parse((await rd(people[1],'lastAccess')).tec)<=Date.now(),'relógio adiantado: fica a hora do servidor');
  assert.equal((await w(people[1],'celebrationSettings',{birthday:'hack'})).denied.length,1)});
 console.log(JSON.stringify({passed:n}))})().catch(e=>{console.error(e);process.exit(1)});
