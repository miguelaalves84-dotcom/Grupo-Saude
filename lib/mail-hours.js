'use strict';
/* Horário das leituras de email e notificações agendadas (GS_MAIL_HOURS, ex.: "8-21" = das 8h às 21h, hora de Lisboa).
   Fora do horário a tarefa responde logo, sem tocar na base de dados, para ela poder adormecer (gasta menos).
   Sem GS_MAIL_HOURS corre sempre. */
function window_(env){const m=/^(\d{1,2})-(\d{1,2})$/.exec(String(env.GS_MAIL_HOURS||'').trim());if(!m)return null;const a=+m[1],b=+m[2];return a>=0&&b<=24&&a<b?[a,b]:null}
function lisbonHour(now){return Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',hourCycle:'h23'}).format(now))}
function outside(env,now=new Date()){const w=window_(env);if(!w)return null;const h=lisbonHour(now);return h>=w[0]&&h<w[1]?null:{status:'Fora do horário',horario:`${w[0]}h–${w[1]}h (Lisboa)`}}
module.exports={outside,lisbonHour};
