/* Navegação em três sítios (computador e tablet, ≥ 761 px):
   • à esquerda, só as áreas (Área pessoal, Gestão, Operação…);
   • em cima, as subpastas da área escolhida e, por baixo delas, os separadores do ecrã aberto (Funil, Por marcar…);
   • em baixo, as últimas 10 opções abertas nesta sessão (carregar abre; ✕ tira da barra).
   Os botões de cada área continuam a ser os mesmos do menu (#nav): só mudam de sítio no ecrã, por isso as permissões,
   os atalhos e os contadores continuam iguais. No telemóvel (≤ 760 px) o menu lateral mantém-se como gaveta. */
(function(){'use strict';
 if(typeof document==='undefined')return;
 const DESK=matchMedia('(min-width:761px)');
 const TABS='.req-tabs,.occ-tabs,.marketing-tabs,.module-tabs,[data-gs-topnav]';
 const MAX=10;
 const user=()=>{try{return String(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')||'{}').currentUser||'guest')}catch{return'guest'}};
 const key=()=>'gs-v4-session-tabs:'+encodeURIComponent(user());
 const load=()=>{try{const v=JSON.parse(sessionStorage.getItem(key())||'[]');return Array.isArray(v)?v.slice(0,MAX):[]}catch{return[]}};
 const save=list=>{try{sessionStorage.setItem(key(),JSON.stringify(list.slice(-MAX)))}catch{}};
 const label=b=>{const c=b.cloneNode(true);c.querySelectorAll('svg,[data-attention-count],i,.counter,.gs-nav-icon').forEach(x=>x.remove());return c.textContent.replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s+/g,' ').trim()};
 const keyOf=b=>b.id?'#'+b.id:b.dataset.view?'view:'+b.dataset.view+(b.dataset.navCopy?'@'+b.dataset.navCopy:''):'';
 const find=k=>{const nav=document.getElementById('nav');if(!nav||!k)return null;if(k.startsWith('#'))return document.getElementById(k.slice(1));const m=k.match(/^view:([^@]+)(?:@(.+))?$/);if(!m)return null;return nav.querySelector(m[2]?`[data-view="${CSS.escape(m[1])}"][data-nav-copy="${CSS.escape(m[2])}"]`:`[data-view="${CSS.escape(m[1])}"]:not([data-nav-copy])`)};
 const visible=b=>b&&!b.hidden&&!b.closest('[hidden]');

 /* ---------- barra de cima: subpastas da área aberta ---------- */
 function wrapGroups(){const nav=document.getElementById('nav');if(!nav)return;for(const g of nav.querySelectorAll('details[data-nav-group]')){if(g.dataset.navGroup==='Dashboard Geral')continue;let w=g.querySelector(':scope>.gs-subnav');if(!w){w=document.createElement('div');w.className='gs-subnav';w.setAttribute('role','group');w.setAttribute('aria-label','Opções de '+g.dataset.navGroup);g.append(w)}for(const b of [...g.querySelectorAll(':scope>button')])w.append(b)}}
 function openArea(g){if(!g)return;if(window.WorkspaceShellV4?.expandGroup)WorkspaceShellV4.expandGroup(g.dataset.navGroup,true,true);else{for(const o of document.querySelectorAll('#nav details[data-nav-group]'))if(o!==g&&o.open)o.open=false;if(!g.open)g.open=true}g.querySelector('summary')?.setAttribute('aria-expanded','true')}
 function areaHub(g){return[...g.querySelectorAll('[data-view^="hub-"]')].find(visible)}
 /* Carregar numa área: abre-a (e mostra a página inicial da área, se existir). Não fecha a área aberta. */
 document.addEventListener('click',e=>{if(!DESK.matches)return;const s=e.target.closest?.('#nav details[data-nav-group]>summary');if(!s)return;const g=s.parentElement;if(g.dataset.navGroup==='Dashboard Geral')return;e.preventDefault();e.stopImmediatePropagation();
  openArea(g);
  const active=document.querySelector('#nav [data-view].active');if(!active||active.closest('details[data-nav-group]')!==g){const hub=areaHub(g);if(hub)hub.click()}layout()},true);

 /* ---------- separadores do ecrã aberto, logo por baixo ---------- */
 const cls=(el,c,on)=>{if(el&&el.classList.contains(c)!==!!on)el.classList.toggle(c,!!on)},prop=(k,v)=>{const r=document.documentElement.style;if(r.getPropertyValue(k)!==v)r.setProperty(k,v)};
 function promoteTabs(){for(const t of document.querySelectorAll('.gs-tabs-top'))if(!t.closest('main .view.active')||!DESK.matches)cls(t,'gs-tabs-top',false);if(!DESK.matches)return null;const v=document.querySelector('main .view.active');if(!v)return null;const t=[...v.querySelectorAll(TABS)].find(x=>!x.closest('dialog,[hidden]')&&x.offsetParent!==null||x.classList.contains('gs-tabs-top'));if(t)cls(t,'gs-tabs-top',true);return t||null}

 /* ---------- barra de baixo: últimas 10 opções desta sessão ---------- */
 let bar=null;
 function record(b){const ag=b.closest?.('#nav details[data-nav-group]');if(DESK.matches&&ag&&ag.dataset.navGroup!=='Dashboard Geral'&&!ag.open)openArea(ag);const k=keyOf(b);if(!k)return;const l=label(b);if(!l)return;const list=load();if(!list.some(x=>x.k===k)){list.push({k,l});save(list.slice(-MAX))}paintBar()}
 function current(){const a=document.querySelector('#nav [data-view].active');return a?keyOf(a):''}
 function paintBar(){if(!bar){bar=document.createElement('nav');bar.id='gsRecentBar';bar.className='gs-recent';bar.setAttribute('aria-label','Opções abertas nesta sessão');document.body.append(bar);bar.addEventListener('click',e=>{const x=e.target.closest('[data-gs-recent-close]');if(x){const k=x.dataset.gsRecentClose;save(load().filter(i=>i.k!==k));paintBar();return}const o=e.target.closest('[data-gs-recent-open]');if(o){const b=find(o.dataset.gsRecentOpen);if(b&&visible(b)){const g=b.closest('details[data-nav-group]');if(g&&!g.open)g.open=true;b.click()}else{save(load().filter(i=>i.k!==o.dataset.gsRecentOpen));paintBar()}}})}
  const list=load().filter(i=>{const b=find(i.k);return b&&visible(b)}),cur=current();if(bar.hidden!==!list.length)bar.hidden=!list.length;cls(document.body,'gs-has-recent',!!list.length);
  const sig=JSON.stringify([list,cur]);if(bar.dataset.sig===sig)return;bar.dataset.sig=sig;
  bar.replaceChildren(...list.map(i=>{const w=document.createElement('span');w.className='gs-recent-item'+(i.k===cur?' on':'');const o=document.createElement('button');o.type='button';o.dataset.gsRecentOpen=i.k;o.textContent=i.l;if(i.k===cur)o.setAttribute('aria-current','page');const x=document.createElement('button');x.type='button';x.className='gs-recent-x';x.dataset.gsRecentClose=i.k;x.setAttribute('aria-label','Tirar «'+i.l+'» da barra');x.textContent='✕';w.append(o,x);return w}))}
 document.addEventListener('click',e=>{const b=e.target.closest?.('#nav button');if(!b||b.closest('summary')&&!b.dataset.view)return;if(b.id==='menuBtn')return;setTimeout(()=>{if(b.isConnected)record(b)},0)},true);
 document.addEventListener('gs:view-changed',e=>{const id=e.detail?.id;if(!id)return;const b=document.querySelector(`#nav [data-view="${CSS.escape(id)}"].active`)||document.querySelector(`#nav [data-view="${CSS.escape(id)}"]:not([data-nav-copy])`);if(b&&visible(b)&&!String(id).startsWith('hub-'))record(b);else paintBar();schedule()});
 document.addEventListener('gs:user-changed',()=>{if(bar)bar.dataset.sig='';schedule()});

 /* ---------- posições (altura do cabeçalho, largura do menu) ---------- */
 function layout(){const root=document.documentElement,on=DESK.matches;cls(document.body,'gs-topnav',on);if(!on){cls(document.body,'gs-has-subnav',false);cls(document.body,'gs-has-tabs',false);return}
  const head=document.querySelector('.topbar'),nav=document.getElementById('nav');const top=head?Math.max(0,Math.round(head.getBoundingClientRect().bottom)):56,left=nav?Math.round(nav.getBoundingClientRect().right):0;prop('--gs-sub-top',top+'px');prop('--gs-sub-left',Math.max(0,left)+'px');
  const open=document.querySelector('#nav details[data-nav-group][open]>.gs-subnav');const has=!!open&&[...open.children].some(visible);cls(document.body,'gs-has-subnav',has);const sub=has?Math.round(open.getBoundingClientRect().height)||44:0;prop('--gs-sub-h',sub+'px');
  const t=promoteTabs();cls(document.body,'gs-has-tabs',!!t);prop('--gs-tabs-h',(t?Math.round(t.getBoundingClientRect().height)||44:0)+'px')}
 let queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;try{wrapGroups();layout();paintBar()}catch{}})}
 function boot(){schedule();const nav=document.getElementById('nav');if(nav)new MutationObserver(schedule).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','class']});const main=document.getElementById('main');if(main)new MutationObserver(schedule).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});addEventListener('resize',schedule);DESK.addEventListener?.('change',schedule);document.addEventListener('scroll',()=>{},{passive:true})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();

 const css=document.createElement('style');css.id='gsTopnavCss';css.textContent=`
@media (min-width:761px){
 body.gs-topnav #nav details[data-nav-group]>.gs-subnav{position:fixed;top:var(--gs-sub-top,56px);left:var(--gs-sub-left,264px);right:0;z-index:24;display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;align-items:stretch;gap:2px;padding:0 12px;min-height:44px;margin:0;background:var(--surface,#fff);border-bottom:1px solid var(--line,#e3e7ee);box-shadow:0 2px 6px rgba(15,27,45,.05)}
 body.gs-topnav #nav details[data-nav-group]>.gs-subnav>button{width:auto;min-height:44px;margin:0;padding:0 14px;border:0;border-bottom:3px solid transparent;border-radius:0;background:transparent;color:var(--text,#1d2433);font-weight:500;font-size:13.5px;white-space:nowrap;display:flex;align-items:center;gap:6px}
 body.gs-topnav #nav details[data-nav-group]>summary{font-size:15px!important}
body.gs-topnav #nav details[data-nav-group]>.gs-subnav>button:hover{background:var(--surface-subtle,#eef2f7)}
 body.gs-topnav #nav details[data-nav-group]>.gs-subnav>button.active{border-bottom-color:var(--accent,#1b7f3b);color:var(--accent,#1b7f3b);background:color-mix(in srgb,var(--accent,#1b7f3b) 8%,transparent)}
 body.gs-topnav #nav details[data-nav-group]>.gs-subnav>button[hidden]{display:none}
 body.gs-topnav #nav details[data-nav-group]>.gs-subnav>button>svg,body.gs-topnav #nav details[data-nav-group]>.gs-subnav .gs-nav-icon{display:none}
 body.gs-topnav.gs-has-subnav #main{margin-top:var(--gs-sub-h,44px)}
 body.gs-topnav main .view.active .gs-tabs-top{position:fixed;top:calc(var(--gs-sub-top,56px) + var(--gs-sub-h,0px));left:var(--gs-sub-left,264px);right:0;z-index:23;margin:0;padding:6px 16px;background:var(--surface-subtle,#f4f6f9);border-bottom:1px solid var(--line,#e3e7ee);display:flex;flex-wrap:wrap;gap:6px;align-items:center}
 body.gs-topnav main .view.active .gs-tabs-top.ux-grouped-navigation{flex-wrap:nowrap!important;overflow-x:auto!important;gap:4px!important;padding:4px 12px}
 body.gs-topnav main .view.active .gs-tabs-top .ux-navigation-group{display:flex;align-items:center;gap:2px;flex:none;margin:0;padding:0 10px 0 0;border:0;border-right:1px solid var(--line,#d5dbe4);border-radius:0;background:transparent;box-shadow:none}
 body.gs-topnav main .view.active .gs-tabs-top .ux-navigation-group:last-child{border-right:0}
 body.gs-topnav main .view.active .gs-tabs-top .ux-group-title{font-size:.68rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#5b6475);margin:0 6px 0 4px;white-space:nowrap}
 body.gs-topnav main .view.active .gs-tabs-top button{min-height:34px;padding:4px 10px;white-space:nowrap}
 body.gs-topnav.gs-has-tabs #main{margin-top:calc(var(--gs-sub-h,0px) + var(--gs-tabs-h,44px))}
}
.gs-recent{position:fixed;left:var(--gs-sub-left,0);right:0;bottom:0;z-index:24;display:flex;gap:6px;align-items:center;overflow-x:auto;padding:5px 10px;background:var(--sidebar,#0f1b2d);scrollbar-width:thin}
.gs-recent[hidden]{display:none}
.gs-recent-item{display:inline-flex;align-items:stretch;flex:none;border-radius:8px;background:rgba(255,255,255,.12);color:#fff;overflow:hidden}
.gs-recent-item.on{background:var(--accent,#1b7f3b)}
.gs-recent-item button{border:0;background:transparent;color:inherit;font:600 .82rem/1 inherit;padding:7px 10px;min-height:32px;cursor:pointer;white-space:nowrap}
.gs-recent-item .gs-recent-x{padding:7px 9px;opacity:.75;border-left:1px solid rgba(255,255,255,.18)}
.gs-recent-item .gs-recent-x:hover{opacity:1;background:rgba(0,0,0,.18)}
body.gs-has-recent #main{padding-bottom:56px}
@media (max-width:760px){.gs-recent{left:0}}`;
 document.head.append(css);
 window.GSTopNavV4={refresh:schedule,recent:load};
})();

