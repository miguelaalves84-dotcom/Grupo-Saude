'use strict';
/* Avisos do WhatsApp Business (Cloud API). Desligado até GS_WA_ENABLED=true e as chaves no servidor.
   GET: confirmação do endereço; POST: só corpos assinados pela app da Meta (X-Hub-Signature-256). */
const W=require('../lib/whatsapp-service');
async function handler(req,res,deps={}){return W.webhook(req,res,deps.env||process.env,deps)}
module.exports=handler;module.exports.config={api:{bodyParser:false},maxDuration:60};module.exports.createHandler=deps=>(req,res)=>handler(req,res,deps);
