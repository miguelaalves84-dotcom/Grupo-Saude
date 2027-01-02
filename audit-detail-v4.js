/* Auditoria: clicar numa linha abre o detalhe desse registo exato (pelo identificador da linha).
   Se o registo for uma decisão do Livro de ponto, mostra a ocorrência (colaborador, clínica, GPS, motivo, quem decidiu)
   e permite «Reverter decisão» pelo núcleo do ponto (mesmas regras e permissões das decisões): volta a Pendente,
   guarda a decisão anterior, retira a marcação criada pela aprovação e fica registado na auditoria.
   Registos antigos sem ligação segura à ocorrência mostram o detalhe, mas não permitem reverter. */
(()=>{'use strict';if(window.AuditDetailV4)return;
const KEY='grupo_saude_v4_demo_2',read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])),fmt=v=>{try{return new Intl.DateTimeFormat('pt-PT',{dateStyle:'short',timeStyle:'short'}).format(new Date(v))}catch{return v||'—'}};
const nameOf=(s,id)=>{if(id==null||id==='')return id;const k=String(id);return(s?.users||[]).find(u=>String(u.id)===k)?.name||s?.employees?.[k]?.name||k},clinicOf=(s,id)=>{if(id==null||id==='')return id;const k=String(id);return(s?.clinics||[]).find(c=>String(c.id)===k)?.name||k};
function toast(m){const t=document.getElementById('toast');if(!t)return alert(m);t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function modal(title,body){document.getElementById('modalTitle').textContent=title;document.getElementById('modalBody').innerHTML=`<div class="modal-body">${body}</div>`;document.getElementById('modal').showModal()}
/* Ocorrência ligada ao registo: só por identificador (occurrenceId nos registos antigos, entityId nos do Livro de ponto). */
function occurrenceOf(s,a){const id=a?.occurrenceId||(a?.module==='Livro de ponto'?a.entityId:null);return id?(s?.timeOccurrences||[]).find(x=>x.id===id)||null:null}
const decided=o=>/^(aprovad|recusad)/i.test(String(o?.status||''));
function canRevert(s){try{const a=window.AttendanceBookV4?.actor?.(s);return!!a&&['CEO','ADMINISTRAÇÃO'].includes(String(a.role||'').toUpperCase())}catch{return false}}
/* registos sem identificador: encontram-se pela hora e pelo texto da própria linha */
function open(id,row){const s=read(),a=s?.audit?.find(x=>id?String(x.id)===String(id):x.id==null&&String(x.at??'')===row?.auditAt&&String(x.detail??'')===row?.auditText);if(!a)return;const occ=occurrenceOf(s,a),label=GSAuditLabels.action(a);
 const occHtml=occ?`<hr><p><b>Colaborador:</b> ${esc(nameOf(s,occ.user))}</p><p><b>Clínica:</b> ${esc(clinicOf(s,occ.clinic))}</p><p><b>Tipo:</b> ${esc(occ.type)}</p><p><b>Estado:</b> ${esc(occ.status)}</p><p><b>GPS:</b> ${esc(occ.geo||'—')}</p><p><b>Motivo:</b> ${esc(occ.reason||'—')}</p><p><b>Decisão:</b> ${esc(nameOf(s,occ.reviewedBy)||'—')} · ${occ.reviewedAt?fmt(occ.reviewedAt):'—'}</p>${decided(occ)&&canRevert(s)?`<label>Motivo para reverter<textarea id="auditRevertReason" rows="2" maxlength="2000" required></textarea></label><button class="danger" data-audit-revert ${GSSafeActionsV4.attrs("AuditDetailV4.revert",[occ.id],"click")}>Reverter decisão</button>`:''}`:(a.module==='Ponto'?'<p class="meta">Registo antigo sem ligação segura à ocorrência: para alterar a decisão use o Livro de ponto.</p>':'');
 modal('Detalhe da auditoria',`<div class="card"><b>${esc(label)}</b><div class="meta">${fmt(a.at)} · ${esc(nameOf(s,a.by??a.userId)||"Sistema")} · ${esc(a.module)}</div><p>${esc(GSAuditLabels.detail(a).replace(/undefined/g,'—'))}</p>${occHtml}</div>`)}
function revert(id){const s=read(),o=s?.timeOccurrences?.find(x=>x.id===id);if(!o||!decided(o))return toast('Esta ocorrência não tem decisão para reverter.');const reason=String(document.getElementById('auditRevertReason')?.value||'').trim();if(!reason)return toast('Indique o motivo para reverter.');
 try{const C=window.GSAttendanceCore,actor=window.AttendanceBookV4.actor(s),r=C.command(s,actor,'revert',{id,revision:o.revision||0,reason,confirmed:true,requestId:'revert-'+crypto.randomUUID()});localStorage.setItem(KEY,JSON.stringify(r.state));document.dispatchEvent(new CustomEvent('gs:attendance-updated'));window.ApprovalsV4?.sync?.()}catch(e){return toast(e.message||'Não foi possível reverter.')}
 document.getElementById('modal').close();toast('Decisão revertida. Voltou a Pendente.');try{window.App?.renderAll?.()}catch{}}
function wire(){const root=document.getElementById('auditContent');if(!root)return false;root.addEventListener('click',e=>{const el=e.target.closest('.audit-line[data-audit-id]');if(el&&root.contains(el))open(el.dataset.auditId,el.dataset)});const apply=()=>root.querySelectorAll('.audit-line[data-audit-id]').forEach(el=>{if(el.dataset.v4click)return;el.dataset.v4click='1';el.style.cursor='pointer';el.title='Clique para ver o detalhe';el.tabIndex=0;el.setAttribute('role','button');el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(el.dataset.auditId,el.dataset)}}});new MutationObserver(apply).observe(root,{childList:true,subtree:true});apply();return true}
window.AuditDetailV4={open,revert};
if(!wire())document.addEventListener('DOMContentLoaded',wire,{once:true});
})();
