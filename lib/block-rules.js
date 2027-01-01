/* Regras dos blocos que não tinham regra própria: quem lê, quem grava e, para quem não é gestão, que parte vê (see) e o que pode mudar (guard).
   Um bloco que não esteja aqui nem em POLICY (app-state-service) fica fechado: só quem gere definições o lê e grava. Ver tests/block-rules.cjs. */
const Receipts=require('../medical-receipts-core-v4'),Shop=require('../shop-core-v4');
module.exports=({A,any,all,managerRole,deny,same})=>{
const me=a=>String(a.id),plain=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},list=v=>Array.isArray(v)?v:[],never=()=>false;
const hr=any('hrManage'),fin=any('financeManage'),settings=any('settings'),OPS=any('operation','openClinic','clinicTasks','closeClinic','bookings','reports'),boss=a=>managerRole(a)||A.has(a,'hrManage');
const clinicsOf=a=>new Set([...(a.clinics||[]),...(a.clinicIds||[]),a.clinic,a.clinicId].filter(Boolean).map(String));
/* linhas com dono: cada pessoa recebe só as suas */
const rowsOf=(...f)=>(a,v)=>list(v).filter(x=>f.some(k=>x?.[k]!=null&&String(x[k])===me(a)));
/* um objeto com uma parte por pessoa */
const partOf=(a,v)=>{const p=plain(v)[me(a)];return p===undefined?{}:{[me(a)]:p}};
/* percorre as linhas mudadas: nenhuma alheia muda, nenhuma se apaga (salvo se «remove» deixar) */
function rows(a,old,next,{fresh=()=>true,change=()=>false,remove=()=>false}){if(!Array.isArray(next))deny('Registos inválidos.');const o=list(old),by=new Map(o.map(x=>[String(x?.id),x])),ids=new Set(next.map(x=>String(x?.id)));
 for(const x of o)if(!ids.has(String(x?.id))&&!remove(x))deny('Não pode apagar este registo.');
 for(const x of next){const p=by.get(String(x?.id));if(p&&same(p,x))continue;if(p?!change(p,x):!fresh(x))deny('Só pode registar ou alterar o que é seu.')}return next}
const DECIDED=/aprov|assin|valid|recus|conclu/i,ownNew=(...f)=>(a,old,next)=>rows(a,old,next,{fresh:x=>f.some(k=>String(x?.[k])===me(a))&&!DECIDED.test(String(x?.status||''))&&!x?.decidedBy});
/* Financeiro de quem não é gestão: vê as suas faturas, os seus recibos validados e a sua conta corrente.
   Pode enviar faturas suas, corrigi-las enquanto estão pendentes, pedir a substituição de um recibo e marcar como lido.
   O resto fica sempre como está no servidor: o que outra pessoa gravou entretanto nunca se perde nem dá conflito. */
