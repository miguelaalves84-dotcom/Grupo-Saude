'use strict';
/* Mapas da equipa: acesso por perfil/clínica, mapa de horários e mapa de ausências. */
const assert=require('node:assert/strict'),C=require('../team-maps-core-v4');global.GSAttendanceCore=require('../attendance-core-v4');global.window=global;global.localStorage={getItem:()=>'{}',setItem(){}};require('../hr-leave-domain-v4.js');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS team-maps: '+name)};
const sched={startTime:'09:00',endTime:'18:00',lunchStart:'13:00',lunchEnd:'14:00'};
const base=()=>({currentUser:'u1',clinics:[{id:'c1',name:'Centro'},{id:'c2',name:'Norte'}],users:[
 {id:'u1',name:'CEO',role:'CEO',clinics:['c1','c2'],active:true},
 {id:'adm',name:'Administração',role:'ADMINISTRAÇÃO',clinics:['c1'],active:true},
 {id:'ada',name:'Administrativa',role:'ADMINISTRATIVA',clinics:['c1'],active:true},
 {id:'tec',name:'Técnico',role:'TECNICO/A',clinics:['c1'],active:true,hr:{...sched}},
 {id:'nor',name:'Norte Pessoa',role:'TECNICO/A',clinics:['c2'],active:true,hr:{...sched}},
 {id:'old',name:'Inativo',role:'TECNICO/A',clinics:['c1'],active:false}],leave:[],timeEntries:[]});
test('acesso: CEO e Administração veem tudo; Administrativa só a sua clínica; outros nada',()=>{const s=base();
 assert.deepEqual(C.access(s).clinics,['c1','c2']);s.currentUser='adm';assert.equal(C.access(s).full,true);assert.deepEqual(C.access(s).clinics,['c1','c2']);
 s.currentUser='ada';const a=C.access(s);assert.equal(a.ok,true);assert.equal(a.full,false);assert.deepEqual(a.clinics,['c1']);
 assert.throws(()=>C.people(s,a,'c2'),/não autorizada/);assert.deepEqual(C.people(s,a).map(p=>p.id).sort(),['ada','adm','tec']);
 assert.throws(()=>C.guard(s,true),/CEO e a Administração/);s.currentUser='tec';assert.throws(()=>C.guard(s),/reservado/)});
test('mapa de horários: turno, folga ao fim de semana, férias e baixa por cima do horário, contagem diária',()=>{const s=base();
 s.users.find(u=>u.id==='tec').hr.weeklySchedule={0:{off:true},6:{off:true}};
 s.leave.push({id:'l1',employeeId:'tec',type:'Férias',status:'Aprovado',start:'2026-12-01',end:'2026-12-02'},{id:'l2',employeeId:'nor',type:'Baixa médica',status:'Aprovado',start:'2026-12-03',end:'2026-12-03'},{id:'l3',employeeId:'nor',type:'Férias',status:'Pendente',start:'2026-12-04',end:'2026-12-04'});
 const w=C.week(s,{start:'2026-12-02'});assert.equal(w.start,'2026-11-30');assert.equal(w.days.length,7);
 const tec=w.rows.find(r=>r.id==='tec'),nor=w.rows.find(r=>r.id==='nor');
 assert.equal(tec.days[0].text,'09:00–18:00');assert.equal(tec.days[1].absence,'vacation');assert.equal(tec.days[5].kind,'off');
 assert.equal(nor.days[3].absence,'sick');assert.equal(nor.days[4].kind,'work','férias pendentes não contam');
 assert.equal(w.totals[0],2);assert.equal(nor.days[1].kind,'holiday');assert.equal(w.totals[1],0,'1 dez: feriado + férias');assert(!w.rows.some(r=>r.id==='old'||r.id==='u1'))});
