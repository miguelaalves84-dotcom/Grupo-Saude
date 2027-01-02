'use strict';
/* API pública do site (gruposaude). O programa é a fonte única: clínicas, especialidades, acordos, vagas e equipa
   vêm dos mesmos dados que a equipa usa; o que é só do site (textos, notícias, fotografias, loja) fica em «siteContent»,
   gerido no programa pelo CEO/Administração (Site › Backoffice).
   - GET  ?resource=site-content      → conteúdos públicos (sem dados internos: sem preços de acordos, sem NIF de pessoas, sem notas).
   - POST ?resource=site-booking      → cria um «Pedido de consulta» com origem «Website» (call center trata).
   - POST ?resource=site-order         → encomenda do marketplace (lib/shop-service.js).
   - POST ?resource=site-application  → cria um candidato no Recrutamento (origem «Site»).
   - POST ?resource=site-review       → comentário do utente (código de uso único do convite por WhatsApp; fica pendente até o CEO/Administração aprovar).
   - POST ?resource=site-hit          → conta uma página vista (estatísticas, sem cookies nem dados pessoais: lib/site-stats.js).
   Segurança: desligado até GS_SITE_API_ENABLED=true; CORS só para os endereços em GS_SITE_ORIGINS (separados por vírgula);
   consentimento obrigatório; armadilha anti-robôs (campo escondido + tempo mínimo); limite por endereço IP e por dia. */
const {randomUUID,createHash}=require('node:crypto');
const St=require('./app-state-service');
const KEY_RATE='site_rate';
const LIMITS={perIpHour:5,perDay:300};
const fail=(m,status=400)=>Object.assign(Error(m),{status,siteDomain:true});
const enabled=env=>env.GS_SITE_API_ENABLED==='true';
const origins=env=>String(env.GS_SITE_ORIGINS||'').split(',').map(x=>x.trim().replace(/\/$/,'')).filter(Boolean);
const clip=(v,n)=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim().slice(0,n);
const yes=v=>v===true||/^(sim|yes|true|1)$/i.test(String(v||'').trim());
const phoneOk=p=>/^\+?[0-9 ()-]{9,20}$/.test(p)&&p.replace(/\D/g,'').length>=9;
const emailOk=e=>!e||/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e);

function systemActor(people){const ceo=(people||[]).find(p=>p.active!==false&&/^ceo$/i.test(String(p.role||'')));if(!ceo)throw fail('Serviço indisponível.',503);return{...ceo,active:true,permissions:{operation:true,bookings:true,hrManage:true,settings:true},system:'site'}}
async function readState(s){const a=systemActor(await s.people());const r=await St.read(s,a,0);return{a,state:r.state||{},revisions:r.revisions||{}}}
async function mutate(s,keys,fn){for(let i=0;i<5;i++){const {a,state,revisions}=await readState(s);const out=fn(state);const w=await St.write(s,a,{changes:keys.map(k=>({key:k,value:state[k]??[],rev:Number(revisions[k]||0)}))});if(!(w.conflicts||[]).length&&!(w.denied||[]).length)return out;if((w.denied||[]).length)throw fail('Serviço indisponível.',503)}throw fail('Tente de novo dentro de momentos.',409)}

/* ---------- conteúdos públicos: a mesma função que o backoffice usa para a pré-visualização ---------- */
/* Logótipos dos acordos: em vez da imagem embutida, cada um tem endereço próprio com o nome da entidade
   (/logos/acordos/<nome-da-entidade>.webp) — o nome do ficheiro é o da entidade (Google Imagens, «guardar imagem»). */
