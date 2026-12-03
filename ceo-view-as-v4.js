/* «Ver como» do CEO — por função e por pessoa, também com login real. Sempre só de leitura:
   - ao entrar, guarda uma cópia da área do CEO; enquanto vê, nada é enviado nem recebido do servidor;
   - ao voltar (ou se a página recarregar), a cópia é reposta: o que se mexeu durante a visualização é descartado.
   Só aparece a quem entrou como CEO. */
(()=>{'use strict';if(window.CEOViewAsV4)return;
const K='grupo_saude_v4_demo_2',SNAP='gs-viewas-snapshot',LABEL='gs-viewas-label';
const ss=(()=>{try{return sessionStorage}catch{return null}})();
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().trim();
const LABELS={'CEO':'CEO','ADMINISTRAÇÃO':'Administração','ADMINISTRATIVA':'Administrativa','MEDICO/A':'Médico/a','TECNICO/A':'Técnico/a','BASICO':'Básico','CALL CENTER':'Call Center','SÓCIO':'Sócio'};
const viewing=()=>!!ss?.getItem(SNAP);
function people(s){const seen=new Set(),out=[];for(const p of [...(s.users||[]),...Object.entries(s.employees||{}).map(([id,e])=>({...e,id:e.id||id}))]){const id=String(p.id||'');if(!id||seen.has(id)||p.active===false||p.virtualView)continue;seen.add(id);out.push({id,name:p.name||p.fullName||id,role:p.role||p.kind||'BASICO'})}return out}
function realId(s){return s.authMode==='real'?String(s.ceoRealUser||s.authenticatedSubject||''):'u1'}
function isCEO(s){const id=realId(s);if(s.authMode!=='real'&&id==='u1')return true;const me=people(s).find(p=>p.id===id);return norm(me?.role)==='CEO'}
function apply(){try{window.RoleAccessAdminV4?.apply?.()}catch{}document.dispatchEvent(new CustomEvent('gs:user-changed'));window.App?.renderAll?.();const cur=document.querySelector('section.view.active')?.id;if(!window.App?.showView?.(cur||'today')){const first=[...document.querySelectorAll('#nav [data-view]')].find(b=>window.RoleAccessAdminV4?.guard?.(b.dataset.view));if(first)window.App?.showView?.(first.dataset.view)}render()}
function enter(kind,value){const raw=localStorage.getItem(K)||'{}',s=JSON.parse(raw);if(!isCEO(s)&&!viewing())return alert('Só o CEO pode ver como outras funções.');
 if(!viewing())ss?.setItem(SNAP,raw);else{const base=JSON.parse(ss.getItem(SNAP));Object.assign(s,base)}
 let target,label;
 if(kind==='role'){const role=String(value);target='__view_'+norm(role).replace(/[^A-Z]/g,'');label=(LABELS[role]||role)+' (função)';
  s.users=(s.users||[]).filter(u=>!u.virtualView);s.users.push({id:target,name:label,role,kind:role,clinics:(s.clinics||[]).filter(c=>c.active!==false).map(c=>String(c.id)),clinicIds:(s.clinics||[]).filter(c=>c.active!==false).map(c=>String(c.id)),active:true,virtualView:true})}
 else{const p=people(s).find(x=>x.id===String(value));if(!p)return alert('Pessoa não encontrada.');target=p.id;label=p.name+' · '+(LABELS[p.role]||p.role)}
 s.currentUser=target;s.ceoViewingAs=target;ss?.setItem(LABEL,label);localStorage.setItem(K,JSON.stringify(s));close();apply()}
function leave(){const snap=ss?.getItem(SNAP);if(!snap)return;localStorage.setItem(K,snap);ss.removeItem(SNAP);ss.removeItem(LABEL);document.dispatchEvent(new CustomEvent('gs:state-changed'));apply()}
/* ---- ecrã ---- */
function close(){document.getElementById('gsViewAsDialog')?.close()}
function open(){const s=viewing()?JSON.parse(ss.getItem(SNAP)):R();if(!isCEO(s))return;let d=document.getElementById('gsViewAsDialog');if(!d){d=document.createElement('dialog');d.id='gsViewAsDialog';d.className='gs-viewas';document.body.appendChild(d)}
 const ps=people(s).filter(p=>p.id!==realId(s)),roles=(window.GSAccessPolicy?.ROLES||Object.keys(LABELS)).filter(r=>r!=='CEO');
 d.innerHTML=`<div class="gs-viewas-head"><h2>Ver como…</h2><button type="button" class="link" data-va-close aria-label="Fechar">✕</button></div><p class="meta">Mostra o programa exatamente como essa função ou pessoa o vê. Só de leitura: nada do que fizer enquanto vê é gravado.</p>
 <h3>Por função</h3><div class="gs-viewas-roles">${roles.map(r=>`<button type="button" class="secondary" data-va-role="${E(r)}">${E(LABELS[r]||r)}</button>`).join('')}</div>
 <h3>Por pessoa</h3><input type="search" data-va-q placeholder="Procurar pessoa" aria-label="Procurar pessoa"><div class="gs-viewas-people">${roles.map(r=>{const g=ps.filter(p=>norm(p.role)===norm(r));return g.length?`<section><h4>${E(LABELS[r]||r)}</h4>${g.sort((a,b)=>a.name.localeCompare(b.name,'pt')).map(p=>`<button type="button" class="link" data-va-person="${E(p.id)}" data-va-name="${E(norm(p.name))}">${E(p.name)}</button>`).join('')}</section>`:''}).join('')}</div>`;
 d.showModal()}
function render(){const s=R(),on=viewing();let bar=document.getElementById('gsViewAsBar');
 if(on){if(!bar){bar=document.createElement('div');bar.id='gsViewAsBar';bar.setAttribute('role','status');document.body.prepend(bar)}bar.innerHTML=`<span>👁 A ver como <b>${E(ss.getItem(LABEL)||'')}</b> — só leitura, nada é gravado.</span><button type="button" class="secondary" data-va-other>Ver outra</button><button type="button" class="primary" data-va-leave>Voltar à minha área</button>`;document.documentElement.classList.add('gs-viewing-as')}
 else{bar?.remove();document.documentElement.classList.remove('gs-viewing-as')}
 const top=document.querySelector('.top-actions');let btn=document.getElementById('gsViewAsOpen');const show=!on&&isCEO(s)&&!!top;
 if(show&&!btn){btn=document.createElement('button');btn.id='gsViewAsOpen';btn.type='button';btn.className='secondary gs-viewas-btn';btn.title='Ver como outra função ou pessoa';btn.setAttribute('aria-label','Ver como outra função ou pessoa');btn.innerHTML='<span aria-hidden="true">👁</span><span class="gs-viewas-txt">Ver como</span>';top.insertBefore(btn,top.firstChild)}else if(!show&&btn)btn.remove()}
document.addEventListener('click',e=>{const b=e.target.closest?.('#gsViewAsOpen,[data-va-role],[data-va-person],[data-va-leave],[data-va-other],[data-va-close]');if(!b)return;e.preventDefault();
 if(b.id==='gsViewAsOpen'||'vaOther' in b.dataset)return open();if('vaClose' in b.dataset)return close();if('vaLeave' in b.dataset)return leave();if(b.dataset.vaRole)return enter('role',b.dataset.vaRole);if(b.dataset.vaPerson)return enter('person',b.dataset.vaPerson)});
document.addEventListener('input',e=>{if(!e.target.matches?.('[data-va-q]'))return;const q=norm(e.target.value);document.querySelectorAll('[data-va-person]').forEach(b=>b.hidden=!!q&&!b.dataset.vaName.includes(q));document.querySelectorAll('.gs-viewas-people section').forEach(sec=>sec.hidden=![...sec.querySelectorAll('[data-va-person]')].some(b=>!b.hidden))});
let pending=false;const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render()})};
for(const ev of ['gs:state-changed','gs:user-changed','gs:view-changed','gs:permissions-applied'])document.addEventListener(ev,schedule);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(render,200));else setTimeout(render,200);
const css=document.createElement('style');css.textContent='#gsViewAsBar{position:sticky;top:0;z-index:1000;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:center;padding:8px 12px;background:#7c2d12;color:#fff;font-size:.92rem}#gsViewAsBar b{color:#fff}#gsViewAsBar button{min-height:36px}.gs-viewas-btn{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;min-height:40px;padding:6px 12px;width:auto!important;flex:0 0 auto;margin-right:4px}@media(max-width:700px){body:not(.topbar-more-open) .gs-viewas-btn{display:none!important}body.topbar-more-open .gs-viewas-btn{min-width:44px!important;min-height:44px}}.gs-viewas{max-width:min(640px,calc(100vw - 24px));width:100%;border:0;border-radius:16px;padding:16px 18px}.gs-viewas-head{display:flex;justify-content:space-between;align-items:center}.gs-viewas-head h2{margin:0}.gs-viewas h3{margin:14px 0 6px}.gs-viewas-roles{display:flex;flex-wrap:wrap;gap:8px}.gs-viewas-people{display:grid;gap:8px;max-height:45vh;overflow:auto;margin-top:8px}.gs-viewas-people section{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}.gs-viewas-people h4{flex-basis:100%;margin:6px 0 0;font-size:.85rem;color:var(--muted)}.gs-viewas [data-va-q]{width:100%}@media (max-width:760px){.gs-viewas-txt{display:none}}';document.head.appendChild(css);
window.CEOViewAsV4={open,enter,leave,viewing,render};
})();
