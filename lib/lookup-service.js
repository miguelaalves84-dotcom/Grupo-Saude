'use strict';
/* Consultas externas simples, feitas pelo servidor (o navegador só fala com o próprio site):
   - VATComply: confirma um NIF/VAT no registo europeu (VIES) e devolve nome e morada oficiais (só sugestão).
   - Nominatim (OpenStreetMap): converte a morada de uma clínica em coordenadas (a pessoa confirma antes de usar).
   Só seguem para fora números de empresa e moradas de clínicas — nunca dados pessoais de colaboradores.
   Regras do Nominatim: identificar a aplicação, no máximo 1 pedido por segundo, sem pesquisa enquanto se escreve, guardar resultados. */
const UA='GrupoSaude-programa/1.0 (gestao de clinicas)';
const TTL=24*3600*1000,cache=new Map();let lastGeo=0;
function err(status,message){const e=Error(message);e.lookupDomain=true;e.status=status;return e}
function remember(k,v){if(cache.size>500)cache.delete(cache.keys().next().value);cache.set(k,{at:Date.now(),v});return v}
function recall(k){const c=cache.get(k);return c&&Date.now()-c.at<TTL?c.v:null}
async function get(url,deps){const f=deps.fetch||globalThis.fetch,ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),deps.timeout||8000);
 try{const r=await f(url,{headers:{'user-agent':UA,'accept':'application/json','accept-language':'pt-PT,pt'},signal:ctrl.signal});const body=await r.json().catch(()=>null);return{status:r.status,body}}
 catch(e){throw err(502,'O serviço externo não respondeu. Tente daqui a pouco.')}finally{clearTimeout(t)}}
/* NIF português: 9 algarismos com dígito de controlo. Outros países seguem como estão (com o prefixo do país). */
function ptValid(n){if(!/^[1-9]\d{8}$/.test(n))return false;let s=0;for(let i=0;i<8;i++)s+=+n[i]*(9-i);const c=11-s%11;return(c>=10?0:c)===+n[8]}
function normalizeVat(raw){const v=String(raw||'').toUpperCase().replace(/[\s.\-]/g,'');if(/^\d{9}$/.test(v))return'PT'+v;return v}
async function vat(raw,deps={}){const v=normalizeVat(raw);
 if(!/^[A-Z]{2}[0-9A-Z]{2,13}$/.test(v))throw err(400,'Indique o NIF (9 algarismos) ou o número de IVA com o código do país (ex.: PT…, ES…).');
 if(v.startsWith('PT')&&!ptValid(v.slice(2)))return{valid:false,vat:v,reason:'O NIF tem um erro (dígito de controlo errado).'};
 const hit=recall('vat:'+v);if(hit)return hit;
 const {status,body}=await get('https://api.vatcomply.com/vat?vat_number='+encodeURIComponent(v),deps);
 if(status>=500||!body)throw err(502,'O registo europeu (VIES) não está disponível agora. Tente mais tarde.');
 if(status!==200||typeof body.valid!=='boolean')return{valid:false,vat:v,reason:'O registo europeu não reconhece este número.'};
 const clean=s=>String(s||'').replace(/\s*\n\s*/g,', ').replace(/\s+/g,' ').trim().slice(0,300),name=clean(body.name),address=clean(body.address);
 return remember('vat:'+v,{valid:body.valid,vat:v,name:name&&name!=='---'?name:'',address:address&&address!=='---'?address:'',reason:body.valid?'':'Número não ativo no registo europeu de IVA.'})}
async function geocode(raw,deps={}){const q=String(raw||'').replace(/\s+/g,' ').trim();
 if(q.length<6)throw err(400,'Escreva primeiro a morada completa da clínica (rua, número, código postal e localidade).');if(q.length>300)throw err(400,'Morada demasiado longa.');
 const key='geo:'+q.toLowerCase(),hit=recall(key);if(hit)return hit;
 const now=(deps.now||Date.now)();if(now-lastGeo<1100)throw err(429,'Aguarde um segundo e tente outra vez.');lastGeo=now;
 const {status,body}=await get('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&countrycodes=pt&addressdetails=0&q='+encodeURIComponent(q),deps);
 if(status!==200||!Array.isArray(body))throw err(502,'O serviço de mapas não está disponível agora. Tente mais tarde.');
 const results=body.map(x=>({lat:+(+x.lat).toFixed(6),lng:+(+x.lon).toFixed(6),label:String(x.display_name||'').slice(0,300)})).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Math.abs(x.lat)<=90&&Math.abs(x.lng)<=180);
 return remember(key,{results,source:'© OpenStreetMap'})}
function _reset(){cache.clear();lastGeo=0}
module.exports={vat,geocode,ptValid,normalizeVat,_reset};