const LOGO_EXT={'image/webp':'webp','image/png':'png','image/jpeg':'jpg'},LOGO_MIME={webp:'image/webp',png:'image/png',jpg:'image/jpeg'};
const logoSlug=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'entidade';
const logoData=v=>/^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(v||''));
function logoPaths(c){const seen=new Set();return{...c,agreements:(c.agreements||[]).map(a=>{const m=logoData(a.logo);if(!m)return a;const k=logoSlug(a.name);if(seen.has(k))return a;seen.add(k);return{...a,logo:'/logos/acordos/'+k+'.'+LOGO_EXT[m[1]]}})}}
function logoFile(c,path){const m=/^\/logos\/acordos\/([a-z0-9-]+)\.(webp|png|jpg)$/.exec(path);if(!m)return null;const a=(c.agreements||[]).find(x=>logoSlug(x.name)===m[1]&&logoData(x.logo));const d=a&&logoData(a.logo);if(!d||LOGO_EXT[d[1]]!==m[2])return{status:404};return{status:200,name:a.name,mime:LOGO_MIME[m[2]],ext:m[2],bytes:Buffer.from(d[2],'base64')}}
/* Fotografias dos produtos: /produtos/<id>.webp */
const productPaths=c=>({...c,products:(c.products||[]).map(p=>{const m=logoData(p.photo);return m?{...p,photo:'/produtos/'+p.id+'.'+LOGO_EXT[m[1]]}:p})});
function productFile(state,path){const m=/^\/produtos\/([A-Za-z0-9_-]{1,60})\.(webp|png|jpg)$/.exec(path);if(!m)return null;const d=logoData((rawContent(state).products||[]).find(p=>p.id===m[1])?.photo);if(!d||LOGO_EXT[d[1]]!==m[2])return{status:404};return{status:200,mime:d[1],bytes:Buffer.from(d[2],'base64')}}
const rawContent=state=>require('../site-admin-core-v4').publicContent(state);
const content=state=>productPaths(logoPaths(rawContent(state)));
/* ---------- limites e anti-robôs ---------- */
const ipHash=(req,env)=>createHash('sha256').update(String(env.GS_SITE_RATE_SALT||'gs-site')+'|'+String(req.headers?.['x-real-ip']||String(req.headers?.['x-forwarded-for']||'').split(',')[0]||'?').trim()).digest('hex').slice(0,24);
async function rate(s,req,env,now=Date.now()){const r=(await s.query('select value from app_settings where key=$1',[KEY_RATE]))[0];let v={};try{v=r?(typeof r.value==='string'?JSON.parse(r.value):r.value)||{}:{}}catch{}
 const hour=Math.floor(now/3600e3),day=new Date(now).toISOString().slice(0,10),ip=ipHash(req,env);if(v.day!==day)v={day,total:0,ips:{}};if(v.hour!==hour){v.hour=hour;v.ips={}}
 if(v.total>=LIMITS.perDay)throw fail('Muitos pedidos hoje. Ligue-nos, por favor.',429);if((v.ips[ip]||0)>=LIMITS.perIpHour)throw fail('Muitos pedidos seguidos. Tente mais tarde ou ligue-nos.',429);
 v.total++;v.ips[ip]=(v.ips[ip]||0)+1;await s.query('insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do update set value=excluded.value,updated_at=now()',[KEY_RATE,JSON.stringify(v)])}
function antiBot(b){if(clip(b.website,200))throw fail('Pedido recusado.',400);const t=Number(b.startedAt);if(Number.isFinite(t)&&t>0&&Date.now()-t<2500)throw fail('Pedido recusado.',400)}

/* ---------- pedido de consulta ---------- */
function bookingRecord(state,b,at){const name=clip(b.name,120),phone=clip(b.phone,20),email=clip(b.email,200).toLowerCase();
 if(name.length<2)throw fail('Indique o seu nome.');if(!phoneOk(phone))throw fail('Indique um telefone válido.');if(!emailOk(email))throw fail('Email inválido.');
 if(b.consent!==true)throw fail('É preciso aceitar o tratamento dos dados para a clínica o contactar.');
 const clinic=(state.clinics||[]).find(c=>String(c.id)===String(b.clinic)&&c.active!==false);if(!clinic)throw fail('Escolha a clínica.');
 const desc=b.consentHealth===true?clip(b.description,600):'';
 const notes=['Pedido feito no site.',b.when?'Preferência: '+clip(b.when,80):'',b.period?'Período: '+clip(b.period,40):'',b.insurance?'Acordo/seguro: '+clip(b.insurance,120):'',desc?'Descrição (consentimento de saúde dado): '+desc:''].filter(Boolean).join(' · ');
 return{id:'r_site_'+randomUUID(),created:at,clinic:String(clinic.id),specialty:clip(b.specialty,120),doctor:'',name,phone,email,patientRef:'',notes,stage:'Novo pedido',owner:'',history:[{at,by:'Site',action:'Pedido recebido pelo site'}],source:'Website',unmetReason:'',recontactAt:'',contactAttempts:0,createdBy:'site',createdByRole:'Site',consent:{data:true,health:b.consentHealth===true,at,channel:'site'}}}