const ownPayslip=(a,x)=>String(x?.employeeId)===me(a)&&(['Validada','Substituído'].includes(x.status)||String(x.uploadedBy)===me(a));
function ownFinance(a,v){const p=plain(v);return{entries:A.has(a,'account')?rowsOf('employeeId')(a,p.entries):[],invoices:rowsOf('employeeId')(a,p.invoices),payslips:A.has(a,'account')?list(p.payslips).filter(x=>ownPayslip(a,x)):[],...(p.medicalReceipts?{medicalReceipts:Receipts.forDoctor(a,p.medicalReceipts)}:{})}}
const FIXED_DOC=['id','employeeId','uploadedBy','uploadedAt','documentId','fileHash','fileName','replacementOf','replacementRevision'];
function mergeFinance(a,old,next){const o=plain(old),n=plain(next),id=me(a),cl=clinicsOf(a);if(next&&(typeof next!=='object'||Array.isArray(next)))deny('Registos inválidos.');
 const clinicOk=x=>!x.clinicId||cl.has(String(x.clinicId)),isNew=(x,kind)=>typeof x?.id==='string'&&x.id&&String(x.employeeId)===id&&String(x.uploadedBy)===id&&x.status==='Pendente'&&clinicOk(x)&&!!x.documentId&&!x.validatedAt&&!x.reason&&(kind==='invoice'?Number.isSafeInteger(x.valueCents)&&x.valueCents>0:!!x.replacementOf);
 const merge=(key,kind)=>{const prev=list(o[key]),out=new Map(prev.map(x=>[String(x?.id),x])),fresh=[];
  for(const x of list(n[key])){const p=out.get(String(x?.id));if(!p){if(!isNew(x,kind)||x.replacementOf&&!prev.some(y=>y.id===x.replacementOf&&String(y.employeeId)===id))deny('Só pode enviar documentos seus.');if(fresh.some(y=>y.id===x.id))deny('Registos repetidos.');fresh.push(x);continue}
   if(same(p,x))continue;if(String(p.employeeId)!==id)deny('Só pode alterar o que é seu.');
   if(same({...p,readAt:0},{...x,readAt:0})){out.set(String(x.id),{...p,readAt:x.readAt||p.readAt||null});continue}
   if(Number(x.revision||0)<=Number(p.revision||0))continue;/* cópia antiga: vale a do servidor */
   if(kind!=='invoice'||p.status!=='Pendente'||Number(x.revision)!==Number(p.revision||0)+1||!isNew(x,kind)||FIXED_DOC.some(k=>!same(p[k],x[k])))deny('Este documento já não pode ser alterado por si.');out.set(String(x.id),x)}
  return[...fresh,...prev.map(x=>out.get(String(x?.id)))]};
 const known=new Set(list(o.events).map(x=>String(x?.id)));
 const invoices=merge('invoices','invoice'),receipts=()=>{try{return{medicalReceipts:Receipts.merge(a,o.medicalReceipts,n.medicalReceipts,invoices)}}catch(e){deny(e.message)}};
 return{...o,invoices,payslips:merge('payslips','payslip'),...(o.medicalReceipts||list(n.medicalReceipts).length?receipts():{}),events:[...list(o.events),...list(n.events).filter(x=>x?.id&&!known.has(String(x.id))&&String(x.actorId)===id&&['invoice','payslip'].includes(x.kind)).slice(0,20)]}}
const own=(write,...f)=>({read:all,write,boss,see:rowsOf(...(f.length?f:['employeeId']))});
function plan(a,old,next){const id=me(a),o=plain(old)[id],n=plain(next)[id];if(n===undefined||same(o,n))return plain(old);
 if(!o||!Array.isArray(n.tasks)||n.tasks.length!==list(o.tasks).length||!same({...o,tasks:0},{...n,tasks:0}))deny('Só a gestão altera este plano.');
 o.tasks.forEach((t,i)=>{const x=n.tasks[i];if(same(t,x))return;if(t.owner!=='employee'||!same({...t,done:0},{...x,done:0})||x.done&&String(x.done.by)!==id)deny('Só pode marcar as suas tarefas.')});return{...plain(old),[id]:n}}
