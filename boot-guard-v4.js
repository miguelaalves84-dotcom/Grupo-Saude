/* Arranque: o ecrã «A carregar…» nunca fica preso (antes estava escrito dentro de index.html; saiu para a regra de segurança CSP). */
(function(){var r=document.documentElement,t0=Date.now();r.classList.add('gs-booting');/* Segurança: nunca fica preso. Enquanto os dados do servidor estão a chegar espera até 30 s; sem servidor, 8 s. */function g(){if(window.GSBootFiles?.failed||!r.classList.contains('gs-booting'))return;var p=r.dataset.syncBoot==='pending',w=Date.now()-t0;if(w>=30000||(!p&&w>=8000)){r.classList.remove('gs-booting');return}setTimeout(g,500)}setTimeout(g,8000)})()

/* Se um ficheiro do programa não chegar (rede fraca), o programa não abre incompleto: pára, tenta de novo sozinho até duas vezes
   (o que já chegou fica guardado no navegador, por isso só vai buscar o que falta) e, se continuar a falhar, mostra um botão.
   Só conta durante a abertura; ficheiros pedidos mais tarde (PDF, etc.) tratam das suas próprias falhas. */
;(function(){
 var KEY='gs-load-retry',MAX=2,leaving=false,state=window.GSBootFiles={failed:false};
 function count(v){try{if(v===undefined)return Number(sessionStorage.getItem(KEY)||0);if(v)sessionStorage.setItem(KEY,String(v));else sessionStorage.removeItem(KEY);return v}catch(e){return MAX}}
 function show(title,text,button){
  function draw(){
   document.documentElement.classList.add('gs-booting');
   var box=document.getElementById('gsBoot');if(!box){box=document.createElement('div');box.id='gsBoot';document.body.appendChild(box)}
   box.textContent='';box.setAttribute('role','alert');
   var h=document.createElement('strong');h.textContent=title;box.appendChild(h);
   var p=document.createElement('span');p.textContent=text;p.style.cssText='max-width:300px;text-align:center;font-weight:400';box.appendChild(p);
   if(!button){var bar=document.createElement('div');bar.className='bar';bar.setAttribute('aria-hidden','true');box.appendChild(bar);return}
   var b=document.createElement('button');b.type='button';b.id='gsBootRetry';b.textContent='Tentar de novo';b.style.cssText='min-height:48px;padding:0 24px;border:0;border-radius:10px;background:#1f5fbf;color:#fff;font:600 16px/1 system-ui,sans-serif;cursor:pointer';b.addEventListener('click',function(){count(0);location.reload()});box.appendChild(b);b.focus();
  }
  if(document.body)draw();else{document.documentElement.appendChild(document.createElement('body'));draw()}
 }
 function fail(){
  if(state.failed||leaving)return;state.failed=true;
  var n=count();window.stop();/* nada mais corre sem o ficheiro que falta */
  if(n<MAX){count(n+1);show('A ligação está fraca','A tentar de novo…',false);setTimeout(function(){location.reload()},1500*(n+1));return}
  var off=navigator.onLine===false;show(off?'Sem ligação à internet':'A ligação está fraca','Uma parte do programa não chegou. O que já estava gravado não se perdeu.',true);
  window.addEventListener('online',function(){count(0);location.reload()});
 }
 window.addEventListener('beforeunload',function(){leaving=true});
 window.addEventListener('error',function(e){
  var t=e.target;if(!t||t===window||document.readyState!=='loading')return;
  var url=t.tagName==='SCRIPT'?t.src:t.tagName==='LINK'&&t.rel==='stylesheet'?t.href:'';
  if(url&&url.indexOf(location.origin+'/')===0)fail();
 },true);
 window.addEventListener('load',function(){if(!state.failed)count(0)});
})();