/* Vercel BotID (verificação invisível de que o pedido vem de um navegador verdadeiro; o site junta o cabeçalho em todos os POST
   para /api/v4-extensions). GS_SITE_BOTID: «block» recusa robôs; «off» não verifica; outro valor ou vazio = só regista (não bloqueia),
   para confirmar que funciona antes de ligar o bloqueio. Se a verificação falhar (rede, fora da Vercel), o pedido segue: as outras
   proteções (campo armadilha, tempo mínimo, limite por IP) continuam. */
const botMode=env=>{const m=String(env.GS_SITE_BOTID||'').trim().toLowerCase();return m==='block'||m==='off'?m:'observe'};
async function botVerdict(env,deps={}){if(botMode(env)==='off')return null;try{const r=await (deps.check||require('botid/server').checkBotId)();return {bot:!!r.isBot&&!r.isVerifiedBot,bypassed:!!r.bypassed}}catch(e){return {error:String(e&&e.message||e).slice(0,120)}}}
async function botGuard(env,what,deps={}){const v=await botVerdict(env,deps);if(!v)return;if(deps.tally){try{await deps.tally(v.error?'erro':v.bot?'robo':'pessoa')}catch{}}console.log('[site-botid] '+what+' '+(v.error?'erro: '+v.error:v.bot?'robô':'pessoa')+' modo='+botMode(env));
 if(v.bot&&botMode(env)==='block')throw fail('Não foi possível enviar o pedido. Tente de novo ou ligue para a clínica.',403)}
async function booking(s,req,b,env){await botGuard(env,'site-booking',{tally:k=>require('./site-stats').botTally((q,p)=>s.query(q,p),k)});antiBot(b);await rate(s,req,env);const at=new Date().toISOString();
 return mutate(s,['requests'],state=>{const r=bookingRecord(state,b,at);state.requests=Array.isArray(state.requests)?state.requests:[];const dup=state.requests.find(x=>String(x.phone||'').replace(/\D/g,'')===r.phone.replace(/\D/g,'')&&x.clinic===r.clinic&&Date.parse(at)-Date.parse(x.created||0)<12*3600e3&&x.source==='Website');if(dup)return{ok:true,id:dup.id,duplicate:true};state.requests.push(r);return{ok:true,id:r.id}})}

/* ---------- comentário do utente (convite por WhatsApp) ---------- */
const SA=()=>require('../site-admin-core-v4');
async function review(s,req,b,env){await botGuard(env,'site-review',{tally:k=>require('./site-stats').botTally((q,p)=>s.query(q,p),k)});antiBot(b);await rate(s,req,env);
 if(b.consent!==true)throw fail('É preciso aceitar o tratamento dos dados para enviar o comentário.');
 return mutate(s,['siteReviews','reviewInvites'],state=>{try{SA().addReview(state,{code:clip(b.code,40),name:clip(b.name,80),stars:Number(b.stars),text:clip(b.text,800),publish:b.publish===true});return{ok:true}}catch(e){if(e.siteAdmin)throw fail(e.message);throw e}})}
/* Página /opiniao/<código>: o servidor diz só se o código serve e de que clínica é (nada mais do convite sai daqui). */
function reviewInvite(state,path){const m=/^\/opiniao\/([A-Za-z0-9]{8,40})\/?$/.exec(path);if(!m)return null;const st=SA().inviteStatus(state,m[1]);return{code:m[1],ok:st.ok,reason:st.reason,clinic:st.clinic||''}}

/* Página /consulta/<código> (consulta online): só o que o utente precisa de ver; sem o nome dele nem os nomes dos exames. */
function onlineVisit(state,path,now=new Date()){const m=/^\/consulta\/([A-Za-z0-9]{8,60})\/?$/.exec(path);return m?{code:m[1],...require('../online-care-core-v4').patientView(state,m[1],now.toISOString())}:null}

