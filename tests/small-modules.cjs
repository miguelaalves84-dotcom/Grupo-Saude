'use strict';
/* Ficheiros pequenos sem ecrã próprio: dados da clínica (NIF, telefone, ERS), ligação clínica ↔ especialidade ↔ profissional,
   clínicas inativas nas listas, registo de acesso, ligações diretas e arranque. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let n=0;const t=(name,fn)=>{fn();n++;console.log('PASS small-modules: '+name)};
const K='grupo_saude_v4_demo_2',src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
/* Navegador mínimo: guarda, ouvintes e temporizadores controlados pelo teste. */
function env(state,extra={}){const on={},timers=[];const add=(ev,fn)=>{(on[ev]=on[ev]||[]).push(fn)};
 class Storage{constructor(){this.m={}}getItem(k){return k in this.m?this.m[k]:null}setItem(k,v){this.m[k]=String(v)}}
 const localStorage=new Storage();localStorage.m[K]=JSON.stringify(state);
 const w={Storage,localStorage,console,Date,JSON,URL,CustomEvent:class{constructor(type,o){this.type=type;this.detail=o?.detail}},queueMicrotask:f=>timers.push(f),setTimeout:(f,ms)=>timers.push(f),setInterval(){},clearTimeout(){},addEventListener:add,dispatchEvent(){},
  document:{hidden:false,addEventListener:add,getElementById:()=>null,querySelectorAll:()=>[],documentElement:{}},location:{hash:''},...extra};w.window=w;w.globalThis=w;vm.createContext(w);
 return{w,on,timers,run:f=>vm.runInContext(src(f),w),fire:(ev,e={})=>(on[ev]||[]).forEach(f=>f(e)),flush(){while(timers.length)timers.shift()()},state:()=>JSON.parse(localStorage.getItem(K))}}

const P=require('../clinic-profile-core-v4'),ceo={id:'u1',role:'CEO',active:true};
t('NIF: dígito de controlo certo e errado',()=>{assert.equal(P.nifOk('501 947 922'),true);assert.equal(P.nifOk('501947923'),false);assert.equal(P.nifOk('123'),false);assert.equal(P.nifOk('301947922'),false)});
t('dados da clínica: só CEO e Administração; valores inválidos não gravam nada',()=>{const s={clinics:[{id:'a',name:'SYN A',phones:['210000000']}]},antes=JSON.stringify(s);
 for(const r of['ADMINISTRATIVA','CALL CENTER','MEDICO/A'])assert.throws(()=>P.set(s,{id:'x',role:r},'a',{phone:'210000001'}),e=>e.status===403);
 assert.throws(()=>P.set(s,{...ceo,readOnly:true},'a',{phone:'210000001'}),e=>e.status===403);
 assert.throws(()=>P.set(s,ceo,'z',{}),e=>e.status===404);assert.throws(()=>P.set(s,ceo,'a',{phone:'abc'}),/Telefone/);assert.throws(()=>P.set(s,ceo,'a',{phone:'210000001',nif:'501947923'}),/NIF/);assert.equal(JSON.stringify(s),antes);
 const r=P.set(s,{id:'t',role:'Administração'},'a',{phone:'210000001',nif:'501947922',entityName:'SYN Lda',ers:'E1'},'2026-12-25T10:00:00Z');
 assert.deepEqual(r,{id:'a',phone:'210000001',legalEntity:{name:'SYN Lda',nif:'501947922'},ers:{license:'E1'}});assert.deepEqual(s.clinics[0].phones,['210000001','210000000']);
 P.set(s,ceo,'a',{ers:'E2'});assert.equal(s.clinics[0].legalEntity.nif,'501947922','mudar só o registo não apaga o NIF')});
t('clínicas: um colaborador clínico entra nas suas clínicas e especialidades, sem repetir',()=>{const s={clinics:[{id:'a',name:'SYN A'},{id:'b',name:'SYN B',active:false}],masterSpecialties:[{id:'fis',name:'Fisioterapia'}],
  employees:{p:{id:'p',name:'SYN Técnico',role:'TECNICO/A',clinicIds:['a','b'],specialties:['fisioterapia']},q:{id:'q',name:'SYN Admin',role:'ADMINISTRATIVA',clinicIds:['a']},r:{id:'r',name:'SYN Saiu',role:'MEDICO/A',active:false,clinicIds:['a']}}};
 const e=env(s);e.run('clinic-relations-v4.js');e.w.ClinicRelationsV4.sync();e.w.ClinicRelationsV4.sync();const x=e.state();
 assert.deepEqual(Object.keys(x.professionals),['p']);assert.deepEqual(x.clinicSpecialties.a,['fis']);assert.equal(x.clinicStructure.a.professionals.length,1);assert.equal(x.clinicStructure.b,undefined,'clínica inativa fica de fora');
 e.w.ClinicRelationsV4.setSpec('a','fis',false);assert.deepEqual(e.state().clinicSpecialties.a,[]);assert.deepEqual(e.state().clinicStructure.a.specialties,[])});
t('clínicas inativas não se podem escolher',()=>{const opt=['a','b'].map(value=>({value})),e=env({clinics:[{id:'a'},{id:'b',active:false}]});e.w.document.querySelectorAll=()=>[{options:opt}];e.run('active-clinic-filter-v4.js');e.fire('gs:view-changed');assert.deepEqual(opt.map(o=>!!o.disabled),[false,true])});
t('registo de acesso: uma linha por pessoa e dia, sem utilizador não regista',()=>{const e=env({currentUser:'u1'});e.run('access-log-v4.js');e.fire('focus');e.fire('focus');const l=Object.values(e.state().accessLogs);assert.equal(l.length,1);assert.equal(l[0].userId,'u1');const z=env({});z.run('access-log-v4.js');z.fire('focus');assert.equal(z.state().accessLogs,undefined)});
t('ligações diretas: só abrem ecrãs que existem',()=>{const seen=[],e=env({},{App:{showView:v=>seen.push(v)}});e.w.document.getElementById=id=>id==='stock'?{classList:{contains:c=>c==='view'}}:id==='modal'?{classList:{contains:()=>false}}:null;e.run('deep-links-v4.js');for(const h of['#stock','#modal','#nada','#<b>',''])(e.w.location.hash=h,e.fire('hashchange'));assert.deepEqual(seen,['stock'])});
t('arranque: «A carregar…» sai aos 8 s sem servidor e aos 30 s com servidor lento',()=>{for(const [pending,limite] of[['',8000],['pending',30000]]){let now=0;const cls=new Set(),q=[];const e=env({},{Date:{now:()=>now},setTimeout:(f,ms)=>q.push([now+ms,f])});e.w.document.documentElement={dataset:{syncBoot:pending},classList:{add:c=>cls.add(c),remove:c=>cls.delete(c),contains:c=>cls.has(c)}};e.run('boot-guard-v4.js');assert.ok(cls.has('gs-booting'));while(q.length&&now<60000){const [at,f]=q.shift();now=at;f()}assert.ok(!cls.has('gs-booting'));assert.equal(now,limite)}});
console.log(JSON.stringify({passed:n}));
