'use strict';
/* Porta de entrada dos terminais de ponto. Regras e gravação: lib/clock-terminal-service.js. */
const A=require('../lib/authorization-service'),S=require('../lib/clock-terminal-service'),MAX=3e6;
async function raw(req){const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>MAX)throw Object.assign(Error('Demasiado grande.'),{status:413,terminal:true});chunks.push(c)}return Buffer.concat(chunks)}
async function handler(req,res,deps={}){res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');if(req.method!=='POST')return res.status(405).json({error:'Só POST.'});
 try{return res.status(200).json(await S.receive(deps.service||A.serviceContext(deps.env||process.env),req,await raw(req),deps.now))}
 catch(e){if(!e.terminal)console.error('[terminal-ponto]',String(e.message||e).slice(0,200));return res.status(e.terminal?e.status:503).json({error:e.terminal?e.message:'Serviço indisponível.'})}}
module.exports=handler;module.exports.config={api:{bodyParser:false}};module.exports.createHandler=deps=>(req,res)=>handler(req,res,deps);