/* ---------- candidatura ---------- */
async function application(s,req,b,env){await botGuard(env,'site-application',{tally:k=>require('./site-stats').botTally((q,p)=>s.query(q,p),k)});antiBot(b);await rate(s,req,env);const at=new Date().toISOString(),name=clip(b.name,120),email=clip(b.email,200).toLowerCase(),phone=clip(b.phone,20);
 if(name.length<2)throw fail('Indique o seu nome.');if(!email||!emailOk(email))throw fail('Indique um email válido.');if(phone&&!phoneOk(phone))throw fail('Telefone inválido.');if(b.consent!==true)throw fail('É preciso aceitar o tratamento dos dados para a candidatura.');
 return mutate(s,['candidates','jobOpenings'],state=>{const cands=Array.isArray(state.candidates)?state.candidates:[];const job=(state.jobOpenings||[]).find(o=>String(o.id)===String(b.jobId)&&o.status==='Aberta');const old=cands.find(c=>String(c.email||'').toLowerCase()===email);
  const note=clip(b.message,2000),entry={at,by:'Site',action:'Candidatura recebida pelo site'+(job?' · vaga '+job.title:'')};
  if(old){old.history=[...(old.history||[]),entry];if(note)old.notes=[old.notes,note].filter(Boolean).join('\n---\n').slice(0,6000);old.needsReview=true;old.updatedAt=at;state.candidates=cands;return{ok:true,id:old.id,merged:true}}
  const c={id:'cand_'+randomUUID(),name,email,phone,role:clip(b.role||job?.role||job?.title,120),clinic:clip(b.clinic||job?.clinicId,60),stage:'Candidatos',recruitmentVersion:2,needsReview:true,source:'Site',receivedAt:at,subject:job?'Vaga: '+job.title:'Candidatura espontânea (site)',notes:note,documents:[],history:[entry],notifications:[],revision:1,createdAt:at,updatedAt:at,consent:{at,channel:'site'}};
  if(job){job.candidateIds=[...(job.candidateIds||[]),c.id]}cands.push(c);state.candidates=cands;return{ok:true,id:c.id}})}

/* ---------- HTTP ---------- */
/* Se a base de dados falhar por momentos, as páginas do site continuam com os últimos conteúdos lidos (no máximo 24 horas).
   Só serve para mostrar páginas: pedidos e candidaturas continuam a exigir a base de dados. */
let good=null;
async function lastGood(read,s,res,now=Date.now()){try{const r=await read(s);good={state:r.state,at:now};return r}
 catch(e){if(!good||now-good.at>24*3600e3)throw e;console.error('[site] base de dados indisponível; a mostrar os últimos conteúdos:',String(e&&e.message||e).slice(0,160));res.degraded=true;return{state:good.state}}}
