/* Arranque: texto do ecrã de carregamento depois de uma atualização (antes estava escrito dentro de index.html). */
try{if(sessionStorage.getItem("gs-boot-reloading")){sessionStorage.removeItem("gs-boot-reloading");document.getElementById("gsBootText").textContent="A atualizar com os dados mais recentes…"}}catch(e){}
