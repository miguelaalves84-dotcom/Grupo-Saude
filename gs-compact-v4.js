/* Listas compactas em todo o programa: na lista fica só uma linha com o principal (ex.: nome + subsistema);
   ao carregar abre um painel à direita com a ficha completa (cor da linha = estado: wait/bad/ok/info/off) e os botões de sempre.
   GSCompact.item({key,title,sub,body,cls}) devolve o HTML: title/sub/body já escapados pelo módulo.
   A janela fica DENTRO do ecrã do módulo (no mesmo sítio do HTML), por isso os cliques nos botões da ficha continuam a
   chegar aos mesmos tratadores do módulo. Se o módulo voltar a desenhar a lista com a janela aberta (gravou, sincronizou…),
   a janela volta a abrir sozinha enquanto a ficha ainda existir — exceto depois de se carregar num botão da própria ficha
   (aprovar, eliminar, guardar…): aí a janela fecha quando a lista se atualiza. Botões com data-gs-cl-keep (ex.: abrir
   um formulário dentro da ficha) mantêm a janela aberta. */
(function(){'use strict';
 if(typeof document==='undefined')return;
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const plain=h=>{const d=document.createElement('div');d.innerHTML=String(h??'');return d.textContent.replace(/\s+/g,' ').trim()};
 let openKey=null;
 function item({key,title,sub='',body,cls='',tone=''}){const k=E(key);return`<div class="gs-cl${cls?' '+E(cls):''}${tone?' gs-cl--'+E(tone):''}" data-gs-cl-key="${k}"><button type="button" class="gs-cl-row" data-gs-cl-open aria-haspopup="dialog"><b class="gs-cl-title">${title}</b>${sub?`<span class="gs-cl-sub">${sub}</span>`:''}</button><dialog class="gs-cl-dlg" aria-label="${E(plain(title))}"><div class="gs-cl-head"><h2>${title}</h2><button type="button" class="icon-btn" data-gs-cl-close aria-label="Fechar">✕</button></div><div class="gs-cl-body">${body}</div></dialog></div>`}
 const dlgOf=key=>{for(const el of document.querySelectorAll('[data-gs-cl-key]'))if(el.dataset.gsClKey===key)return el.querySelector(':scope>dialog');return null};
 function show(d){if(!d||d.open)return;try{d.showModal()}catch{d.setAttribute('open','')}}
 function open(key){openKey=String(key);show(dlgOf(openKey))}
 function close(){const d=openKey&&dlgOf(openKey);openKey=null;if(d?.open)d.close()}
 document.addEventListener('click',e=>{const o=e.target.closest?.('[data-gs-cl-open]');if(o){const w=o.closest('[data-gs-cl-key]');if(w){openKey=w.dataset.gsClKey;show(w.querySelector(':scope>dialog'))}return}
  if(e.target.closest?.('[data-gs-cl-close]')){const d=e.target.closest('dialog.gs-cl-dlg');openKey=null;d?.close();return}
  if(e.target.matches?.('dialog.gs-cl-dlg')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){openKey=null;e.target.close()}}});
 /* Carregou num botão da ficha (aprovar, eliminar, guardar…): quando a lista se voltar a desenhar, a janela não reabre.
    Corre na fase de captura, antes do botão atuar (o módulo pode redesenhar logo a seguir). */
 document.addEventListener('click',e=>{if(e.target.closest?.('dialog.gs-cl-dlg')&&e.target.closest('button,a[href],[role=button]')&&!e.target.closest('[data-gs-cl-keep],[data-gs-cl-close]'))openKey=null},true);
 document.addEventListener('close',e=>{if(e.target.matches?.('dialog.gs-cl-dlg')&&e.target.isConnected&&e.target.parentElement?.dataset.gsClKey===openKey)openKey=null},true);
 /* Ao mudar de ecrã, fecha a janela que estiver aberta. */
 document.addEventListener('gs:view-changed',()=>{openKey=null;document.querySelectorAll('dialog.gs-cl-dlg[open]').forEach(d=>d.close())});
 /* Voltar a abrir depois de o módulo redesenhar a lista. */
 let queued=false;new MutationObserver(()=>{if(!openKey||queued)return;queued=true;queueMicrotask(()=>{queued=false;if(!openKey||document.querySelector('dialog.gs-cl-dlg[open]'))return;const d=dlgOf(openKey);if(!d){openKey=null;return}if(d.parentElement.offsetParent!==null)show(d)})}).observe(document.documentElement,{childList:true,subtree:true});
 const css=document.createElement('style');css.textContent=`.gs-cl{display:block}.gs-cl+.gs-cl{margin-top:8px}.gs-cl{--gs-tone:#1f5fbf}.gs-cl--wait{--gs-tone:#e0a400}.gs-cl--bad{--gs-tone:#d64545}.gs-cl--ok{--gs-tone:#2e9b55}.gs-cl--info{--gs-tone:#1f5fbf}.gs-cl--off{--gs-tone:#94a3b8}.gs-cl-row{width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;min-height:56px;padding:10px 14px;border:1px solid var(--line,#e3e7ee);border-left:5px solid var(--gs-tone);border-radius:12px;box-shadow:0 1px 3px rgba(15,27,45,.07);background:var(--surface,#fff);color:inherit;font:inherit;cursor:pointer}.gs-cl-row:hover,.gs-cl-row:focus-visible{border-color:var(--accent,#1b7f3b);outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--accent,#1b7f3b) 20%,transparent)}.gs-cl-title{font-weight:700;min-width:0;overflow-wrap:anywhere}.gs-cl-sub{color:var(--muted,#5b6475);font-size:.92em;min-width:0}.gs-cl-dlg{margin:0 0 0 auto;width:min(560px,100vw);height:100vh;max-height:100vh;padding:0;border:0;border-radius:16px 0 0 16px;background:var(--surface,#fff);color:inherit;text-align:left;box-shadow:-10px 0 34px rgba(10,20,35,.22);animation:gsPanelIn .18s ease-out}.gs-cl-dlg::backdrop{background:rgba(10,20,35,.12)}.gs-cl-head h2{border-left:5px solid var(--gs-tone);padding-left:10px}@keyframes gsPanelIn{from{transform:translateX(40px);opacity:.4}to{transform:none;opacity:1}}.gs-cl-head{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line,#e3e7ee);background:inherit}.gs-cl-head h2{margin:0;font-size:1.15rem}.gs-cl-head button{min-width:44px;min-height:44px}.gs-cl-body{padding:14px 18px 18px;overflow-x:auto}.gs-cl-body>article,.gs-cl-body>.card{margin:0;border:0;box-shadow:none;padding:0;background:transparent}@media(max-width:560px){.gs-cl-dlg{width:100vw;max-width:100vw;border-radius:0}}`;document.head.appendChild(css);
 /* Peças soltas para ecrãs que gerem a sua própria ficha (ex.: formulários): a mesma linha e o mesmo painel à direita.
    row({title,sub,tone,cls,attrs}) → só a linha (title/sub em HTML já escapado; attrs = atributos do botão, ex.: data-cred-act="open").
    panel(dialog,{title,titleId,body,closeAttrs,tone}) → transforma o <dialog> do ecrã no painel lateral comum e abre-o. */
 const TONE={wait:'#e0a400',bad:'#d64545',ok:'#2e9b55',info:'#1f5fbf',off:'#94a3b8'};
 function row({title,sub='',tone='',cls='',attrs=''}){return`<div class="gs-cl${tone?' gs-cl--'+E(tone):''}"><button type="button" class="gs-cl-row${cls?' '+E(cls):''}" aria-haspopup="dialog" ${attrs}><b class="gs-cl-title">${title}</b>${sub?`<span class="gs-cl-sub">${sub}</span>`:''}</button></div>`}
 function panel(d,{title='',titleId='',body='',closeAttrs='data-gs-cl-close',tone=''}={}){if(!d)return;d.classList.add('gs-cl-dlg');d.style.setProperty('--gs-tone',TONE[tone]||TONE.info);if(titleId)d.setAttribute('aria-labelledby',titleId);else d.setAttribute('aria-label',plain(title));
  d.innerHTML=`<div class="gs-cl-head"><h2${titleId?` id="${E(titleId)}"`:''}>${E(title)}</h2><button type="button" class="icon-btn" ${closeAttrs} aria-label="Fechar">✕</button></div><div class="gs-cl-body">${body}</div>`;show(d)}
 window.GSCompact={item,row,panel,open,close,isOpen:()=>!!openKey};
})();