function cors(req,res,env){const o=String(req.headers?.origin||'').replace(/\/$/,'');if(o&&origins(env).includes(o)){res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','content-type');res.setHeader('Access-Control-Max-Age','600');return true}return!o}
async function http(req,res,env,deps={}){res.setHeader('X-Content-Type-Options','nosniff');const resource=String(req.query?.resource||'');
 if(!enabled(env))return res.status(503).json({error:'API do site ainda não ativa.'});
 if(resource==='site-page'&&(req.method==='GET'||req.method==='HEAD')){/* Site feito no servidor (páginas por clínica, sitemap, robots): ver lib/site-render.js */const SR=require('./site-render'),path=String(req.query?.path||'/').slice(0,200),base=SR.baseUrl(req,env);
  {const g=String(env.GS_SITE_GOOGLE_VERIFY||'').trim();/* ficheiro de verificação do Google Search Console (nome em GS_SITE_GOOGLE_VERIFY, ex.: google0123abcd.html) */if(/^google[0-9a-f]{8,32}\.html$/.test(g)&&(path==='/'+g||path==='/'+g.slice(0,-5))){/* a Vercel tira o «.html» (cleanUrls → 308 para /googleXXXX): responder nos dois */res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(200).send('google-site-verification: '+g)}}
  {const im=SR.siteImageFile(path);if(im){res.setHeader('Content-Type','image/webp');res.setHeader('Cache-Control','public, max-age=2592000, s-maxage=31536000, stale-while-revalidate=2592000');return res.status(200).send(im)}}
  if(path==='/robots.txt'){res.setHeader('Content-Type','text/plain; charset=utf-8');res.setHeader('Cache-Control','public, max-age=3600');return res.status(200).send(SR.robots(base))}
  const s=deps.context||require('./authorization-service').serviceContext(env);try{const {state}=deps.state?{state:deps.state}:await lastGood(deps.read||readState,s,res),c=content(state);res.setHeader('Cache-Control',res.degraded?'public, max-age=0, s-maxage=30':'public, max-age=60, s-maxage=300, stale-while-revalidate=86400');
   {const f=logoFile(rawContent(state),path);if(f){if(f.status!==200){res.setHeader('Content-Type','text/plain; charset=utf-8');return res.status(404).send('Imagem não encontrada.')}res.setHeader('Content-Type',f.mime);res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');res.setHeader('Content-Disposition',"inline; filename*=UTF-8''"+encodeURIComponent(f.name+'.'+f.ext));return res.status(200).send(f.bytes)}}
   {const f=productFile(state,path);if(f){if(f.status!==200){res.setHeader('Content-Type','text/plain; charset=utf-8');return res.status(404).send('Imagem não encontrada.')}res.setHeader('Content-Type',f.mime);res.setHeader('Cache-Control','public, max-age=600, s-maxage=3600, stale-while-revalidate=604800');return res.status(200).send(f.bytes)}}
   if(path==='/sitemap.xml'){res.setHeader('Content-Type','application/xml; charset=utf-8');return res.status(200).send(SR.sitemap(c,base))}
   {const to=SR.redirect(c,path);/* endereços antigos (/clinicas/<id>) → novos (/<localidade>), permanente */if(to){res.setHeader('Location',to);return res.status(301).end()}}
   const inv=reviewInvite(state,path),visit=onlineVisit(state,path);if(inv||visit)res.setHeader('Cache-Control','private, no-store');
   const r=SR.page(deps.template||require('./site-template'),c,path,base,{review:inv,visit});res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(r.status).send(r.html)}catch(e){if(e.siteDomain)return res.status(e.status||400).send('Indisponível.');throw e}}
 const allowed=cors(req,res,env);if(req.method==='OPTIONS')return res.status(allowed?204:403).end();if(!allowed)return res.status(403).json({error:'Origem não autorizada.'});
 const s=deps.context||require('./authorization-service').serviceContext(env);
 try{if(resource==='site-content'&&req.method==='GET'){const {state}=await readState(s);res.setHeader('Cache-Control','public, max-age=120, s-maxage=300');return res.status(200).json(content(state))}
  if(req.method!=='POST')return res.status(405).json({error:'Método inválido.'});res.setHeader('Cache-Control','no-store');
  const b=req.body&&typeof req.body==='object'?req.body:{};
  if(resource==='site-exam'){/* exame para uma consulta online: só com o código da consulta (lib/online-care-service.js) */await botGuard(env,'site-exam');antiBot(b);return res.status(200).json(await require('./online-care-service').upload(s,b,env))}
  if(resource==='site-care'){/* o utente aceita a consulta online na sua página */await botGuard(env,'site-care');antiBot(b);return res.status(200).json(await require('./online-care-service').accept(s,b))}
  if(Buffer.byteLength(JSON.stringify(b))>20000)return res.status(413).json({error:'Pedido demasiado grande.'});
  if(resource==='site-hit'){/* estatísticas do site: ver lib/site-stats.js (sem cookies nem dados pessoais) */const SS=require('./site-stats');try{await SS.record((q,p)=>s.query(q,p),SS.hit(b,req.headers?.['user-agent'],req.headers?.['x-forwarded-host']||req.headers?.host))}catch{}return res.status(204).end()}
  if(resource==='site-booking')return res.status(200).json(await booking(s,req,b,env));
  if(resource==='site-order'){/* encomenda do marketplace: lib/shop-service.js */await botGuard(env,'site-order',{tally:k=>require('./site-stats').botTally((q,p)=>s.query(q,p),k)});antiBot(b);await rate(s,req,env);return res.status(200).json(await require('./shop-service').order(s,b,env))}
  if(resource==='site-review')return res.status(200).json(await review(s,req,b,env));
  if(resource==='site-application')return res.status(200).json(await application(s,req,b,env));
  return res.status(404).json({error:'Recurso desconhecido.'})}
 catch(e){return res.status(e.siteDomain?e.status:500).json({error:e.siteDomain?e.message:'Erro interno. Tente de novo ou ligue-nos.'})}}
module.exports={productFile,mutate,onlineVisit,systemActor,review,reviewInvite,lastGood,botMode,botVerdict,botGuard,http,content,logoPaths,logoFile,readState,bookingRecord,booking,application,cors,origins,enabled,LIMITS};
