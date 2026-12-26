"""Gera site/index.html a partir do site original (artefacto), ligado à API do programa.
Uso: python3 scripts/site-api-adapt.py <original.html> site/index.html
Com window.GS_API definido (ex.: "https://gruposaude.online/api/v4-extensions"), o site lê os conteúdos do programa
e envia pedidos de consulta e candidaturas para o programa. Sem GS_API, continua como estava."""
import re,sys
src,dst=sys.argv[1],sys.argv[2];t=open(src,encoding='utf8').read()
def rep(old,new,count=1):
    global t
    assert t.count(old)==count,(old[:80],t.count(old));t=t.replace(old,new)
# 1) imagens: endereços https do programa ou ficheiros antigos (/_blob/)
n=len(re.findall(r'/_blob/\$\{esc\(([^)]*)\)\}',t));t=re.sub(r'/_blob/\$\{esc\(([^)]*)\)\}',r'${pic(\1)}',t);assert n>=7,n
rep('const li=t=>','const API=String(window.GS_API||"").replace(/\\/$/,""),pic=x=>/^(https:\\/\\/|data:image\\/(png|jpeg|webp);base64,)/i.test(String(x||""))?esc(x):"/_blob/"+esc(x);\nconst li=t=>')
# 2) conteúdos vindos do programa
adapter=r'''
/* ---------- ligação ao programa (API) ---------- */
const DAYS=[["mon","Seg"],["tue","Ter"],["wed","Qua"],["thu","Qui"],["fri","Sex"],["sat","Sáb"],["sun","Dom"]];
function hoursTxt(h){if(!h||typeof h!=="object")return String(h||"");const g=[];for(const [k,l] of DAYS){const v=String(h[k]||"").trim();if(!v)continue;const last=g[g.length-1];if(last&&last.v===v){last.to=l}else g.push({from:l,to:"",v})}return g.map(x=>(x.to?x.from+"–"+x.to:x.from)+": "+x.v).join(" · ")}
function fromApi(c){const town=id=>(c.clinics.find(x=>x.id===id)||{}).city||"";
 D.clinics=c.clinics.map(x=>({id:x.id,name:x.name,entity:x.entity,nif:x.nif,ers:x.ers,lic:x.license,director:x.director,city:x.city,address:x.address,lat:x.geo?.lat||"",lng:x.geo?.lng||"",phone:x.phone,email:x.email,hours:hoursTxt(x.hours),spec:x.specialties.join(", "),photo:x.photo,gallery:x.gallery.join(","),about:x.description}));
 D.staff=c.staff.map(x=>({id:x.id,name:x.name,role:x.role,cedula:x.cedula,order:x.order,photo:x.photo,clinics:x.clinics.join(",")}));
 D.acordos=c.agreements.map(x=>({id:x.name,name:x.name,type:x.type,obs:x.obs,logo:x.logo||"",clinics:x.clinics.join(",")}));
 D.jobs=c.jobs.map(x=>({id:x.id,title:x.title,area:x.role,clinic:town(x.clinic),desc:x.description,active:"sim"}));
 D.articles=c.articles.map(x=>({...x,status:"published"}));D.sellers=c.sellers.map(x=>({...x,approved:"sim"}));D.products=c.products.map(x=>({...x,ce:x.ce?"sim":"não",pickup:x.pickup?"sim":"não"}));
 S={name:c.settings.name,assistant:c.settings.assistant,email:c.settings.email,rhEmail:c.settings.rhEmail,ral:c.settings.ral,sobre:c.settings.about,privacidade:c.settings.privacy}}
async function apiPost(resource,body){const r=await fetch(API+"?resource="+resource,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,startedAt:window.__gsStart})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||"Falhou");return j}
window.__gsStart=Date.now();
'''
rep('/* ---------- backoffice ---------- */',adapter+'/* ---------- backoffice ---------- */')
rep('(async()=>{if(typeof claude==="undefined")return;','(async()=>{if(API){try{const r=await fetch(API+"?resource=site-content");if(r.ok){fromApi(await r.json());render()}}catch(e){}return}if(typeof claude==="undefined")return;')
# 3) pedido de consulta → Pedidos de consulta do programa
rep('try{if(!db||!user)throw 0;','try{if(API){await apiPost("site-booking",{name:bk.name,phone:bk.phone,clinic:bk.c,specialty:bk.spec||bkMotivo(),when:bk.w,period:bk.seg,description:bk.inc?ai.desc.trim().slice(0,600):"",consent:true,consentHealth:!!bk.inc,website:""});bk.step="feito";bk.busy=false;bkShow();return}if(!db||!user)throw 0;')
# 4) candidatura pelo site → Recrutamento do programa
form=r'''${API?`<form id="gsApply" class="apply"><input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px"><label>Nome<input name="name" required maxlength="120" autocomplete="name"></label><label>E-mail<input name="email" type="email" required maxlength="200" autocomplete="email"></label><label>Telefone<input name="phone" type="tel" maxlength="20" autocomplete="tel"></label><label>Vaga<select name="jobId"><option value="">Candidatura espontânea</option>${actJobs().map(j=>`<option value="${esc(j.id)}">${esc(j.title)}</option>`).join("")}</select></label><label>Mensagem (experiência, disponibilidade)<textarea name="message" rows="4" maxlength="2000"></textarea></label><label style="font-weight:400"><input type="checkbox" name="consent" required style="width:auto"> Aceito o tratamento dos meus dados para recrutamento (<a href="#legal">Política de Privacidade</a>).</label><button class="btn" type="submit">Enviar candidatura</button><p class="m small" id="gsApplyMsg" role="status"></p><p class="m small">Depois de enviar, pode juntar o currículo por e-mail${rh?` para <span class="sel">${esc(rh)}</span>`:""}.</p></form>`:""}'''
rep('band("Como se candidatar",`<p>${rh?','band("Como se candidatar",`'+form+'<p>${rh?')
listener=r'''
document.addEventListener("submit",async e=>{if(e.target.id!=="gsApply")return;e.preventDefault();const f=e.target,m=f.querySelector("#gsApplyMsg"),v=Object.fromEntries(new FormData(f));f.querySelector("button").disabled=true;m.textContent="A enviar…";
 try{await apiPost("site-application",{...v,consent:!!v.consent});f.reset();m.textContent="Candidatura recebida. Obrigado! Entraremos em contacto."}catch(err){m.textContent=err.message||"Não foi possível enviar. Tente de novo."}f.querySelector("button").disabled=false});
'''
# 6) acordos: logótipos das entidades (só os autorizados vêm do programa)
rep('acordos:()=>head("Acordos e convenções","Os acordos variam de clínica para clínica. Confirme sempre antes da consulta.")+band("",','acordos:()=>head("Acordos e convenções","Os acordos variam de clínica para clínica. Confirme sempre antes da consulta.")+(D.acordos.some(a=>a.logo)?band("Entidades com acordo",`<div class="aclogos">${D.acordos.filter(a=>a.logo).map(a=>`<figure class="aclogo"><img src="${pic(a.logo)}" alt="${esc(a.name)}" loading="lazy"><figcaption>${esc(a.name)}</figcaption></figure>`).join("")}</div>`):"")+band("",')
rep('</head>','<style>.aclogos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px}.aclogo{margin:0;padding:14px;border:1px solid rgba(0,0,0,.08);border-radius:12px;background:#fff;text-align:center}.aclogo img{max-width:100%;max-height:64px;object-fit:contain}.aclogo figcaption{font-size:.8em;margin-top:6px;opacity:.75}</style></head>')
rep('guiMount();render();',listener+'guiMount();render();')
open(dst,'w',encoding='utf8').write(t);print('ok',len(t))