test('mapa de ausências: dias úteis, trabalhados, férias, LSV, baixa, outras e totais',()=>{const s=base();
 s.leave.push({id:'a',employeeId:'tec',type:'Férias',status:'Aprovado',start:'2026-12-07',end:'2026-12-11'},{id:'b',employeeId:'tec',type:'Licença sem vencimento',status:'Aprovado',days:['2026-12-14']},{id:'c',employeeId:'tec',type:'Justificação de falta',status:'Aprovado',start:'2026-12-15'},{id:'d',employeeId:'nor',type:'Baixa',status:'Aprovado',start:'2026-12-05',end:'2026-12-09'},{id:'e',employeeId:'nor',type:'Férias',status:'Recusado',start:'2026-12-10',end:'2026-12-10'});
 s.timeEntries.push({user:'tec',type:'Entrada',at:'2026-12-01T09:00:00Z'},{user:'tec',type:'Entrada',at:'2026-12-02T09:00:00Z'},{user:'tec',type:'Saída',at:'2026-12-02T18:00:00Z'});
 const m=C.absences(s,{from:'2026-12-01',to:'2026-12-15'}),tec=m.rows.find(r=>r.id==='tec'),nor=m.rows.find(r=>r.id==='nor');
 assert.equal(tec.workDays,9,'1 a 15 dez 2026: 11 dias de semana menos os feriados de 1 e 8 dez');
 assert.equal(tec.worked,1,'entrada no feriado não conta');assert.equal(tec.vacation,4,'7–11 dez sem o feriado de 8');
 assert.equal(tec.lsv,1);assert.equal(tec.other,1);assert.equal(nor.sick,2,'5–9 dez: só 7 e 9 são úteis');assert.equal(nor.vacation,0);
 assert.equal(m.totals.total,tec.total+nor.total+m.rows.filter(r=>!['tec','nor'].includes(r.id)).reduce((a,r)=>a+r.total,0))});
test('atalhos de período e exportação segura para Excel',()=>{assert.deepEqual(C.period('month','2026-02-10'),{from:'2026-02-01',to:'2026-02-28'});assert.deepEqual(C.period('prev','2026-01-10'),{from:'2025-12-01',to:'2025-12-31'});assert.deepEqual(C.period('quarter','2026-11-28'),{from:'2026-10-01',to:'2026-12-31'});
 const t=C.csv(['Nome','N'],[['=HYPERLINK("x")',1],['Ana; Silva',2]]);assert(t.startsWith('﻿'));assert(t.includes("\"'=HYPERLINK(\"\"x\"\")\""));assert(t.includes('"Ana; Silva"'));
 assert.throws(()=>C.range('2026-12-10','2026-12-01'),/anterior/)});
const staffState=()=>{const s=base();for(const u of s.users)if(['tec','nor'].includes(u.id))u.hr={...u.hr,contractType:'Contrato sem termo',admissionDate:'2020-01-01'};s.users.push({id:'pres',name:'Prestador',role:'MEDICO/A',clinics:['c1'],active:true,hr:{contractType:'Prestação de serviços',...sched}});return s};
test('saldos: só CEO/Administração; só contratos de trabalho; conceder, corrigir e histórico',()=>{const s=staffState();s.currentUser='ada';assert.throws(()=>C.balances(s,{year:2026}),/CEO e a Administração/);assert.throws(()=>C.adjust(s,{employeeId:'tec',year:2026,kind:'grant',days:2,reason:'x prémio'}),/CEO e a Administração/);
 s.currentUser='adm';let m=C.balances(s,{year:2026});assert.deepEqual(m.rows.map(r=>r.id).sort(),['nor','tec']);assert.equal(m.rows.find(r=>r.id==='tec').entitled,22);
 C.adjust(s,{employeeId:'tec',year:2026,kind:'grant',days:2,reason:'Prémio de assiduidade'});C.adjust(s,{employeeId:'tec',year:2026,kind:'correct',days:25,reason:'Acordo de empresa'});
 m=C.balances(s,{year:2026});const t=m.rows.find(r=>r.id==='tec');assert.equal(t.base,25);assert.equal(t.extra,2);assert.equal(t.entitled,27);assert.equal(t.corrected,true);
 assert.equal(HRLeaveV4.balance(s,'tec',2026).entitled,27,'o resto do programa (pedidos de férias) usa o mesmo direito');
 assert.throws(()=>C.adjust(s,{employeeId:'tec',year:2026,kind:'grant',days:2,reason:''}),/motivo/);assert.throws(()=>C.adjust(s,{employeeId:'pres',year:2026,kind:'grant',days:2,reason:'abc'}),/contrato de trabalho/);assert.throws(()=>C.adjust(s,{employeeId:'tec',year:2026,kind:'grant',days:0.3,reason:'abc'}),/meios dias/);
 assert.equal(C.history(s,'tec',2026).length,2);assert(s.audit.some(x=>x.module==='Saldos de férias'&&x.by==='adm'))});
