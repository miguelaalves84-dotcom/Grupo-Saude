'use strict';
/* Pesquisa mensal de preços (dia 5): para cada produto da lista do Stock procura na internet (Brave Search, crédito grátis)
   lojas com o mesmo produto, lê o preço publicado nas páginas (dados de produto da própria loja) e compara com o preço atual.
   Nunca muda preços nem fornecedores: guarda um relatório para a Administração e o CEO decidirem.
   Sem a chave BRAVE_SEARCH_API_KEY o relatório fica «Desligada» e só verifica as páginas já guardadas nos produtos. */
const PREFIX='appstate:',KEY='stockPrices',LEDGERS='stockLedgers';
const MAX_QUERIES=900;/* fica abaixo das cerca de 1000 pesquisas do crédito grátis mensal */
const RESULTS_PER_PRODUCT=3,PAGE_BYTES=1500000,PAGE_MS=6000,BUDGET_MS=180000,SEARCH_MS=10000,PRODUCT_MS=40000;
/* Limites de tempo: o servidor corta aos 300 s. Os testes podem encurtá-los (opts.limits). */
let LIMITS={search:SEARCH_MS,product:PRODUCT_MS,budget:BUDGET_MS};
const parse=v=>typeof v==='string'?JSON.parse(v):v;
const lisbon=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();

/* só páginas públicas https/http com nome de domínio (nunca endereços internos ou IP) */
function safeUrl(u){try{const x=new URL(String(u));if(!['https:','http:'].includes(x.protocol)||x.username||x.password||x.port&&!['80','443'].includes(x.port))return null;const h=x.hostname.toLowerCase();if(!h.includes('.')||/^[\d.]+$/.test(h)||h.includes(':')||/(^|\.)(localhost|local|internal|lan|home|corp)$/.test(h))return null;return x.toString()}catch{return null}}

function toCents(v){if(v===null||v===undefined)return null;let s=String(v).trim().replace(/[^\d.,]/g,'');if(!s)return null;if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(s.includes(','))s=s.replace(',','.');const n=Number(s);return Number.isFinite(n)&&n>0&&n<1000000?Math.round(n*100):null}

/* preço publicado na página: dados de produto (JSON-LD «offers»), meta product:price / og:price ou itemprop="price"; só euros */
/* Lê o preço da página, do formato mais fiável para o menos fiável; usa o primeiro que der resultado.
   1) dados organizados (JSON-LD «Offer»)  2) etiquetas meta (og/product)  3) itemprop="price" (PrestaShop e outros)
   4) data-price-amount (Magento)  5) preço principal do WooCommerce. Nos formatos 3–5 conta o primeiro preço da página
   (o do produto), não o mais baixo, para não apanhar portes ou produtos relacionados. Só euros. */
const VAT=0.23,VAT_ES=0.21,EXCL=/(?:s\/|sem|sin|\+|excl\.?|exclui|excluindo|n[aã]o\s+inclui)\s*(?:o\s+|el\s+)?IVA|IVA\s*(?:n[aã]o\s+inclu[ií]do|no\s+inclu[ií]do|exclu[ií]do|excl\.?)|impuestos\s+no\s+incluidos|\bex\.?\s*VAT\b|\bexcl\.?\s*VAT\b/i,INCL=/(?:c\/|com|con|incl\.?|inclui|incluindo|incluye)\s*(?:o\s+|el\s+)?IVA|impuestos\s+incluidos|IVA\s*(?:inclu[ií]do|incl\.?)(?!\w)|\bincl\.?\s*VAT\b/i;
/* IVA do preço: primeiro o que a página diz junto ao preço, depois a página toda. Só conta se for claro (uma das duas). */
function vatNear(txt){const t=String(txt).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ');const e=EXCL.test(t),i=INCL.test(t);return e&&!i?'excl':i&&!e?'incl':'unknown'}
/* Preço da página com IVA: {cents (com IVA quando se sabe), rawCents (como está na loja), vat:'incl'|'excl'|'unknown'} */
function extractOffer(html,country='PT'){html=String(html);const r=extractPrices(html,true);if(!r.cents.length)return null;let vat=r.vatLd||'unknown';if(vat==='unknown'&&r.at>=0)vat=vatNear(html.slice(r.at,r.at+r.len+220));if(vat==='unknown')vat=vatNear(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi,' '));const raw=r.cents[0];if(country==='ES')return{rawCents:raw,vat,cents:vat==='excl'?Math.round(raw*(1+VAT)):vat==='incl'?Math.round(raw/(1+VAT_ES)*(1+VAT)):raw};return{rawCents:raw,vat,cents:vat==='excl'?Math.round(raw*(1+VAT)):raw}}

