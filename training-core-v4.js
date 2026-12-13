/* Formação — plano anual, catálogo e atribuição, e formação submetida pelo colaborador. Regras (sem ecrã).
   Gestão (plano, catálogo, atribuir, validar): só CEO e Administração. O colaborador só pode SUBMETER uma formação que fez
   (com certificado) — não vê o plano, o catálogo nem as horas (decisão: a formação só é vista pelo CEO/Administração).
   Horas concluídas e submissões validadas contam para as 40 h anuais. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSTraining=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
const ISO=/^\d{4}-\d{2}-\d{2}$/;
function fail(m){throw Error(m)}
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
const manager=s=>{const me=person(s,s.currentUser);return String(s.currentUser)==='u1'||me.active!==false&&['CEO','ADMINISTRACAO'].includes(N(me.role||me.kind))};
function guard(s){if(!manager(s))fail('Formação: gestão reservada ao CEO e à Administração.')}
const hoursOk=h=>{const n=Number(h);if(!Number.isFinite(n)||n<=0||n>400||Math.round(n*2)!==n*2)fail('Horas: entre 0,5 e 400 (meias horas).');return n};
/* catálogo */
function saveCourse(s,{id,name,hours,provider,area,mandatory}){guard(s);const n=String(name||'').trim();if(n.length<3)fail('Dê um nome à formação.');s.trainingCatalog||=[];let c=id?s.trainingCatalog.find(x=>x.id===id):null;if(id&&!c)fail('Formação não encontrada.');if(!c){c={id:uid('form')};s.trainingCatalog.push(c)}
 Object.assign(c,{name:n.slice(0,160),hours:hoursOk(hours),provider:String(provider||'').slice(0,120),area:String(area||'').slice(0,80),mandatory:mandatory===true});return c}
/* atribuir a pessoas */
function assign(s,{courseId,employeeIds=[],month,year}){guard(s);const c=(s.trainingCatalog||[]).find(x=>x.id===courseId);if(!c)fail('Escolha a formação do catálogo.');const ids=[...new Set(employeeIds.map(String))].filter(id=>person(s,id).name);if(!ids.length)fail('Escolha pelo menos uma pessoa.');const y=Number(year)||new Date().getFullYear();
 s.trainingAssignments||=[];const out=[];for(const id of ids){if(s.trainingAssignments.some(a=>a.courseId===c.id&&a.employeeId===id&&a.year===y&&a.status!=='Cancelada'))continue;const a={id:uid('atr'),courseId:c.id,title:c.name,hours:c.hours,employeeId:id,year:y,month:Number(month)||null,status:'Atribuída',assignedAt:new Date().toISOString(),by:String(s.currentUser)};s.trainingAssignments.push(a);out.push(a)}return out}
function complete(s,id,{date}={}){guard(s);const a=(s.trainingAssignments||[]).find(x=>x.id===id);if(!a)fail('Atribuição não encontrada.');a.status='Concluída';a.completedAt=ISO.test(date||'')?date:new Date().toISOString().slice(0,10);return a}
/* plano anual: rascunho (só gestão) → comunicado; o ano seguinte parte do anterior */
function plan(s,year){return(s.trainingPlans||{})[String(year)]||null}
function createPlan(s,year){guard(s);const y=String(year);s.trainingPlans||={};if(s.trainingPlans[y])fail('Já existe plano para '+y+'.');const prev=s.trainingPlans[String(Number(y)-1)];s.trainingPlans[y]={year:y,status:'Rascunho',actions:prev?prev.actions.map(a=>({...a,id:uid('acao'),month:a.month})):[],createdAt:new Date().toISOString(),by:String(s.currentUser),fromPrevious:!!prev};return s.trainingPlans[y]}
function addAction(s,year,{courseId,title,audience,month,hours}){guard(s);const p=plan(s,year);if(!p)fail('Crie primeiro o plano de '+year+'.');const c=(s.trainingCatalog||[]).find(x=>x.id===courseId),t=String(c?.name||title||'').trim();if(t.length<3)fail('Escolha a formação ou escreva o nome.');const m=Number(month);if(!Number.isInteger(m)||m<1||m>12)fail('Mês inválido.');
 const a={id:uid('acao'),courseId:c?.id||'',title:t.slice(0,160),audience:String(audience||'Todos').slice(0,160),month:m,hours:hoursOk(hours??c?.hours)};p.actions.push(a);p.actions.sort((x,y)=>x.month-y.month);return a}
function removeAction(s,year,id){guard(s);const p=plan(s,year);if(!p)fail('Plano não encontrado.');p.actions=p.actions.filter(a=>a.id!==id)}
function communicate(s,year){guard(s);const p=plan(s,year);if(!p)fail('Plano não encontrado.');if(!p.actions.length)fail('O plano está vazio.');p.status='Comunicado';p.communicatedAt=new Date().toISOString();p.communicatedBy=String(s.currentUser);return p}
/* o colaborador submete uma formação feita (com certificado) — não vê mais nada */
function submit(s,{title,hours,date,provider,file}){const me=person(s,s.currentUser);if(!me.name||me.active===false)fail('Sessão inválida.');const t=String(title||'').trim();if(t.length<3)fail('Indique o nome da formação.');if(!ISO.test(date||'')||date>new Date().toISOString().slice(0,10))fail('Indique a data em que fez a formação.');
 if(!file?.name||!/^data:(application\/pdf|image\/(png|jpeg));base64,/.test(file.dataUrl||''))fail('Anexe o certificado (PDF, PNG ou JPEG).');if(Number(file.size)>3*1024*1024)fail('Certificado acima de 3 MB.');
 const x={id:uid('subm'),employeeId:me.id,title:t.slice(0,160),hours:hoursOk(hours),date,provider:String(provider||'').slice(0,120),certificate:{name:String(file.name).slice(0,160),size:Number(file.size)||0,dataUrl:file.dataUrl},status:'Pendente',submittedAt:new Date().toISOString()};(s.trainingSubmissions||=[]).push(x);return{id:x.id,status:x.status}}
function decide(s,id,{status,hours,reason}){guard(s);const x=(s.trainingSubmissions||[]).find(r=>r.id===id);if(!x)fail('Submissão não encontrada.');if(String(x.employeeId)===String(s.currentUser)&&String(s.currentUser)!=='u1'&&N(person(s,s.currentUser).role)!=='CEO')fail('Não pode decidir o seu próprio pedido: fica para o CEO ou para outra pessoa da Administração.');if(x.status!=='Pendente')fail('Já decidida.');if(!['Validada','Recusada'].includes(status))fail('Decisão inválida.');if(status==='Recusada'&&String(reason||'').trim().length<3)fail('Indique o motivo da recusa.');
 Object.assign(x,{status,validHours:status==='Validada'?hoursOk(hours??x.hours):0,reason:String(reason||'').slice(0,500),decidedAt:new Date().toISOString(),decidedBy:String(s.currentUser)});return x}
/* horas que contam para as 40 h */
function extraHours(s,employeeId,year){const id=String(employeeId),y=Number(year);return(s.trainingAssignments||[]).filter(a=>a.employeeId===id&&a.status==='Concluída'&&Number(String(a.completedAt||'').slice(0,4)||a.year)===y).reduce((n,a)=>n+Number(a.hours||0),0)+(s.trainingSubmissions||[]).filter(x=>x.employeeId===id&&x.status==='Validada'&&Number(String(x.date).slice(0,4))===y).reduce((n,x)=>n+Number(x.validHours||0),0)}
return{saveCourse,assign,complete,plan,createPlan,addAction,removeAction,communicate,submit,decide,extraHours,guard,manager}});
