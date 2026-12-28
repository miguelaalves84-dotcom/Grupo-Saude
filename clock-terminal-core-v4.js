/* Terminais de ponto (reconhecimento facial, impressão digital ou cartão): regras.
   O terminal envia só o número de ponto, a data e a hora. A cara nunca sai do terminal; se vier uma fotografia, não é lida nem guardada.
   Dados: state.clockTerminals = { enabled, terminals:[{id,clinic,name,keyHash,active,createdAt,createdBy}], numbers:{ <pessoa>: '1001' } }
          state.clockTerminalLog = { seen:{ <terminal>: data }, issues:[{id,at,receivedAt,terminal,clinic,number,user,reason}] } (só o servidor escreve) */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./attendance-core-v4'):root.GSAttendanceCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.GSClockTerminals=api})(typeof globalThis==='undefined'?this:globalThis,C=>{'use strict';
const fail=m=>{throw Object.assign(Error(m),{terminalDomain:true})};
/* Códigos dos terminais Hikvision (grupo 5). PASS: pessoa reconhecida. FAIL: tentativa falhada, sem interesse para o ponto. */
const PASS=new Set([1,38,75]),FAILED=new Set([6,8,9,39,76]);
const REPEAT_MIN=5,OFFLINE_MIN=60,OLD_DAYS=31,FUTURE_MIN=5,MAX_ISSUES=300;
const conf=s=>{const v=s?.clockTerminals||{};return{enabled:v.enabled===true,terminals:Array.isArray(v.terminals)?v.terminals:[],numbers:v.numbers&&typeof v.numbers==='object'?v.numbers:{}}};
const manager=a=>C.manager(a);
function guard(s,a){if(!manager(a)||a.readOnly)fail('Só o CEO e a Administração configuram os terminais de ponto.');s.clockTerminals=JSON.parse(JSON.stringify(conf(s)));return s.clockTerminals}
function setEnabled(s,a,on){guard(s,a).enabled=on===true}
function addTerminal(s,a,b){const v=guard(s,a),name=String(b.name||'').trim().slice(0,60),clinic=String(b.clinic||'');if(!name)fail('Escreva o nome do terminal (ex.: Entrada).');if(!(s.clinics||[]).some(c=>String(c.id)===clinic&&c.active!==false))fail('Escolha a clínica.');if(!/^t[a-z0-9]{8,20}$/.test(b.id||'')||!/^[a-f0-9]{64}$/.test(b.keyHash||''))fail('Não foi possível criar a chave. Tente de novo.');if(v.terminals.some(t=>t.id===b.id))fail('Tente de novo.');const t={id:b.id,clinic,name,keyHash:b.keyHash,active:true,createdAt:b.at,createdBy:String(a.id)};v.terminals.push(t);return t}
const find=(v,id)=>v.terminals.find(t=>t.id===String(id))||fail('Terminal não encontrado.');
function newKey(s,a,id,keyHash){if(!/^[a-f0-9]{64}$/.test(keyHash||''))fail('Não foi possível criar a chave. Tente de novo.');find(guard(s,a),id).keyHash=keyHash}
function setActive(s,a,id,on){find(guard(s,a),id).active=on===true}
/* Número de ponto: 1 a 8 algarismos, sem zero à esquerda, único em todo o grupo. */
function setNumber(s,a,user,number){const v=guard(s,a),n=String(number??'').trim();if(!C.people(s).some(p=>String(p.id)===String(user)))fail('Colaborador não encontrado.');if(!n){delete v.numbers[user];return}if(!/^[1-9]\d{0,7}$/.test(n))fail('O número só pode ter algarismos (até 8) e não começa por zero.');const other=Object.entries(v.numbers).find(([u,x])=>x===n&&u!==String(user));if(other)fail('O número '+n+' já é de '+(C.people(s).find(p=>String(p.id)===other[0])?.name||'outra pessoa')+'.');v.numbers[user]=n}
const staff=s=>C.people(s).filter(p=>p.active!==false&&!/^S[OÓ]CIO/i.test(String(p.role||''))&&C.assigned(p).length);
/* Dá número a quem ainda não tem, a partir de 1001. Nunca muda nem volta a usar um número já dado. */
function fillNumbers(s,a){const v=guard(s,a);let n=Math.max(1000,...Object.values(v.numbers).map(Number).filter(Number.isSafeInteger)),k=0;for(const p of staff(s).sort((x,y)=>String(x.name).localeCompare(String(y.name),'pt')))if(!v.numbers[p.id]){v.numbers[p.id]=String(++n);k++}return k}
const personOf=(s,number)=>{const id=Object.entries(conf(s).numbers).find(([,x])=>x===String(number))?.[0];return id?C.people(s).find(p=>String(p.id)===id)||null:null};
/* Lê o aviso do terminal. Devolve {kind:'ping'|'ignore'|'unknown'|'punch', number, at, serial, code} */
function parse(e){if(!e||typeof e!=='object')return{kind:'ignore'};const x=e.AccessControllerEvent;if(!x||typeof x!=='object')return{kind:/heart/i.test(String(e.eventType||''))?'ping':'ignore'};if(Number(x.majorEventType)!==5)return{kind:'ignore'};
 const code=Number(x.subEventType),number=String(x.employeeNoString??x.employeeNo??'').trim().slice(0,32),serial=Number(x.serialNo)||0,raw=String(e.dateTime||x.dateTime||'');
 if(!number||FAILED.has(code))return{kind:'ignore'};
 /* sem fuso horário não se adivinha a hora */
 const at=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(raw)&&!Number.isNaN(Date.parse(raw))?new Date(raw).toISOString():null;
 return{kind:PASS.has(code)?'punch':'unknown',number,at,serial,code}}