const seesComplaint=(a,x)=>String(x?.registeredBy)===me(a)||clinicsOf(a).has(String(x?.clinic)),seesEvent=(a,x)=>String(x?.ownerId)===me(a)||!!x?.clinicId&&clinicsOf(a).has(String(x.clinicId));
return{
 /* dia a dia */
 complaints:{read:any('complaints','complaintsManage'),write:any('complaints','complaintsManage'),boss:managerRole,see:(a,v)=>list(v).filter(x=>seesComplaint(a,x)),
  guard:(a,old,next)=>rows(a,old,next,{fresh:x=>clinicsOf(a).has(String(x?.clinic))&&String(x?.registeredBy)===me(a),change:(p,x)=>{if(!seesComplaint(a,p)||!clinicsOf(a).has(String(x.clinic)))return false;const h=list(p.history);if(!same(list(x.history).slice(0,h.length),h)||x.registeredBy!==p.registeredBy)deny('O histórico da reclamação não se altera.');if(!A.has(a,'complaintsManage')&&(x.receivedAt!==p.receivedAt||x.stage!==p.stage&&(x.stage==='Encerrada'||p.stage==='Encerrada')))deny('Corrigir a data, encerrar ou reabrir exige gestão de reclamações.');return true}})},
 callBookings:{read:OPS,write:any('bookings'),boss:managerRole,guard:(a,old,next)=>{const mine=x=>String(x?.by)===me(a);return rows(a,old,next,{fresh:mine,change:(p,x)=>mine(p)&&mine(x),remove:mine})}},
 agendaEvents:{read:any('agenda'),write:any('agenda'),boss:managerRole,see:(a,v)=>list(v).filter(x=>seesEvent(a,x)),guard:(a,old,next)=>rows(a,old,next,{fresh:x=>seesEvent(a,x),change:(p,x)=>seesEvent(a,p)&&seesEvent(a,x)})},
 /* avisos: cada pessoa vê os gerais e os seus, cria novos e marca-os como lidos; os que faltarem no que envia (de outros) ficam como estavam */
 alerts:{read:all,write:all,boss,see:(a,v)=>list(v).filter(x=>x?.to==null||x.to===''||String(x.to)===me(a)),
  guard:(a,old,next)=>{if(!Array.isArray(next))deny('Avisos inválidos.');const o=list(old),ids=new Set(next.map(x=>String(x?.id))),all=[...next,...o.filter(x=>!ids.has(String(x?.id)))];
   return rows(a,old,all,{change:(p,x)=>(p.to==null||p.to===''||String(p.to)===me(a))&&same({...p,read:0},{...x,read:0})})}},
 attentionRead:{read:all,write:all,boss:never,see:partOf,guard:(a,old,next)=>({...plain(old),...partOf(a,next)})},
 planning:{read:OPS,write:OPS},dailyOps:{read:OPS,write:OPS},taskInstances:{read:OPS,write:OPS},
 /* documentos da ficha: cada pessoa recebe e grava só os seus */
 employeeDocuments:{read:any('hrManage','personal'),write:any('hrManage','personal'),boss,see:partOf,guard:(a,old,next)=>({...plain(old),...partOf(a,next)})},
 /* ponto e horários */
 gpsAttempts:{read:all,write:all,boss,see:rowsOf('user'),guard:ownNew('user')},timeCorrectionRequests:{read:all,write:all,boss,see:rowsOf('employeeId','user'),guard:ownNew('employeeId','user')},timeHistory:own(hr,'user','employeeId'),
 monthlyRosters:{read:all,write:hr},overtime:own(hr),
 hourBank:{read:all,write:all,boss,see:(a,v)=>({...plain(v),uses:rowsOf('employeeId')(a,plain(v).uses)}),guard:(a,old,next)=>{const o=plain(old),prev=list(o.uses),ids=new Set(prev.map(x=>String(x?.id))),fresh=list(plain(next).uses).filter(x=>!ids.has(String(x?.id)));if(fresh.some(x=>String(x?.employeeId)!==me(a)||x.status!=='Pendente'||x.decidedBy))deny('Só pode pedir as suas horas; a aprovação é feita pela gestão.');return{...o,uses:[...prev,...fresh]}}},
 /* recursos humanos: cada pessoa vê o que é seu; a gestão vê tudo */
 hrOnboarding:{read:all,write:all,boss,see:partOf,guard:plan},hrOffboarding:{read:all,write:all,boss,see:partOf,guard:plan},
 hrTraining:own(hr),hrEquipment:own(hr),hrExpenses:own(hr),hrPerformance:own(hr),hrPerformanceEvents:own(hr),hrObjectives:own(hr),hrOneOnOnes:own(hr),hrCompetences:own(hr),hrCertifications:own(hr),hrIncidents:own(hr),hrOccupational:own(hr),
 hrCompanyDocuments:{read:all,write:hr},hrCompanyResponses:{...own(all),guard:ownNew('employeeId')},hrDeclarationRequests:{...own(all),guard:ownNew('employeeId')},
 hrOrganization:{read:all,write:hr},hrPerformanceRuleVersions:{read:all,write:hr},hrPeerCycles:{read:all,write:hr},hrPeerCycleEvents:{read:all,write:hr},hrPeerResults:own(hr,'targetId'),
 hrPeerResponses:{...own(all,'reviewerId'),guard:ownNew('reviewerId')},hrPeerPrivateEvents:{...own(all,'reviewerId'),guard:(a,old,next)=>rows(a,old,next,{fresh:x=>String(x?.reviewerId)===me(a)})},
 hrInsurance:{read:hr,write:hr},hrVacationMapPosted:{read:hr,write:hr},hrOnboardingTemplates:{read:hr,write:hr},hrAuthorizedSigners:{read:hr,write:hr},interviewAI:{read:hr,write:hr},payrollExports:{read:hr,write:hr},payrollExportSettings:{read:hr,write:hr},
 /* recibos de operação e contador: só servem ao próprio aparelho */
 hrPortalReceipts:{read:never,write:never},hrPortalRevision:{read:never,write:never},
 /* financeiro */
 financeV2:{read:any('account','invoicesOwn','financeManage'),write:any('account','invoicesOwn','financeManage'),boss:a=>A.has(a,'financeManage'),merge:true,see:ownFinance,guard:mergeFinance},
 currentAccounts:{read:any('account','financeManage','hrManage'),write:a=>hr(a)||fin(a),boss:a=>hr(a)||fin(a),see:partOf},paymentNotifications:{read:any('account','financeManage'),write:fin,boss:a=>A.has(a,'financeManage'),see:rowsOf('employeeId')},
 employeeBillingCompanies:{read:a=>hr(a)||fin(a),write:a=>hr(a)||fin(a)},financialMovements:{read:fin,write:fin},
 bonusRules:{read:all,write:managerRole},
 /* decisões do prémio: cada pessoa vê a sua; quem tem os mapas da equipa (administrativas) recebe também o «cumpriu ou não», que entra na conta do seu prémio */
 bonusDecisions:{read:all,write:managerRole,boss,see:(a,v)=>Object.fromEntries(Object.entries(plain(v)).map(([q,d])=>[q,Object.fromEntries(Object.entries(plain(d)).filter(([k])=>k===me(a)||k.startsWith('__')||A.has(a,'teamMaps')).map(([k,x])=>[k,k===me(a)||k.startsWith('__')?x:{regulation:x?.regulation}]))]))},marketplaceSales:{read:all,write:managerRole},
 /* encomendas do site: só o servidor grava (lib/shop-service.js); cada pessoa recebe as da sua clínica e, do resto, só o que conta para o bónus */
 siteOrders:{read:all,write:never,boss:never,see:(a,v)=>Shop.redact(a,v)},
 technicianSales:{...own(managerRole),boss:managerRole},
 /* marketing: a abertura da clínica propõe temas; quem trabalha o marketing decide */
 marketingProposals:{read:any('marketing','openClinic'),write:any('marketing','openClinic')},marketingPlans:{read:any('marketing'),write:managerRole},marketingImages:{read:any('marketing'),write:any('marketing')},socialStories:{read:any('marketing'),write:any('marketing')},
 /* emails automáticos, fornecedores, catálogos e registos técnicos */
 emailActions:{read:a=>settings(a)||hr(a),write:settings},communicationRuns:{read:a=>settings(a)||hr(a),write:a=>settings(a)||hr(a)},documentExportPlans:{read:settings,write:settings},
 /* terminais de ponto: só a gestão vê e configura; o registo (último sinal, por resolver) só o servidor escreve */
 clockTerminals:{read:managerRole,write:managerRole},clockTerminalLog:{read:managerRole,write:never},
 supplierCompanies:{read:any('stockRead'),write:any('stockManage','settings')},stockDocuments:{read:any('stockManage'),write:any('stockManage')},
 documentCatalogRevision:{read:all,write:a=>settings(a)||hr(a)},documentCatalogHistory:{read:a=>settings(a)||hr(a),write:a=>settings(a)||hr(a)},
 /* acesso devolvido por um dia a quem está de férias: só a gestão dá; a pessoa vê o seu */
 leaveAccess:{read:all,write:a=>managerRole(a)&&A.has(a,'hrManage'),boss:managerRole,see:partOf},
 userActionPermissions:{read:all,write:any('settings','security'),boss:a=>managerRole(a)||A.has(a,'security')||A.has(a,'settings'),see:partOf},
 gsTestReports:{read:settings,write:settings},realClinicMigrationV1:{read:settings,write:settings}
}};
