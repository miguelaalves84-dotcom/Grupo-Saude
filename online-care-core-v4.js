/* «Consultas online» — regras puras, usadas no navegador e no servidor.
   - Cada consulta fica na clínica onde o médico está inscrito. A clínica só marca depois de a gestão a ativar (registo de telemedicina
     na ERS confirmado e dados de pagamento preenchidos).
   - O médico só entra se a ficha disser que dá consultas online: hr.onlineCare = 'yes' (além do acesso normal) ou 'only' (médico de fora:
     só vê este separador). Vê só as suas consultas, sem o telemóvel nem o email do utente.
   - Marcam: Call Center, Administração e CEO. O médico marca só a próxima consulta de um utente seu (bookNext) e o Call Center cobra-a na véspera.
     A Administrativa só vê as da sua clínica e reenvia a ligação (sem exames nem alterações).
     O Call Center e a gestão veem quantos exames há, mas não os abrem: só o médico da consulta os abre.
   - Consentimento: antes de enviar exames ou entrar na videochamada, o utente lê como funciona a consulta à distância e aceita-a na sua
     página (regra da ERS, Alerta de Supervisão 7/2024). Fica a data, a versão do texto e o preço que leu; se o preço mudar, aceita de novo.
   - Pagamento antecipado (MB WAY ou transferência): sem pagamento confirmado o utente não envia exames nem vê a videochamada.
   - Exames: apagados 7 dias depois de «Consulta terminada» (o médico pode apagar antes); logo que a consulta é cancelada; e, se ninguém a
     terminar, 30 dias depois da hora marcada. Terminar obriga a confirmar que o relatório ficou no programa clínico.
   Dados: state.onlineConsults = [ … ] e state.onlineSettings = { clinics: { <id>: { on, ers, mbway, iban, holder } } }.
   Os ficheiros ficam só no servidor (lib/online-care-service.js); aqui há apenas nome, tipo e tamanho. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSOnlineCare=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const canon=v=>(typeof module==='object'&&module.exports?require('./state-stamp-core-v4'):globalThis.GSStateStamp).text(v);
const CARE_TEXT='2027-01-01';/* versão do texto que o utente aceita (site/index.html, careHtml): mudar as duas em conjunto */
const KEEP_DAYS=7,OPEN_DAYS=30,MAX_FILES=10,DAY=864e5;
const METHODS=['MB WAY','Transferência'];
const fail=m=>{throw Object.assign(Error(m),{onlineDomain:true})};
const copy=x=>JSON.parse(JSON.stringify(x));
const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const text=(v,max)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
const isManager=a=>['CEO','ADMINISTRACAO'].includes(norm(a?.role));
const isBooker=a=>isManager(a)||/^CALL ?CENTER$/.test(norm(a?.role));
const isDoctorRole=p=>norm(p?.role||p?.kind).includes('MEDIC');
const mode=p=>isDoctorRole(p)&&['yes','only'].includes(p?.hr?.onlineCare)?p.hr.onlineCare:'';
const isDoctor=a=>!!mode(a);
const onlyOnline=a=>mode(a)==='only';
/* Administrativa: só consulta. Vê as da sua clínica, sem exames, e reenvia a ligação ao utente. */
const isDesk=a=>norm(a?.role)==='ADMINISTRATIVA';
const ids=p=>[...new Set([...(p?.clinics||[]),...(p?.clinicIds||[]),p?.clinic,p?.clinicId].filter(Boolean).map(String))];
const canUse=a=>!!a?.id&&a.active!==false&&(isBooker(a)||isDoctor(a)||isDesk(a)&&ids(a).length>0);
const operational=s=>(s.clinics||[]).filter(c=>c&&c.active!==false&&c.operational!==false&&!c.virtual&&!/^administra/i.test(String(c.id)));
/* CEO e Call Center: todas. Administração: as suas (sem clínicas atribuídas = todas). Médico: as da ficha. */
function clinicsOf(s,a){if(!canUse(a))return[];const all=operational(s);if(!isDoctor(a)&&!isDesk(a)&&norm(a.role)!=='ADMINISTRACAO')return all;const mine=new Set(ids(a));if(isManager(a)&&!mine.size)return all;return all.filter(c=>mine.has(String(c.id)))}
const canClinic=(s,a,id)=>clinicsOf(s,a).some(c=>String(c.id)===String(id));
const list=s=>{if(!Array.isArray(s.onlineConsults))s.onlineConsults=[];return s.onlineConsults};
const find=(s,id)=>list(s).find(x=>String(x.id)===String(id))||fail('Consulta não encontrada.');
const setting=(s,id)=>s.onlineSettings?.clinics?.[String(id)]||{};
const ready=(s,id)=>{const c=setting(s,id);return c.on===true&&c.ers===true&&!!(c.mbway||c.iban)};
/* Pessoas: a ficha (employees) manda sobre a lista de utilizadores. */
function person(s,id){const u=(s.users||[]).find(x=>String(x.id)===String(id)),e=s.employees?.[id];return u||e?{...u,...e,id:String(id),hr:{...u?.hr,...e?.hr},active:(e?.active??u?.active)!==false}:null}
function doctors(s,clinicId){const all=new Set([...(s.users||[]).map(u=>String(u.id)),...Object.keys(s.employees||{})]);return[...all].map(id=>person(s,id)).filter(p=>p&&p.active&&!p.archived&&isDoctor(p)&&(!clinicId||ids(p).includes(String(clinicId)))).map(p=>p.clinicalName?{...p,name:p.clinicalName}:p).sort((x,y)=>String(x.name||'').localeCompare(String(y.name||''),'pt'))}
/* ---------- Clínicas ---------- */
const phoneOk=v=>/^\+?\d{9,15}$/.test(v);
function saveSetting(s,a,clinicId,input,at=new Date().toISOString()){if(!isManager(a)||!canClinic(s,a,clinicId))fail('Só o CEO e a Administração ativam as consultas online.');
 const mbway=String(input?.mbway||'').replace(/[\s-]/g,''),iban=String(input?.iban||'').replace(/\s/g,'').toUpperCase();
 if(mbway&&!phoneOk(mbway))fail('Número MB WAY inválido.');if(iban&&!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban))fail('IBAN inválido.');
 const v={on:input?.on===true,ers:input?.ers===true,mbway,iban,holder:text(input?.holder,120),at,by:String(a.id)};
 if(v.on&&!v.ers)fail('Confirme primeiro que a clínica tem o registo de telemedicina na ERS.');if(v.on&&!mbway&&!iban)fail('Indique o número MB WAY ou o IBAN para o pagamento.');
 s.onlineSettings={...s.onlineSettings,clinics:{...s.onlineSettings?.clinics,[String(clinicId)]:v}};return v}
