/* Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as
   correções dos dados fictícios. Em qualquer endereço público (login obrigatório) nem são descarregados.
   Uso: <script src="local-test-only-v4.js" data-load="ficheiro.js"></script> — carrega no mesmo ponto, pela mesma ordem. */
(()=>{'use strict';const me=document.currentScript;if(!window.GSLaunch?.local||!me)return;
 for(const f of String(me.dataset.load||'').split(/\s+/))if(/^[a-z0-9-]+\.js$/.test(f))document.write('<script src="'+f+'"><\/script>')})();
