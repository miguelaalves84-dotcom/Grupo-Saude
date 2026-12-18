'use strict';
/* Copia site/index.html para lib/site-template.js (o servidor precisa do site como módulo para o publicar).
   Correr depois de mudar site/index.html: node scripts/build-site-template.cjs (o teste site-render confirma que está igual). */
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(R,'site','index.html'),'utf8');
fs.writeFileSync(path.join(R,'lib','site-template.js'),"'use strict';\n/* GERADO por scripts/build-site-template.cjs a partir de site/index.html — não editar à mão. */\nmodule.exports="+JSON.stringify(html)+";\n");
console.log('lib/site-template.js',html.length);
