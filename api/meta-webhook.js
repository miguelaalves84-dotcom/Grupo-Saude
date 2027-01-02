'use strict';
/* Avisos da Meta (contactos de anúncios e mensagens). Desligado até GS_META_ENABLED=true e as chaves estarem no servidor.
   GET: confirmação do endereço; POST: só aceita corpos assinados pela app da Meta (X-Hub-Signature-256). */
const Meta=require('../lib/meta-service');
async function raw(req){if(Buffer.isBuffer(req.rawBody))return req.rawBody;const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>1e6)throw Object.assign(Error('Demasiado grande.'),{status:413});chunks.push(c)}return Buffer.concat(chunks)}
async function handler(req,res,deps={}){const env=deps.env||process.env;res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(!Meta.configured(env)||env.VERCEL_ENV==='production'&&env.GS_META_PRODUCTION!=='true')return res.status(503).json({error:'Ligação à Meta ainda não ativa.'});
 if(req.method==='GET'){const c=Meta.verifyChallenge(req.query||{},env.META_VERIFY_TOKEN);return c?res.status(200).send(c):res.status(403).json({error:'Recusado.'})}
 if(req.method!=='POST')return res.status(405).json({error:'Método não permitido.'});
 try{const body=await raw(req);if(!Meta.verifySignature(body,req.headers['x-hub-signature-256'],env.META_APP_SECRET))return res.status(401).json({error:'Assinatura inválida.'});
  const json=JSON.parse(body.toString('utf8'));const store=deps.store||(()=>{const St=require('../lib/app-state-service')._service,s=require('../lib/authorization-service').serviceContext(env);return{get:k=>St.get(s,k),put:(k,v,rev)=>St.put(s,k,v,rev)}})();
  const out=await Meta.applyWebhook(store,env,deps.fetch||fetch,json);return res.status(200).json(out)}
 catch(e){return res.status(e.status||400).json({error:'Aviso recusado.'})}}
module.exports=handler;module.exports.config={api:{bodyParser:false}};module.exports.createHandler=deps=>(req,res)=>handler(req,res,deps);