/* ---------- Marcar, alterar e pagar ---------- */
const MEET=/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/;
function meetLink(v){const x=String(v||'').trim().split(/[?#]/)[0].replace(/^(?=meet\.)/,'https://');if(!x)return'';if(!MEET.test(x))fail('A ligação tem de ser do Google Meet (ex.: https://meet.google.com/abc-defg-hij).');return x}
function clean(s,clinicId,input){const patient=text(input?.patient,120),phone=String(input?.phone||'').replace(/[\s()-]/g,''),email=text(input?.email,200).toLowerCase();
 if(patient.length<3)fail('Indique o nome do utente.');if(!phoneOk(phone))fail('Indique um telemóvel válido.');if(email&&!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(email))fail('Email inválido.');
 const d=doctors(s,clinicId).find(x=>x.id===String(input?.doctorId||''));if(!d)fail('Escolha um médico desta clínica que dê consultas online.');
 const t=Date.parse(input?.startsAt);if(!Number.isFinite(t))fail('Indique o dia e a hora.');const minutes=Number(input?.minutes);if(!Number.isInteger(minutes)||minutes<10||minutes>120)fail('A duração vai de 10 a 120 minutos.');
 const priceCents=Math.round(Number(input?.priceCents));if(!Number.isFinite(priceCents)||priceCents<1||priceCents>100000)fail('Indique o preço da consulta.');
 return{patient,phone,email,doctorId:d.id,doctorName:text(d.name,120),startsAt:new Date(t).toISOString(),minutes,priceCents,meet:meetLink(input?.meet)}}
function clash(s,c){const a=Date.parse(c.startsAt),b=a+c.minutes*6e4;return list(s).some(x=>x.id!==c.id&&x.status==='Marcada'&&x.doctorId===c.doctorId&&Date.parse(x.startsAt)<b&&Date.parse(x.startsAt)+x.minutes*6e4>a)}
const log=(c,a,at,action,extra)=>{c.updatedAt=at;c.history=[...(c.history||[]),{at,by:String(a.id),byName:text(a.name,120),action,...extra}].slice(-60);return c};
function booker(s,a,clinicId){if(!isBooker(a)||a.active===false||!canClinic(s,a,clinicId))fail('Só o Call Center, a Administração e o CEO marcam consultas online.')}
function book(s,a,input,meta={}){const clinicId=String(input?.clinicId||'');booker(s,a,clinicId);if(!ready(s,clinicId))fail('Esta clínica ainda não tem as consultas online ativas.');
 const at=meta.at||new Date().toISOString(),id=String(meta.id||''),code=String(meta.code||'');if(!/^[A-Za-z0-9_-]{6,80}$/.test(id)||!/^[A-Za-z0-9]{24,40}$/.test(code))fail('Identificador inválido.');if(list(s).some(x=>x.id===id||x.code===code))fail('Consulta repetida.');
 const c={id,code,clinicId,...clean(s,clinicId,input),status:'Marcada',paid:null,files:[],at,by:String(a.id),history:[]};if(Date.parse(c.startsAt)<Date.parse(at))fail('A hora marcada já passou.');if(clash(s,c))fail('O médico já tem uma consulta online a essa hora.');
 log(c,a,at,'Marcada');list(s).unshift(c);return c}
const EDIT=['patient','phone','email','doctorId','startsAt','minutes','priceCents','meet'];
function edit(s,a,id,input,meta={}){const c=find(s,id);booker(s,a,c.clinicId);if(c.status!=='Marcada')fail('Esta consulta já não se altera.');
 const n=clean(s,c.clinicId,{...c,...input}),changed=EDIT.filter(k=>n[k]!==(c[k]??''));if(!changed.length)fail('Não alterou nada.');
 if(c.paid&&changed.includes('priceCents'))fail('A consulta já está paga; o preço não se altera.');if(changed.includes('doctorId')&&fileCount(c))fail('O utente já enviou exames para este médico. Cancele e marque de novo.');
 if(clash(s,{...c,...n}))fail('O médico já tem uma consulta online a essa hora.');
 Object.assign(c,n);return log(c,a,meta.at||new Date().toISOString(),'Alterada',{fields:changed})}
function pay(s,a,id,{method,ref}={},meta={}){const c=find(s,id);booker(s,a,c.clinicId);if(c.status!=='Marcada')fail('Esta consulta já não está marcada.');if(c.paid)fail('O pagamento já está confirmado.');if(!METHODS.includes(method))fail('Escolha MB WAY ou Transferência.');
 const at=meta.at||new Date().toISOString();c.paid={at,by:String(a.id),method,ref:text(ref,60)};return log(c,a,at,'Pagamento confirmado',{method})}
/* Ligação do Google Meet: também o médico da consulta a pode pôr. */
function setMeet(s,a,id,url,meta={}){const c=find(s,id);if(!own(a,c))booker(s,a,c.clinicId);if(c.status!=='Marcada')fail('Esta consulta já não está marcada.');const v=meetLink(url);if(!v)fail('Cole a ligação do Google Meet.');if(v===c.meet)fail('A ligação é a mesma.');c.meet=v;return log(c,a,meta.at||new Date().toISOString(),'Ligação da videochamada')}
function cancel(s,a,id,reason,meta={}){const c=find(s,id);booker(s,a,c.clinicId);if(!['Marcada','Faltou'].includes(c.status))fail('Só se cancelam consultas marcadas.');const why=text(reason,300);if(why.length<3)fail('Escreva o motivo.');const at=meta.at||new Date().toISOString();Object.assign(c,{status:'Cancelada',cancelledAt:at,cancelReason:why});return log(c,a,at,'Cancelada',{reason:why})}
/* ---------- Médico ---------- */
const own=(a,c)=>isDoctor(a)&&a.active!==false&&String(c.doctorId)===String(a.id);
function finish(s,a,id,{report}={},meta={}){const c=find(s,id);if(!own(a,c))fail('Só o médico da consulta a dá como terminada.');if(c.status!=='Marcada')fail('Esta consulta já não está marcada.');if(!c.paid)fail('O pagamento ainda não está confirmado.');
 const at=meta.at||new Date().toISOString();if(Date.parse(at)<Date.parse(c.startsAt))fail('A consulta ainda não começou.');if(report!==true)fail('Confirme que o relatório ficou no programa clínico. Os exames vão ser apagados.');
 Object.assign(c,{status:'Terminada',endedAt:at,reportDone:true});return log(c,a,at,'Terminada')}
/* O utente faltou: a consulta fica à espera de nova data. O Call Center remarca a mesma consulta (pagamento, aceitação, exames e ligação
   mantêm-se, sem nova cobrança). O médico só recebe quando a der: totals() conta apenas as terminadas. */
function miss(s,a,id,meta={}){const c=find(s,id);if(!own(a,c)&&!(isBooker(a)&&a.active!==false&&canClinic(s,a,c.clinicId)))fail('Só o médico da consulta, o Call Center ou a gestão marcam a falta.');if(c.status!=='Marcada')fail('Esta consulta já não está marcada.');if(!c.paid)fail('O pagamento não está confirmado. Se o utente não vem, cancele a consulta.');
 const at=meta.at||new Date().toISOString();if(Date.parse(at)<Date.parse(c.startsAt))fail('A consulta ainda não começou.');c.status='Faltou';c.missed=[...(c.missed||[]),{at,startsAt:c.startsAt,by:String(a.id)}].slice(-20);return log(c,a,at,'O utente faltou')}
function rebook(s,a,id,{startsAt,minutes}={},meta={}){const c=find(s,id);booker(s,a,c.clinicId);if(c.status!=='Faltou')fail('Só se remarcam consultas a que o utente faltou.');const at=meta.at||new Date().toISOString(),t=Date.parse(startsAt),m=Number(minutes??c.minutes);if(!Number.isFinite(t))fail('Indique o dia e a hora.');if(t<Date.parse(at))fail('A hora marcada já passou.');if(!Number.isInteger(m)||m<10||m>120)fail('A duração vai de 10 a 120 minutos.');
 const n={startsAt:new Date(t).toISOString(),minutes:m};if(clash(s,{...c,...n}))fail('O médico já tem uma consulta online a essa hora.');Object.assign(c,n,{status:'Marcada'});return log(c,a,at,'Remarcada depois de falta')}
/* Próxima consulta: o médico marca-a a partir de uma consulta sua já paga. Utente, contactos, clínica e preço são os da consulta de origem
   (o médico não vê os contactos); o código do utente é novo. Fica por pagar: o Call Center cobra na véspera (collectDay). */
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function newCode(){const out=[];while(out.length<28)for(const b of globalThis.crypto.getRandomValues(new Uint8Array(40)))if(b<ABC.length*4&&out.length<28)out.push(ABC[b%ABC.length]);return out.join('')}
const nextOf=(s,c)=>list(s).find(x=>x.from===c.id&&['Marcada','Faltou'].includes(x.status))||null;
const canBookNext=(a,c)=>own(a,c)&&['Marcada','Terminada'].includes(c.status)&&!!c.paid;
function bookNext(s,a,id,{startsAt,minutes}={},meta={}){const p=find(s,id);if(!own(a,p))fail('Só o médico da consulta marca a próxima.');if(p.status==='Cancelada')fail('Esta consulta foi cancelada.');if(p.status==='Faltou')fail('O utente faltou. O Call Center remarca esta consulta.');if(!p.paid)fail('O pagamento desta consulta ainda não está confirmado.');if(nextOf(s,p))fail('Já marcou a próxima consulta deste utente.');
 if(s.onlineSettings&&!ready(s,p.clinicId))fail('Esta clínica já não tem as consultas online ativas.');
 const at=meta.at||new Date().toISOString(),nid=String(meta.id||'');if(!/^[A-Za-z0-9_-]{6,80}$/.test(nid)||list(s).some(x=>x.id===nid))fail('Identificador inválido.');
 const t=Date.parse(startsAt);if(!Number.isFinite(t))fail('Indique o dia e a hora.');const m=Number(minutes);if(!Number.isInteger(m)||m<10||m>120)fail('A duração vai de 10 a 120 minutos.');if(t<Date.parse(at))fail('A hora marcada já passou.');
 const c={id:nid,code:newCode(),clinicId:p.clinicId,patient:p.patient,phone:p.phone,email:p.email,doctorId:p.doctorId,doctorName:p.doctorName,startsAt:new Date(t).toISOString(),minutes:m,priceCents:p.priceCents,meet:'',status:'Marcada',paid:null,files:[],from:p.id,at,by:String(a.id),history:[]};
 if(clash(s,c))fail('Já tem uma consulta online a essa hora.');log(c,a,at,'Marcada pelo médico');list(s).unshift(c);return c}
/* Dia de cobrar: a véspera, em dias úteis (segunda-feira e domingo → sexta-feira). */
const lisbonDay=at=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at));
function collectDay(c){const d=new Date(lisbonDay(c.startsAt)+'T12:00:00Z');do d.setUTCDate(d.getUTCDate()-1);while([0,6].includes(d.getUTCDay()));return d.toISOString().slice(0,10)}
const toCollect=c=>!!c.from&&c.status==='Marcada'&&!c.paid;
const collectNow=(c,now)=>toCollect(c)&&Date.parse(now)<Date.parse(c.startsAt)&&lisbonDay(now)>=collectDay(c);
/* Quando os exames deixam de existir (null = ainda não há data). */
function purgeAt(c){if(c.filesPurgedAt)return c.filesPurgedAt;if(c.status==='Cancelada')return c.cancelledAt;if(c.status==='Terminada')return new Date(Date.parse(c.endedAt)+KEEP_DAYS*DAY).toISOString();return new Date(Date.parse(c.startsAt)+OPEN_DAYS*DAY).toISOString()}
const expired=(c,now)=>Date.parse(purgeAt(c))<=Date.parse(now);
const canOpenFiles=(a,c,now)=>own(a,c)&&!c.filesPurgedAt&&!expired(c,now);
/* ---------- Página do utente (/consulta/<código>) ---------- */
function byCode(s,code){return/^[A-Za-z0-9]{24,40}$/.test(String(code||''))?list(s).find(x=>x.code===code)||null:null}
const accepted=c=>c?.care?.at&&c.care.priceCents===c.priceCents?c.care.at:'';
function accept(s,code,{consent,priceCents}={},at=new Date().toISOString()){const v=patientView(s,code,at);if(!v.ok)fail('Esta ligação já não é válida. Fale com a clínica.');if(consent!==true)fail('Para continuar, é preciso aceitar a consulta online.');
 const c=byCode(s,code);if(accepted(c))return c;if(priceCents!==c.priceCents)fail('Os dados da consulta mudaram. Abra a página de novo.');c.care={at,version:CARE_TEXT,priceCents:c.priceCents,channel:'site'};return log(c,{id:'site',name:'Utente'},at,'Consulta online aceite pelo utente')}
function patientView(s,code,now){const c=byCode(s,code);if(!c)return{ok:false,reason:'missing'};if(c.status!=='Marcada'||Date.parse(now)>Date.parse(c.startsAt)+DAY)return{ok:false,reason:c.status==='Cancelada'?'cancelled':c.status==='Faltou'?'missed':'ended'};
 return{ok:true,clinic:String(c.clinicId),doctor:c.doctorName,startsAt:c.startsAt,minutes:c.minutes,priceCents:c.priceCents,accepted:accepted(c),paid:!!c.paid,meet:c.paid&&accepted(c)?c.meet||'':'',files:(c.files||[]).length,max:MAX_FILES}}
/* ---------- Listas ---------- */
function visible(s,a){if(!canUse(a))return[];if(isDoctor(a))return list(s).filter(c=>own(a,c));const mine=new Set(clinicsOf(s,a).map(c=>String(c.id)));return list(s).filter(c=>mine.has(String(c.clinicId)))}
function groups(s,a){const v=visible(s,a),up=(x,y)=>x.startsAt.localeCompare(y.startsAt),down=(x,y)=>y.startsAt.localeCompare(x.startsAt);return{unpaid:v.filter(c=>c.status==='Marcada'&&!c.paid).sort(up),next:v.filter(c=>c.status==='Marcada'&&c.paid).sort(up),missed:v.filter(c=>c.status==='Faltou').sort(up),past:v.filter(c=>c.status!=='Marcada'&&c.status!=='Faltou').sort(down)}}
const fileCount=c=>c.files?.length||Number(c.fileCount)||0;
/* Contas do mês: consultas terminadas e pagas. A percentagem é a da ficha («Percentagem por consulta/ato»). */
function totals(s,a,month){const by=new Map();for(const c of visible(s,a)){if(c.status!=='Terminada'||!c.paid||lisbonMonth(c.startsAt)!==month)continue;const t=by.get(c.doctorId)||{doctorId:c.doctorId,name:c.doctorName,count:0,cents:0};t.count++;t.cents+=c.priceCents;by.set(c.doctorId,t)}
 return[...by.values()].map(t=>{const r=Number(person(s,t.doctorId)?.hr?.percentageRate)||0;return{...t,rate:r,shareCents:r?Math.round(t.cents*r/100):null}}).sort((x,y)=>x.name.localeCompare(y.name,'pt'))}
const lisbonMonth=at=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit'}).format(new Date(at)).slice(0,7);
/* Mensagem de WhatsApp para o utente: dados do pagamento (se falta pagar) e a ligação da consulta. Sem dados de saúde. */
const euro=c=>(c/100).toFixed(2).replace('.',',')+' €';
function when(at){const d=new Date(at),f=o=>new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',...o}).format(d);return f({day:'2-digit',month:'2-digit',year:'numeric'})+' às '+f({hour:'2-digit',minute:'2-digit'})}
function message(s,c,site,{remind=false}={}){const cl=(s.clinics||[]).find(x=>String(x.id)===String(c.clinicId)),tel=text(cl?.phone,40),name=(s.clinics||[]).find(x=>String(x.id)===String(c.clinicId))?.name||'Grupo Saúde',p=setting(s,c.clinicId),first=String(c.patient||'').split(' ')[0],link=site+'/consulta/'+c.code;
 return['Olá, '+first+'. '+(remind?'Lembramos que a':'A')+' sua consulta online na clínica '+name+' é em '+when(c.startsAt)+' (hora de Portugal continental).',
  ...(c.paid?['O pagamento está confirmado.',(accepted(c)?'Nesta ligação envia':'Nesta ligação aceita a consulta online, envia')+' os seus exames e entra na videochamada: '+link]:[...(accepted(c)?[]:['Primeiro, leia como funciona a consulta online e aceite-a nesta ligação: '+link]),'Para confirmar, pague '+euro(c.priceCents)+' antes da consulta:',...(p.mbway?['MB WAY: '+p.mbway]:[]),...(p.iban?['Transferência: '+p.iban+(p.holder?' ('+p.holder+')':'')]:[]),'Depois de confirmarmos o pagamento, '+(accepted(c)?'use esta ligação para enviar os exames e entrar na videochamada: '+link:'envia os exames e entra na videochamada na mesma ligação.')]),
  ...(remind?['Se não puder, avise a clínica'+(tel?' pelo telefone '+tel:'')+'.']:[]),'A ligação é só sua. Não a partilhe.'].join('\n')}
/* Lembrete por email na véspera: uma vez por hora marcada (se a hora mudar, volta a sair), até 1 hora antes, e só a quem deu email.
   Quem marcou há menos de 3 horas acabou de receber a mensagem: espera. */
const HOUR=36e5,reminded=c=>c?.reminder?.at&&c.reminder.startsAt===c.startsAt?c.reminder.at:'';
function remindDue(c,now){const t=Date.parse(now),left=Date.parse(c.startsAt)-t,r=c.reminder?.startsAt===c.startsAt?c.reminder:{};return c.status==='Marcada'&&!!c.email&&left>=HOUR&&left<=DAY&&t-Date.parse(c.at)>=3*HOUR&&!r.at&&!((r.tries||0)>=3)}
const remindNow=(c,now)=>{const left=Date.parse(c.startsAt)-Date.parse(now);return c.status==='Marcada'&&left>0&&left<=2*DAY};
/* ---------- Servidor: não confia no navegador ---------- */
const deny=m=>{throw Object.assign(Error(m),{guard:true})};
const run=fn=>{try{return fn()}catch(e){if(!e.onlineDomain)throw e;deny(e.message)}};
/* state: clínicas, pessoas e definições. Cada diferença é refeita aqui com as regras; o resto (exames, consentimento, histórico) fica como estava.
   Só o próprio servidor (a.system==='site') grava exames e a data em que foram apagados. */
function guard(state,a,old,next,at=new Date().toISOString()){const o=Array.isArray(old)?old:[],n=Array.isArray(next)?next.filter(x=>x&&typeof x==='object'&&x.id):deny('Dados inválidos.');if(a.system==='site')return n;if(!canUse(a))deny('Sem acesso às consultas online.');
 const s={...state,onlineConsults:copy(o)};
 for(const x of [...n].reverse()){const p=s.onlineConsults.find(y=>String(y.id)===String(x.id));
  if(!p&&x.from&&isDoctor(a)){run(()=>bookNext(s,a,String(x.from),{startsAt:x.startsAt,minutes:x.minutes},{id:x.id,at}));continue}
  if(!p){run(()=>book(s,a,x,{id:x.id,code:x.code,at}));if(x.paid)run(()=>pay(s,a,x.id,x.paid,{at}));continue}
  if(!visible(s,a).includes(p))continue;
  if(p.status==='Faltou'&&x.status!=='Faltou'){if(x.status==='Cancelada')run(()=>cancel(s,a,x.id,x.cancelReason,{at}));else if(x.status==='Marcada'&&x.startsAt!==p.startsAt)run(()=>rebook(s,a,x.id,{startsAt:x.startsAt,minutes:x.minutes},{at}));else deny('Esta consulta está à espera de nova data.');continue}
  if(p.status!=='Marcada'){if(x.status!==p.status)deny('Esta consulta já não se altera.');continue}
  if(own(a,p)){if((x.meet||'')!==(p.meet||''))run(()=>setMeet(s,a,x.id,x.meet,{at}))}
  else if(EDIT.some(k=>(x[k]??'')!==(p[k]??'')))run(()=>edit(s,a,x.id,Object.fromEntries(EDIT.map(k=>[k,x[k]])),{at}));
  if(x.paid&&!p.paid)run(()=>pay(s,a,x.id,x.paid,{at}));
  if(x.status==='Cancelada')run(()=>cancel(s,a,x.id,x.cancelReason,{at}));else if(x.status==='Terminada')run(()=>finish(s,a,x.id,{report:x.reportDone},{at}));else if(x.status==='Faltou')run(()=>miss(s,a,x.id,{at}));else if(x.status!=='Marcada')deny('Estado inválido.')}
 return s.onlineConsults}
function guardSettings(state,a,old,next){if(a.system==='site')return next;if(!isManager(a))deny('Só o CEO e a Administração ativam as consultas online.');const s={...state,onlineSettings:copy(old||{})};
 for(const [id,v] of Object.entries(next?.clinics||{})){if(canon(v)===canon(old?.clinics?.[id]))continue;run(()=>saveSetting(s,a,id,v))}return s.onlineSettings}
/* Ao ler: o médico não recebe contactos nem o código; quem marca não recebe os nomes dos exames (só quantos são). */
function redact(state,a,v){const s={...state,onlineConsults:copy(Array.isArray(v)?v:[])};if(a.system==='site')return s.onlineConsults;
 return visible(s,a).map(c=>{if(own(a,c)){const {phone,email,code,...x}=c;return{...x,history:[]}}const {files,...x}=c;if(isDesk(a)){delete x.fileCount;delete x.filesErased;return{...x,paid:c.paid?{at:c.paid.at}:null,history:[]}}return{...x,fileCount:(files||[]).length}})}
return{KEEP_DAYS,OPEN_DAYS,MAX_FILES,METHODS,mode,isManager,isBooker,isDesk,isDoctor,onlyOnline,canUse,clinicsOf,canClinic,list,find,setting,ready,person,doctors,saveSetting,book,edit,pay,setMeet,cancel,finish,miss,rebook,nextOf,canBookNext,bookNext,collectDay,toCollect,collectNow,purgeAt,expired,canOpenFiles,byCode,accepted,accept,patientView,visible,groups,fileCount,totals,lisbonMonth,euro,when,message,reminded,remindDue,remindNow,guard,guardSettings,redact}});
