'use strict';
/* Verificação das caixas (só CEO): entra no Gmail de cada caixa e sai, sem ler, enviar ou apagar nada.
   Devolve «ok» ou o motivo (palavra-passe recusada, sem ligação…), nunca a palavra-passe. */
const Docs=require('./docs-mail-service'),Backup=require('./backup-mail-service');
function reason(e){const t=String(e?.responseText||e?.response||e?.message||e?.code||'');if(/auth|credential|username and password|535|invalid login|AUTHENTICATIONFAILED/i.test(t))return'Palavra-passe de aplicação recusada pelo Gmail (confirme a verificação em 2 passos e as 16 letras).';if(/timeout|ENOTFOUND|ECONN|network/i.test(t))return'Sem ligação ao Gmail. Tente de novo.';return'Falhou: '+t.slice(0,120)}
async function imapLogin(c){const {ImapFlow}=require('imapflow');const cl=new ImapFlow({host:'imap.gmail.com',port:993,secure:true,auth:{user:c.user,pass:c.pass},logger:false});await cl.connect();await cl.logout().catch(()=>{})}
async function smtpVerify(c){const t=require('nodemailer').createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:c.user,pass:c.pass}});await t.verify()}
async function check(env,deps={}){const out={};
 for(const [name,cfg] of [['documentos',Docs.config(env)],['backup',Backup.config(env)]]){if(!cfg.user){out[name]={estado:'Sem endereço configurado'};continue}if(!cfg.ready){out[name]={endereco:cfg.user,estado:'Falta a palavra-passe de aplicação'};continue}
  const r={endereco:cfg.user,ligada:cfg.enabled};try{await (deps.imap||imapLogin)(cfg);r.receber='ok'}catch(e){r.receber=reason(e)}try{await (deps.smtp||smtpVerify)(cfg);r.enviar='ok'}catch(e){r.enviar=reason(e)}r.estado=r.receber==='ok'&&r.enviar==='ok'?'OK':'Com problemas';out[name]=r}
 return out}
module.exports={check,reason};
