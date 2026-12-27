'use strict';
/* Respostas grandes (a primeira descarga dos dados): seguem comprimidas pela própria função. O limite da Vercel é 4,5 MB por resposta
   e conta o que a função envia; em texto simples, ao fim de uns meses de uso, a entrada no programa deixaria de funcionar. */
const zlib=require('zlib');
const MIN=64*1024;
function send(req,res,data){const text=JSON.stringify(data),accept=String(req.headers?.['accept-encoding']||'');if(text.length<MIN||!/\bgzip\b/.test(accept)||typeof res.setHeader!=='function'||typeof res.end!=='function')return res.status(200).json(data);
 res.setHeader('content-type','application/json; charset=utf-8');res.setHeader('content-encoding','gzip');res.setHeader('vary','accept-encoding');res.status(200);return res.end(zlib.gzipSync(text,{level:5}))}
module.exports={send,MIN};
