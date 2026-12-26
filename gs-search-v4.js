/* Grupo Saúde V4 — componente comum «Barra de pesquisa»: Procurar sempre visível + botão «Filtros» com os restantes filtros.
   Cada ecrã desenha a barra já na forma final (não é remendada depois por outro módulo):
     GSSearch.bar('credenciais',{placeholder:'Utente ou subsistema',filters:[{name:'estado',label:'Estado',options:[['','Todos'],['ok','Aprovadas']]}],lead:'<label>…</label>',tail:'<button>…</button>'})
     GSSearch.get('credenciais') → {q:'texto',f:{estado:'ok'}}     GSSearch.on('credenciais',estado=>desenharLista())
     GSSearch.match('Texto da linha',q) → true/false (sem maiúsculas nem acentos)
   Os filtros e o «Filtros» aberto/fechado ficam guardados por pessoa e por ecrã, neste aparelho. O texto de «Procurar» fica só
   enquanto o programa estiver aberto. */
(function(){'use strict';
 if(typeof document==='undefined')return;
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
 const user=()=>{try{return String(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')||'{}').currentUser||'anon')}catch{return'anon'}};
 const keyOf=id=>'gs-search:'+user()+':'+id;
 const mem=new Map(),defs=new Map(),subs=new Map();
 function load(id){const k=keyOf(id);if(mem.has(k))return mem.get(k);let saved={};try{saved=JSON.parse(localStorage.getItem(k)||'{}')||{}}catch{}
  const st={q:'',f:saved.f&&typeof saved.f==='object'?{...saved.f}:{},open:saved.open===true};mem.set(k,st);return st}
 function save(id,st){try{localStorage.setItem(keyOf(id),JSON.stringify({f:st.f,open:st.open}))}catch{}}
 /* Só conta e aplica valores que ainda existem nas opções (ex.: uma clínica que deixou de estar atribuída). */
 function valid(id,st){const d=defs.get(id)||[],f={};for(const x of d){const v=st.f[x.name];if(v!=null&&v!==''&&(x.options||[]).some(o=>String(o[0])===String(v)))f[x.name]=String(v)}return f}
 function get(id){const st=load(id);return{q:st.q,f:valid(id,st)}}
 function count(id){return Object.keys(get(id).f).length}
 function bar(id,{placeholder='Procurar…',filters=[],lead='',tail='',label='Procurar'}={}){defs.set(id,filters);const st=load(id),f=valid(id,st),n=Object.keys(f).length,open=filters.length&&(st.open||n>0);
  const fl=filters.map(x=>`<label class="gs-filter-extra">${E(x.label)}<select data-gs-sbar-f="${E(x.name)}">${(x.options||[]).map(([v,t])=>`<option value="${E(v)}"${String(f[x.name]??'')===String(v)?' selected':''}>${E(t)}</option>`).join('')}</select></label>`).join('');
  return`<div class="card gs-sbar" data-gs-sbar="${E(id)}" role="search"${open?'':' data-gs-filters-closed'}>${lead}<label class="gs-sbar-q">${E(label)}<input type="search" data-gs-sbar-q value="${E(st.q)}" placeholder="${E(placeholder)}" autocomplete="off"></label><button type="button" class="primary gs-search-go" data-gs-sbar-go>Pesquisar</button>${filters.length?`<button type="button" class="secondary gs-filter-toggle${open?' on':''}" data-gs-sbar-toggle aria-expanded="${open?'true':'false'}">Filtros<span>${n?' · '+n:''}</span></button>${fl}`:''}${tail}</div>`}
 function on(id,fn){if(!subs.has(id))subs.set(id,new Set());subs.get(id).add(fn);return()=>subs.get(id).delete(fn)}
 function emit(id){const was=document.activeElement,inQ=was?.matches?.('[data-gs-sbar-q]')&&was.closest('[data-gs-sbar]')?.dataset.gsSbar===id,pos=inQ?was.selectionStart:null,st=get(id);
  for(const fn of subs.get(id)||[])try{fn(st)}catch(e){setTimeout(()=>{throw e})}
  /* Se o ecrã voltou a desenhar a barra, o cursor continua em «Procurar» no mesmo sítio. */
  if(inQ&&!was.isConnected){const i=[...document.querySelectorAll('[data-gs-sbar] [data-gs-sbar-q]')].find(x=>x.closest('[data-gs-sbar]').dataset.gsSbar===id&&x.offsetParent!==null);if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch{}}}}
 function paint(box,id){const st=load(id),n=count(id),btn=box.querySelector('[data-gs-sbar-toggle]');box.toggleAttribute('data-gs-filters-closed',!st.open);if(btn){btn.setAttribute('aria-expanded',String(!box.hasAttribute('data-gs-filters-closed')));btn.classList.toggle('on',!box.hasAttribute('data-gs-filters-closed'));btn.querySelector('span').textContent=n?' · '+n:''}}
 document.addEventListener('input',e=>{const i=e.target;if(!i.matches?.('[data-gs-sbar-q]'))return;const id=i.closest('[data-gs-sbar]').dataset.gsSbar;load(id).q=i.value;emit(id)});
 document.addEventListener('change',e=>{const s=e.target;if(!s.matches?.('[data-gs-sbar-f]'))return;const box=s.closest('[data-gs-sbar]'),id=box.dataset.gsSbar,st=load(id);if(s.value==='')delete st.f[s.dataset.gsSbarF];else st.f[s.dataset.gsSbarF]=s.value;st.open=true;save(id,st);paint(box,id);emit(id)});
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-gs-sbar-toggle],[data-gs-sbar-go]');if(!b)return;const box=b.closest('[data-gs-sbar]'),id=box.dataset.gsSbar;
  if(b.matches('[data-gs-sbar-go]')){const i=box.querySelector('[data-gs-sbar-q]');load(id).q=i.value;emit(id);(box.isConnected?i:null)?.focus();return}
  const st=load(id);st.open=box.hasAttribute('data-gs-filters-closed');save(id,st);paint(box,id)});
 document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('[data-gs-sbar-q]'))e.preventDefault()});
 const css=document.createElement('style');css.id='gs-search-style';css.textContent=`.gs-sbar{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 12px;padding:12px 14px}.gs-sbar>label{display:flex;flex-direction:column;gap:4px;margin:0;min-width:0;flex:0 1 220px}.gs-sbar>.gs-sbar-q{flex:1 1 260px}.gs-sbar input,.gs-sbar select{min-height:44px;width:100%}.gs-sbar .gs-search-go,.gs-sbar .gs-filter-toggle{min-height:44px;width:auto;white-space:nowrap}.gs-sbar .gs-filter-toggle.on{background:var(--surface-subtle,#eef2f7)}.gs-sbar .gs-filter-toggle span{font-weight:700}.gs-sbar[data-gs-filters-closed] .gs-filter-extra{display:none!important}.gs-sbar-empty{margin:12px 2px}@media(max-width:560px){.gs-sbar>label{flex:1 1 100%}.gs-sbar .gs-search-go,.gs-sbar .gs-filter-toggle{flex:1 1 auto}}`;document.head.appendChild(css);
 window.GSSearch={bar,get,on,match:(text,q)=>!norm(q)||norm(text).includes(norm(q)),norm,count};
})();
