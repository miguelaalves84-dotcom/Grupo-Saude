/* Utentes a compensar — tabela na Operação diária, logo a seguir a «Utentes que faltaram no turno anterior».
   As administrativas registam o utente que faltou e quer compensar; a tabela aplica as regras de GSMakeups.
   Cada clínica vê só os seus utentes (CEO e Administração veem a clínica escolhida no topo). */
(()=>{'use strict';if(window.PatientMakeupsV4)return;
const K='grupo_saude_v4_demo_2',C=()=>window.GSMakeups,$=id=>document.getElementById(id);
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const W=s=>{localStorage.setItem(K,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:state-changed'))};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Lisbon'}).format(new Date());
const fmt=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'—';
const toast=m=>{document.querySelectorAll('.rhm-toast').forEach(x=>x.remove());const t=document.createElement('div');t.className='rhm-toast';t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),4500)};
let showForm=false,msg='';
function ctx(s){const clinicId=String(s.opClinic||'');const can=!!clinicId&&!!window.AccessScopeV4?.canClinic?.(clinicId,'operation',s);const actor=window.AccessScopeV4?.actor?.(s);return{clinicId,can,date:s.opDate||today(),actor,readOnly:!!actor?.readOnly}}
function rowHtml(r,c){const t=today(),badge=r.limit?(r.daysLeft<0?'<span class="pill red">Prazo terminado</span>':`<span class="pill ${r.daysLeft<=3?'orange':''}">Apaga a ${fmt(r.limit)} (${r.daysLeft} d)</span>`):'';
 const edit=c.can&&!c.readOnly;
 return`<tr data-pm-row="${E(r.id)}"><th scope="row"><b>${E(r.name)}</b><small>${r.process?'Proc. '+E(r.process):'Sem n.º de processo'}</small></th>
 <td data-l="Faltas"><b>${r.absences.length}</b><small>${r.absences.map(fmt).join(', ')}${r.extra?` · <span class="tc-warn">${r.extra} sem direito (máx. 3)</span>`:''}</small></td>
 <td data-l="Compensações"><b>${r.makeups.length}</b><small>${r.makeups.map(m=>`${fmt(m)}${edit?` <button type="button" class="link" data-pm-unmake="${E(m)}" aria-label="Retirar compensação de ${fmt(m)}">✕</button>`:''}${m>t?' (marcada)':''}`).join(', ')||'—'}</small></td>
<td data-l="Por compensar"><span class="pill ${r.pending?'orange':'green'}">${r.pending}</span></td>
 <td data-l="Fim do tratamento">${edit?`<label class="pm-check"><input type="checkbox" data-pm-end ${r.endDate?'checked':''}> Terminou</label>${r.endDate?`<input type="date" data-pm-enddate value="${E(r.endDate)}" aria-label="Data do fim do tratamento">`:''}`:(r.endDate?'Terminou a '+fmt(r.endDate):'Em tratamento')} <div>${badge}</div></td>
 </tr><tr class="pm-sub" data-pm-row="${E(r.id)}"><td colspan="5"><div class="pm-sub-in">${edit?`<label class="pm-notes">Notas<textarea data-pm-notes rows="1" maxlength="500">${E(r.notes)}</textarea></label><div class="pm-acts"><input type="date" data-pm-date value="${E(c.date)}" aria-label="Data da falta ou compensação de ${E(r.name)}"><button type="button" class="secondary" data-pm-absence>+ Falta</button><button type="button" class="primary" data-pm-makeup ${r.pending?'':'disabled'}>+ Compensação</button><button type="button" class="link danger" data-pm-remove>Apagar</button></div>`:(r.notes?`<span class="meta">Notas: ${E(r.notes)}</span>`:'')}</div></td></tr>`}