function extractPrices(html,detail){html=String(html);let at=-1,len=0,vatLd=null;const done=(arr)=>detail?{cents:arr,at,len,vatLd}:arr;const tier=[],push=(arr,price,cur)=>{if(cur&&!/^(EUR|€)$/i.test(String(cur).trim()))return;const c=toCents(price);if(c)arr.push(c)};
 const ld=[];for(const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){let j;try{j=JSON.parse(m[1].trim())}catch{continue}const walk=(n,d=0)=>{if(!n||d>8)return;if(Array.isArray(n))return n.forEach(x=>walk(x,d+1));if(typeof n!=='object')return;const t=[].concat(n['@type']||[]).map(String);if(t.some(x=>/Offer$/i.test(x))){if(n.price!==undefined)push(ld,n.price,n.priceCurrency);if(n.lowPrice!==undefined)push(ld,n.lowPrice,n.priceCurrency);if(n.priceSpecification)[].concat(n.priceSpecification).forEach(p=>{if(!p)return;push(ld,p.price,p.priceCurrency||n.priceCurrency);if(p.valueAddedTaxIncluded===true||p.valueAddedTaxIncluded==='true')vatLd='incl';if(p.valueAddedTaxIncluded===false||p.valueAddedTaxIncluded==='false')vatLd='excl'})}for(const k of Object.keys(n))if(k!=='@context')walk(n[k],d+1)};walk(j)}
 if(ld.length)return done([...new Set(ld)].sort((a,b)=>a-b));
 const meta=(prop)=>{const r=new RegExp('<meta[^>]+(?:property|name|itemprop)=["\']'+prop+'["\'][^>]*content=["\']([^"\']+)["\']|<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name|itemprop)=["\']'+prop+'["\']','i'),m=html.match(r);return m?(m[1]||m[2]):null};
 const euroPage=/€|&euro;|EUR/i.test(html);
 const mp=meta('product:price:amount')||meta('og:price:amount');if(mp){push(tier,mp,meta('product:price:currency')||meta('og:price:currency'));if(tier.length)return done(tier)}
 const cur=meta('priceCurrency')||(html.match(/itemprop=["']priceCurrency["'][^>]*content=["']([^"']+)["']/i)||[])[1]||(euroPage?'EUR':'?');
 const ip=html.match(/<[^>]+itemprop=["']price["'][^>]*content=["']([^"']+)["']/i)||html.match(/<[^>]+content=["']([^"']+)["'][^>]*itemprop=["']price["']/i)||html.match(/<[^>]+itemprop=["']price["'][^>]*>\s*([^<]{1,30})</i);
 if(ip){push(tier,ip[1],cur);if(tier.length){at=ip.index;len=ip[0].length;return done(tier)}}
 const mg=html.match(/data-price-amount=["']([\d.,]+)["']/i);if(mg&&euroPage){push(tier,mg[1]);if(tier.length){at=mg.index;len=mg[0].length;return done(tier)}}
 const woo=html.match(/<(?:p|span|div)[^>]+class=["'][^"']*\bprice\b[^"']*["'][^>]*>[\s\S]{0,400}?woocommerce-Price-amount[^>]*>(?:\s*<bdi>)?\s*([\d.,\s]+?)\s*(?:&nbsp;|\s)*<span[^>]*woocommerce-Price-currencySymbol[^>]*>\s*(€|&euro;)/i);
 if(woo){push(tier,woo[1]);if(tier.length){at=woo.index;len=woo[0].length;return done(tier)}}
 return done([])}

/* Pesquisa em Espanha: usa o «Nome em espanhol» do produto; se não houver, traduz as palavras mais comuns do material clínico. */
const ES_WORDS={gel:'gel',ultrassom:'ultrasonidos',ultrassons:'ultrasonidos',ecografia:'ecografía',litro:'litro',litros:'litros',luva:'guante',luvas:'guantes',nitrilo:'nitrilo',latex:'látex',compressa:'gasa',compressas:'gasas',gaze:'gasa',seringa:'jeringa',seringas:'jeringas',agulha:'aguja',agulhas:'agujas',algodao:'algodón',alcool:'alcohol',desinfetante:'desinfectante',desinfectante:'desinfectante',mascara:'mascarilla',mascaras:'mascarillas',papel:'papel',marquesa:'camilla',rolo:'rollo',rolos:'rollos',lencol:'sábana',lencois:'sábanas',ligadura:'venda',ligaduras:'vendas',adesivo:'esparadrapo',penso:'apósito',pensos:'apósitos',toalhetes:'toallitas',eletrodo:'electrodo',eletrodos:'electrodos',elettrodos:'electrodos',creme:'crema',oleo:'aceite',massagem:'masaje',frio:'frío',quente:'caliente',termometro:'termómetro',tesoura:'tijeras',pinca:'pinza',pincas:'pinzas',sem:'sin',caixa:'caja',embalagem:'envase',descartavel:'desechable',descartaveis:'desechables',esterilizado:'esterilizado',esterilizados:'esterilizados',fita:'cinta',acupunctura:'acupuntura',acupuntura:'acupuntura',cotonetes:'bastoncillos',lixivia:'lejía',sabonete:'jabón',liquido:'líquido',maos:'manos',para:'para',de:'de',com:'con'};
function esText(p){if(p.nameEs)return String(p.nameEs).replace(/["“”«»]/g,' ').replace(/\s+/g,' ').trim()+' precio';const t=searchText({name:p.name,reference:p.reference}).replace(/ preço$/,'');return t.split(' ').map(w=>{const k=norm(w);return ES_WORDS[k]||w}).join(' ')+' precio'}

/* Texto da pesquisa: sem aspas (as lojas escrevem o nome de muitas formas), com a grafia corrigida e as unidades por extenso. */
function searchText(p){let t=String(p.name||'').replace(/["“”«»]/g,' ').replace(/\bultra[\s-]?som\b/gi,'ultrassom').replace(/\b(\d+(?:[.,]\d+)?)\s*l\b/gi,'$1 litros').replace(/\b(\d+(?:[.,]\d+)?)\s*ml\b/gi,'$1 ml').replace(/\b(\d+(?:[.,]\d+)?)\s*kg\b/gi,'$1 kg').replace(/\s+/g,' ').trim();
 if(p.reference&&!/^NOVO-/i.test(p.reference))t+=' '+p.reference;return t+' preço'}

/* lista única de produtos de todas as clínicas (mesma referência = mesmo produto), com o preço atual mais baixo e as páginas guardadas */
function catalog(ledgers,today){const map=new Map();for(const [cid,l] of Object.entries(ledgers&&typeof ledgers==='object'?ledgers:{})){const marked=new Set((Array.isArray(l?.categories)?l.categories:[]).filter(c=>c&&c.priceSearch===true&&c.active!==false).map(c=>c.id));for(const p of Array.isArray(l?.products)?l.products:[]){if(!p||p.active===false||!p.name||!marked.has(p.categoryId))continue;const key=norm(p.reference||p.name);const x=map.get(key)||{key,name:p.name,nameEs:'',reference:p.reference||'',unit:p.unit||'un',clinics:[],currentCents:null,currentSupplier:'',links:[]};x.clinics.push(cid);if(!x.nameEs&&p.nameEs)x.nameEs=String(p.nameEs);for(const sp of Array.isArray(p.supplierPrices)?p.supplierPrices:[]){if(!(sp?.unitCostCents>0)||sp.validFrom>today||sp.validUntil&&sp.validUntil<today)continue;if(x.currentCents===null||sp.unitCostCents<x.currentCents){x.currentCents=sp.unitCostCents;x.currentSupplier=(Array.isArray(l.suppliers)?l.suppliers:[]).find(s=>s.id===sp.supplierId)?.name||''}}for(const k of Array.isArray(p.links)?p.links:[]){const u=safeUrl(k?.url||k);if(u&&!x.links.includes(u))x.links.push(u)}map.set(key,x)}}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt'))}

async function page(fetchImpl,url){const u=safeUrl(url);if(!u)return null;const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),PAGE_MS);try{const r=await fetchImpl(u,{signal:ctl.signal,redirect:'follow',headers:{'accept':'text/html','accept-language':'pt-PT,pt;q=0.9','user-agent':'Mozilla/5.0 (compatible; GrupoSaudePrecos/1.0)'}});if(!r.ok||!String(r.headers?.get?.('content-type')||'text/html').includes('html'))return null;const t=await r.text();return t.length>PAGE_BYTES?t.slice(0,PAGE_BYTES):t}catch{return null}finally{clearTimeout(timer)}}

/* O Brave usa «pt-pt» (não «pt»). Se recusar os parâmetros (400/422), tenta de novo só com o texto da pesquisa. */
async function search(fetchImpl,key,q,ms=SEARCH_MS,country='PT'){const ask=async(params)=>{const u='https://api.search.brave.com/res/v1/web/search?'+new URLSearchParams(params);const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),ms);try{return await fetchImpl(u,{signal:ctl.signal,headers:{accept:'application/json','X-Subscription-Token':key}})}catch{throw Object.assign(Error('Pesquisa indisponível.'),{code:'DOWN',detail:ctl.signal.aborted?'sem resposta em '+Math.round(ms/1000)+' s':'sem ligação'})}finally{clearTimeout(timer)}};
 const count=String(RESULTS_PER_PRODUCT+2);let r=await ask(country==='ES'?{q,country:'ES',search_lang:'es',count}:{q,country:'PT',search_lang:'pt-pt',count});if(r.status===400||r.status===422)r=await ask({q,count});if(r.status===401||r.status===403)throw Object.assign(Error('Chave da pesquisa recusada.'),{code:'KEY'});if(r.status===429)throw Object.assign(Error('Limite de pesquisas atingido.'),{code:'LIMIT'});if(!r.ok)throw Object.assign(Error('Pesquisa indisponível.'),{code:'DOWN',detail:'código '+r.status});const j=await r.json();return (j?.web?.results||[]).map(x=>({url:safeUrl(x.url),title:String(x.title||'').slice(0,160)})).filter(x=>x.url)}

/* Se um produto demorar mais do que o limite, segue para o próximo (o pedido lento é abandonado). */
function withLimit(promise,ms,onLate){let t;return Promise.race([promise,new Promise(res=>{t=setTimeout(()=>res(onLate()),ms)})]).finally(()=>clearTimeout(t))}

/* Procura num país (PT: pesquisa + páginas guardadas no produto; ES: só pesquisa) e devolve as ofertas com IVA de 23%, da mais barata para a mais cara. */
async function offersIn(fetchImpl,env,p,report,country){const pages=country==='PT'?p.links.map(url=>({url,title:'Página guardada no produto',saved:true})):[];let searched=false;
 if(env.BRAVE_SEARCH_API_KEY&&report.used<MAX_QUERIES){report.used++;searched=true;try{for(const r of await search(fetchImpl,env.BRAVE_SEARCH_API_KEY,country==='ES'?esText(p):searchText(p),LIMITS.search,country))if(!pages.some(x=>x.url===r.url))pages.push(r)}catch(e){if(e.code==='KEY'||e.code==='LIMIT')throw e;report.errors.push(p.name+(country==='ES'?' (Espanha)':'')+': pesquisa indisponível'+(e.detail?' ('+e.detail+')':''))}}
 const found=[];for(const x of pages.slice(0,RESULTS_PER_PRODUCT+(country==='PT'?p.links.length:0))){const html=await page(fetchImpl,x.url);if(!html)continue;const o=extractOffer(html,country);if(o)found.push({url:x.url,store:new URL(x.url).hostname.replace(/^www\./,''),title:x.title,cents:o.cents,rawCents:o.rawCents,vat:o.vat,saved:!!x.saved})}
 return{searched,found:found.sort((a,b)=>a.cents-b.cents)}}

async function checkProduct(fetchImpl,env,p,report){const pt=await offersIn(fetchImpl,env,p,report,'PT'),es=await offersIn(fetchImpl,env,p,report,'ES');const best=pt.found[0]||null,bestEs=es.found[0]||null;
 const cheaperThan=c=>!!(c&&p.currentCents&&c<Math.round(p.currentCents*0.98)),cheaperPt=cheaperThan(best?.cents),cheaperEs=cheaperThan(bestEs?.cents);
 return{key:p.key,name:p.name,reference:p.reference,unit:p.unit,clinics:p.clinics,currentCents:p.currentCents,currentSupplier:p.currentSupplier,searched:pt.searched,bestCents:best?.cents??null,bestRawCents:best?.rawCents??null,bestVat:best?.vat||'',bestStore:best?.store||'',bestUrl:best?.url||'',bestTitle:best?.title||'',
  es:bestEs?{bestCents:bestEs.cents,bestRawCents:bestEs.rawCents,bestVat:bestEs.vat,bestStore:bestEs.store,bestUrl:bestEs.url,cheaper:cheaperEs}:{bestCents:null,searched:es.searched},
  cheaper:cheaperPt||cheaperEs,savingCents:p.currentCents?Math.max(0,p.currentCents-Math.min(...[best?.cents,bestEs?.cents].filter(Boolean),p.currentCents)):0,offers:[...pt.found.slice(0,5),...es.found.slice(0,3).map(o=>({...o,country:'ES'}))].map(({url,store,cents,vat,country})=>({url,store,cents,vat,country:country||'PT'}))}}

async function load(q,k){const r=await q('select value from app_settings where key=$1',[PREFIX+k]);return r[0]?parse(r[0].value):null}
async function save(q,k,v,prev){const n=parse((await q("insert into app_settings(key,value,updated_at) values('appstate:__seq','{\"n\":1}'::jsonb,now()) on conflict(key) do update set value=jsonb_build_object('n',(app_settings.value->>'n')::bigint+1),updated_at=now() returning value",[]))[0].value).n,rev=Number(prev?.rev||0),value=JSON.stringify({v,rev:rev+1,seq:Number(n),by:'pesquisa-precos',at:new Date().toISOString()});
 if(!prev){const r=await q('insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do nothing returning key',[PREFIX+k,value]);return r.length>0}
 const r=await q("update app_settings set value=$2::jsonb,updated_at=now() where key=$1 and (value->>'rev')::int=$3 returning key",[PREFIX+k,value,rev]);return r.length>0}

/* corre no dia 5 (hora de Lisboa) e continua nos dias seguintes se ainda não acabou; force=true corre já (botão da Administração) */
async function run(q,env,fetchImpl=fetch,opts={}){const now=opts.now?new Date(opts.now):new Date(),today=lisbon(now),month=today.slice(0,7),started=Date.now();LIMITS={search:SEARCH_MS,product:PRODUCT_MS,budget:BUDGET_MS,...(opts.limits||{})};
 const prev=await load(q,KEY),old=prev?.v&&typeof prev.v==='object'?prev.v:null,history=Array.isArray(old?.history)?old.history:[];
 const ongoing=old?.month===month&&old.status==='Em curso',done=old?.month===month&&['Concluída','Desligada'].includes(old.status);
 if(!opts.force&&!ongoing&&(Number(today.slice(8,10))<5||done))return{ok:true,skipped:true,month};
 const ledgers=(await load(q,LEDGERS))?.v||{},items=catalog(ledgers,today);
 /* Só entram os produtos das categorias marcadas para a pesquisa. Sem nenhuma marcada, não gasta pesquisas. */
 if(opts.force&&!items.length)return{ok:true,skipped:true,month,reason:'Nenhuma categoria está marcada para a pesquisa de preços. Marque em Stock → Configuração → Editar categoria.'};
 /* «Procurar agora» espera 6 horas só quando a última pesquisa correu sem avisos e encontrou preço para todos os produtos atuais, em Portugal e em Espanha. */
 const priced=new Map((done?old.results||[]:[]).filter(r=>r&&r.bestCents&&r.es&&r.es.bestCents).map(r=>[r.key,r]));
 if(opts.force&&done&&!(old.errors||[]).length&&items.every(p=>priced.has(p.key))&&old.ranAt&&now-new Date(old.ranAt)<6*3600000)return{ok:true,skipped:true,month,reason:'Já correu há menos de 6 horas.'};
 const report=ongoing&&!opts.force?old:{month,status:'Em curso',startedAt:now.toISOString(),engine:env.BRAVE_SEARCH_API_KEY?'Brave Search (crédito grátis)':'Só páginas guardadas',used:old?.month===month?Number(old.used||0):0,limit:MAX_QUERIES,total:items.length,results:[],errors:[],history};
 report.total=items.length;report.errors=Array.isArray(report.errors)?report.errors:[];const doneKeys=new Set(report.results.map(r=>r.key));
 try{for(const p of items){if(doneKeys.has(p.key))continue;if(Date.now()-started>LIMITS.budget)break;report.results.push(await withLimit(checkProduct(fetchImpl,env,p,report),LIMITS.product,()=>{report.errors.push(p.name+': as páginas demoraram demasiado');return{key:p.key,name:p.name,checked:false,slow:true}}))}}
 catch(e){report.errors.push(e.code==='KEY'?'A chave da pesquisa (BRAVE_SEARCH_API_KEY) foi recusada.':'O crédito grátis de pesquisas deste mês acabou; os restantes produtos ficam para o próximo mês.');report.stopped=true}
 const finished=report.stopped||report.results.length>=items.length;
 if(finished){report.status=env.BRAVE_SEARCH_API_KEY?'Concluída':'Desligada';report.finishedAt=new Date().toISOString();report.cheaper=report.results.filter(r=>r.cheaper).length;report.history=[{month,cheaper:report.cheaper,total:items.length,used:report.used,status:report.status},...history.filter(h=>h.month!==month)].slice(0,12)}
 report.ranAt=now.toISOString();
 if(!env.BRAVE_SEARCH_API_KEY)report.notice='Pesquisa na internet desligada: falta pôr a chave BRAVE_SEARCH_API_KEY na Vercel. Só foram verificadas as páginas guardadas nos produtos.';
 const ok=await save(q,KEY,report,prev);
 return{ok,month,status:report.status,checked:report.results.length,total:items.length,used:report.used,cheaper:report.results.filter(r=>r.cheaper).length}}

module.exports={run,extractPrices,extractOffer,searchText,esText,VAT,catalog,safeUrl,toCents,checkProduct,lisbon,KEY,MAX_QUERIES};