test('transitar saldos: o que ficou por gozar passa para o ano seguinte, sem duplicar',()=>{const s=staffState();s.leave.push({id:'v25',employeeId:'tec',type:'Férias',status:'Aprovado',start:'2025-08-04',end:'2025-08-15'});
 const r=C.carryOver(s,{year:2026});assert.equal(r.count,2);const tec=C.balances(s,{year:2026}).rows.find(x=>x.id==='tec');assert.equal(tec.carried,13,'4–15 ago: 9 dias úteis (15 ago é feriado)');assert.equal(tec.entitled,35);
 C.carryOver(s,{year:2026});assert.equal(C.balances(s,{year:2026}).rows.find(x=>x.id==='tec').carried,13,'segunda transição substitui, não soma')});
test('férias coletivas: só contratos de trabalho, salta quem já tem ausência, conta no saldo e pode anular',()=>{const s=staffState();s.leave.push({id:'bx',employeeId:'nor',type:'Baixa',status:'Aprovado',start:'2026-12-24',end:'2026-12-24'});
 assert.throws(()=>C.collective(s,{name:'Natal',start:'2026-12-24',end:'2026-12-24',clinicIds:['c9']}),/não autorizada/);
 const r=C.collective(s,{name:'Natal',start:'2026-12-24',end:'2026-12-31',clinicIds:['c1','c2']});
 assert.deepEqual(r.created.map(x=>x.id),['tec']);assert.equal(r.created[0].days,5,'24,28,29,30,31 (25 é feriado, 26-27 fim de semana)');assert.equal(r.skipped.length,1);assert.match(r.skipped[0].reason,/baixa/i);
 assert(!s.leave.some(v=>v.employeeId==='pres'&&v.collectiveId),'prestador fica de fora');assert.equal(HRLeaveV4.balance(s,'tec',2026).approved,5);
 const n=C.cancelCollective(s,r.id,'Mudança de planos');assert.equal(n,1);assert.equal(HRLeaveV4.balance(s,'tec',2026).approved,0);assert.throws(()=>C.cancelCollective(s,r.id,'outra vez'),/anuladas/)});
