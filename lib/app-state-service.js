'use strict';
/* Estado partilhado da aplicação no servidor (ambiente de testes): liga todos os módulos ao servidor de uma vez.
   - Cada bloco de dados (clínicas, dias de operação, pedidos, ponto, RH, financeiro, chat…) é guardado em app_settings
     com a chave «appstate:<bloco>», com número de revisão e um número de sequência global (para trazer só o que mudou).
   - Leitura e escrita por bloco seguem as permissões do perfil autenticado (o navegador não é confiável).
   - Listas com «id» (pedidos, marcações, mensagens…) são alteradas elemento a elemento: duas pessoas podem gravar ao
     mesmo tempo sem se apagarem. Mapas grandes (dias, colaboradores) são guardados entrada a entrada.
   - Dados só do navegador (utilizador simulado, clínica/fase escolhidas, marcas da demonstração) nunca vão para o servidor.
   - Cada escrita fica em audit_log com o autor. */
const A=require('./authorization-service'),Access=require('./access-provision'),Backup=require('./backup-mail-service');
const ENV=s=>s?.env||process.env;
const BACKUP_KIND={employees:'Ficha de colaborador',employeeDocuments:'Documento de colaborador',candidates:'Candidato / currículo',users:'Utilizador',complaints:'Reclamação',chatMessages:'Chat',clinics:'Clínica',contracts:'Contrato'};
function backupPerson(key,sub,old,next){const o=old&&typeof old==='object'?old:{};if(key==='employees')return o.name||o.fullName||sub||'';if(sub&&o[sub]?.name)return o[sub].name;return o.name||o.fullName||''}
const SQL=require('./appstate-sql'),Matrix=require('./access-matrix'),Stamp=require('../state-stamp-core-v4');
/* Comparar conteúdo, nunca texto: a base de dados (jsonb) devolve os campos por outra ordem. */
const CANON=Stamp.text;
const PREFIX='appstate:',SEQ=PREFIX+'__seq';
const Cred=require('../credentials-core-v4'),Online=require('../online-care-core-v4');
const LOCAL=new Set(['currentUser','ceoRealUser','ceoViewingAs','opClinic','opDate','opPhase','version','security','accessLogs','notificationPrefs','gsTestBatches','fictitiousSeedV1','demoCatalogFixV1','demoPilotPortimaoV1','testBaseSeededV1','syntheticClerkClinicRepair','syntheticProfileClinicRepairs','documentCatalogMigration','authenticatedSubject','authMode']);
const SPLIT=new Set(['days','employees','clinicSpecialties','clinicCalendars']);
const any=(...k)=>a=>k.some(x=>A.has(a,x)),all=()=>true;
const OPS=any('operation','openClinic','clinicTasks','closeClinic','bookings','reports');
/* bloco → [quem lê, quem escreve]. Os restantes estão em block-rules; um bloco sem regra fica fechado (só «settings»). */
const POLICY={
 stockLedgers:[any('stockRead'),any('stockManage','stockApprove','stockRequest','stockConsume','stockReceive','stockMove','stockTransfer')],stockPrices:[any('stockManage','stockApprove'),()=>false],
 clinics:[all,any('settings')],clinicSpecialties:[all,any('settings')],clinicStructure:[all,any('settings')],clinicCalendars:[all,any('settings','hrManage')],masterSpecialties:[all,any('settings')],jobRoles:[all,any('settings','hrManage')],contractTypes:[all,any('settings','hrManage')],documentCatalog:[all,any('settings','hrManage')],masterDocuments:[all,any('settings','hrManage')],roleActionPermissions:[all,any('settings','security')],tasks:[all,any('settings','operation')],
 days:[all,OPS],patientMakeups:[OPS,OPS],metaSettings:[any('marketing','bookings'),any('marketingIntegrations')],metaInbox:[any('marketing','bookings'),any('bookings','marketing')],metaPublishQueue:[any('marketing'),any('marketingApprove')],commercial:[a=>String(a?.role||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()==='CEO',a=>String(a?.role||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()==='CEO'],internalQueue:[OPS,OPS],requests:[OPS,OPS],reports:[OPS,OPS],
 users:[all,any('hrManage','settings','security')],professionals:[all,any('hrManage','settings')],employees:[all,any('hrManage')],candidates:[any('hrManage'),any('hrManage')],rhMail:[any('hrManage'),any('hrManage')],leave:[all,all],
 timeEntries:[all,all],timeOccurrences:[all,all],chatMessages:[any('settings'),any('settings')],conversations:[all,all],audit:[any('security','settings','reports'),all],
 finance:[any('account','financeManage'),any('financeManage')],
 /* faturas de fornecedores por clínica (conta corrente): só quem gere o Financeiro */
 supplierLedger:[any('financeManage'),any('financeManage')],marketing:[any('marketing','bookings'),any('marketing','bookings')],
 callCenter:[any('bookings','settings'),any('bookings','settings')],
 /* avaliações: os comentários dos utentes só o CEO/Administração leem e decidem; os convites (código, clínica, data, quem enviou;
    sem nome nem telemóvel do utente) também o Call Center grava */
 siteReviews:[any('settings'),any('settings')],
 /* eliminação automática dos dados do site: a gestão vê; só o CEO liga e desliga */
 siteRetention:[any('settings'),a=>String(a?.role||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase()==='CEO'],
 reviewInvites:[any('bookings','settings'),a=>A.has(a,'settings')||/^CALL ?CENTER$/.test(String(a.role||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase())],
 agreements:[any('bookings','operation','settings'),any('settings')],
 /* credenciais: só Administrativas, Administração e CEO; cada pedido/correção das administrativas é refeito no servidor (Cred.guard) */
 credentials:[a=>Cred.canUse(a),a=>Cred.canUse(a)],
 /* consultas online: Call Center, Administração, CEO e os médicos com «Dá consultas online» na ficha; administrativas só leem as da sua clínica; regras no servidor (Online.guard) */
 onlineConsults:[a=>Online.canUse(a),a=>Online.canUse(a)&&!Online.isDesk(a)],onlineSettings:[a=>Online.isBooker(a)||Online.isDesk(a)&&Online.canUse(a),a=>Online.isManager(a)],
 /* ocupação da clínica: todos leem; CEO/Administração gravam; Administrativas e Call Center só acrescentam pedidos pendentes (guarda) */
 clinicOccupancy:[all,a=>managerRole(a)||OPS(a)],
 /* inquéritos: todos leem as perguntas; só CEO/Administração alteram (respostas vão por /surveys, nunca aqui) */
 surveys:[all,all],
 hrDataRequests:[all,all],
 supportTickets:[all,all],vacationAdmin:[all,all],
 /* datas comemorativas: textos e hora (gestão RH); último acesso: cada um só regista o seu, a gestão vê todos */
 celebrationSettings:[all,any('hrManage')],clinicAccounting:[any('hrManage'),any('hrManage')],hrDocReminders:[all,any('hrManage')],contracts:[any('hrManage'),any('hrManage')],contractTemplates:[any('hrManage'),any('hrManage')],hrOnboardingModels:[any('hrManage'),any('hrManage')],jobOpenings:[any('hrManage'),any('hrManage')],siteContent:[any('settings'),any('settings')],interviewEvaluations:[any('hrManage'),any('hrManage')],trainingCatalog:[any('hrManage'),any('hrManage')],trainingPlans:[any('hrManage'),any('hrManage')],trainingAssignments:[any('hrManage'),any('hrManage')],
 /* formação submetida: o colaborador só acrescenta as suas (pendentes) e vê só as suas (para receber a decisão); a gestão vê e decide */
 trainingSubmissions:[all,all],
 /* RGPD: contactos do encarregado e prazos (todos leem; gestão altera); pedidos, consentimentos e exportações: cada um os seus;
    registo de acessos: só acrescenta, nunca se apaga nem altera; só a gestão lê */
 dataProtection:[all,any('hrManage')],declarationSettings:[all,any('hrManage')],dataRequests:[all,all],consents:[all,all],dataExports:[all,all],dataAccessLog:[all,all],lastAccess:[all,all]
};
const fail=(m,status=400)=>{throw Object.assign(Error(m),{extDomain:true,status})};
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):x}catch{return null}};
const RULES=require('./block-rules')({A,any,all,managerRole:a=>managerRole(a),deny:m=>deny(m),same:(x,y)=>CANON(x??null)===CANON(y??null)});
for(const k in RULES)POLICY[k]=[RULES[k].read,RULES[k].write];
const policy=k=>Object.hasOwn(POLICY,k)?POLICY[k]:[any('settings'),any('settings')];
/* Sócio: não lê nem grava nenhum bloco (só recebe os totais do Painel do Sócio, calculados no servidor). */
const PARTNER=a=>require('../access-policy-core-v4').isPartner(a);
const canRead=(a,k)=>!PARTNER(a)&&!LOCAL.has(k)&&policy(k)[0](a),canWrite=(a,k)=>!PARTNER(a)&&!LOCAL.has(k)&&!a.readOnly&&policy(k)[1](a);
const PERSONAL=['iban','mealIban','nif','niss','cc','address','phone','birthDate','emergencyContact','emergencyName','emergencyPhone','city','postalCode','cv','education','languages','skills','dependents','salary','grossSalary','baseSalary','hourlyRate','bonusAmount','bonusLaserCents','bonusMaterialCents','percentageRate','mealCardAccount',
 'email','ccValidUntil','nationality','country','gender','maritalStatus','notes','percentageHistory','payrollContracts','payrollDraft','payrollEmployerNif','employerNif','billingProfiles','bonusRateHistory','seniorityRules','mealAllowance','mealMethod','consultationFixed','variablePayRule','contractType','terminationReason','terminationConfirmedBy','authEmailChange','professionalLicenseProof','actionPermissions'];
/* Quem não gere RH vê dos colegas só o necessário para trabalhar (nome, função, clínicas, especialidades). */
/* O valor do prémio de cada colega fica escondido, mas mantém-se a indicação de que está definido (vale 0), para a parte das
   administrativas/Administração (que depende de os técnicos receberem) ser calculada corretamente. */
const BONUS_KEYS=['bonusLaserCents','bonusMaterialCents'];
/* Dia de anos: aparece na Agenda da equipa com dia e mês, nunca o ano (vai um ano fictício); quem o escondeu não segue. */
const birthday=h=>h&&h.birthdayVisible!==false&&/^\d{4}-\d{2}-\d{2}$/.test(String(h.birthDate||''))?'1904'+String(h.birthDate).slice(4):'';
function redactEmployee(a,id,e){if(A.has(a,'hrManage')||String(id)===String(a.id)||!e||typeof e!=='object')return e;const o={...e},day=birthday({birthdayVisible:e.hr?.birthdayVisible,birthDate:e.hr?.birthDate||e.birthDate});delete o.documents;if(o.hr&&typeof o.hr==='object'){const had=BONUS_KEYS.filter(k=>o.hr[k]!=null&&o.hr[k]!=='');o.hr={...o.hr};for(const k of PERSONAL)delete o.hr[k];for(const k of had)o.hr[k]=0;if(day)o.hr.birthDate=day}for(const k of PERSONAL)delete o[k];return o}
/* Ausências, ponto e avisos dos colegas: quem não gere só recebe o que os ecrãs precisam (dias e estado; nunca motivo, nota, comprovativo ou localização).
   Quem tem os mapas da equipa mantém a distinção «Férias/Baixa» e a hora de entrada e saída. */
const mineRow=(a,x)=>[x?.employeeId,x?.userId,x?.user].some(v=>v!=null&&String(v)===String(a.id)),pick=(x,ks)=>Object.fromEntries(ks.filter(k=>x[k]!==undefined).map(k=>[k,x[k]]));
function leaveType(x,maps){const t=String(x?.type||'Férias').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();if(/FERIAS/.test(t))return x.type||'Férias';if(!maps)return'Ausência';return/BAIXA/.test(t)?'Baixa':/SEM VENCIMENTO|LSV/.test(t)?'Licença sem vencimento':'Ausência'}
function colleagues(a,key,v){if(!Array.isArray(v)||A.has(a,'hrManage')||managerRole(a))return v;const maps=A.has(a,'teamMaps');
 if(key==='leave')return A.has(a,'leaveApprove')?v:v.map(x=>mineRow(a,x)?x:{...pick(x||{},['id','employeeId','userId','user','clinic','clinicId','start','end','days','dates','startTime','endTime','partial','status','changeOf']),type:leaveType(x,maps)});
 if(key==='timeOccurrences')return v.filter(x=>mineRow(a,x)||x?.recordType==='roster-change');
 return v.filter(x=>mineRow(a,x)||maps).map(x=>mineRow(a,x)?x:pick(x,['id','employeeId','userId','user','clinic','clinicId','type','at']))}
/* Quem não trabalha na Operação (ex.: Médico, Técnico) recebe dos dias só o que é seu: linhas de marcadas/realizadas/faltas,
   lasers e material vendidos e sessões particulares — para a «A minha atividade» e o prémio. */
function ownDay(a,d){if(!d||typeof d!=='object')return d;const me=String(a.id),open=(d.open?.professionals||[]).filter(p=>String(p.employeeId)===me),rows=new Set(open.map(p=>p.rowId));return{date:d.date,clinic:d.clinic,closed:!!d.closed,open:{saved:!!d.open?.saved,professionals:open},close:{saved:!!d.close?.saved,professionals:(d.close?.professionals||[]).filter(q=>rows.has(q.rowId)),...(d.close?.techSales?.[me]?{techSales:{[me]:d.close.techSales[me]}}:{}),...(d.close?.privateSessions?{privateSessions:{answer:d.close.privateSessions.answer,rows:(d.close.privateSessions.rows||[]).filter(r=>String(r.employeeId)===me)}}:{})},...(d.stockClosing?.sales?{stockClosing:{sales:d.stockClosing.sales.filter(x=>String(x.employeeId)===me)}}:{})}}
function redact(a,key,sub,v){const rule=Object.hasOwn(RULES,key)?RULES[key]:null;if(rule?.see&&v!=null&&!rule.boss(a))return rule.see(a,v);/* pedidos de alteração de dados: cada pessoa vê só os seus; CEO/Administração e RH veem todos */if(key==='hrDataRequests'&&Array.isArray(v)&&!managerRole(a)&&!A.has(a,'hrManage'))return v.filter(x=>String(x?.employeeId)===String(a.id));if(key==='trainingSubmissions'&&Array.isArray(v)&&!managerRole(a))return v.filter(x=>String(x?.employeeId)===String(a.id));if(['dataRequests','consents','dataExports'].includes(key)&&Array.isArray(v)&&!managerRole(a))return v.filter(x=>String(x?.employeeId)===String(a.id));if(key==='dataAccessLog'&&Array.isArray(v)&&!managerRole(a))return[];if(key==='lastAccess'&&v&&typeof v==='object'&&!managerRole(a)&&!A.has(a,'hrManage'))return v[String(a.id)]?{[String(a.id)]:v[String(a.id)]}:{};/* saldos de férias: cada pessoa vê só os seus ajustes; CEO/Administração veem todos */if(key==='vacationAdmin'&&v&&typeof v==='object'&&!managerRole(a))return{adjustments:(Array.isArray(v.adjustments)?v.adjustments:[]).filter(x=>String(x?.employeeId)===String(a.id)),collective:(Array.isArray(v.collective)?v.collective:[]).map(x=>({id:x?.id,name:x?.name,start:x?.start,end:x?.end}))};/* suporte: cada pessoa vê só os seus pedidos; CEO/Administração veem todos */if(key==='supportTickets'&&Array.isArray(v)&&!managerRole(a))return v.filter(x=>String(x?.employeeId)===String(a.id));if(key==='conversations')return redactConversations(a,v);if(key==='finance'&&!A.has(a,'financeManage')&&v&&typeof v==='object'){const mine=x=>[x?.employeeId,x?.personId,x?.userId].map(String).includes(String(a.id));return{...v,movements:(Array.isArray(v.movements)?v.movements:[]).filter(mine)}}if(key==='days'&&!OPS(a))return ownDay(a,v);if(key==='employees')return redactEmployee(a,sub,v);if(key==='users'&&Array.isArray(v))return v.map(u=>redactEmployee(a,u?.id,u));if(['leave','timeEntries','timeOccurrences','alerts'].includes(key))return colleagues(a,key,v);return v}
/* ---------- Proteções no servidor (o navegador pode ser manipulado: o servidor não confia no que recebe) ---------- */
const same=(x,y)=>CANON(x??null)===CANON(y??null);
const managerRole=a=>['CEO','ADMINISTRACAO'].includes(String(a?.role||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase());
const deny=m=>{throw Object.assign(Error(m),{extDomain:true,status:403,guard:true})};
/* Chat: cada pessoa só lê as conversas de que é membro. */
const chatMember=(a,c)=>Array.isArray(c?.members)&&c.members.map(String).includes(String(a.id));
function redactConversations(a,v){return Array.isArray(v)?v.filter(c=>chatMember(a,c)):v}
/* Escrita no Chat: junta as alterações às conversas visíveis, mantém as restantes intactas; mensagens de outros não podem
   ser alteradas (só lidas/reagidas/marcadas como feitas) nem apagadas; mensagens novas só em nome de quem escreve. */
const CHAT_FREE=['readBy','reactions','done','doneHistory'];
function guardConversations(a,old,next){if(!Array.isArray(next))deny('Conversas inválidas.');old=Array.isArray(old)?old:[];const byId=new Map(old.map(c=>[String(c.id),c])),seen=new Set(),out=[];
 for(const c of next){if(!c||c.id==null)deny('Conversa inválida.');const id=String(c.id),prev=byId.get(id);seen.add(id);
  if(!prev){if(!chatMember(a,c))deny('Só pode criar conversas de que faz parte.');if((c.messages||[]).some(m=>String(m.from)!==String(a.id)))deny('Mensagem em nome de outra pessoa.');out.push(c);continue}
  if(!chatMember(a,prev)){if(!same(prev,c))deny('Conversa não autorizada.');continue}
  /* membros e tipo: CEO/Administração ou quem criou o grupo (enquanto participante); o autor do grupo não muda */
  const creator=prev.kind==='group'&&c.kind==='group'&&String(prev.createdBy)===String(a.id)&&chatMember(a,prev);
  if(!same(prev.createdBy,c.createdBy))deny('O autor do grupo não pode ser alterado.');
  if(!managerRole(a)&&!creator&&(!same(prev.members,c.members)||!same(prev.kind,c.kind)))deny('Só quem criou o grupo e CEO/Administração alteram membros.');
  const msgs=new Map((c.messages||[]).map(m=>[String(m.id),m]));
  for(const m of prev.messages||[]){const n=msgs.get(String(m.id));if(!n){if(String(m.from)!==String(a.id))deny('Não pode apagar mensagens de outras pessoas.');continue}
   if(String(m.from)!==String(a.id)){const strip=x=>Object.fromEntries(Object.entries(x||{}).filter(([k])=>!CHAT_FREE.includes(k)));if(!same(strip(m),strip(n)))deny('Não pode alterar mensagens de outras pessoas.')}}
  const old=new Set((prev.messages||[]).map(m=>String(m.id)));for(const m of c.messages||[])if(!old.has(String(m.id))&&String(m.from)!==String(a.id))deny('Mensagem em nome de outra pessoa.');
  out.push(c)}
 /* conversas que a pessoa não vê (ou não enviou) ficam como estavam */
 for(const c of old)if(!seen.has(String(c.id)))out.push(c);
 return out}
/* Auditoria: só se acrescenta. Ninguém apaga nem altera entradas antigas (quem não as lê também não as apaga ao gravar). */
function guardAudit(a,old,next){if(!Array.isArray(next))deny('Auditoria inválida.');old=Array.isArray(old)?old:[];const known=new Set(old.map(x=>CANON(x))),fresh=next.filter(x=>!known.has(CANON(x))).map(x=>({...x,by:x?.by??String(a.id)}));return [...fresh,...old].slice(0,20000)}
/* Ponto, ocorrências e ausências: sem gestão de RH, cada pessoa só cria/altera os seus registos; aprovações são da gestão. */
const ownerOf=x=>String(x?.user??x?.userId??x?.employeeId??'');
const APPROVAL=/aprovad|validad|recusad|rejeitad/i;
/* Stock: quem gere (CEO/Administração ou permissão de gestão) grava tudo. Os outros só mexem nas suas clínicas,
   não alteram produtos, fornecedores, categorias nem preços, e não aprovam/recusam pedidos (só os próprios, enquanto a encomenda do mês está aberta). */
function guardStock(a,old,next){if(managerRole(a)||A.has(a,'stockManage')||A.has(a,'stockApprove'))return next;if(!next||typeof next!=='object'||Array.isArray(next))deny('Stock inválido.');old=old&&typeof old==='object'&&!Array.isArray(old)?old:{};const me=String(a.id),mine=new Set([...(a.clinics||[]),...(a.clinicIds||[]),a.clinic,a.clinicId].filter(Boolean).map(String)),J=v=>CANON(v??null);
 for(const cid of new Set([...Object.keys(old),...Object.keys(next)])){const o=old[cid],n=next[cid];if(J(o)===J(n))continue;if(!mine.has(String(cid)))deny('Stock de outra clínica.');if(!n||typeof n!=='object')deny('Stock inválido.');const oo=o&&typeof o==='object'?o:{};
  for(const k of ['categories','products','suppliers','priceHistory'])if(J(oo[k]||[])!==J(n[k]||[]))deny('Só a Administração altera produtos, fornecedores e preços.');
  const before=new Map((Array.isArray(oo.requests)?oo.requests:[]).map(r=>[String(r?.id),r]));for(const r of Array.isArray(n.requests)?n.requests:[]){const p=before.get(String(r?.id));if(J(p)===J(r))continue;const own=String(r?.requestedBy)===me;if(!p){if(!own||r.status!=='Pendente')deny('Pedido de material inválido.');continue}if(!own)deny('Só altera os seus pedidos.');if(r.status!==p.status&&!(p.status==='Pendente'&&r.status==='Retirado'))deny('Só a Administração decide pedidos de material.')}
  for(const r of Array.isArray(oo.requests)?oo.requests:[])if(!(n.requests||[]).some(x=>String(x?.id)===String(r?.id)))deny('Pedidos de material não se apagam.')}
 return next}
function guardOwnList(a,key,old,next){const approver=key==='leave'?A.has(a,'leaveApprove')||A.has(a,'hrManage'):A.has(a,'hrManage');if(approver)return next;if(!Array.isArray(next))deny('Registos inválidos.');old=Array.isArray(old)?old:[];const byId=new Map(old.map(x=>[String(x?.id),x])),ids=new Set(next.map(x=>String(x?.id)));
 /* férias e baixas já aprovadas: a própria pessoa não as apaga nem lhes muda o tipo ou os dias (pede uma alteração) */
 const settled=x=>key==='leave'&&/^aprovad/i.test(String(x?.status||'')),WHEN=['type','days','dates','start','end','startTime','endTime','partial','changeOf','status'];
 for(const x of old)if(!ids.has(String(x?.id))){if(ownerOf(x)!==String(a.id))deny('Não pode apagar registos de outros colaboradores.');if(settled(x))deny('Férias ou baixa já aprovadas: peça uma alteração à gestão.')}
 for(const x of next){const prev=byId.get(String(x?.id));if(prev&&same(prev,x))continue;if(ownerOf(x)!==String(a.id)||prev&&ownerOf(prev)!==String(a.id))deny('Só pode registar ou alterar os seus próprios registos.');
  if(settled(prev)&&WHEN.some(k=>!same(prev[k],x?.[k])))deny('Férias ou baixa já aprovadas: peça uma alteração à gestão.');
  if(key==='timeEntries'&&!same(prev?.terminal,x?.terminal))deny('Só o terminal regista marcações do terminal.');
  if(APPROVAL.test(String(x?.status||''))&&!(prev&&same(prev.status,x.status)))deny('A aprovação é feita pela gestão.')}
 return next}
/* Dias da Operação: quem não é CEO/Administração não valida caixas, não altera a abertura já fixada nem apaga histórico. */
function guardDay(a,old,next){if(managerRole(a)||!old)return next;if(!next||typeof next!=='object')deny('Dia inválido.');
 for(const f of ['cash','cashRP']){const o=old[f],n=next[f];if(n?.status==='Validada'&&o?.status!=='Validada')deny('Validação da caixa exclusiva de CEO/Administração.');if(o?.status==='Validada'&&!same(o,n))deny('Caixa validada: só CEO/Administração reabrem.')}
 const rows=new Map((next.open?.professionals||[]).map(p=>[String(p.rowId),p]));
 /* o fecho atualiza as marcadas do médico para o total final (realizadas + faltas); o número da abertura fica igual */const closed=new Map((next.close?.professionals||[]).map(q=>[String(q.rowId),q.finalBooked]));
 for(const p of old.open?.professionals||[]){if(p.openingLocked!==true)continue;const n=rows.get(String(p.rowId));if(!n)continue;if(n.openingLocked!==true||!same(n.openingBooked,p.openingBooked)||p.kind==='doctor'&&!same(n.currentBooked,p.currentBooked)&&!same(n.currentBooked,closed.get(String(p.rowId)))||p.kind!=='doctor'&&!same(n.capacity,p.capacity))deny('Abertura guardada: números fixos (só CEO/Administração corrigem).')}
 const h=old.history||[];if(h.length&&!same((next.history||[]).slice(0,h.length),h))deny('O histórico do dia não pode ser apagado nem alterado.');
 return next}
/* Ocupação da clínica: quem não é CEO/Administração não altera a ocupação aprovada nem decide pedidos;
   só acrescenta pedidos seus, «Pendente», às clínicas onde trabalha. */
function guardOccupancy(a,old,next){if(managerRole(a))return next;if(!next||typeof next!=='object'||Array.isArray(next))deny('Ocupação inválida.');old=old&&typeof old==='object'&&!Array.isArray(old)?old:{};const me=String(a.id),mine=new Set([...(a.clinics||[]),...(a.clinicIds||[]),a.clinic,a.clinicId].filter(Boolean).map(String)),out={...old};
 for(const cid of new Set([...Object.keys(old),...Object.keys(next)])){const o=old[cid]||{},n=next[cid]||{},clean=x=>CANON(Object.fromEntries(Object.entries(x||{}).filter(([,v])=>v&&Object.keys(v).length)));
  if(clean(o.week)!==clean(n.week)||clean(o.days)!==clean(n.days))deny('Só o CEO/Administração altera a ocupação; envie um pedido para aprovação.');
  const prev=Array.isArray(o.requests)?o.requests:[],ids=new Set(prev.map(r=>String(r?.id))),byId=new Map(prev.map(r=>[String(r?.id),r])),nn=Array.isArray(n.requests)?n.requests:[];
  for(const r of nn){const p=byId.get(String(r?.id));if(p&&CANON(p)!==CANON(r))deny('Pedidos já enviados não se alteram.')}
  const fresh=nn.filter(r=>!ids.has(String(r?.id)));for(const r of fresh){if(String(r?.by)!==me||r?.status!=='Pendente'||r.decidedBy||r.decidedAt)deny('Só pode enviar pedidos seus, pendentes de aprovação.');if(!mine.has(String(cid)))deny('Só pode pedir alterações nas suas clínicas.')}
  if(!fresh.length&&!old[cid])continue;out[cid]={...o,week:o.week||{},days:o.days||{},requests:[...fresh,...prev].slice(0,300)}}
 return out}
function guard(a,key,sub,old,next){if(Object.hasOwn(RULES,key))return RULES[key].boss(a)?next:RULES[key].guard(a,old,next);if(key==='clinicOccupancy')return guardOccupancy(a,old,next);if(key==='stockLedgers')return guardStock(a,old,next);if(key==='conversations')return guardConversations(a,old,next);if(key==='audit')return guardAudit(a,old,next);if(['timeEntries','timeOccurrences','leave'].includes(key))return guardOwnList(a,key,old,next);if(key==='days')return guardDay(a,old,next);if(key==='surveys'){if(!managerRole(a))deny('Só CEO/Administração gerem inquéritos.');return next}if(key==='hrDataRequests')return guardDataRequests(a,old,next);if(key==='supportTickets')return guardSupport(a,old,next);const APPEND_OWN={dataRequests:'employeeId',consents:'employeeId',dataExports:'employeeId',dataAccessLog:'by'};if(APPEND_OWN[key]){if(!Array.isArray(next))deny('Registos inválidos.');const o=Array.isArray(old)?old:[],byId=new Map(o.map(x=>[String(x?.id),x])),field=APPEND_OWN[key],mgr=managerRole(a);const out=o.slice();for(const x of next){const prev=byId.get(String(x?.id));if(!prev){if(String(x?.[field])!==String(a.id))deny('Só pode acrescentar registos seus.');if(key==='dataRequests'&&(x.status!=='Pendente'||x.decidedBy))deny('O pedido fica pendente até a gestão responder.');out.push(x);continue}if(CANON(prev)===CANON(x))continue;if(key==='dataRequests'&&mgr){const i=out.indexOf(prev);out[i]={...prev,status:x.status,answer:x.answer,decidedAt:x.decidedAt,decidedBy:String(a.id)};continue}deny('Registos já gravados não se alteram.')}return out}if(key==='trainingSubmissions'){if(managerRole(a))return next;if(!Array.isArray(next))deny('Registos inválidos.');const o=Array.isArray(old)?old:[],ids=new Set(o.map(x=>String(x?.id))),fresh=next.filter(x=>!ids.has(String(x?.id)));for(const x of fresh)if(String(x?.employeeId)!==String(a.id)||x?.status!=='Pendente'||x.validHours||x.decidedBy)deny('Só pode submeter as suas formações, pendentes de validação.');return[...o,...fresh]}if(key==='lastAccess'){const o=old&&typeof old==='object'&&!Array.isArray(old)?old:{},n=next&&typeof next==='object'&&!Array.isArray(next)?next:deny('Registo inválido.'),me=String(a.id),v=n[me];if(v!==undefined&&(typeof v!=='string'||!Number.isFinite(Date.parse(v))))deny('Data de acesso inválida.');/* relógio do aparelho adiantado: fica a hora do servidor, sem incomodar a pessoa */const seen=v!==undefined&&Date.parse(v)>Date.now()?new Date().toISOString():v;for(const k of Object.keys(n))if(k!==me&&n[k]!==o[k])deny('Só pode registar o seu próprio acesso.');return v===undefined?o:{...o,[me]:seen}}if(key==='vacationAdmin'){if(managerRole(a))return next;deny('Só o CEO e a Administração alteram saldos de férias.')}return next}
const merges=(a,key)=>Object.hasOwn(RULES,key)&&RULES[key].merge===true&&!RULES[key].boss(a);
const GUARDED=new Set(['clinicOccupancy','stockLedgers','conversations','audit','timeEntries','timeOccurrences','leave','days','surveys','hrDataRequests','supportTickets','vacationAdmin','lastAccess','trainingSubmissions','dataRequests','consents','dataExports','dataAccessLog',...Object.keys(RULES).filter(k=>RULES[k].guard)]);
/* Suporte: sem CEO/Administração, só pedidos seus; mensagens antigas intactas e novas só em nome próprio;
   o estado só pode ficar igual ou voltar a «Aberto» (resposta reabre); nada se apaga. */
function guardSupport(a,old,next){if(managerRole(a))return next;if(!Array.isArray(next))deny('Pedidos inválidos.');old=Array.isArray(old)?old:[];const me=String(a.id),mine=x=>String(x?.employeeId)===me,byId=new Map(old.map(x=>[String(x?.id),x])),out=[];
 for(const x of next){const prev=byId.get(String(x?.id));if(prev&&same(prev,x)){out.push(x);continue}if(!mine(x)||prev&&!mine(prev))deny('Só pode escrever nos seus pedidos.');const pm=prev?.messages||[],nm=x.messages||[];
  if(prev){if(x.status!==prev.status&&x.status!=='Aberto')deny('O estado é decidido pela gestão.');if(nm.length<pm.length||pm.some((m,i)=>!same(m,nm[i])))deny('Não pode alterar mensagens.');if(!same(prev.history?.slice(0,(prev.history||[]).length),x.history?.slice(0,(prev.history||[]).length)))deny('Histórico protegido.')}
  else if(x.status!=='Aberto')deny('Pedido novo tem de estar aberto.');
  if(nm.slice(pm.length).some(m=>String(m?.from)!==me))deny('Mensagem em nome de outra pessoa.');out.push(x)}
 const seen=new Set(out.map(x=>String(x?.id)));for(const x of old)if(!seen.has(String(x?.id))){if(mine(x))deny('Não pode apagar pedidos.');out.push(x)}
 return out}
/* Pedidos de alteração de dados: sem CEO/Administração, cada pessoa só cria pedidos seus e pendentes; decidir é da gestão.
   Os pedidos de outros que a pessoa não vê ficam como estavam. */
function guardDataRequests(a,old,next){if(managerRole(a))return next;if(!Array.isArray(next))deny('Pedidos inválidos.');old=Array.isArray(old)?old:[];const mine=x=>String(x?.employeeId)===String(a.id),byId=new Map(old.map(x=>[String(x?.id),x])),out=[];
 for(const x of next){const prev=byId.get(String(x?.id));if(prev&&same(prev,x)){out.push(x);continue}if(!mine(x)||prev&&!mine(prev))deny('Só pode pedir alterações aos seus próprios dados.');if(x.status!=='Pendente'||prev&&prev.status!=='Pendente')deny('A decisão é da gestão.');out.push(x)}
 const seen=new Set(out.map(x=>String(x?.id)));for(const x of old)if(!seen.has(String(x?.id))){if(mine(x)&&x.status==='Pendente')continue;out.push(x)}
 return out}
/* Histórico dos dias da Operação: nos dias com mais de uma semana não segue com os dados (era o que mais pesava); fica «historyOmitted» com o número de registos e pede-se à parte (readDay).
   O corte corre na base de dados, para não gastar transferência. Ao gravar um desses dias, o histórico guardado é sempre reposto antes de verificar e gravar. */
const HISTORY_DAYS=7,historyLimit=(now=Date.now())=>new Date(now-HISTORY_DAYS*864e5).toISOString().slice(0,10);
function omitHistory(key,sub,v,limit=historyLimit()){if(key!=='days'||!v||typeof v!=='object'||!(String(sub).slice(0,10)<limit)||!Array.isArray(v.history)||!v.history.length)return v;const{history,...rest}=v;return{...rest,history:[],historyOmitted:Number(v.historyOmitted||0)+history.length}}
function restoreHistory(old,next){if(!next||typeof next!=='object'||next.historyOmitted===undefined)return next;const{historyOmitted,...rest}=next,h=Array.isArray(old?.history)?old.history:[],key=x=>x?.id?String(x.id):CANON(x),ids=new Set(h.map(key));return{...rest,history:[...h,...(rest.history||[]).filter(x=>!ids.has(key(x)))]}}
async function readDay(s,a,id){if(!a?.id||a.active===false)fail('Sessão inválida.',401);if(needsRecord(a))a=await withRecord(s,a);if(PARTNER(a)||Online.onlyOnline(a)||!canRead(a,'days'))deny('Sem acesso à Operação.');if(!/^\d{4}-\d{2}-\d{2}_[A-Za-z0-9_.:-]{1,100}$/.test(String(id)))fail('Dia inválido.',400);const r=await get(s,'days/'+id);if(!r||r.deleted)fail('Dia não encontrado.',404);return{id,value:redact(a,'days',id,r.v)}}
/* Só traz da base de dados o que mudou desde «since» (o filtro corre na base de dados). Antes trazia tudo em cada atualização (a cada 20 s por pessoa), o que esgotava a transferência mensal da Neon. */
async function rows(s,since=0){since=Math.max(0,Math.floor(Number(since)||0));const r=await s.query("select key,case when key like 'appstate:days/%' and substr(key,15,10)<$3 and jsonb_typeof(value#>'{v,history}')='array' and jsonb_array_length(value#>'{v,history}')>0 then jsonb_set(jsonb_set(value,'{v,historyOmitted}',to_jsonb(jsonb_array_length(value#>'{v,history}'))),'{v,history}','[]'::jsonb) else value end as value from app_settings where key like 'appstate:%' and key<>$1 and (case when jsonb_typeof(value)='object' and (value->>'seq') ~ '^[0-9]+$' then (value->>'seq')::bigint else 0 end)>$2",[SEQ,since,historyLimit()]);return r.map(x=>{const y={key:x.key.slice(PREFIX.length),...(parse(x.value)||{})};if(y.key.startsWith('days/'))y.v=omitHistory('days',y.key.slice(5),y.v);return y}).filter(x=>Number(x.seq||0)>since)}
async function get(s,k){const r=(await s.query('select value from app_settings where key=$1',[PREFIX+k]))[0];return r?parse(r.value):null}
/* Devolve o número de ordem, ou null se outra pessoa gravou primeiro. Uma só instrução: ver lib/appstate-sql.js. */
async function put(s,k,v,rev,a,deleted=false){const value=JSON.stringify({v,rev:rev+1,by:String(a.id),at:new Date().toISOString(),...(deleted?{deleted:true}:{})});
 const r=rev===0?await s.query(SQL.INSERT,[PREFIX+k,value]):await s.query(SQL.UPDATE,[PREFIX+k,value,rev]);return r.length?Number(r[0].n):null}
/* Primeira utilização: o estado começa com as clínicas, os utilizadores e as fichas que já estão no servidor
   (nunca com dados de demonstração). As listas operacionais começam vazias. */
async function seedFromDb(s,a){const clinics=(await s.query('select id,name,active from clinics order by id')).map(c=>({id:String(c.id),name:c.name,active:c.active!==false,operational:true}));
 const people=typeof s.people==='function'?await s.people():[],emps=await s.query('select user_id,data from employees order by updated_at nulls first').catch(()=>[]),byUser={};for(const e of emps){if(e.user_id)byUser[String(e.user_id)]=parse(e.data)||{}}
 const users=people.map(p=>({id:String(p.id),name:p.name,role:p.role,kind:p.role,clinics:p.clinics||[],clinicIds:p.clinics||[],active:p.active!==false,email:p.email}));
 const changes=[{key:'clinics',value:clinics},{key:'users',value:users},...users.map(u=>({key:'employees',sub:u.id,value:{...(byUser[u.id]||{}),id:u.id,name:u.name,role:u.role,clinics:u.clinics,active:u.active}})),...['requests','audit','conversations','chatMessages','candidates','timeEntries','timeOccurrences','internalQueue','leave','alerts','reports'].map(k=>({key:k,value:[]})),{key:'jobRoles',value:['Fisioterapeuta','Auxiliar de fisioterapia','Administrativa','Médico/a fisiatra','Osteopata','Nutricionista'].map((name,i)=>({id:'jr'+(i+1),name,active:true}))}];
 const sys={id:a.id,active:true,permissions:{settings:true,hrManage:true,operation:true,security:true},role:'CEO'};
 for(const c of changes){const k=c.sub?c.key+'/'+c.sub:c.key;if(await get(s,k))continue;await put(s,k,c.value,0,sys)}}

/* As contas reais (tabela users) mandam no nome, perfil, clínicas e estado ativo/inativo: uma conta desativada ou nova
   aparece logo assim na aplicação, sem depender da cópia guardada no estado partilhado. *//* Guarda no estado partilhado as alterações às contas reais (ativa/inativa, nome, perfil, clínicas) como uma alteração normal:
   assim chegam a todos os aparelhos, mesmo aos que só pedem «o que mudou desde a última vez». No máximo uma vez por minuto. */
let identityCheckedAt=0;
/* Ficha apagada: a conta fica na base, cortada, mas a pessoa não volta à lista. Se a conta for reativada, volta. */
async function goneIds(s,people){const off=people.filter(p=>p.active===false).map(p=>String(p.id)),found=await Promise.all(off.map(async id=>(await get(s,'employees/'+id))?.deleted?id:''));return new Set(found.filter(Boolean))}
async function persistIdentity(s){if(typeof s.people!=='function'||Date.now()-identityCheckedAt<60000)return;identityCheckedAt=Date.now();let people=[];try{people=await s.people()}catch{return}const sys={id:'system'},gone=await goneIds(s,people);people=people.filter(p=>!gone.has(String(p.id)));
 const cur=await get(s,'users');if(cur&&Array.isArray(cur.v)){const next=cur.v.filter(u=>!gone.has(String(u?.id))).map(u=>({...u})),byId=new Map(next.map(u=>[String(u.id),u]));for(const p of people){const id=String(p.id),base={name:p.name,role:p.role,kind:p.role,clinics:p.clinics||[],clinicIds:p.clinics||[],active:p.active!==false};const u=byId.get(id);if(u)Object.assign(u,base);else next.push({id,...base,email:p.email})}if(CANON(next)!==CANON(cur.v))await put(s,'users',next,Number(cur.rev||0),sys).catch(()=>null)}
 for(const p of people){const k='employees/'+String(p.id),e=await get(s,k);if(!e||!e.v||typeof e.v!=='object'||e.deleted)continue;const want={name:p.name,role:p.role,active:p.active!==false};if(Object.keys(want).some(x=>e.v[x]!==want[x]))await put(s,k,{...e.v,...want,...(p.active===false?{status:'Inativo'}:{})},Number(e.rev||0),sys).catch(()=>null)}}
async function identitySync(s,a,list,emps){if(typeof s.people!=='function')return list;let people=[];try{people=await s.people()}catch{return list}const gone=await goneIds(s,people);people=people.filter(p=>!gone.has(String(p.id)));list=list.filter(u=>!gone.has(String(u?.id)));const byId=new Map(list.map(u=>[String(u.id),u]));const out=list.slice();
 for(const p of people){const id=String(p.id),cur=byId.get(id),base={name:p.name,role:p.role,kind:p.role,clinics:p.clinics||[],clinicIds:p.clinics||[],active:p.active!==false};if(cur)Object.assign(cur,base);else out.push(redact(a,'users',undefined,[{id,...base,email:p.email}])[0])}
 /* A ficha de cada colaborador (lista de Recursos Humanos) segue o mesmo estado da conta. */
 if(emps&&typeof emps==='object')for(const p of people){const e=emps[String(p.id)];if(e&&typeof e==='object')Object.assign(e,{name:p.name,role:p.role,active:p.active!==false,...(p.active===false?{status:'Inativo'}:{})})}
 return out}
/* Consultas online: a autorização do médico está na ficha dele (hr.onlineCare), por isso junta-se ao utilizador autenticado. */
const ONLINE_KEYS=new Set(['onlineConsults','onlineSettings']);
const needsRecord=a=>!!a?.id&&!a.hr&&/MEDIC/.test(String(a.role||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase());
async function withRecord(s,a){if(!needsRecord(a))return a;const e=(await get(s,'employees/'+String(a.id)))?.v;return{...a,hr:{onlineCare:e?.hr?.onlineCare||''}}}
/* Médico de fora («só consultas online»): recebe só as clínicas, a própria ficha e as suas consultas online. */
const ONLY_ONLINE=new Set(['clinics','users','employees','roleActionPermissions','onlineConsults']);
function onlyOnline(a,out,revs){for(const k of Object.keys(out))if(k!=='__deleted'&&!ONLY_ONLINE.has(k))delete out[k];const me=String(a.id);if(Array.isArray(out.users))out.users=out.users.filter(u=>String(u?.id)===me);if(out.employees)out.employees=out.employees[me]?{[me]:out.employees[me]}:{};if(out.__deleted)out.__deleted=out.__deleted.filter(k=>k==='employees/'+me);for(const k of Object.keys(revs))if(!ONLY_ONLINE.has(k.split('/')[0])||k.startsWith('employees/')&&k!=='employees/'+me)delete revs[k]}
async function onlineGuard(s,a,key,old,next){const v=async k=>(await get(s,k))?.v,state={clinics:await v('clinics')||[],users:await v('users')||[],onlineSettings:await v('onlineSettings')||{},employees:{}};
 if(key==='onlineSettings')return Online.guardSettings(state,a,old,next);
 for(const id of new Set([String(a.id),...(Array.isArray(next)?next:[]).map(x=>String(x?.doctorId||''))]))if(/^[A-Za-z0-9_.:-]{1,120}$/.test(id)){const e=await v('employees/'+id);if(e)state.employees[id]=e}
 return Online.guard(state,a,old,next)}
/* Leitura: tudo o que o perfil pode ver (ou só o que mudou desde «since»). */
async function read(s,a,since=0){if(!a?.id||a.active===false)fail('Sessão inválida.',401);if(PARTNER(a))return{state:{},revisions:{},seq:0,writable:[],partner:true,user:{id:String(a.id),name:a.name,role:a.role,clinics:a.clinics||[],permissions:{partnerPanel:true}}};if(needsRecord(a))a=await withRecord(s,a);await persistIdentity(s).catch(()=>{});if(!Number(since)&&!(await s.query("select 1 from app_settings where key like 'appstate:%' and key<>$1 limit 1",[SEQ])).length)await seedFromDb(s,a);const out={},revs={};let onlineRaw=null;let top=Number(since)||0;
 for(const r of await rows(s,Number(since)||0)){const [key,sub]=r.key.split('/');if(!canRead(a,key))continue;top=Math.max(top,Number(r.seq||0));const v=key==='credentials'?r.v:key==='onlineConsults'?(onlineRaw=r.v,r.v||[]):redact(a,key,sub,r.v);if(sub!==undefined){(out[key]||=(r.deleted?{}:{}));if(r.deleted)(out.__deleted||=[]).push(key+'/'+sub);else out[key][sub]=v}else out[key]=v;revs[r.key]=r.rev}
 if(out.credentials!==undefined){const cl=(await get(s,'clinics'))?.v;out.credentials=Cred.redact({clinics:Array.isArray(cl)?cl:[]},a,out.credentials)}
 /* Administração: só as consultas das suas clínicas */
 if(out.onlineConsults!==undefined)out.onlineConsults=out.onlineConsults.length?Online.redact({clinics:(await get(s,'clinics'))?.v||[]},a,onlineRaw):[];
 /* dia de anos escondido na ficha: também não segue na lista de pessoas */
 if(!A.has(a,'hrManage')&&Array.isArray(out.users)&&out.users.length){const ids=new Set((await s.query("select key from app_settings where key like 'appstate:employees/%' and value#>>'{v,hr,birthdayVisible}'='false'")).map(r=>String(r.key).slice('appstate:employees/'.length)));out.users=out.users.map(u=>ids.has(String(u.id))&&String(u.id)!==String(a.id)&&u.hr?.birthDate?{...u,hr:{...u.hr,birthDate:undefined,birthdayVisible:false}}:u)}
 if(!Number(since)&&Array.isArray(out.users))out.users=await identitySync(s,a,out.users,out.employees);
 const only=Online.onlyOnline(a);if(only)onlyOnline(a,out,revs);
 const writable=Object.keys(POLICY).filter(k=>canWrite(a,k)&&(!only||k==='onlineConsults'||k==='audit'));return{state:out,revisions:revs,seq:top,writable,known:Object.keys(POLICY),user:{id:String(a.id),name:a.name,role:a.role,clinics:a.clinics||[],permissions:a.permissions||{}}}}
function applyList(cur,op){const list=Array.isArray(cur)?cur.slice():[],idx=new Map(list.map((x,i)=>[String(x?.id),i]));for(const it of op.upsert||[]){if(!it||it.id==null)continue;const i=idx.get(String(it.id));if(i===undefined){idx.set(String(it.id),list.length);list.push(it)}else list[i]=it}const rm=new Set((op.remove||[]).map(String));return rm.size?list.filter(x=>!rm.has(String(x?.id))):list}
/* Duas pessoas na mesma lista: junta-se ao que lá está e tenta de novo, com uma pausa curta e irregular para não chocarem sempre. */
const TRIES=30,pause=n=>new Promise(r=>setTimeout(r,Math.random()*Math.min(150,10*n)));
/* Escrita: changes = [{key, sub?, value | list:{upsert,remove} | deleted:true, rev}] */
async function write(s,a,b){if(!a?.id||a.active===false)fail('Sessão inválida.',401);if(PARTNER(a))fail('O perfil Sócio só tem acesso ao Painel do Sócio.',403);if(a.readOnly)fail('Simulação apenas de leitura.',403);const changes=Array.isArray(b.changes)?b.changes:[];if(changes.length>400)fail('Demasiadas alterações de uma vez.',413);
 if(needsRecord(a))a=await withRecord(s,a);const only=Online.onlyOnline(a),done=[],conflicts=[],denied=[],busy=[],backedUp=new Set();
 for(const c of changes){const key=String(c.key||''),sub=c.sub==null?undefined:String(c.sub);if(!key||!/^[A-Za-z0-9_]+$/.test(key)||(sub!==undefined&&!/^[A-Za-z0-9_.:-]{1,120}$/.test(sub))){denied.push(key);continue}
  /* Exceção: o colaborador pode gravar a PRÓPRIA ficha só para preencher campos vazios do 1.º preenchimento (first-fill-core). */
  const selfFill=key==='employees'&&sub!==undefined&&String(sub)===String(a.id)&&!c.deleted&&!c.list&&!canWrite(a,key);
  if(!canWrite(a,key)&&!selfFill||only&&!selfFill&&key!=='onlineConsults'&&key!=='audit'){denied.push(key);continue}
  if(SPLIT.has(key)&&sub===undefined){denied.push(key);continue}
  const k=sub!==undefined?key+'/'+sub:key;
  const map=c.map&&typeof c.map==='object'&&Stamp.MAPS.includes(key)&&sub===undefined&&c.map.set&&typeof c.map.set==='object'?c.map:null;if(c.map&&!map){denied.push(key);continue}const refused=denied.length;let landed=!c.list&&!map;for(let attempt=0;attempt<TRIES;attempt++){if(attempt)await pause(attempt);const cur=await get(s,k),rev=Number(cur?.rev||0);let next,deleted=false;
   if(c.list){next=applyList(cur?.v,c.list)}
   else if(map){/* só as partes mudadas; se alguma já não é a que a pessoa estava a ver, é conflito (o último acesso é só da própria pessoa) */
    const seen=redact(a,key,sub,cur?.v)||{};if(!['lastAccess','attentionRead'].includes(key)&&Object.keys(map.set).some(x=>Stamp.stamp(seen[x])!==String(map.was?.[x]??''))){conflicts.push({key:k,rev,value:redact(a,key,sub,cur?.v)});next=undefined}else next={...(cur?.v||{}),...map.set};if(next===undefined){landed=true;break}}
   else if(c.deleted){if(key==='credentials'||ONLINE_KEYS.has(key)||GUARDED.has(key)&&!managerRole(a)){denied.push(key);next=undefined;break}next=null;deleted=true}
   else{if(c.rev!=null&&Number(c.rev)!==rev&&key!=='audit'&&!merges(a,key)){conflicts.push({key:k,rev,value:key==='onlineConsults'?Online.redact({clinics:(await get(s,'clinics'))?.v||[]},a,cur?.v):key==='credentials'?Cred.redact({clinics:(await get(s,'clinics'))?.v||[]},a,cur?.v):redact(a,key,sub,cur?.v)});next=undefined;break}next=key==='days'?restoreHistory(cur?.v,c.value):c.value}
   if(selfFill&&!require('../first-fill-core-v4.js').onlyFills(cur?.v,next)){denied.push(key+': Só pode preencher dados em falta. Para alterar um dado já preenchido, faça um pedido em «O meu perfil».');next=undefined;break}
   if(next!==undefined&&!deleted&&key==='credentials'){try{const cl=(await get(s,'clinics'))?.v,ag=(await get(s,'agreements'))?.v;next=Cred.guard({clinics:Array.isArray(cl)?cl:[],agreements:ag&&typeof ag==='object'?ag:{}},a,cur?.v,next)}catch(e){if(!e.guard)throw e;denied.push(key+': '+e.message);next=undefined;break}}
   if(next!==undefined&&(key==='roleActionPermissions'||key==='userActionPermissions')){try{if(deleted)throw Object.assign(Error('As permissões não se apagam.'),{guard:true});if(key==='roleActionPermissions')next=Matrix.guardRoles(a,cur?.v,next);else{const us=(await get(s,'users'))?.v||[];next=Matrix.guardPeople(a,cur?.v,next,id=>us.find(u=>String(u.id)===id)?.role)}}catch(e){if(!e.guard)throw e;denied.push(key+': '+e.message);next=undefined;break}}
   if(next!==undefined&&!deleted&&ONLINE_KEYS.has(key)){try{next=await onlineGuard(s,a,key,cur?.v,next)}catch(e){if(!e.guard)throw e;denied.push(key+': '+e.message);next=undefined;break}}
   if(next!==undefined&&!deleted&&GUARDED.has(key)){try{next=guard(a,key,sub,cur?.v,next)}catch(e){if(!e.guard)throw e;denied.push(key+': '+e.message);next=undefined;break}}
   if(next===undefined){landed=true;break}
   /* Ficheiros que esta alteração apaga (documentos, currículos, fotografias…): cópia para a caixa de backup ANTES de gravar; se falhar, nada é apagado. */
   if(Backup.active(ENV(s))){const lost=Backup.removedFiles(cur?.v,deleted?null:next).filter(f=>!backedUp.has(f.hash));if(lost.length){let err=null;for(const f of lost){try{await Backup.backupFile(ENV(s),{bytes:f.bytes,filename:f.name,mime:f.mime,meta:{kind:BACKUP_KIND[key]||key,person:backupPerson(key,sub,cur?.v,next),who:a.name||String(a.id),why:deleted?'Registo apagado':'Documento retirado ou substituído',source:'Dados do programa · '+k+(f.path?' · '+f.path:'')}},{smtp:s.backupSmtp});backedUp.add(f.hash)}catch(e){err=e;break}}if(err){denied.push(key+': '+err.message);landed=true;break}}}
   /* Ficha arquivada ou apagada: os documentos guardados no servidor seguem para a caixa de backup e são apagados do programa (se a cópia falhar, a ficha não é arquivada/apagada). */
   if(key==='employees'&&sub!==undefined&&(deleted||next?.archived&&!cur?.v?.archived)){try{await require('./hr-doc-files-service').purgeEmployee(s,a,sub,{why:deleted?'Ficha apagada':'Ficha arquivada',person:String(cur?.v?.name||next?.name||''),env:ENV(s)})}catch(e){denied.push(key+': '+(e.backup?e.message:'Documentos da ficha não foram copiados para o backup; a ficha não foi alterada.'));landed=true;break}}
   /* Nada de novo para juntar (o programa só preparou listas vazias): não grava, para não incomodar quem está a trabalhar no mesmo bloco. */
   if(!deleted&&merges(a,key)&&Object.keys(next).every(x=>same(next[x],cur?.v?.[x])||Array.isArray(next[x])&&!next[x].length&&cur?.v?.[x]==null)){landed=true;done.push({key:k,rev,seq:null});break}
   const n=await put(s,k,deleted?null:next,rev,a,deleted);
   if(n!==null){landed=true;const d={key:k,rev:rev+1,seq:n};
    /* Ficha de colaborador gravada pelo CEO/Administração: a conta de acesso (login) acompanha-a. */
    if(key==='employees'&&sub!==undefined){try{d.access=await Access.provision(s,a,sub,deleted?null:next,{deleted})}catch(e){d.access={status:'error',reason:'Conta de acesso não atualizada.'};console.error('[access]',e.message)}}
    done.push(d);break}
   if(!c.list&&!map){const now=await get(s,k);conflicts.push({key:k,rev:Number(now?.rev||0),value:key==='onlineConsults'?Online.redact({clinics:(await get(s,'clinics'))?.v||[]},a,now?.v):key==='credentials'?Cred.redact({clinics:(await get(s,'clinics'))?.v||[]},a,now?.v):redact(a,key,sub,now?.v)});break}}
  /* Muita gente a gravar a mesma lista: diz ao programa que esta ficou por gravar, para voltar a enviar (antes ficava calado). */
  if(!landed&&denied.length===refused)busy.push(k)}
 /* Ficha com código antigo («u_…», de versões anteriores do programa) gravada pelo CEO/Administração, ativa e com email válido:
    o servidor passa-a a código uuid em todo o estado e cria a conta de acesso — não depende da versão do programa no aparelho. */
 for(const d of done){const [k,sub]=d.key.split('/');if(k!=='employees'||!sub||d.access?.status!=='skip'||Access.UUID.test(sub)||Access.TEST_ID.test(sub))continue;
  try{const cur=await get(s,d.key),e=cur?.v;if(!e||cur.deleted||Access.inactive(e)||!Access.sqlRole(e.role||e.kind)||!Access.emailOf(e)||!['CEO','ADMINISTRACAO'].includes(String(a.role||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase())||!A.has(a,'hrManage'))continue;
   const r=await require('../scripts/access-migrate.cjs').migrate((q,p)=>s.query(q,p),a,{dry:false,only:[sub]}),acc=(r.accounts||[])[0];if(acc)d.access={status:acc.status,reason:acc.reason,migratedTo:acc.id}}catch(err){d.access={status:'error',reason:'Conta de acesso não criada.'};console.error('[access-migrate]',err.message)}}
 if(done.length)await s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values($1,'Aplicação','APPSTATE_WRITE','appstate',$2,$3::jsonb)",[String(a.id),done.map(d=>d.key).slice(0,20).join(','),JSON.stringify({keys:done.map(d=>d.key)})]).catch(e=>/* os dados ficaram gravados, mas o registo de quem gravou não: não pode passar em silêncio */require('./error-log').record(e,'registo de gravações',ENV(s)));
 return{done,conflicts,denied,...(busy.length?{busy}:{})}}
module.exports={withRecord,readDay,omitHistory,restoreHistory,_service:{get:(s,k)=>get(s,k),put:(s,k,v,rev)=>put(s,k,v,rev,{id:"meta"})},persistIdentity,_resetIdentityThrottle:()=>{identityCheckedAt=0},seedFromDb,read,write,canRead,canWrite,applyList,LOCAL,SPLIT,POLICY,redactEmployee};
