'use strict';
/* /.well-known/security.txt (RFC 9116): a quem avisar se alguém encontrar uma falha de segurança.
   Contacto = primeiro endereço de GS_ALERT_EMAILS (o mesmo dos avisos de erros) ou, sem ele, o CEO ativo. */
async function contact(env=process.env,deps={}){const EL=deps.errlog||require('./error-log');const first=String(env.GS_ALERT_EMAILS||'').split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).find(x=>/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(x));if(first)return first;
 try{const u=String(env.GS_FINANCE_DATABASE_URL||env.GS_IDENTITY_DATABASE_URL||env.DATABASE_URL||'');const db=deps.db||(u?(()=>{const {neon}=require('@neondatabase/serverless'),sql=neon(u);return{query:(q,p)=>sql.query(q,p)}})():null);if(!db)return'';return(await EL.recipients(db,{}))[0]||''}catch{return''}}
function text(email,now=new Date()){const exp=new Date(now.getTime()+180*864e5).toISOString().replace(/\.\d+Z$/,'Z');return(email?`Contact: mailto:${email}\n`:'')+`Expires: ${exp}\nPreferred-Languages: pt, en\n`}
module.exports={contact,text};
