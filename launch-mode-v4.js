/* Login obrigatório em todos os endereços. Os dados simulados (sem login) só existem nos ambientes de testes
   (servidor local e pré-visualizações automáticas por commit), onde ?modo=lancamento ensaia o comportamento real e ?modo=demo volta aos dados simulados.
   - Sem demonstração: sem sessão, vai para o ecrã de entrada; a faixa «Está a ver a demonstração» desaparece.
   - «Terminar sessão» sempre à mão quando há sessão real; ao terminar, os dados saem deste aparelho. */
(()=>{'use strict';const root=document.documentElement;let ss=null;try{ss=sessionStorage}catch{}
 try{const m=new URL(location.href).searchParams.get('modo');if(m==='lancamento')ss?.setItem('gs-launch-preview','1');if(m==='demo')ss?.removeItem('gs-launch-preview')}catch{}
 /* Ambientes só de testes: o servidor local e as pré-visualizações automáticas da Cloudflare de cada commit
    («<código>.grupo-saude.pages.dev»: cópias estáticas, sem servidor nem dados reais). O endereço principal fica com login. */
 const local=/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)||/^[a-z0-9-]+\.grupo-saude\.pages\.dev$/i.test(location.hostname),launch=!local||ss?.getItem('gs-launch-preview')==='1';
 if(launch){root.dataset.launch='1';const st=document.createElement('style');st.textContent='html[data-launch="1"] aside.notice{display:none!important}html[data-launch="1"] #ceoAreaBox,html[data-launch="1"] .nav-session-note{display:none!important}.nav-profile .gs-signout{width:100%;margin-top:6px}';document.head.appendChild(st)}
 window.GSLaunch={get on(){return launch},get local(){return local&&!launch},signOut:r=>signOut(r)};
 async function signOut(reason){try{await fetch('/api/auth?action=signOut',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:'{}'})}catch{}
  /* A partir daqui nenhum módulo volta a gravar os dados neste aparelho antes de sair da página. */
  const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&(k==='grupo_saude_v4_demo_2'||k==='gs-sync-meta-v1'))return;return set.call(this,k,v)};
  try{localStorage.removeItem('grupo_saude_v4_demo_2');localStorage.removeItem('gs-sync-meta-v1');ss?.removeItem('gs-sync-server');ss?.removeItem('gs-viewas-snapshot');ss?.removeItem('gs-viewas-label')}catch{}
  location.replace('/account.html?next=%2F'+(reason?'&motivo='+encodeURIComponent(reason):''))}
 function mount(){if(root.dataset.sync!=='server'){document.getElementById('gsSignOut')?.remove();return}const ex=document.getElementById('gsSignOut');if(ex&&(ex.closest('.nav-profile')||!document.querySelector('.nav-profile')))return;ex?.remove();
  const where=document.querySelector('.sidebar-user,.user-card,#sidebarUser')||document.querySelector('aside.sidebar, nav#nav')?.parentElement||document.body;
  const b=document.createElement('button');b.id='gsSignOut';b.type='button';b.className='secondary nav-auth-link gs-signout';b.textContent='Terminar sessão';b.addEventListener('click',()=>{if(confirm('Terminar a sessão neste aparelho? Os dados deixam de ficar guardados aqui.'))signOut()});
  const prof=document.querySelector('.nav-profile');if(prof){prof.appendChild(b)}else where.appendChild(b)}
 const tick=()=>{try{mount()}catch{}};document.addEventListener('DOMContentLoaded',()=>{tick();new MutationObserver(()=>{if(!document.getElementById('gsSignOut')&&root.dataset.sync==='server')tick()}).observe(root,{attributes:true,attributeFilter:['data-sync']});new MutationObserver(()=>{if(root.dataset.sync==='server'&&!document.querySelector('.nav-profile #gsSignOut'))tick()}).observe(document.getElementById('nav')||document.body,{childList:true})});
 for(const ev of ['gs:user-changed','gs:state-changed'])document.addEventListener(ev,tick);setTimeout(tick,1500);
})();
