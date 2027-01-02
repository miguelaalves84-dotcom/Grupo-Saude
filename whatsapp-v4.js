/* Call Center › WhatsApp (IA). Um número para todas as clínicas, em coexistência com a app WhatsApp Business.
   A IA só prepara respostas a NOVOS pedidos de consulta; aqui uma pessoa aprova, corrige ou passa ao call center.
   Tudo o resto é respondido pelo call center na app WhatsApp Business. Dados no servidor (nada fica no aparelho). */
(()=>{'use strict';if(window.WhatsAppV4)return;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=m=>{document.querySelectorAll('.rhm-toast').forEach(x=>x.remove());const t=document.createElement('div');t.className='rhm-toast';t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)};
const st={data:null,error:'',filter:'pending',busy:false};
async function call(body){const r=await fetch('/api/v4-extensions?resource=whatsapp',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'O servidor não respondeu.');return j}
const STATUS={ia:'Novo pedido (IA)',callcenter:'Call center',done:'Pedido registado'};
const when=t=>{try{return new Date(t).toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}catch{return''}};
const clinics=()=>{try{return(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')||'{}').clinics||[]).filter(c=>c.active!==false&&String(c.id)!=='administracao')}catch{return[]}};
function setup(d){return`<details class="vb-box"${d.configured?'':' open'}><summary><strong>Ligação e regras</strong> · ${d.configured?'WhatsApp ligado':'à espera das chaves'} · IA ${d.aiReady?'ligada':'não ligada'}</summary>
 <ul class="meta"><li>Um só número para todas as clínicas. O call center continua a responder na app <b>WhatsApp Business</b> (coexistência).</li>
 <li>A IA só trata <b>novos pedidos de consulta</b>. Remarcações, cancelamentos, preços, resultados e tudo o resto ficam para o call center (a IA não responde).</li>
 <li>Sinais de urgência: a conversa fica marcada a vermelho para o call center (com sugestão «ligue 112»).</li>
 <li>Quando alguém responde na app, a IA deixa de responder nessa conversa.</li>
 <li>Com os dados mínimos (nome, clínica, especialidade) cria-se um <b>Pedido de consulta</b> com origem «WhatsApp».</li>
 <li>Conversas apagadas 90 dias depois da última mensagem.</li></ul>
 ${d.configured?'':'<p class="notice">Falta pôr no servidor: GS_WA_ENABLED, WA_PHONE_NUMBER_ID, WA_TOKEN, WA_APP_SECRET e WA_VERIFY_TOKEN. Endereço do aviso na Meta: <code>/api/whatsapp</code> (campos «messages» e «smb_message_echoes»).</p>'}
 <p><b>Modo:</b> ${d.mode==='auto'?'Automático — a IA responde sozinha aos novos pedidos.':'Supervisionado — nada é enviado sem aprovação.'} · ${d.examples} resposta(s) aprovada(s) para a IA aprender.</p>
 ${d.canConfigure?`<p>${d.mode==='auto'?'<button class="secondary" data-wa-mode="supervised">Voltar ao supervisionado</button>':`<button class="secondary" data-wa-mode="auto"${d.examples<10?' disabled title="Aprove pelo menos 10 respostas primeiro"':''}>Ligar o automático</button> <span class="meta">${d.examples<10?'Disponível depois de 10 respostas aprovadas.':''}</span>`}</p>`:''}</details>`}
function bubble(m){return`<div class="wa-msg wa-${m.dir}"><span>${E(m.text)}</span><small>${E(m.by||'')} ${when(m.at)}</small></div>`}
function card(c){const d=c.draft,b=d?.booking||{},cl=clinics();return`<article class="vb-box wa-conv${c.urgent?' wa-urgent':''}" data-wa-id="${E(c.id)}">
 <header><strong>${E(c.name||'Sem nome')}</strong> · +${E(c.phone)} · <span class="pill">${E(c.urgent?'Possível urgência':STATUS[c.status]||c.status)}</span> ${c.reason?`<span class="meta">${E(c.reason)}</span>`:''} <span class="meta">${when(c.updatedAt)}</span></header>
 <div class="wa-thread">${c.messages.slice(-8).map(bubble).join('')}</div>
 ${d?`<form data-wa-approve="${E(c.id)}" class="vb-form"><label class="vb-reason">Resposta sugerida pela IA (pode corrigir)<textarea name="text" rows="3">${E(d.text)}</textarea></label>
  <div class="vb-fields"><label>Nome<input name="name" value="${E(b.name)}"></label><label>Clínica<select name="clinic"><option value="">—</option>${cl.map(x=>`<option value="${E(x.id)}"${String(x.id)===b.clinic?' selected':''}>${E(x.name)}</option>`).join('')}</select></label><label>Especialidade / motivo<input name="specialty" value="${E(b.specialty)}"></label><label>Preferência<input name="when" value="${E(b.when)}"></label><label>Período<input name="period" value="${E(b.period)}"></label><label>Acordo/seguro<input name="insurance" value="${E(b.insurance)}"></label></div>
  <label class="vb-check"><input type="checkbox" name="createRequest"${d.complete?' checked':''}> Criar o pedido de consulta (call center marca)</label>
  <label class="vb-reason">Nota para a IA aprender (opcional)<input name="note" placeholder="Ex.: tratar por «o senhor/a senhora»; não perguntar o seguro"></label>
  ${c.inWindow?'':'<p class="notice">Passaram mais de 24 h desde a última mensagem: responda pela app WhatsApp Business.</p>'}
  <p><button type="submit"${c.inWindow?'':' disabled'}>Aprovar e enviar</button> <button type="button" class="secondary" data-wa-reject="${E(c.id)}">Não responder (passa ao call center)</button></p></form>`:''}
 ${c.requestId?'<p class="meta">✔ Pedido de consulta criado.</p>':''}</article>`}
function render(){const body=document.getElementById('modalBody');if(!body)return;if(st.error){body.innerHTML=`<p class="notice">${E(st.error)}</p>`;return}const d=st.data;if(!d){body.innerHTML='<p class="meta">A carregar…</p>';return}
 const f={pending:c=>c.draft&&(c.status==='ia'||c.urgent),callcenter:c=>c.status==='callcenter',done:c=>c.status==='done',all:()=>true}[st.filter],list=d.conversations.filter(f);
 const tabs=[['pending','Por aprovar ('+d.pending+')'],['callcenter','Do call center'],['done','Pedidos registados'],['all','Todas']];
 body.innerHTML=setup(d)+`<div class="notice-cats sa-tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" aria-selected="${st.filter===k}" class="${st.filter===k?'active':''}" data-wa-tab="${k}">${E(l)}</button>`).join('')}</div>`+(list.length?list.map(card).join(''):'<p class="meta">Nada por aqui.</p>')}
async function load(){st.error='';try{st.data=await call({action:'list'})}catch(e){st.error=e.message}render()}
function open(){document.getElementById('modalTitle').textContent='Call Center · WhatsApp (IA)';const m=document.getElementById('modal');window.GSWideModal?GSWideModal(m):m.classList.add('tm-wide');if(!m.open)m.showModal?.();st.data=null;render();load()}
document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-wa-tab],[data-wa-mode],[data-wa-reject]');if(!b||!b.closest('#modal'))return;e.preventDefault();const d=b.dataset;
 if(d.waTab){st.filter=d.waTab;return render()}
 try{if(d.waMode){if(d.waMode==='auto'&&!confirm('A IA vai responder sozinha aos novos pedidos de consulta. Continuar?'))return;await call({action:'settings',mode:d.waMode});toast('Modo alterado.')}
  if(d.waReject){const note=prompt('Porque não deve responder? (ajuda a IA a aprender)')??'';await call({action:'reject',id:d.waReject,note});toast('Passado ao call center.')}
  load()}catch(err){alert(err.message)}});
document.addEventListener('submit',async e=>{const f=e.target;if(!f.matches?.('[data-wa-approve]')||!f.closest('#modal'))return;e.preventDefault();const v=Object.fromEntries(new FormData(f));
 try{const r=await call({action:'approve',id:f.dataset.waApprove,text:v.text,note:v.note,createRequest:!!f.elements.createRequest.checked,booking:{name:v.name,clinic:v.clinic,specialty:v.specialty,when:v.when,period:v.period,insurance:v.insurance}});toast(r.requestId?'Enviado e pedido de consulta criado.':'Enviado.');document.dispatchEvent(new CustomEvent('gs:state-changed'));load()}catch(err){alert(err.message)}});
const css=document.createElement('style');css.textContent='.wa-thread{display:flex;flex-direction:column;gap:4px;margin:8px 0;max-height:260px;overflow:auto}.wa-msg{max-width:80%;padding:6px 10px;border-radius:10px;background:var(--surface-subtle,#f1f3f6)}.wa-msg small{display:block;opacity:.7;font-size:.75em}.wa-msg.wa-out{align-self:flex-end;background:#dff3e4}.wa-urgent{border-left:4px solid #c62828}.wa-conv header{display:flex;flex-wrap:wrap;gap:6px;align-items:center}';document.head.appendChild(css);
window.WhatsAppV4={open,load,state:st};
})();
