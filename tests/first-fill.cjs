'use strict';
/* 1.º preenchimento da ficha: campos em falta, validação e regra do servidor (o colaborador só preenche campos vazios da própria ficha). */
const assert=require('node:assert/strict'),F=require('../first-fill-core-v4.js');let n=0;const t=async(name,fn)=>{await fn();n++;console.log('PASS first-fill: '+name)};
(async()=>{
 await t('campos em falta; cédula só para médicos/técnicos',async()=>{const adm=F.missing({role:'Administrativa',hr:{}}).map(f=>f.key),tec=F.missing({role:'Técnico/a',hr:{}}).map(f=>f.key);assert.ok(adm.includes('iban')&&adm.includes('nif')&&adm.includes('postalCode'));assert.ok(!adm.includes('professionalLicense'));assert.ok(tec.includes('professionalLicense'));assert.equal(F.missing({role:'Administrativa',hr:Object.fromEntries(adm.map(k=>[k,'x']))}).length,0)});
 await t('validação: NIF 9 algarismos, NISS 11, IBAN, código postal, datas',async()=>{assert.equal(F.check('nif','123 456 789'),'123456789');assert.throws(()=>F.check('nif','12'),/9 algarismos/);assert.throws(()=>F.check('niss','1'),/11/);assert.equal(F.check('iban','pt50 0002 0123 1234 5678 9015 4'),'PT50000201231234567890154');assert.throws(()=>F.check('postal','1234'),/0000-000/);assert.throws(()=>F.check('date','12/03/2020'),/Data/)});
 await t('regra do servidor: só aceita preencher campos vazios da lista',async()=>{const cur={name:'Vera',role:'Administrativa',hr:{phone:'912345678',contractType:'Sem termo'}};
  assert.ok(F.onlyFills(cur,{...cur,hr:{...cur.hr,nif:'123456789',iban:'PT50000201231234567890154'}}));
  assert.ok(!F.onlyFills(cur,{...cur,hr:{...cur.hr,phone:'913000000'}}),'mudar um dado já preenchido');
  assert.ok(!F.onlyFills(cur,{...cur,role:'CEO',hr:{...cur.hr,nif:'123456789'}}),'mudar a função');
  assert.ok(!F.onlyFills(cur,{...cur,hr:{...cur.hr,contractType:'Termo certo',nif:'123456789'}}),'mudar campo fora da lista');
  assert.ok(!F.onlyFills(cur,{...cur,hr:{...cur.hr,nif:'abc'}}),'valor inválido');
  assert.ok(!F.onlyFills(cur,cur),'sem alterações')});
 await t('servidor: colaborador grava a própria ficha só para preencher; outra ficha ou alterar é recusado',async()=>{const St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs');
  const ceo={id:'11111111-1111-4111-8111-111111111111',name:'CEO',role:'CEO',active:true,permissions:{hrManage:true,settings:true}},vera={id:'22222222-2222-4222-8222-222222222222',name:'Vera',role:'Administrativa',active:true,permissions:{}};
  const db=fake({}),s={...db.s,env:{}};const base={name:'Vera',role:'Administrativa',hr:{phone:'912345678'}};
  await St.write(s,ceo,{changes:[{key:'employees',sub:vera.id,value:base,rev:0},{key:'employees',sub:'outro',value:{name:'Ana',hr:{}},rev:0}]});
  const ok=await St.write(s,vera,{changes:[{key:'employees',sub:vera.id,value:{...base,hr:{...base.hr,nif:'123456789'}}}]});assert.equal(ok.done.length,1,JSON.stringify(ok));
  const bad=await St.write(s,vera,{changes:[{key:'employees',sub:vera.id,value:{...base,hr:{...base.hr,nif:'123456789',phone:'913000000'}}}]});assert.equal(bad.done.length,0);assert.ok(bad.denied.some(d=>/O meu perfil/.test(d)));
  const other=await St.write(s,vera,{changes:[{key:'employees',sub:'outro',value:{name:'Ana',hr:{nif:'123456789'}}}]});assert.equal(other.done.length,0)});
 console.log(JSON.stringify({passed:n,scope:'Primeiro preenchimento da ficha'}))})().catch(e=>{console.error(e);process.exit(1)});
