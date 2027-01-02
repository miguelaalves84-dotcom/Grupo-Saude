/* Modelos de onboarding (Admissão) e offboarding (Rescisão) — regras. Só CEO e Administração editam.
   Cada tarefa: título, descrição, obrigatória, categoria, responsável, dia relativo à admissão (negativo = antes do 1.º dia;
   na rescisão, relativo ao último dia) e «só para» certas funções/profissões. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSOnboardingModels=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase();
function fail(m){throw Error(m)}
const CATEGORIES=['RH','Conformidade','Gestor','TI','Geral'];
const OWNERS={rh:'RH',employee:'Colaborador',manager:'Chefia',admin:'Administração',clinic:'Clínica'};
const T=(title,owner,days,category='RH',description='',roles=[],required=true)=>({title,description,required,category,owner,days,roles});
const DEFAULTS=[{id:'mdl-admissao',kind:'onboarding',name:'Admissão',description:'Memo de contratação do Grupo Saúde: tarefas de quem entra, com prazos contados a partir da data de admissão (negativos = antes do 1.º dia).',active:true,tasks:[
 T('Documento de identificação (cartão de cidadão ou passaporte)','rh',-5),T('Comprovativo de IBAN','rh',-5),T('Comprovativo de morada','rh',-5),T('Estado civil e agregado familiar','rh',-5),
 T('Admissão na Segurança Social','rh',-1,'Conformidade','Recursos Humanos.'),T('Contrato de trabalho','rh',-3,'RH','Preparado pela advogada.'),T('Documento dos duodécimos assinado pelo colaborador','rh',0),
 T('Marcar consulta de medicina no trabalho','rh',0,'Conformidade'),T('Fazer plano de formação','rh',7,'Gestor'),T('Anexar documentação e contrato assinado na plataforma','rh',0),T('Configurar horário para iniciar a picagem','rh',-1),
 T('Enviar email com apresentação da plataforma e dados de acesso','rh',0,'TI','A palavra-passe vai por SMS, não por email.'),T('Leitura do regulamento interno','employee',7,'Geral','Obrigatória para todos os colaboradores.'),
 T('Cédula profissional carregada','employee',15,'Conformidade','Só fisioterapeutas.',['Fisioterapeuta']),T('Avaliação do período experimental','manager',90,'Gestor')]},
 {id:'mdl-rescisao',kind:'offboarding',name:'Rescisão',description:'Memo de rescisão — procedimentos (dias contados a partir do último dia).',active:true,tasks:[T('Documentação de cessação','rh',0,'Geral','Receção e formalização da comunicação de cessação do contrato')]}];
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const clone=x=>JSON.parse(JSON.stringify(x));
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
const manager=s=>{const me=person(s,s.currentUser);return String(s.currentUser)==='u1'||me.active!==false&&['CEO','ADMINISTRACAO'].includes(N(me.role||me.kind))};
function guard(s){if(!manager(s))fail('Modelos de onboarding: reservado ao CEO e à Administração.')}
function models(s){if(!Array.isArray(s.hrOnboardingModels)||!s.hrOnboardingModels.length)return clone(DEFAULTS).map(m=>({...m,tasks:m.tasks.map((t,i)=>({id:m.id+'-t'+(i+1),...t}))}));return s.hrOnboardingModels}
function ensure(s){if(!Array.isArray(s.hrOnboardingModels)||!s.hrOnboardingModels.length)s.hrOnboardingModels=models(s);return s.hrOnboardingModels}
function cleanTask(b){const title=String(b.title||'').trim();if(title.length<3||title.length>200)fail('Título da tarefa: entre 3 e 200 caracteres.');const days=Number(b.days);if(!Number.isInteger(days)||days<-90||days>365)fail('Dia: número inteiro entre -90 e 365.');if(!CATEGORIES.includes(b.category))fail('Categoria inválida.');if(!OWNERS[b.owner])fail('Responsável inválido.');
 const roles=(Array.isArray(b.roles)?b.roles:String(b.roles||'').split(',')).map(x=>String(x).trim()).filter(Boolean).slice(0,10);return{title,description:String(b.description||'').trim().slice(0,500),required:b.required!==false&&b.required!=='false',category:b.category,owner:b.owner,days,roles}}
function saveModel(s,{id,kind,name,description,active}){guard(s);const list=ensure(s),n=String(name||'').trim();if(n.length<2)fail('Dê um nome ao modelo.');if(!['onboarding','offboarding'].includes(kind))fail('Tipo inválido.');let m=id?list.find(x=>x.id===id):null;if(id&&!m)fail('Modelo não encontrado.');
 if(!m){m={id:uid('mdl'),tasks:[]};list.push(m)}Object.assign(m,{kind,name:n.slice(0,80),description:String(description||'').slice(0,500),active:active!==false});if(m.active)for(const x of list)if(x!==m&&x.kind===m.kind)x.active=false;return m}
function addTask(s,modelId,b){guard(s);const m=ensure(s).find(x=>x.id===modelId);if(!m)fail('Modelo não encontrado.');const t={id:uid('tsk'),...cleanTask(b)};m.tasks.push(t);return t}
function updateTask(s,modelId,taskId,b){guard(s);const m=ensure(s).find(x=>x.id===modelId),t=m?.tasks.find(x=>x.id===taskId);if(!t)fail('Tarefa não encontrada.');Object.assign(t,cleanTask({...t,...b}));return t}
function removeTask(s,modelId,taskId){guard(s);const m=ensure(s).find(x=>x.id===modelId);if(!m)fail('Modelo não encontrado.');const i=m.tasks.findIndex(x=>x.id===taskId);if(i<0)fail('Tarefa não encontrada.');m.tasks.splice(i,1)}
function moveTask(s,modelId,taskId,dir){guard(s);const m=ensure(s).find(x=>x.id===modelId),i=m?.tasks.findIndex(x=>x.id===taskId);if(i===undefined||i<0)fail('Tarefa não encontrada.');const j=i+(dir<0?-1:1);if(j<0||j>=m.tasks.length)return;[m.tasks[i],m.tasks[j]]=[m.tasks[j],m.tasks[i]]}
/* tarefas do modelo ativo que se aplicam a esta pessoa */
function applies(t,p){if(!t.roles?.length)return true;const hay=N([p.role,p.kind,p.profession,p.hr?.profession].filter(Boolean).join(' '));return t.roles.some(r=>{const k=N(r).replace(/S$/,'');return k&&hay.includes(k.slice(0,Math.max(5,k.length-2)))})}
function tasksFor(s,p,kind='onboarding'){const m=models(s).find(x=>x.kind===kind&&x.active);if(!m)return null;return m.tasks.filter(t=>applies(t,p)).map(t=>({title:t.title,owner:t.owner,days:t.days,required:t.required,category:t.category,description:t.description,modelId:m.id}))}
return{CATEGORIES,OWNERS,DEFAULTS,models,ensure,saveModel,addTask,updateTask,removeTask,moveTask,tasksFor,applies,guard,manager}});
