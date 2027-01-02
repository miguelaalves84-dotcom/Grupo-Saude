'use strict';
/* Uma ficha apagada não volta à lista de pessoas: a conta de acesso fica cortada, mas continua na base de dados. */
const assert=require('node:assert/strict'),fake=require('./appstate-fake-db.cjs'),St=require('../lib/app-state-service');
(async()=>{let n=0;const ok=(m,c)=>{assert.ok(c,m);n++};
const ceo={id:'u-ceo',name:'SYN CEO',role:'CEO',clinics:['a'],active:true,permissions:{}},ana={id:'u-ana',name:'SYN Ana',role:'ADMINISTRATIVA',clinics:['a'],active:true,email:'ana@exemplo.pt'},rui={id:'u-rui',name:'SYN Rui',role:'ADMINISTRATIVA',clinics:['a'],active:false,email:'rui@exemplo.pt'};
const people=[ceo,ana,rui],db=fake({clinics:[{id:'a',name:'A',active:true}],people}),s=db.s,names=async()=>(await St._service.get(s,'users')).v.map(u=>u.id).sort().join();
const open=async()=>{St._resetIdentityThrottle();return(await St.read(s,ceo,0)).state.users.map(u=>u.id).sort().join()};
await open();ok('começam os três',await open()==='u-ana,u-ceo,u-rui');
const rev=(await St._service.get(s,'employees/u-ana')).rev;
const w=await St.write(s,ceo,{changes:[{key:'employees',sub:'u-ana',deleted:true,rev},{key:'users',list:{remove:['u-ana']}}]});ok('apagar foi aceite',!w.denied.length&&!w.conflicts.length);
ana.active=false; /* o que o corte de acesso faz na base verdadeira */
ok('não volta ao abrir o programa',await open()==='u-ceo,u-rui');ok('nem à lista guardada',await names()==='u-ceo,u-rui');
/* quem já tinha voltado por engano sai sozinho */
const cur=await St._service.get(s,'users');await St._service.put(s,'users',[...cur.v,{id:'u-ana',name:'SYN Ana',active:false}],cur.rev);
ok('quem tinha voltado sai da lista aberta',await open()==='u-ceo,u-rui');ok('e da guardada',await names()==='u-ceo,u-rui');
ok('uma pessoa só inativa continua na lista',(await open()).includes('u-rui'));
ana.active=true;ok('se a conta for reativada, a pessoa volta',await open()==='u-ana,u-ceo,u-rui');
console.log(`PASS deleted-person-stays-gone: ${n} verificações`)})().catch(e=>{console.error(e.message);process.exit(1)});
