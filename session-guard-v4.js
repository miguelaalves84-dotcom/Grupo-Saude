/* Sessão segura no endereço real (com login):
   - fechar o separador termina a sessão: ao abrir o programa num separador novo, sem outro separador do programa aberto, pede a entrada;
     recarregar a página (↻) não pede;
   - 30 minutos sem mexer (em nenhum separador do programa) termina a sessão.
   O servidor também apaga a sessão ao fim de 30 minutos sem pedidos (aparelho a dormir, separador congelado).
   Nos ambientes de testes sem login (servidor local, pré-visualizações) não faz nada, salvo com ?modo=lancamento. */
(()=>{'use strict';if(window.GSSessionGuard)return;
 const T=window.setTimeout.bind(window),I=window.setInterval.bind(window),IDLE=30*60000,KA='gs-last-activity',KT='gs-tab-open',root=document.documentElement;
 let ss=null,ls=null;try{ss=sessionStorage}catch{}try{ls=localStorage}catch{}
 const local=/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)||/^[a-z0-9-]+\.grupo-saude\.pages\.dev$/i.test(location.hostname);
 let preview=false;try{const m=new URL(location.href).searchParams.get('modo');preview=m==='lancamento'||(m!=='demo'&&ss?.getItem('gs-launch-preview')==='1')}catch{}
 let release;const state={on:!local||preview,decided:'',signOuts:0,ready:new Promise(r=>release=r)};window.GSSessionGuard=state;if(!state.on){release();return}
 const account=/\/account(\.html)?\/?$/i.test(location.pathname);
 const get=(s,k)=>{try{return s?.getItem(k)}catch{return null}},put=(s,k,v)=>{try{s?.setItem(k,v)}catch{}};
 const last=()=>+(get(ls,KA)||0),mark=()=>put(ls,KA,String(Date.now()));
 let bc=null;try{bc=new BroadcastChannel('gs-tabs')}catch{}
 const waiters=[];if(bc)bc.onmessage=e=>{if(e.data==='ping'&&get(ss,KT))bc.postMessage('pong');if(e.data==='pong')waiters.splice(0).forEach(f=>f(true))};
 /* Há outro separador do programa aberto? (responde em menos de meio segundo) */
 const otherTab=()=>new Promise(res=>{if(!bc)return res(false);waiters.push(res);bc.postMessage('ping');T(()=>res(false),450)});
 const serverSignOut=()=>{state.signOuts++;return fetch('/api/auth?action=signOut',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:'{}'}).catch(()=>{})};
 function end(reason){if(state.decided.startsWith('ended'))return;state.decided='ended:'+reason;
  /* Sai já da página (nenhum módulo chega a mostrar dados); o pedido de saída ao servidor segue mesmo durante a mudança de página. */
  try{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&(k==='grupo_saude_v4_demo_2'||k==='gs-sync-meta-v1'))return;return set.call(this,k,v)};
   for(const k of ['grupo_saude_v4_demo_2','gs-sync-meta-v1'])ls?.removeItem(k);for(const k of ['gs-sync-server','gs-viewas-snapshot','gs-viewas-label'])ss?.removeItem(k)}catch{}
  state.signOuts++;try{fetch('/api/auth?action=signOut',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'content-type':'application/json'},body:'{}'}).catch(()=>{})}catch{}
  location.replace('/account.html?next=%2F&motivo='+encodeURIComponent(reason))}
 const show=()=>root.style.removeProperty('visibility');
 if(account){
  /* Ecrã de entrada: uma sessão que ficou de um separador fechado termina aqui, antes de entrar de novo. */
  const motivo=new URL(location.href).searchParams.get('motivo'),txt={inatividade:'A sessão terminou depois de 30 minutos sem uso. Entre novamente.',separador:'Por segurança, ao abrir o programa num separador novo é preciso entrar novamente.'}[motivo];
  if(txt)document.addEventListener('DOMContentLoaded',()=>{const p=document.createElement('p');p.className='notice';p.id='sessionEndedNotice';p.setAttribute('role','status');p.textContent=txt;const h=document.querySelector('main h1');(h?.nextElementSibling||h)?.after(p)});
  if(get(ss,KT)){state.decided='open';mark();return}
  /* espera que a saída no servidor termine antes de dar a entrada por pronta (evita que a saída chegue depois de entrar) */
  otherTab().then(async alive=>{if(!alive)await serverSignOut();put(ss,KT,'1');mark();state.decided=alive?'open':'fresh'});return}
 function watch(){let w=0;const act=()=>{const t=Date.now();if(t-w>15000){w=t;mark()}};
  for(const ev of ['pointerdown','keydown','touchstart','wheel','scroll'])addEventListener(ev,act,{passive:true,capture:true});
  const check=()=>{if(state.decided!=='open')return;const l=last();if(l&&Date.now()-l>IDLE)end('inatividade')};
  I(check,30000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});state.check=check}
 function decide(alive){if(!alive)return end('separador');put(ss,KT,'1');const l=last();if(l&&Date.now()-l>IDLE)return end('inatividade');mark();state.decided='open';show();watch();release()}
 if(get(ss,KT))decide(true);else{root.style.visibility='hidden';otherTab().then(decide)}
})();
