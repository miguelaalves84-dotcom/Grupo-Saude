'use strict';
/* Nome clínico do médico (01/01/2027): é o nome que a equipa e os utentes veem; o nome completo fica nas contas e nos contratos. */
const assert=require('node:assert/strict'),O=require('../operation-core-v4'),C=require('../online-care-core-v4'),S=require('../site-admin-core-v4');
const med={id:'m',name:'SYN Ana Maria Silva Costa',clinicalName:'Dra. SYN Ana Costa',role:'Médico/a',active:true,clinics:['a'],specialties:['Ortopedia'],specialtyIds:['o'],hr:{onlineCare:'yes'}},semNome={...med,id:'n',name:'SYN Rui Lopes',clinicalName:''},tec={...med,id:'t',name:'SYN Técnico',clinicalName:'Não usar',role:'Técnico/a'};
const s={clinics:[{id:'a',name:'SYN A',active:true}],users:[med,semNome,tec],employees:{},masterSpecialties:[{id:'o',name:'Ortopedia',active:true}]};
const nomes=Object.fromEntries(O.people(s,'a').map(p=>[p.id,p.name]));
assert.deepEqual(nomes,{m:'Dra. SYN Ana Costa',n:'SYN Rui Lopes',t:'SYN Técnico'},'Operação: nome clínico só nos médicos que o têm');
assert.equal(s.users[0].name,'SYN Ana Maria Silva Costa','a ficha não muda');
assert.deepEqual(C.doctors(s,'a').map(d=>d.name).sort(),['Dra. SYN Ana Costa','SYN Rui Lopes'],'consultas online');
const site={clinics:s.clinics,professionals:{m:{id:'m',name:med.name,clinicalName:med.clinicalName,active:true,clinicIds:['a'],specialtyIds:['o']}},masterSpecialties:s.masterSpecialties,siteContent:{staff:{m:{public:true,consentAt:'2027-01-01'}}}};
assert.equal(S.publicContent(site).staff[0].name,'Dra. SYN Ana Costa','site');
site.siteContent.staff.m.displayName='Escolhido no site';assert.equal(S.publicContent(site).staff[0].name,'Escolhido no site','o nome escolhido no site ganha');
/* o IBAN do subsídio de alimentação é dado pessoal: os colegas não o recebem */
{const R=require('../lib/app-state-service').redactEmployee,e={id:'m',name:'SYN',hr:{iban:'X',mealIban:'Y',phone:'9'}};assert.equal(R({id:'z',role:'TECNICO/A',active:true,permissions:{}},'m',e).hr.mealIban,undefined);assert.equal(R({id:'z',role:'TECNICO/A',active:true,permissions:{}},'m',{...e,hr:{payrollDraft:{employerNif:'1'}}}).hr.payrollDraft,undefined,'contrato por confirmar não chega aos colegas');assert.equal(R({id:'m',role:'MEDICO/A',active:true,permissions:{}},'m',e).hr.mealIban,'Y');}
/* título conforme o género escolhido na ficha; nunca se adivinha pelo nome */
{const N=require('../doctor-name-v4').professional;
 assert.equal(N('SYN Ana Maria Silva Costa','','Feminino'),'Dra. SYN Costa','vazio: título + primeiro e último nome');
 assert.equal(N('Rui Lopes','','Masculino'),'Dr. Rui Lopes');
 assert.equal(N('Rui Lopes','Rui M. Lopes','Masculino'),'Dr. Rui M. Lopes','junta o título ao nome escrito');
 assert.equal(N('Rui Lopes','Dr. Rui Lopes','Masculino'),'Dr. Rui Lopes','não repete');
 assert.equal(N('Ana Costa','dr ana costa','Feminino'),'Dra. ana costa','corrige o título');
 assert.equal(N('Ana Costa','Prof. Doutora Ana Costa','Feminino'),'Prof. Doutora Ana Costa','outros títulos ficam');
 assert.equal(N('Dragan Ilic','Dragan Ilic','Masculino'),'Dr. Dragan Ilic','«Dragan» não é título');
 assert.equal(N('Ana Costa','Ana Costa',''),'Ana Costa','sem género não inventa');
 assert.equal(N('Ana Costa','',''),'');}
console.log('PASS nome clínico dos médicos: Operação, consultas online e site; ficha e técnicos sem alteração');
