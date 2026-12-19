/* Ficha do colaborador → «Onboarding» (só CEO e Administração).
   - Admissão: a lista do modelo é criada ao abrir; picam o que está feito, com a data real, uma nota e um documento
     da ficha; podem acrescentar tarefas só desta pessoa. Até as obrigatórias estarem feitas, o «Hoje» avisa.
   - Saída: ao arquivar, pede o último dia e a lista da Rescisão; só arquiva quando estiver tudo feito.
   Grava sempre através de GSHRLifecycle (no servidor, via GSExt). */
(()=>{'use strict';if(window.EmployeeOnboardingV4)return;
const K='grupo_saude_v4_demo_2',L=()=>window.GSHRLifecycle,R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actor=s=>window.AttendanceBookV4?.actor(s)||{id:s.currentUser};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fmt=d=>d?String(d).slice(8,10)+'/'+String(d).slice(5,7)+'/'+String(d).slice(0,4):'—';
const INITIATIVE=['Do colaborador','Da empresa','Fim do contrato','Acordo entre as partes'];
let cur=null,busy=false;
const manager=()=>{const s=R();return !!L()?.manager(actor(s))&&!document.documentElement.classList.contains('gs-viewing-as')};
const person=(s,id)=>L()?.people(s).find(p=>String(p.id)===String(id));
const docs=(s,id)=>{try{return(window.GSEmployeeDocuments?.records(s,id)||[]).filter(d=>d&&d.id).map(d=>({id:String(d.id),name:String(d.name||d.title||d.type||d.kind||'Documento')}))}catch{return[]}};
function persist(fn){if(window.GSExt?.server)return GSExt.send(fn);const s=R(),a=actor(s);fn(s,a);localStorage.setItem(K,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:state-changed'));return Promise.resolve()}
async function act(fn,ok){if(busy)return;busy=true;try{await persist(fn);if(ok)toast(ok)}catch(e){alert(e.message)}finally{busy=false;render()}}
function toast(m){const t=document.getElementById('toast');if(t){t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}}
function dlg(){let d=document.getElementById('empOnbDialog');if(!d){d=document.createElement('dialog');d.id='empOnbDialog';d.className='modal emp-onb';d.setAttribute('aria-labelledby','empOnbTitle');document.body.append(d);bind(d)}return d}
function css(){if(document.getElementById('empOnbCss'))return;const st=document.createElement('style');st.id='empOnbCss';st.textContent=`
#empOnbDialog{width:min(860px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:0;border:0;border-radius:16px}
#empOnbDialog .eo-head{position:sticky;top:0;z-index:2;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:16px 20px;background:var(--surface,#fff);border-bottom:1px solid var(--line,#e5e7eb)}
#empOnbDialog .eo-head h2{margin:0;font-size:18px}#empOnbDialog .eo-body{padding:16px 20px 24px}
#empOnbDialog .eo-sec{margin:0 0 22px}#empOnbDialog .eo-sec>h3{margin:0 0 6px;font-size:16px}
#empOnbDialog .eo-prog{display:flex;align-items:center;gap:10px;margin:6px 0 12px;font-size:14px}#empOnbDialog .eo-prog .bar{flex:1;max-width:240px;height:8px;border-radius:99px;background:var(--line,#e5e7eb);overflow:hidden}#empOnbDialog .eo-prog .bar i{display:block;height:100%;background:var(--success,#15803d)}
#empOnbDialog .eo-task{scroll-margin:90px 0;border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:10px 12px;margin:0 0 8px}
#empOnbDialog .eo-task.done{background:color-mix(in srgb,var(--success,#15803d) 7%,transparent)}#empOnbDialog .eo-task.late{border-color:var(--danger,#b91c1c)}
#empOnbDialog .eo-top{display:flex;gap:10px;align-items:flex-start}#empOnbDialog .eo-top input[type=checkbox]{width:22px;height:22px;margin:2px 0 0;flex:none}
#empOnbDialog .eo-top label{font-weight:600;cursor:pointer;flex:1}#empOnbDialog .eo-meta{display:block;font-weight:400;font-size:13px;color:var(--muted,#6b7280);margin-top:2px}
#empOnbDialog .eo-meta b{color:var(--danger,#b91c1c)}#empOnbDialog .eo-tag{font-size:12px;padding:1px 8px;border-radius:99px;background:var(--line,#e5e7eb);margin-left:6px;font-weight:500}
#empOnbDialog details.eo-more>summary{cursor:pointer;font-size:13px;margin:6px 0 0 32px;color:var(--primary,#1d4ed8);min-height:32px;display:flex;align-items:center}
#empOnbDialog .eo-fields{display:grid;grid-template-columns:150px 1fr 1fr;gap:8px;margin:8px 0 0 32px;align-items:end}
#empOnbDialog .eo-fields label{font-size:13px;display:flex;flex-direction:column;gap:4px}#empOnbDialog .eo-fields .eo-actions{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap}
#empOnbDialog .eo-add{display:grid;grid-template-columns:1fr 160px 150px auto;gap:8px;align-items:end;margin-top:10px}#empOnbDialog .eo-add label{font-size:13px;display:flex;flex-direction:column;gap:4px}
#empOnbDialog button,#empOnbDialog input,#empOnbDialog select{min-height:44px}
@media(max-width:640px){#empOnbDialog .eo-fields,#empOnbDialog .eo-add{grid-template-columns:1fr;margin-left:0}#empOnbDialog details.eo-more>summary{margin-left:0}}`;document.head.append(st)}
function row(kind,t,s,id,t0,editable){const late=!t.done&&t.due<t0,ds=docs(s,id),dt=t.done?.date||today();
 return `<div class="eo-task ${t.done?'done':''} ${late?'late':''}" data-eo-task="${E(t.id)}" data-eo-kind="${kind}"><div class="eo-top"><input type="checkbox" id="eo_${kind}_${E(t.id)}" data-eo-done ${t.done?'checked':''} ${editable?'':'disabled'}><label for="eo_${kind}_${E(t.id)}">${E(t.title)}${t.required===false?'<span class="eo-tag">Opcional</span>':''}${t.extra?'<span class="eo-tag">Extra</span>':''}<span class="eo-meta">${E(L().OWNER[t.owner]||t.owner||'')} · ${t.done?'Feito a '+fmt(t.done.date||String(t.done.at).slice(0,10)):(late?'<b>atrasado</b> · ':'')+'prazo '+fmt(t.due)}${t.note?' · '+E(t.note):''}${t.doc?' · 📎 '+E(t.doc.name):''}</span></label></div>
 ${editable?`<details class="eo-more"><summary>Data, nota e documento</summary><div class="eo-fields"><label>Feito a<input type="date" data-eo-date max="${today()}" value="${E(dt)}"></label><label>Nota<input data-eo-note maxlength="300" value="${E(t.note||'')}" placeholder="Ex.: original no dossier"></label><label>Documento da ficha<select data-eo-doc><option value="">— nenhum —</option>${ds.map(d=>`<option value="${E(d.id)}"${t.doc?.id===d.id?' selected':''}>${E(d.name)}</option>`).join('')}${t.doc&&!ds.some(d=>d.id===t.doc.id)?`<option value="${E(t.doc.id)}" selected>${E(t.doc.name)}</option>`:''}</select></label><div class="eo-actions"><button type="button" class="primary" data-eo-save>Guardar e marcar como feito</button><button type="button" class="secondary" data-eo-upload>Carregar novo documento</button></div></div></details>`:''}</div>`}
function list(kind,plan,s,id,t0,editable){return plan.tasks.map(t=>row(kind,t,s,id,t0,editable)).join('')}
function prog(plan,t0,label){const g=L().requiredProgress(plan,t0),all=plan.tasks.filter(t=>t.done).length;return `<div class="eo-prog" role="status"><span class="bar"><i style="width:${g.total?Math.round(g.done/g.total*100):0}%"></i></span><span><b>${g.done} de ${g.total}</b> ${label}${all!==g.done?'':''}${g.late?` · <b style="color:var(--danger,#b91c1c)">${g.late} em atraso</b>`:''}</span></div>`}
function addForm(kind){return `<form class="eo-add" data-eo-add="${kind}"><label>Tarefa extra só desta pessoa<input name="title" maxlength="200" required></label><label>Responsável<select name="owner">${Object.entries(L().OWNER).map(([k,v])=>`<option value="${k}">${E(v)}</option>`).join('')}</select></label><label>Prazo<input type="date" name="due" value="${today()}" required></label><button type="submit" class="secondary">+ Acrescentar</button></form>`}
function render(){if(!cur)return;const d=dlg(),s=R(),id=cur.id,p=person(s,id),t0=today();if(!p){d.close();return}
 const on=s.hrOnboarding?.[id],off=s.hrOffboarding?.[id],editable=manager();
 const exit=off?(off.closedAt?`<p class="notice">Saída concluída a ${fmt(String(off.closedAt).slice(0,10))} (último dia ${fmt(off.lastDay)}).</p>`:`${cur.mode==='exit'?'<p class="notice" role="status">Para arquivar a ficha, conclua a lista de saída. Quando estiver tudo feito, carregue em «Concluir saída e arquivar».</p>':''}<p>Último dia: <b>${fmt(off.lastDay)}</b> · ${E(off.initiative||'')}</p>${(()=>{const n=off.tasks.length,dn=off.tasks.filter(t=>t.done).length;return `<div class="eo-prog" role="status"><span class="bar"><i style="width:${n?Math.round(dn/n*100):0}%"></i></span><span><b>${dn} de ${n}</b> tarefas da saída feitas</span></div>`})()}${list('offboarding',off,s,id,t0,editable)}${editable?addForm('offboarding'):''}${editable?`<div class="actions" style="margin-top:12px"><button type="button" class="primary danger" data-eo-finish ${off.tasks.some(t=>!t.done)?'disabled aria-disabled="true"':''}>Concluir saída e arquivar</button>${off.tasks.some(t=>!t.done)?`<span class="meta">Faltam ${off.tasks.filter(t=>!t.done).length} tarefas.</span>`:''}</div>`:''}`)
  :(cur.mode==='exit'&&editable?`<p class="notice" role="status">Antes de arquivar, registe a saída: indique o último dia. A lista da Rescisão aparece a seguir para picar.</p><form class="eo-add" data-eo-exit style="grid-template-columns:170px 1fr auto"><label>Último dia<input type="date" name="lastDay" required value="${t0}"></label><label>Iniciativa<select name="initiative">${INITIATIVE.map(x=>`<option>${x}</option>`).join('')}</select></label><button type="submit" class="primary">Iniciar saída</button></form>`:'<p class="meta">Sem saída registada. Ao carregar em «Arquivar» na ficha, é pedida a lista de saída.</p>');
 d.innerHTML=`<div class="eo-head"><h2 id="empOnbTitle">Onboarding — ${E(p.name||id)}</h2><button type="button" class="secondary" data-eo-close>Fechar</button></div><div class="eo-body">
 <section class="eo-sec" aria-labelledby="eoAdm"><h3 id="eoAdm">Admissão <span class="meta" style="font-weight:400;font-size:13px">· obrigatório</span></h3>${on?prog(on,t0,'tarefas obrigatórias feitas')+`<p class="meta">Pique o que já está feito. Em «Data, nota e documento» pode pôr a data real, uma nota e ligar um documento da ficha.</p>${list('onboarding',on,s,id,t0,editable)}${editable?addForm('onboarding'):''}`:'<p class="meta">A preparar a lista…</p>'}</section>
 <section class="eo-sec" aria-labelledby="eoExit"><h3 id="eoExit">Saída (Rescisão)</h3>${exit}</section></div>`;
 if(!d.open)d.showModal()}
function values(box){return{date:box.querySelector('[data-eo-date]')?.value||today(),note:box.querySelector('[data-eo-note]')?.value||'',docId:box.querySelector('[data-eo-doc]')?.value||'',docName:box.querySelector('[data-eo-doc]')?.selectedOptions?.[0]?.textContent||''}}
function current(box){const s=R(),kind=box.dataset.eoKind,plan=(kind==='offboarding'?s.hrOffboarding:s.hrOnboarding)?.[cur.id];return plan?.tasks.find(t=>t.id===box.dataset.eoTask)}
function bind(d){d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.matches('[data-eo-close]'))return close();const box=b.closest('[data-eo-task]');
  if(b.matches('[data-eo-save]')&&box){const v=values(box);act((s,a)=>L().recordTask(s,a,box.dataset.eoKind,cur.id,box.dataset.eoTask,{done:true,...v}),'Tarefa guardada')}
  else if(b.matches('[data-eo-upload]')){const id=cur.id;close();window.EmployeeDocumentsV4?.setReturn?.(id,()=>open(id));window.EmployeeDocumentsV4?.open(String(id),true)}
  else if(b.matches('[data-eo-finish]'))window.HRMasterV4?.finishExit?.(cur.id)});
 d.addEventListener('change',e=>{const i=e.target;if(!i.matches('[data-eo-done]'))return;const box=i.closest('[data-eo-task]'),t=current(box),v=values(box);if(!i.checked&&t?.done)v.date=t.done.date;act((s,a)=>L().recordTask(s,a,box.dataset.eoKind,cur.id,box.dataset.eoTask,{done:i.checked,...v}),i.checked?'Marcado como feito':'Marcado como por fazer')});
 d.addEventListener('submit',e=>{const f=e.target;e.preventDefault();const b=Object.fromEntries(new FormData(f));if(f.matches('[data-eo-add]'))act((s,a)=>L().addTask(s,a,f.dataset.eoAdd,cur.id,b.title,b.owner,b.due),'Tarefa acrescentada');else if(f.matches('[data-eo-exit]'))act((s,a)=>L().startOffboarding(s,a,cur.id,{lastDay:b.lastDay,initiative:b.initiative}),'Saída iniciada: pique as tarefas da lista')});
 d.addEventListener('close',()=>{if(!d.open)cur=null})}
function close(){const d=document.getElementById('empOnbDialog');if(d?.open)d.close();cur=null}
async function open(id,mode='onboarding'){if(!L())return;if(!manager())return alert('Área exclusiva de CEO/Administração.');css();cur={id:String(id),mode};const s=R();
 if(!s.hrOnboarding?.[id]&&person(s,id)){render();try{await persist((st,a)=>L().startOnboarding(st,a,String(id)))}catch(e){alert(e.message)}}render()}
/* estado da ficha para o cabeçalho e para «Arquivar» */
function status(id){const s=R(),on=s.hrOnboarding?.[id],off=s.hrOffboarding?.[id],t0=today();return{onboarding:on?L().requiredProgress(on,t0):null,exit:off?{closed:!!off.closedAt,done:off.tasks.filter(t=>t.done).length,total:off.tasks.length,lastDay:off.lastDay}:null}}
window.EmployeeOnboardingV4={open,close,status,render,persist};
})();