test('painel de ponto: registos, horas, média, dias sem picagem, saídas e «pela gestão»',()=>{const s=staffState(),A=global.GSAttendanceCore;
 s.timeEntries.push({id:'e1',user:'tec',clinic:'c1',type:'Entrada',at:'2026-12-02T09:00:00Z'},{id:'e2',user:'tec',clinic:'c1',type:'Saída temporária',motive:'Pessoal',at:'2026-12-02T11:00:00Z'},{id:'e3',user:'tec',clinic:'c1',type:'Regresso de saída temporária',at:'2026-12-02T11:30:00Z'},{id:'e4',user:'tec',clinic:'c1',type:'Saída',at:'2026-12-02T17:00:00Z'});
 const m=C.clockPanel(s,{from:'2026-12-01',to:'2026-12-04'},'2026-12-05T10:00:00Z'),t=m.rows.find(r=>r.id==='tec'),nor=m.rows.find(r=>r.id==='nor');
 assert.equal(t.records,4);assert.equal(t.days,1);assert.equal(t.minutes,450,'8h menos 30 min fora');assert.equal(t.avg,450);assert.equal(t.missing,2,'3 e 4 dez sem picagem (1 dez é feriado)');assert.equal(t.exits,1);assert.equal(t.exitMinutes,30);
 assert.equal(nor.missing,3);assert.equal(m.byClinic.length,2);assert.equal(C.exits(s,{from:'2026-12-01',to:'2026-12-31'})[0].motive,'Pessoal');
 s.currentUser='ada';assert(!C.clockPanel(s,{from:'2026-12-01',to:'2026-12-04'},'2026-12-05T10:00:00Z').rows.some(r=>r.id==='nor'),'administrativa só a sua clínica');
 const ceo={id:'u1',role:'CEO',active:true,clinics:['c1','c2']},ada={id:'ada',role:'ADMINISTRATIVA',active:true,clinics:['c1']};s.currentUser='u1';
 const b={employeeId:'tec',clinicId:'c1',type:'Entrada',date:'2026-12-03',time:'09:05',reason:'Telemóvel sem bateria',confirmed:true,requestId:'mgr-test-0001'};
 assert.throws(()=>A.command(s,ada,'manager-entry',{...b,requestId:'mgr-test-0002'},{at:'2026-12-05T10:00:00Z'}),/CEO e da Administração/);
 assert.throws(()=>A.command(s,ceo,'manager-entry',{...b,reason:'',requestId:'mgr-test-0003'},{at:'2026-12-05T10:00:00Z'}),/motivo/);
 assert.throws(()=>A.command(s,ceo,'manager-entry',{...b,date:'2026-12-09',requestId:'mgr-test-0004'},{at:'2026-12-05T10:00:00Z'}),/futuro/);
 const r=A.command(s,ceo,'manager-entry',b,{at:'2026-12-05T10:00:00Z'}),x=r.state.timeEntries.find(e=>e.id==='mgr-test-0001');assert.equal(x.user,'tec');assert.equal(x.recordedBy,'u1');assert.equal(x.managerEntry,true);assert.equal(x.gps.validated,false);
 assert.throws(()=>A.command(r.state,ceo,'manager-entry',{...b,type:'Regresso do almoço',time:'08:00',requestId:'mgr-test-0005'},{at:'2026-12-05T10:00:00Z'}));
 const m2=C.clockPanel(r.state,{from:'2026-12-01',to:'2026-12-04'},'2026-12-05T10:00:00Z');assert.equal(m2.rows.find(q=>q.id==='tec').manual,1);assert.equal(m2.rows.find(q=>q.id==='tec').missing,1)});
console.log(JSON.stringify({passed:n}));
(async()=>{const St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs');const P=(id,role)=>({id,name:id,role,clinics:['a'],active:true,email:id+'@x.invalid'}),people=[P('ceo','CEO'),P('tec','TECNICO/A'),P('ada','ADMINISTRATIVA')],d=fake({clinics:[{id:'a',name:'A',active:true}],people}),act=p=>({...p,permissions:{}}),rev=async p=>(await St.read(d.s,act(p),0)).revisions.vacationAdmin??0,w=async(p,v)=>St.write(d.s,act(p),{changes:[{key:'vacationAdmin',value:v,rev:await rev(p)}]}),rd=async p=>(await St.read(d.s,act(p),0)).state.vacationAdmin;
 const v={adjustments:[{id:'1',employeeId:'tec',year:'2026',kind:'grant',days:2,reason:'x'},{id:'2',employeeId:'ada',year:'2026',kind:'grant',days:1,reason:'y'}],collective:[{id:'c',name:'Natal',start:'2026-12-24',end:'2026-12-24',created:[{id:'tec'}],skipped:[{id:'ada',reason:'z'}]}]};
 assert.equal((await w(people[0],v)).denied.length,0);
 const mine=await rd(people[1]);assert.deepEqual(mine.adjustments.map(x=>x.id),['1']);assert.equal(mine.collective[0].skipped,undefined);
 assert.equal((await w(people[1],{...mine,adjustments:[...mine.adjustments,{id:'3',employeeId:'tec',year:'2026',kind:'grant',days:30,reason:'eu'}]})).denied.length,1);
 assert.equal((await w(people[2],{adjustments:[],collective:[]})).denied.length,1,'administrativa também não altera saldos');
 assert.equal((await rd(people[0])).adjustments.length,2);console.log('PASS team-maps: servidor — só CEO/Administração gravam; cada um vê só os seus ajustes');
})().catch(e=>{console.error(e);process.exit(1)});
