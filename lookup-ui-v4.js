/* Botões de consulta externa (feita pelo servidor):
   [data-vat-check]  — confirma o NIF do fornecedor no registo europeu (VIES) e SUGERE nome/morada oficiais;
   [data-geo-check]  — procura as coordenadas da morada da clínica e mostra-as para confirmar antes de usar. */
(function(){'use strict';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function ask(resource,param,value){const r=await fetch('/api/v4-extensions?resource='+resource+'&'+param+'='+encodeURIComponent(value),{credentials:'same-origin',headers:{accept:'application/json'}});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||(r.status===401?'A sessão terminou. Entre outra vez.':'A consulta não está disponível neste momento.'));return j}
function box(btn,sel){for(let p=btn.parentElement;p;p=p.parentElement){const f=p.querySelector(sel);if(f)return f}return null}
async function vat(btn){const form=btn.closest('form')||btn.closest('dialog')||document,field=form.querySelector('[name=taxId]'),out=box(btn,'[data-vat-result]');if(!field||!out)return;const v=field.value.trim();
 if(!v){out.innerHTML='<p class="meta" role="status">Escreva primeiro o NIF.</p>';field.focus();return}
 btn.disabled=true;out.innerHTML='<p class="meta" role="status">A confirmar no registo europeu…</p>';
 try{const r=await ask('vat-check','nif',v);
  if(!r.valid){out.innerHTML=`<p class="meta lookup-bad" role="status">✗ ${E(r.reason||'Número não reconhecido.')}</p>`;return}
  const sug=r.name||r.address;out.innerHTML=`<div class="lookup-ok" role="status"><b>✓ NIF válido no registo europeu (${E(r.vat)})</b>${r.name?`<div>Nome oficial: ${E(r.name)}</div>`:''}${r.address?`<div>Morada oficial: ${E(r.address)}</div>`:''}${sug?'<button type="button" class="secondary" data-vat-use>Usar nome e morada oficiais</button>':'<div class="meta">O registo não indica nome nem morada.</div>'}</div>`;
  out.dataset.name=r.name||'';out.dataset.address=r.address||''}
 catch(e){out.innerHTML=`<p class="meta lookup-bad" role="alert">${E(e.message)}</p>`}finally{btn.disabled=false}}
function vatUse(btn){const out=btn.closest('[data-vat-result]'),form=out.closest('form')||out.closest('dialog')||document;const n=form.querySelector('[name=name]'),a=form.querySelector('[name=address]');if(n&&out.dataset.name)n.value=out.dataset.name;if(a&&out.dataset.address)GSPostalCode.set(a,out.dataset.address);btn.replaceWith(Object.assign(document.createElement('span'),{className:'meta',textContent:'Nome e morada preenchidos. Confirme e grave.'}))}
async function geo(btn){const out=box(btn,'[data-geo-result]'),addr=document.getElementById('cmAddress');if(!out)return;const q=(addr?.value||'').trim();
 if(q.length<6){out.innerHTML='<p class="meta" role="status">Escreva primeiro a morada completa da clínica (rua, número, código postal e localidade).</p>';(addr?.closest('[data-postal-box]')?.querySelector('[data-postal-address]')||addr)?.focus();return}
 btn.disabled=true;out.innerHTML='<p class="meta" role="status">A procurar a morada no mapa…</p>';
 try{const r=await ask('geocode','q',q);
  if(!r.results?.length){out.innerHTML='<p class="meta lookup-bad" role="status">Não encontrei esta morada. Confirme a morada ou use «Escolher no Google Maps».</p>';return}
  out.innerHTML='<div class="lookup-ok" role="status"><b>Encontrado — confirme o local antes de usar:</b>'+r.results.map((x,i)=>`<div class="lookup-geo"><span>${E(x.label)}<br><small>${x.lat.toFixed(6)}, ${x.lng.toFixed(6)} · <a href="https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lng}#map=18/${x.lat}/${x.lng}" target="_blank" rel="noopener noreferrer">ver no mapa</a></small></span><button type="button" class="secondary" data-geo-use="${i}" data-lat="${x.lat}" data-lng="${x.lng}">Usar</button></div>`).join('')+`<small class="meta">${E(r.source||'')}</small></div>`}
 catch(e){out.innerHTML=`<p class="meta lookup-bad" role="alert">${E(e.message)}</p>`}finally{btn.disabled=false}}
function geoUse(btn){const lat=document.getElementById('cmLat'),lng=document.getElementById('cmLng');if(!lat||!lng)return;lat.value=(+btn.dataset.lat).toFixed(6);lng.value=(+btn.dataset.lng).toFixed(6);const out=btn.closest('[data-geo-result]');out.innerHTML='<p class="meta" role="status">Coordenadas colocadas. Não se esqueça de gravar a clínica.</p>'}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-vat-check],[data-vat-use],[data-geo-check],[data-geo-use]');if(!b)return;e.preventDefault();e.stopPropagation();
 if(b.matches('[data-vat-check]'))vat(b);else if(b.matches('[data-vat-use]'))vatUse(b);else if(b.matches('[data-geo-check]'))geo(b);else geoUse(b)},true);
const css=document.createElement('style');css.textContent='.lookup-ok{border:1px solid var(--line);border-left:4px solid var(--success,#15803d);border-radius:10px;padding:8px 10px;margin:6px 0;display:grid;gap:6px}.lookup-ok button{justify-self:start}.lookup-bad{color:var(--danger,#b91c1c)}.lookup-geo{display:flex;gap:10px;justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding-top:6px}.lookup-geo span{min-width:0;overflow-wrap:anywhere}';document.head?.appendChild?.(css);
window.LookupUIV4={vat,geo};
})();