function html(){const s=R(),c=ctx(s);if(!c.clinicId||!window.GSMakeups)return'';const rows=C().rows(s,c.clinicId,today());if(!c.can&&!rows.length)return'';
 const edit=c.can&&!c.readOnly;
 return`<section class="card pm-card" data-pm aria-labelledby="pmTitle"><div class="pm-head"><h2 id="pmTitle" style="font-size:14px">Sessões de fisioterapia a repor <span class="pill">${rows.length}</span></h2>${edit?`<button type="button" class="${showForm?'secondary':'primary'}" data-pm-toggle>${showForm?'Fechar':'+ Acrescentar utente'}</button>`:''}</div>
 <p class="meta">Só as 3 primeiras faltas contam · no dia a seguir à falta só 1 compensação · depois do fim do tratamento, até 15 dias corridos. A linha sai sozinha quando tudo está compensado ou o prazo acaba.</p>
 ${edit&&showForm?`<form class="vb-form pm-form" data-pm-form><label>Nome do utente<input name="name" required maxlength="120" autocomplete="off"></label><label>N.º de processo<input name="process" maxlength="40" autocomplete="off"></label><label>Data da falta<input type="date" name="date" required value="${E(c.date)}"></label><label class="pm-wide">Notas<textarea name="notes" rows="2" maxlength="500"></textarea></label><button type="submit" class="primary">Guardar</button></form>`:''}
 ${msg?`<p role="alert" class="tc-warn">${E(msg)}</p>`:''}
 ${rows.length?`<div class="tm-scroll" tabindex="0" role="region" aria-label="Tabela (deslize para ver mais)"><table class="tm-table pm-table"><thead><tr><th scope="col">Utente</th><th scope="col">Faltas</th><th scope="col">Compensações</th><th scope="col">Por compensar</th><th scope="col">Fim do tratamento</th></tr></thead><tbody>${rows.map(r=>rowHtml(r,c)).join('')}</tbody></table></div>`:'<p class="meta">Nenhum utente com sessões a repor nesta clínica.</p>'}</section>`}
/* Limpa as linhas que já não são precisas (só quem pode editar grava). */
function sweep(){const s=R(),c=ctx(s);if(!c.can||c.readOnly||!window.GSMakeups||!(s.patientMakeups||[]).length)return;const gone=C().purge(s,today());if(gone.length)W(s)}
function mount(force){const root=$('operationContent');if(!root)return;const next=html(),old=root.querySelector('[data-pm]');if(!next){old?.remove();return}
 if(old){if(!force&&old.dataset.sig===String(next.length)&&!old.contains(document.activeElement))return;if(old.contains(document.activeElement)&&!force)return}
 const tpl=document.createElement('template');tpl.innerHTML=next;const el=tpl.content.firstElementChild;el.dataset.sig=String(next.length);
 /* Fica junto de «Utentes que faltaram no turno anterior»: dentro desse quadro quando existe; senão, antes de «Guardar»; senão, antes do histórico. */
 const anchor=root.querySelector('form[data-workflow="absence"]'),box=anchor?(anchor.closest('section.card,.card')||anchor.parentElement):null;
 el.classList.toggle('pm-nested',!!box);
 if(old){if(box&&old.parentElement!==box||!box&&old.classList.contains('pm-nested'))old.remove();else{old.replaceWith(el);return}}
 if(box){box.appendChild(el);return}
 const save=root.querySelector('#opSaveAllCard');if(save){save.before(el);return}
 const hist=root.querySelector('[data-history-search]')?.closest('details');const top=hist&&[...root.children].find(c=>c.contains(hist));if(top)top.before(el);else root.appendChild(el)}
function act(fn,ok){const s=R();try{msg='';const r=fn(s);W(s);if(ok)toast(typeof ok==='function'?ok(r):ok)}catch(e){msg=e.message||String(e)}mount(true)}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-pm-toggle],[data-pm-absence],[data-pm-makeup],[data-pm-remove],[data-pm-unmake]');if(!b||!b.closest('[data-pm]'))return;e.preventDefault();
 if('pmToggle' in b.dataset){showForm=!showForm;msg='';return mount(true)}
 const row=b.closest('[data-pm-row]'),id=row?.dataset.pmRow,date=row?.querySelector('[data-pm-date]')?.value,main=document.querySelector(`tr[data-pm-row="${CSS.escape(id||'')}"]:not(.pm-sub)`);
 if('pmAbsence' in b.dataset)return act(s=>C().addAbsence(s,id,date),i=>i.extra?'Falta registada. Já passou o máximo de 3: esta não dá direito a compensação.':'Falta registada.');
 if('pmMakeup' in b.dataset)return act(s=>{C().addMakeup(s,id,date);const gone=C().purge(s,today());return gone},g=>g.length?'Compensação registada. Tudo compensado: o utente saiu da lista.':'Compensação registada.');
 if(b.dataset.pmUnmake)return act(s=>C().removeMakeup(s,id,b.dataset.pmUnmake),'Compensação retirada.');
 if('pmRemove' in b.dataset){const name=main?.querySelector('th b')?.textContent||'';if(!confirm(`Apagar ${name} da lista de compensações?`))return;return act(s=>C().remove(s,id),'Utente apagado da lista.')}});
