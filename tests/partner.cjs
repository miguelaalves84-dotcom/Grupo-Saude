'use strict';
/* Perfil Sócio: só o Painel do Sócio, só as clínicas associadas, só números — tudo decidido no servidor. */
const assert=require('assert'),P=require('../access-policy-core-v4'),A=require('../lib/authorization-service'),C=require('../partner-panel-core-v4'),Svc=require('../lib/partner-panel-service'),St=require('../lib/app-state-service'),H=require('../api/v4-extensions'),fake=require('./appstate-fake-db.cjs');
let n=0;const ok=(v,m)=>{assert.ok(v,m);n++};
const partner={id:'u-soc',name:'Sócio Teste',role:'Sócio',active:true,clinics:['a','b'],activeClinicIds:['a','b','c'],permissions:{hrManage:true,settings:true,financeManage:true,account:true,partnerPanel:true}};
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}),today=fmt.format(new Date()),ly=C.lastYear(today);
(async()=>{
 // Perfil fixo
 ok(P.norm('Sócio')==='SÓCIO'&&P.norm('socio')==='SÓCIO'&&P.ROLES.includes('SÓCIO'),'role recognised');
 ok(JSON.stringify(P.defaults('SÓCIO'))==='["partnerPanel"]','defaults: only partner panel');
 ok(!P.defaults('CEO').includes('partnerPanel')&&!P.defaults('ADMINISTRAÇÃO').includes('partnerPanel'),'CEO/Administração keep their own panel');
 ok(A.has(partner,'partnerPanel')&&!A.has(partner,'hrManage')&&!A.has(partner,'settings')&&!A.has(partner,'financeManage')&&!A.has(partner,'account'),'server ignores extra permissions saved for a Sócio');
 ok(!A.has({...partner,active:false},'partnerPanel'),'inactive Sócio has nothing');
 ok(require('../lib/access-provision').sqlRole('Sócio')==='Sócio','login account can be created with the Sócio role');
 // Cálculo: só números, Caixa + Caixa RP
 const day=(cid,date,cash,rp,done,missed)=>({date,clinic:cid,cash:cash==null?undefined:{totalCents:cash},cashRP:rp==null?undefined:{totalCents:rp},open:{saved:true,professionals:[{rowId:'r1',employeeId:'e1',name:'Nome Secreto',category:'consultations',selected:true},{rowId:'r2',employeeId:'e2',name:'Outro Nome',category:'treatments',selected:true}]},close:{saved:true,professionals:[{rowId:'r1',done,missed,cancelled:1},{rowId:'r2',done:2,missed:0,cancelled:0}]}});
 const days={[today+'_a']:day('a',today,12000,3000,5,1),[today+'_b']:day('b',today,8000,null,4,2),[today+'_c']:day('c',today,99900,null,50,0),[ly+'_a']:day('a',ly,10000,null,3,1)};
 const out=C.build({days,clinics:[{id:'a',name:'A'},{id:'b',name:'B'}],date:today,mode:'7d'});
 const A0=out.clinics[0],B0=out.clinics[1];
 ok(A0.now.revenueCents===15000&&B0.now.revenueCents===8000,'revenue = cash + cash RP');
 ok(A0.now.done===7&&A0.now.consultations===5&&A0.now.treatments===2&&A0.now.missed===1&&A0.now.cancelled===1,'activity totals from the closing');
 ok(out.hasPrev&&A0.prev.revenueCents===10000&&B0.prev.open===0,'same period last year');
 ok(!JSON.stringify(out).includes('Nome')&&!JSON.stringify(out).includes('e1'),'no people names or ids in the result');
 ok(C.build({days,clinics:[{id:'a',name:'A'}],date:today,mode:'month'}).dates.length===Number(today.slice(8)),'month = 1st to the chosen day');
 // Serviço: só as clínicas associadas, ativas, operacionais
 const settings={'appstate:clinics':{v:[{id:'a',name:'A',active:true},{id:'b',name:'B',active:true},{id:'c',name:'C',active:true},{id:'x',name:'X',active:false}]}};for(const [k,v] of Object.entries(days))settings['appstate:days/'+k]={v,rev:1,seq:1};
 const keysAsked=[];const s={async query(q,p){if(/key=\$1/.test(q))return settings[p[0]]?[{value:JSON.stringify(settings[p[0]])}]:[];if(/any\(\$1/.test(q)){keysAsked.push(...p[0]);return p[0].filter(k=>settings[k]).map(k=>({key:k,value:settings[k]}))}return[]}};
 const r=await Svc.read(s,partner,{date:today,mode:'7d'});
 ok(r.clinics.map(c=>c.id).join()==='a,b','only the clinics associated with the Sócio');
 ok(!keysAsked.some(k=>k.endsWith('_c')),'never reads days of other clinics');
 ok(!JSON.stringify(r).includes('Nome Secreto'),'server response carries no names');
 const r2=await Svc.read(s,{...partner,clinics:['a','x']},{});ok(r2.clinics.map(c=>c.id).join()==='a','inactive clinic excluded');
 await assert.rejects(()=>Svc.read(s,{id:'u-adm',role:'ADMINISTRAÇÃO',active:true,clinics:['a'],permissions:{}},{}),e=>e.status===403);n++;
 await assert.rejects(()=>Svc.read(s,partner,{date:'2999-01-01'}),e=>e.status===400);n++;
 // Estado do programa: o sócio não lê nem grava nada
 const db=fake({clinics:[{id:'a',name:'A',active:true}],people:[{id:'u-ceo',name:'CEO',role:'CEO',clinics:['a'],active:true,email:'c@x.invalid'},{id:'u-soc',name:'Sócio Teste',role:'Sócio',clinics:['a'],active:true}]});
 await St.read(db.s,{id:'u-ceo',name:'CEO',role:'CEO',active:true,permissions:{}});
 const rs=await St.read(db.s,partner);ok(Object.keys(rs.state).length===0&&rs.writable.length===0&&rs.partner===true&&rs.user.role==='Sócio','app state read returns nothing for a Sócio');
 await assert.rejects(()=>St.write(db.s,partner,{changes:[{key:'timeEntries',list:{upsert:[{id:'t',user:'u-soc'}]}}]}),e=>e.status===403);n++;
 ok(!St.canRead(partner,'clinics')&&!St.canRead(partner,'users')&&!St.canWrite(partner,'leave'),'no block readable or writable');
 // API: só partner-panel e a leitura (vazia) do estado
 const call=async(method,resource)=>{let code,body;const res={setHeader(){},status(c){code=c;return{json(b){body=b}}}};await H({method,headers:{'content-type':'application/json'},query:{resource},body:{}},res,{env:{},context:async()=>({s,actor:partner})});return{code,body}};
 for(const res of ['employee-documents','chat-file','hrdoc-get','findoc-queue','rh-mail-status','commercial-status','access-email','push-key']){const x=await call('GET',res);ok(x.code===403&&x.body.code==='PARTNER_DASHBOARD_ONLY','API refuses '+res)}
 ok((await call('POST','appstate')).code===403,'API refuses writes');
 const pp=await call('GET','partner-panel');ok(pp.code===200&&pp.body.clinics.length===2,'API serves the partner panel');
 // Contexto central: qualquer outra função do servidor recusa o sócio
 const src=require('fs').readFileSync(require.resolve('../lib/authorization-service'),'utf8');ok(/isPartner\(actor\)&&dependencies\.partnerOk!==true/.test(src)&&/isPartner\(effective\)&&dependencies\.partnerOk!==true/.test(src),'central context denies Sócio unless the caller is the partner panel');
 console.log(JSON.stringify({passed:n,scope:'Sócio profile: fixed permission, server-side totals for associated clinics only, no names, no app-state access, API allowlist'}));
})().catch(e=>{console.error(e);process.exit(1)});
