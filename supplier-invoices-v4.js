/* Financeiro › Fornecedores: conta corrente de cada fornecedor, por clínica (CEO e Administração com gestão financeira).
   As faturas chegam pela caixa de documentos; aqui marca-se paga / por pagar, vê-se o PDF e revê-se o fornecedor criado sozinho. */
(()=>{'use strict';if(window.SupplierInvoicesV4)return;
const K='grupo_saude_v4_demo_2',API='/api/v4-extensions?resource=',C=()=>window.GSSupplierInvoices;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const W=s=>{localStorage.setItem(K,JSON.stringify(s));document.dispatchEvent(new Event('gs:state-changed'))};
const eur=v=>Number(v||0).toLocaleString('pt-PT',{style:'currency',currency:'EUR'});
const day=v=>String(v||'').split('-').reverse().join('/');
const st={clinic:'',open:null};
const can=()=>!window.RoleAccessAdminV4||RoleAccessAdminV4.can('financeManage');
const me=s=>{const u=s.employees?.[s.currentUser]||(s.users||[]).find(x=>String(x.id)===String(s.currentUser))||{};return{id:String(s.currentUser||''),name:u.name||''}};
function clinics(s){return(s.clinics||[]).filter(c=>c&&!c.virtual&&c.id!=='administracao')}
const cname=(s,id)=>clinics(s).find(c=>String(c.id)===String(id))?.name||id;
function badge(){try{return C().unreviewed(R().supplierLedger).length}catch{return 0}}
function html(){const s=R(),list=C().accounts(s.supplierLedger,st.clinic),open=list.reduce((n,x)=>n+x.open,0);
 return `<div class="si-wrap"><div class="si-head"><div><h3>Fornecedores</h3><p class="meta">Cada clínica tem os seus fornecedores. As faturas que chegam a ${E('gruposaude.documentos@gmail.com')} juntam-se aqui na conta do fornecedor.</p></div>
 <label>Clínica<select data-si-clinic><option value="">Todas as clínicas</option>${clinics(s).map(c=>`<option value="${E(c.id)}" ${st.clinic===String(c.id)?'selected':''}>${E(c.name)}</option>`).join('')}</select></label></div>
 <p><b>Por pagar: ${E(eur(open))}</b> · ${list.length} fornecedor${list.length===1?'':'es'}</p>
 ${list.length?list.map(x=>row(s,x)).join(''):'<p class="empty">Ainda não há faturas de fornecedores.</p>'}</div>`}
function row(s,x){const o=st.open===x.id,fresh=x.auto&&!x.reviewedAt;
 return `<article class="card si-sup" data-si-sup="${E(x.id)}"><button type="button" class="si-line" data-si-toggle="${E(x.id)}" aria-expanded="${o}"><span><b>${E(x.name)}</b>${fresh?' <span class="badge">Novo — por rever</span>':''}<small>NIF ${E(x.nif)} · ${E(cname(s,x.clinicId))} · ${x.count} fatura${x.count===1?'':'s'}</small></span><span class="si-amt">${x.open?'Por pagar '+E(eur(x.open)):'<span class="pill green">Tudo pago</span>'}</span></button>
 ${o?`<div class="si-body">${fresh?`<form class="si-review" data-si-review="${E(x.id)}"><p class="notice">Fornecedor criado automaticamente a partir da fatura. Confirme o nome.</p><label>Nome<input name="name" value="${E(x.name)}" required></label><button type="submit">Confirmar fornecedor</button></form>`:''}
 <table class="si-table"><thead><tr><th>Data</th><th>Fatura</th><th>Valor</th><th>Estado</th><th></th></tr></thead><tbody>${x.invoices.map(i=>`<tr><td>${E(day(i.date))}</td><td>${E([i.series,i.number].filter(Boolean).join(' / '))}</td><td>${E(eur(i.value))}</td><td>${i.status==='Paga'?'<span class="pill green">Paga</span>':'<span class="pill">Por pagar</span>'}</td><td class="si-actions">${i.fileId?`<button type="button" class="secondary" data-si-pdf="${E(i.fileId)}">Ver PDF</button>`:''}<button type="button" data-si-pay="${E(i.id)}" data-paid="${i.status==='Paga'?0:1}">${i.status==='Paga'?'Marcar por pagar':'Marcar paga'}</button></td></tr>`).join('')}</tbody></table>
 <p>Total faturado: ${E(eur(x.total))} · Por pagar: <b>${E(eur(x.open))}</b></p></div>`:''}</article>`}
let host=null;
function render(el){if(el)host=el;if(!host||!host.isConnected)return;if(!can()){host.innerHTML='<p class="meta">Reservado a quem gere o Financeiro.</p>';return}host.innerHTML=html()}
function save(fn){const s=R(),who=me(s);s.supplierLedger=fn(s.supplierLedger,{at:new Date().toISOString(),by:who.name||who.id});W(s);render()}
async function pdf(id){if(window.GSDocViewer)return GSDocViewer.open(API+'findoc-get&id='+encodeURIComponent(id),{name:'Fatura'});const r=await fetch(API+'findoc-get&id='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'});if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Documento indisponível.')}const url=URL.createObjectURL(await r.blob());window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),120000)}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-si-toggle],[data-si-pay],[data-si-pdf]');if(!b||!host||!host.contains(b))return;e.preventDefault();
 try{if(b.dataset.siToggle){st.open=st.open===b.dataset.siToggle?null:b.dataset.siToggle;return render()}
 if(b.dataset.siPay){if(!can())throw Error('Sem autorização.');return save((l,m)=>C().setPaid(l,b.dataset.siPay,b.dataset.paid==='1',m))}
 if(b.dataset.siPdf)return pdf(b.dataset.siPdf).catch(err=>alert(err.message))}catch(err){alert(err.message)}});