document.addEventListener('change',e=>{const t=e.target,row=t.closest?.('[data-pm] [data-pm-row]');if(!row||t.matches('[data-pm-date]'))return;const id=row.dataset.pmRow;
 if(t.matches('[data-pm-end]'))return act(s=>C().finish(s,id,t.checked?today():null),t.checked?'Fim do tratamento registado: tem 15 dias corridos para compensar.':'Fim do tratamento retirado.');
 if(t.matches('[data-pm-enddate]')&&t.value)return act(s=>C().finish(s,id,t.value),'Data do fim do tratamento atualizada.');
 if(t.matches('[data-pm-notes]'))return act(s=>C().setNotes(s,id,t.value),'Notas guardadas.')});
document.addEventListener('submit',e=>{const f=e.target;if(!f.matches?.('form[data-pm-form]'))return;e.preventDefault();const d=Object.fromEntries(new FormData(f));const s0=R(),c=ctx(s0);
 act(s=>{if(!c.can)throw Error('Sem acesso à operação desta clínica.');const ex=d.process&&(s.patientMakeups||[]).find(x=>String(x.clinicId)===c.clinicId&&x.process===String(d.process).trim());if(ex)throw Error(`O processo ${ex.process} já está na lista (${ex.name}). Use «+ Falta» nessa linha.`);return C().create(s,{...d,clinicId:c.clinicId},s.currentUser)},()=>{showForm=false;return'Utente acrescentado à lista.'})});
let pending=false;const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;mount(false)})};
function boot(){sweep();mount(true);const root=$('operationContent');if(root)new MutationObserver(m=>{if(m.some(x=>[...x.addedNodes,...x.removedNodes].some(n=>n.nodeType===1&&!n.closest?.('[data-pm]')&&!(n.matches?.('[data-pm]')))))schedule()}).observe(root,{childList:true,subtree:true});
 for(const ev of ['gs:state-changed','gs:view-changed','gs:user-changed'])document.addEventListener(ev,()=>{if(document.getElementById('operation')?.classList.contains('active')||ev!=='gs:state-changed')schedule()})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else setTimeout(boot,300);
const css=document.createElement('style');css.textContent='.pm-card{margin-top:14px}.pm-card.pm-nested{border:0;box-shadow:none;padding:14px 0 0;margin-top:14px;border-top:1px solid var(--line);border-radius:0;background:transparent}.pm-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.pm-head h2{margin:0}.pm-table{min-width:600px}.pm-table tr:not(.pm-sub) th,.pm-table tr:not(.pm-sub) td{border-bottom:0}.pm-sub td{padding-top:0}.pm-sub-in{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:end}.pm-notes{flex:1 1 220px;display:grid;gap:2px;font-size:.85rem;color:var(--muted)}.pm-notes textarea{min-height:40px}.pm-table th small,.pm-table td small{display:block;color:var(--muted);font-weight:400}.pm-table textarea{width:100%;min-width:160px}.pm-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.pm-acts input[type=date]{max-width:150px}.pm-check{display:flex;gap:6px;align-items:center;font-weight:500}@media (max-width:640px){.pm-table{min-width:0}.pm-table thead{display:none}.pm-table,.pm-table tbody,.pm-table tr,.pm-table th,.pm-table td{display:block;width:auto}.pm-table tr:not(.pm-sub){display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;padding:10px 8px 4px;border-top:1px solid var(--line)}.pm-table tr:not(.pm-sub) th{grid-column:1/-1}.pm-table td[data-l]::before{content:attr(data-l);display:block;font-size:.75rem;color:var(--muted)}.pm-table td[data-l="Fim do tratamento"]{grid-column:1/-1}.pm-sub td{padding:0 8px 10px}}.pm-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;align-items:end;margin:10px 0}.pm-form .pm-wide{grid-column:1/-1}';document.head.appendChild(css);
window.PatientMakeupsV4={mount,html,sweep};
})();
