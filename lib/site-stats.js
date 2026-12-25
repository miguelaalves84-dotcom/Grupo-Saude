'use strict';
/* Estatísticas do site, contadas pelo próprio site (sem cookies, sem IP, sem dados pessoais).
   Cada página vista envia { p: caminho, r: endereço de origem, m: telemóvel?, s: 1.ª página desta visita? }.
   Guarda-se só a soma por mês, numa linha de app_settings («site_stats:AAAA-MM»):
     d: { 'AAAA-MM-DD': { v: visitas, pv: páginas vistas } }   p: { caminho: páginas vistas }
     r: { google|bing|facebook|instagram|whatsapp|linkedin|outro|direto: visitas }   dev: { mobile|desktop: visitas }
   O somatório é feito na base de dados (uma só instrução), para não perder contagens com muitos pedidos ao mesmo tempo.
   Robôs (Google, Bing, etc.) não contam. */
const BOT=/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|pingdom|uptime|curl|wget|python|node-fetch|axios|go-http|java\//i;
const SOURCES=['google','bing','facebook','instagram','whatsapp','linkedin','outro','direto'];
const key=d=>'site_stats:'+d.slice(0,7);
function source(ref,host){let h='';try{h=new URL(String(ref||'')).hostname.toLowerCase()}catch{return'direto'}
 if(!h||h===String(host||'').toLowerCase().split(':')[0])return'direto';
 if(/(^|\.)google\./.test(h))return'google';if(/(^|\.)bing\.com$/.test(h))return'bing';
 if(/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(h))return'facebook';if(/(^|\.)instagram\.com$/.test(h))return'instagram';
 if(/(^|\.)(whatsapp\.com|wa\.me)$/.test(h))return'whatsapp';if(/(^|\.)(linkedin\.com|lnkd\.in)$/.test(h))return'linkedin';return'outro'}
/* Caminho limpo: só minúsculas, números, hífens e barras; sem parâmetros. Outros caminhos não contam. */
function cleanPath(p){const x=String(p||'').split(/[?#]/)[0].toLowerCase().replace(/\/+$/,'')||'/';return/^\/[a-z0-9\-/]{0,120}$/.test(x)&&!/^\/(api|admin|consulta)(\/|$)/.test(x)?x:''}
function hit(b,ua,host,now=new Date()){if(BOT.test(String(ua||'')))return null;const path=cleanPath(b?.p);if(!path)return null;
 const day=now.toISOString().slice(0,10),first=b?.s===1||b?.s===true;
 return{key:key(day),day,path,first,src:first?source(b?.r,host):'',dev:first?(b?.m===1||b?.m===true?'mobile':'desktop'):''}}
const EMPTY=JSON.stringify({d:{},p:{},r:{},dev:{}});
async function record(query,h){if(!h)return false;
 /* jsonb_set só cria a última chave do caminho: os grupos d/p/r/dev já existem desde a criação da linha. */
 const inc=(expr,path)=>`jsonb_set(${expr},'${path}',to_jsonb(coalesce((app_settings.value#>>'${path}')::bigint,0)+1),true)`;
 let e=`jsonb_set(app_settings.value,'{d,${h.day}}',coalesce(app_settings.value#>'{d,${h.day}}','{}'::jsonb),true)`;
 e=`jsonb_set(${e},array['p',$3::text],to_jsonb(coalesce((app_settings.value->'p'->>$3)::bigint,0)+1),true)`;
 e=inc(e,`{d,${h.day},pv}`);
 if(h.first){e=inc(e,`{d,${h.day},v}`);e=inc(e,`{r,${h.src}}`);e=inc(e,`{dev,${h.dev}}`)}
 const first=JSON.stringify({d:{[h.day]:{pv:1,...(h.first?{v:1}:{})}},p:{[h.path]:1},r:h.first?{[h.src]:1}:{},dev:h.first?{[h.dev]:1}:{}});
 await query(`insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do update set value=${e},updated_at=now()`,[h.key,first,h.path]);return true}
/* Leitura para o programa: os últimos N meses (do mais recente para o mais antigo). */
async function read(query,months=6,now=new Date()){const keys=[];for(let i=0;i<Math.min(Math.max(months,1),24);i++){const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,1));keys.push(key(d.toISOString()))}
 const rows=await query('select key,value from app_settings where key = any($1)',[keys]);const by=Object.fromEntries(rows.map(r=>[r.key,typeof r.value==='string'?JSON.parse(r.value):r.value]));
 return keys.map(k=>({month:k.slice(11),...(by[k]||JSON.parse(EMPTY))}))}
/* Verificação anti-robôs (Vercel BotID) nos formulários do site: soma por mês em bt: { pessoa|robo|erro: pedidos }.
   Serve para ver se pessoas verdadeiras passam antes de ligar o bloqueio (GS_SITE_BOTID=block). */
const BT=['pessoa','robo','erro'];
async function botTally(query,kind,now=new Date()){if(!BT.includes(kind))return false;const k=key(now.toISOString());
 const e=`jsonb_set(jsonb_set(app_settings.value,'{bt}',coalesce(app_settings.value->'bt','{}'::jsonb),true),'{bt,${kind}}',to_jsonb(coalesce((app_settings.value#>>'{bt,${kind}}')::bigint,0)+1),true)`;
 await query(`insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do update set value=${e},updated_at=now()`,[k,JSON.stringify({d:{},p:{},r:{},dev:{},bt:{[kind]:1}})]);return true}
module.exports={hit,record,read,source,cleanPath,botTally,BT,BOT,SOURCES};
