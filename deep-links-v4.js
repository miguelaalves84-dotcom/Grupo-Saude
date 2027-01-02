/* Ligações diretas: «#operation», «#stock», … abre esse módulo, se o perfil atual tiver acesso. */
(()=>{'use strict';
function open(){const id=decodeURIComponent(String(location.hash||'').slice(1));if(!/^[a-z][a-z0-9-]{1,40}$/i.test(id))return;const el=document.getElementById(id);if(el?.classList.contains('view')&&window.App?.showView)App.showView(id)}
document.addEventListener('DOMContentLoaded',()=>setTimeout(open,60));window.addEventListener('hashchange',open);
})();