/* Fase 2 do aspeto (2026-12): setas nos separadores do topo e menu «Mais» na barra de cima. */
(()=>{'use strict';
const css=document.createElement('style');css.id='gs-topbar-more-style';css.textContent=`
.gs-subnav-arrow{position:fixed;z-index:26;width:36px;height:36px;min-height:36px;padding:0;border:1px solid var(--line,#d9e0ec);border-radius:50%;background:var(--surface,#fff);color:var(--primary,#2f5e9e);box-shadow:0 2px 8px rgba(28,30,58,.18);font:700 20px/1 inherit;display:flex;align-items:center;justify-content:center;cursor:pointer}
.gs-subnav-arrow[hidden]{display:none}
body.gs-topnav main .view.active .gs-tabs-top.gs-sub-scroll{left:calc(var(--gs-sub-left,264px) + 44px)!important;right:44px!important;box-shadow:-44px 0 0 var(--surface-subtle,#f4f6f9),44px 0 0 var(--surface-subtle,#f4f6f9)}
/* quando há setas, os separadores nunca ficam por baixo delas */
.gs-subnav.gs-sub-scroll{left:calc(var(--gs-sub-left,264px) + 44px)!important;right:44px!important;box-shadow:-44px 0 0 var(--surface,#fff),44px 0 0 var(--surface,#fff),0 2px 6px rgba(15,27,45,.05)}
:is(.gs-subnav,.gs-tabs-top).gs-sub-fade-end{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent)}
:is(.gs-subnav,.gs-tabs-top).gs-sub-fade-start.gs-sub-fade-end{-webkit-mask-image:linear-gradient(90deg,transparent,#000 48px,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(90deg,transparent,#000 48px,#000 calc(100% - 48px),transparent)}
:is(.gs-subnav,.gs-tabs-top).gs-sub-fade-start:not(.gs-sub-fade-end){-webkit-mask-image:linear-gradient(90deg,transparent,#000 48px);mask-image:linear-gradient(90deg,transparent,#000 48px)}
.gs-more{position:relative;display:inline-flex}
.gs-more-toggle{position:relative;width:auto;min-height:44px;padding:0 14px;border:1px solid var(--line,#d9e0ec);border-radius:10px;background:var(--surface,#fff);color:var(--ink,#1c1e3a);font-weight:600;white-space:nowrap}
.gs-more-toggle .gs-more-dot{position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:var(--primary,#2f5e9e)}
.gs-more-panel{position:absolute;right:0;top:calc(100% + 6px);z-index:60;display:flex;flex-direction:column;gap:2px;min-width:230px;padding:6px;background:var(--surface,#fff);border:1px solid var(--line,#d9e0ec);border-radius:12px;box-shadow:0 12px 32px rgba(28,30,58,.2)}
.gs-more-panel[hidden]{display:none}
body:has(.gs-more-panel:not([hidden])) .topbar{z-index:30}
.gs-more-panel>button{display:flex!important;align-items:center;gap:10px;width:100%!important;min-width:0!important;height:auto!important;min-height:44px;padding:8px 12px!important;border:0!important;border-radius:8px;background:transparent!important;color:var(--ink,#1c1e3a);font-size:14px!important;font-weight:500;text-align:left;justify-content:flex-start}
.gs-more-panel>button:hover,.gs-more-panel>button:focus-visible{background:var(--soft,#eef3fa)!important}
.gs-more-panel>button::after{content:attr(data-more-label)}
.gs-more-panel>button .counter{position:static;margin-left:auto;order:2}
@media (max-width:799px){.gs-more-toggle{display:none}.gs-more,.gs-more-panel,.gs-more-panel[hidden]{display:contents}.gs-more-panel>button::after{content:none}.gs-more-panel>button{width:44px!important;padding:10px!important;justify-content:center}}`;
document.head.append(css);
let more,panel,toggle,queued=false;const pairs=[];
function arrow(dir,find){const b=document.createElement('button');b.type='button';b.className='gs-subnav-arrow';b.dataset.dir=dir;b.textContent=dir==='next'?'›':'‹';b.setAttribute('aria-label',dir==='next'?'Ver mais separadores':'Ver separadores anteriores');b.hidden=true;b.addEventListener('click',()=>{const w=find();if(w)w.scrollBy({left:(dir==='next'?1:-1)*w.clientWidth*.7,behavior:'smooth'})});document.body.append(b);return b}
/* segunda barra: separadores do próprio ecrã numa só linha (ex.: Marketing, Stock) */
function tabsBar(){return[...document.querySelectorAll('.view.active .gs-tabs-top.ux-grouped-navigation')].find(w=>{const r=w.getBoundingClientRect();return r.width>200&&r.height>0&&getComputedStyle(w).position==='fixed'})}
function current(){/* o separador visível no topo (há um por área do menu; só um está à vista) */return[...document.querySelectorAll('.gs-subnav')].filter(w=>{const r=w.getBoundingClientRect();return r.width>200&&r.height>0&&r.top<240&&getComputedStyle(w).visibility!=='hidden'&&getComputedStyle(w).position==='fixed'}).sort((a,b)=>b.getBoundingClientRect().width-a.getBoundingClientRect().width)[0]}
function arrowsFor(pair,w){const {prev,next}=pair;if(pair.bar&&pair.bar!==w)pair.bar.classList.remove('gs-sub-fade-end','gs-sub-fade-start','gs-sub-scroll');pair.bar=w;
 if(!w||w.scrollWidth<=w.clientWidth+(w.classList.contains('gs-sub-scroll')?90:2)){prev.hidden=next.hidden=true;w?.classList.remove('gs-sub-fade-end','gs-sub-fade-start','gs-sub-scroll');return}
 w.classList.add('gs-sub-scroll');const r=w.getBoundingClientRect(),top=Math.round(r.top+(r.height-36)/2)+'px';prev.hidden=w.scrollLeft<4;next.hidden=w.scrollLeft+w.clientWidth>=w.scrollWidth-4;prev.style.top=next.style.top=top;prev.style.left=Math.round(r.left-40)+'px';next.style.left=Math.round(r.right+4)+'px';w.classList.toggle('gs-sub-fade-end',!next.hidden);w.classList.toggle('gs-sub-fade-start',!prev.hidden)}
function arrows(){if(!pairs.length)for(const find of [current,tabsBar])pairs.push({find,prev:arrow('prev',find),next:arrow('next',find),bar:null});for(const p of pairs)arrowsFor(p,p.find())}
function label(b){if(b.id==='themeToggle')return document.documentElement.dataset.theme==='dark'?'Modo claro':'Modo escuro';const n=b.querySelector('.counter');return'Novidades'+(n?'':'')}
function menu(){const bar=document.querySelector('.topbar .top-actions');if(!bar)return;const items=['gsNewsBtn','themeToggle'].map(id=>document.getElementById(id)).filter(Boolean);if(!items.length)return;
 if(!more){more=document.createElement('div');more.className='gs-more';toggle=document.createElement('button');toggle.type='button';toggle.id='gsMoreBtn';toggle.className='gs-more-toggle';toggle.setAttribute('aria-haspopup','true');toggle.setAttribute('aria-expanded','false');toggle.innerHTML='Mais ▾';panel=document.createElement('div');panel.className='gs-more-panel';panel.id='gsMorePanel';panel.hidden=true;toggle.setAttribute('aria-controls','gsMorePanel');more.append(toggle,panel);
  const show=v=>{panel.hidden=!v;toggle.setAttribute('aria-expanded',String(v))};toggle.addEventListener('click',e=>{e.stopPropagation();show(panel.hidden)});panel.addEventListener('click',()=>setTimeout(()=>show(false)));document.addEventListener('click',e=>{if(!more.contains(e.target))show(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){show(false);toggle.focus()}})}
 if(!more.isConnected){const anchor=document.getElementById('attentionToggle');anchor&&anchor.parentElement===bar?bar.insertBefore(more,anchor):bar.append(more)}
 for(const b of items){if(b.parentElement!==panel)panel.append(b);const l=label(b);if(b.dataset.moreLabel!==l)b.dataset.moreLabel=l}
 const news=document.getElementById('gsNewsBtn');let dot=toggle.querySelector('.gs-more-dot');const has=!!news?.querySelector('.counter');if(has&&!dot)toggle.insertAdjacentHTML('beforeend','<span class="gs-more-dot" aria-hidden="true"></span>');if(!has&&dot)dot.remove();const al=has?'Mais opções (novidades por ver)':'Mais opções';if(toggle.getAttribute('aria-label')!==al)toggle.setAttribute('aria-label',al)}
function run(){queued=false;menu();arrows()}
function schedule(){if(!queued){queued=true;requestAnimationFrame(run)}}
document.addEventListener('scroll',e=>{if(e.target?.matches?.('.gs-subnav,.gs-tabs-top'))schedule()},true);addEventListener('resize',schedule);document.addEventListener('click',()=>setTimeout(schedule,60));document.addEventListener('gs:view-changed',schedule);
/* o ecrã pode voltar a desenhar os separadores depois de aberto: as setas acompanham */
let again=0;const redraw=()=>{schedule();clearTimeout(again);again=setTimeout(schedule,120)};
const start=()=>{const main=document.getElementById('main')||document.querySelector('main');if(main)new MutationObserver(redraw).observe(main,{childList:true,subtree:true});new MutationObserver(schedule).observe(document.querySelector('.topbar')||document.body,{childList:true,subtree:true});new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});schedule();setTimeout(schedule,800)};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start();
window.GSTopBarMoreV4={refresh:schedule};
})();
