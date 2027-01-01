'use strict';
/* Ensaio das consultas online: acrescenta a uma pasta já construída (dist) a barra de ensaio e a página do utente.
   Só corre na Cloudflare, na versão de testes (ver build-static.cjs). A publicação do programa real não passa por aqui. */
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
function build(out){const put=n=>fs.copyFileSync(path.join(root,'rehearsal',n),path.join(out,n));put('ensaio-consultas.js');put('ensaio-utente.js');
 const index=path.join(out,'index.html'),html=fs.readFileSync(index,'utf8');if(!html.includes('ensaio-consultas.js')){const at=html.lastIndexOf('</body>');if(at<0)throw Error('index.html sem </body>');fs.writeFileSync(index,html.slice(0,at)+'<script src="ensaio-consultas.js"></script>'+html.slice(at))}
 const c={clinics:[],staff:[],specialties:[],agreements:[],jobs:[],articles:[],sellers:[],products:[],reviews:[],settings:{name:'Grupo Saúde'}};
 let page=require('../lib/site-render').page(require('../lib/site-template'),c,'/consulta/ensaio','',{visit:{code:'ensaio',ok:false,reason:'missing'}}).html;
 page=page.replace(/<script>window\.GS_IMG=[\s\S]*?<\/script>/,m=>m+'<meta name="robots" content="noindex"><script src="state-stamp-core-v4.js"></script><script src="online-care-core-v4.js"></script><script src="ensaio-utente.js"></script>');
 if(!page.includes('ensaio-utente.js'))throw Error('Página do utente sem o ensaio.');fs.writeFileSync(path.join(out,'ensaio-utente.html'),page)}
module.exports=build;if(require.main===module)build(path.resolve(process.argv[2]||path.join(root,'dist')));