/* Entrada, almoço, regresso ou saída? Pela ordem do dia e pelo horário da pessoa. */
function decide(s,p,cid,at){const d=C.day(at),rows=C.events(s,p.id,d),n=C.next(s,p,cid,d);if(!n)fail('Marcação em dia de folga');const m=C.minute(C.localTime(at));let h=null;try{h=C.schedule(s,p,cid,d)}catch{}
 const day=h&&!h.off?h:null;
 if(n.type==='Saída para almoço'){/* já na segunda metade da tarde: foi-se embora sem picar o almoço */const half=(C.minute(day.lunchEnd)+C.minute(day.endTime))/2;return m>=half?{type:'Saída',planned:day.endTime}:n}
 if(n.type==='Regresso do almoço'&&day&&m>=C.minute(day.endTime)-30)fail('Falta o regresso do almoço');
 if(n.noSchedule&&n.type==='Saída'&&n.options?.includes('Saída para almoço')&&m>=690&&m<900)return{...n,type:'Saída para almoço'};
 return n}
/* Regista a marcação. Devolve {ok,state,entry}, {ok,ignored} ou {ok:false,reason,user}: o que não se consegue registar fica para a gestão ver. */
function punch(s,terminal,ev,ctx){const now=ctx.receivedAt,p=personOf(s,ev.number),bad=reason=>({ok:false,reason,user:p?String(p.id):null});
 if(!p)return bad('Número sem colaborador');if(p.active===false)return bad('Colaborador inativo');if(!ev.at)return bad('Hora do terminal sem fuso horário');
 const age=Date.parse(now)-Date.parse(ev.at);if(age< -FUTURE_MIN*6e4)return bad('Relógio do terminal adiantado');if(age>OLD_DAYS*864e5)return bad('Marcação com mais de '+OLD_DAYS+' dias');
 if((s.timeEntries||[]).some(x=>x.id===ctx.id))return{ok:true,ignored:'repetida'};
 if(!C.assigned(p).includes(String(terminal.clinic)))return bad('Colaborador não é desta clínica');
 const rows=C.events(s,p.id,C.day(ev.at));
 if(rows.some(x=>Math.abs(Date.parse(x.at)-Date.parse(ev.at))<REPEAT_MIN*6e4))return{ok:true,ignored:'há menos de '+REPEAT_MIN+' minutos'};
 try{const expected=decide(s,p,terminal.clinic,ev.at),actor={...p,id:String(p.id),active:true,readOnly:false,clinics:C.assigned(p),permissions:{...p.permissions,clock:true}};
  const r=C.command(s,actor,'clock',{clinicId:String(terminal.clinic),type:expected.type,confirmed:true,newShift:true,requestId:ctx.id},{at:ev.at,id:ctx.id,terminal:{id:terminal.id,receivedAt:now,expected}});return{ok:true,state:r.state,entry:r.result}}
 catch(e){if(!e.attendanceDomain&&!e.terminalDomain)throw e;return bad(e.message.replace(/\.$/,''))}}
/* Situação de cada terminal, para o ecrã. */
function status(s,t,now=new Date().toISOString()){const seen=s.clockTerminalLog?.seen?.[t.id];if(!t.active)return{label:'Desligado',tone:''};if(!seen)return{label:'À espera do primeiro sinal',tone:'orange'};const off=Date.parse(now)-Date.parse(seen)>OFFLINE_MIN*6e4;return{label:off?'Sem sinal':'Ligado',tone:off?'red':'green',seen}}
const issues=(s,now=new Date().toISOString())=>(s.clockTerminalLog?.issues||[]).filter(x=>Date.parse(now)-Date.parse(x.receivedAt)<OLD_DAYS*864e5);
return{conf,setEnabled,addTerminal,newKey,setActive,setNumber,fillNumbers,staff,personOf,parse,decide,punch,status,issues,MAX_ISSUES,REPEAT_MIN};});
