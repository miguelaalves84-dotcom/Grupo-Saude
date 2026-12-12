'use strict';
/* Verificação diária automática (chamada 1×/dia pelo agendamento, como os outros trabalhos).
   Abre as páginas públicas do programa (e do site, quando houver domínio em GS_SITE_PUBLIC_URL), confirma que cada
   ficheiro que a página pede existe, que a base de dados responde e que nada está lento. Não entra com sessão.
   Se algo falhar, regista um erro em «errlog»: o trabalho «avisos de erros» envia o email (GS_ALERT_EMAILS + CEO). */
const SLOW_MS=4000,MAX_ASSETS=60;
const base=env=>String(env.GS_PUBLIC_URL||'https://gruposaude.online').replace(/\/$/,'');
async function get(url,deps,method='GET'){const f=deps.fetch||fetch,t=Date.now();try{const r=await f(url,{method,redirect:'follow',headers:{'user-agent':'GrupoSaude-verificacao-diaria'},signal:AbortSignal.timeout(15000)});const body=method==='GET'?await r.text():'';return{status:r.status,ms:Date.now()-t,body}}catch(e){return{status:0,ms:Date.now()-t,body:'',err:String(e?.name||'erro')}}}
function assetsOf(html,origin){const out=new Set();for(const m of html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)=["']([^"'#?]+)/gi)){const u=m[1];if(/^(https?:)?\/\//i.test(u)&&!u.startsWith(origin))continue;if(/^(data|mailto|tel):/i.test(u))continue;out.add(new URL(u,origin+'/').href)}return[...out].slice(0,MAX_ASSETS)}
async function checkPage(url,must,deps,problems,report){const r=await get(url,deps);report.push({url,status:r.status,ms:r.ms});
 if(r.status!==200){problems.push(`${url} respondeu ${r.status||r.err}`);return}
 if(r.ms>SLOW_MS)problems.push(`${url} lento (${(r.ms/1000).toFixed(1)} s)`);
 for(const m of must)if(!r.body.includes(m))problems.push(`${url} sem o conteúdo esperado («${m}»)`);
 const origin=new URL(url).origin;for(const a of assetsOf(r.body,origin)){const x=await get(a,deps,'HEAD');if(x.status!==200)problems.push(`${a.replace(origin,'')} respondeu ${x.status||x.err}`)}}
async function run(env=process.env,deps={}){const EL=deps.errlog||require('./error-log');const problems=[],report=[],B=base(env);
 await checkPage(B+'/',['<title'],deps,problems,report);
 for(const p of['/manifest.webmanifest','/robots.txt']){const r=await get(B+p,deps);report.push({url:B+p,status:r.status,ms:r.ms});if(r.status!==200)problems.push(`${p} respondeu ${r.status||r.err}`)}
 const h=await (deps.health||EL.health)(env,deps);if(!h.ok)problems.push('Base de dados sem resposta');else if(h.ms>SLOW_MS)problems.push(`Base de dados lenta (${(h.ms/1000).toFixed(1)} s)`);
 const site=String(env.GS_SITE_PUBLIC_URL||'').replace(/\/$/,'');if(site)await checkPage(site+'/',['<title'],deps,problems,report);
 for(const p of problems)await EL.record(new Error(p),'verificação diária',env,deps);
 return{ok:!problems.length,problems,checked:report.length}}
module.exports={run,assetsOf,SLOW_MS};