document.addEventListener('change',e=>{const sel=e.target.closest?.('[data-si-clinic]');if(!sel||!host||!host.contains(sel))return;st.clinic=sel.value;render()});
document.addEventListener('submit',e=>{const f=e.target.closest?.('[data-si-review]');if(!f||!host||!host.contains(f))return;e.preventDefault();try{if(!can())throw Error('Sem autorização.');save((l,m)=>C().review(l,f.dataset.siReview,{name:f.elements.name.value},m))}catch(err){alert(err.message)}});
document.addEventListener('gs:state-changed',()=>{if(host&&host.isConnected&&!host.querySelector(':focus'))render()});
const css=document.createElement('style');css.textContent='.si-wrap{display:grid;gap:10px}.si-head{display:flex;gap:12px;justify-content:space-between;align-items:flex-end;flex-wrap:wrap}.si-head label{display:grid;gap:4px}.si-sup{padding:0;overflow:hidden}.si-line{all:unset;box-sizing:border-box;width:100%;display:flex;justify-content:space-between;gap:10px;align-items:center;padding:12px 14px;cursor:pointer;min-height:44px}.si-line:focus-visible{outline:2px solid var(--accent,#2563eb)}.si-line small{display:block;color:var(--muted)}.si-amt{white-space:nowrap;font-weight:600}.si-body{padding:0 14px 14px;display:grid;gap:10px}.si-table{width:100%;border-collapse:collapse}.si-table th,.si-table td{text-align:left;padding:6px 4px;border-top:1px solid var(--line,#ddd);vertical-align:middle}.si-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.si-review{display:grid;gap:8px}.si-review label{display:grid;gap:4px}@media(max-width:640px){.si-table thead{display:none}.si-table tr{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:8px 0;border-top:1px solid var(--line,#ddd)}.si-table td{border:0;padding:2px 0}.si-actions{grid-column:1/-1;justify-content:flex-start}}';document.head.appendChild(css);
window.SupplierInvoicesV4={render,badge,state:st};
})();
