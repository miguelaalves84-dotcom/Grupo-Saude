'use strict';
/* Emails automáticos do programa saem de uma caixa «não responder» (gruposaude.noreply@gmail.com).
   Cada email termina com o aviso para não responder e com os contactos certos para cada assunto.
   Ligar: GS_NOREPLY_MAIL_USER + GS_NOREPLY_MAIL_APP_PASSWORD (palavra-passe de aplicação do Gmail).
   Enquanto não estiver ligada, o email sai da caixa de origem (como antes), já com o rodapé. */
const EMAIL=/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i;
const SITE='gruposaude.website';
function config(env){const user=String(env?.GS_NOREPLY_MAIL_USER||'').trim().toLowerCase(),pass=String(env?.GS_NOREPLY_MAIL_APP_PASSWORD||'').replace(/\s+/g,'');return{user,pass,ready:EMAIL.test(user)&&pass.length>=16}}
/* Contactos do rodapé. clinics: [{name,email,active}] da tabela de clínicas. */
function contacts(env,clinics=[]){const rh=String(env?.GS_RH_MAIL_USER||'').trim().toLowerCase(),docs=String(env?.GS_DOCS_MAIL_USER||'').trim().toLowerCase();
 return{rh:EMAIL.test(rh)?rh:'',docs:EMAIL.test(docs)?docs:'',clinics:(Array.isArray(clinics)?clinics:[]).filter(c=>c&&c.active!==false&&c.operational!==false&&!c.virtual&&c.id!=='administracao'&&EMAIL.test(String(c.email||'').trim())).map(c=>({name:String(c.name||'').trim().slice(0,80),email:String(c.email).trim().toLowerCase()}))}}
function footer(k){const lines=['','—','Este email foi enviado automaticamente. Por favor, não responda a este email: as respostas não são lidas.','','Para falar connosco, escreva para o email certo:'];
 if(k.rh)lines.push('• Recursos Humanos — '+k.rh+'\n  Candidaturas, entrevistas, férias, faltas, horários e documentos do trabalhador.');
 if(k.docs)lines.push('• Documentos — '+k.docs+'\n  Faturas, recibos e documentos de fornecedores.');
 lines.push('• Marcação de consultas — escreva para o email da clínica onde quer ser atendido'+(k.clinics.length?':':'')+(k.clinics.length?'\n'+k.clinics.map(c=>'  '+c.name+' — '+c.email).join('\n'):'')+'\n  ou faça o pedido em '+SITE+'.');
 return lines.join('\n')}
/* Frases antigas (ou modelos gravados) que pediam para responder passam a indicar os contactos do fim. */
function clean(text){return String(text||'').replace(/(^|[^o]\s)responda a este email/gim,(m,a)=>a+'escreva para o email indicado no fim desta mensagem').replace(/\n{3,}/g,'\n\n').trimEnd()}
function compose(text,k){return clean(text)+'\n'+footer(k)}
async function clinicsOf(s){try{const r=(await s.query('select value from app_settings where key=$1',['appstate:clinics']))[0];const v=r?(typeof r.value==='string'?JSON.parse(r.value):r.value):null;return Array.isArray(v?.v)?v.v:Array.isArray(v)?v:[]}catch{return[]}}
async function transport(c){const nodemailer=require('nodemailer');return nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:c.user,pass:c.pass},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000})}
/* Envia um email automático. fallback = {user,pass,name} da caixa de origem (usada só se o noreply não estiver ligado). */
async function send(env,{to,subject,text,inReplyTo,attachments},{fallback,clinics=[],deps={}}={}){
 const n=config(env),k=contacts(env,clinics),body=compose(text,k),useNoreply=n.ready,box=useNoreply?n:fallback;
 if(!box||!box.user||!box.pass)throw Object.assign(Error('Caixa de envio por configurar.'),{code:'NO_MAILBOX'});
 const msg={from:{name:useNoreply?'Grupo Saúde (não responder)':(fallback.name||'Grupo Saúde'),address:box.user},to,subject,text:body,...(inReplyTo?{inReplyTo,references:inReplyTo}:{}),...(attachments?{attachments}:{})};
 const t=deps.transport?await deps.transport(box):await transport(box);const r=await t.sendMail(msg);return{id:r?.messageId||'',from:box.user,noreply:useNoreply}}
module.exports={config,contacts,footer,compose,clean,clinicsOf,send,SITE};
