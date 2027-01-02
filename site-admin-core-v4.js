/* Site — backoffice no programa (só CEO e Administração) e conteúdos públicos.
   O programa é a fonte: clínicas, especialidades, acordos, vagas e equipa vêm dos dados de todos os dias.
   Aqui só se guarda o que é próprio do site («siteContent»): textos, fotografias, quem da equipa aparece (com autorização),
   notícias e loja. publicContent() é usada pelo servidor (API do site) e pela pré-visualização do backoffice. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSSiteAdmin=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const clip=(v,n)=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim().slice(0,n);
const yes=v=>v===true||/^(sim|yes|true|1)$/i.test(String(v||'').trim());
const fail=m=>{throw Object.assign(Error(m),{siteAdmin:true})};
/* textos base das especialidades (site-specialty-texts-v4.js): no servidor por require, no programa pela variável global */
const SPX=(()=>{try{if(typeof module==='object'&&typeof require==='function')return require('./site-specialty-texts-v4')}catch{}return globalThis.GSSiteSpecialties||{base:n=>({slug:String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),text:''})}})();
/* consultas online: regras em online-care-core-v4.js */
const OC=()=>{try{if(typeof module==='object'&&typeof require==='function')return require('./online-care-core-v4')}catch{}return globalThis.GSOnlineCare};
/* encomendas e loja: regras em shop-core-v4.js */
const SH=()=>{try{if(typeof module==='object'&&typeof require==='function')return require('./shop-core-v4')}catch{}return globalThis.GSShop};
const N=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
function guard(s){const id=String(s.currentUser),u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{},r=N(e.role||u.role);if(!['CEO','ADMINISTRACAO'].includes(r)&&id!=='u1')fail('Site: reservado ao CEO e à Administração.')}
const site=s=>{s.siteContent||={};for(const k of ['clinics','staff','agreements'])s.siteContent[k]||={};for(const k of ['articles','products','sellers'])s.siteContent[k]||=[];s.siteContent.settings||={};return s.siteContent};
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const url=v=>{const x=clip(v,500);if(x&&!/^https:\/\//i.test(x))fail('As imagens têm de ser endereços https://');return x};
function saveSettings(s,b){guard(s);const x=site(s);Object.assign(x.settings,{name:clip(b.name,120),assistant:clip(b.assistant,40),email:clip(b.email,200),rhEmail:clip(b.rhEmail,200),ral:clip(b.ral,300),about:clip(b.about,6000),privacy:clip(b.privacy,30000)});delete x.settings.social;x.seo={title:clip(b.seoTitle,120),description:clip(b.seoDescription,300)};if('showJobs' in b)x.showJobs=b.showJobs!==false;x.updatedAt=new Date().toISOString();x.updatedBy=String(s.currentUser);return x}
/* redes sociais de cada clínica (só aparecem na página dessa clínica): Instagram e Facebook por endereço, WhatsApp por número */
const SOC={instagram:[/^(www\.)?instagram\.com\//i,'Instagram','instagram.com/…'],facebook:[/^(www\.|m\.)?(facebook\.com|fb\.com)\//i,'Facebook','facebook.com/…']};
function socUrl(v,k){let x=clip(v,300);if(!x)return'';x=x.replace(/^https?:\/\//i,'');if(!SOC[k][0].test(x))fail(`O ${SOC[k][1]} tem de ser um endereço ${SOC[k][2]}`);return'https://'+x}
function waNum(v){let d=String(v??'').replace(/[^\d+]/g,'');if(!d)return'';d=d.replace(/^\+|^00/,'');if(/^9\d{8}$/.test(d))d='351'+d;if(!/^\d{11,15}$/.test(d))fail('O WhatsApp tem de ser um número de telemóvel (ex.: 912 345 678).');return d}
/* página da clínica no Google (para os utentes deixarem a sua opinião): só endereços do Google */
const GOOGLE=/^https:\/\/((www\.|search\.)?google\.[a-z.]{2,6}|g\.page|maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google)\//i;
function googleUrl(v){let x=clip(v,500);if(!x)return'';if(!/^https:\/\//i.test(x))x='https://'+x.replace(/^http:\/\//i,'');if(!GOOGLE.test(x))fail('A ligação do Google tem de começar por g.page, maps.app.goo.gl ou google.com (copie-a em «Partilhar» ou «Pedir avaliações»).');return x}
const social=b=>({instagram:socUrl(b.instagram,'instagram'),facebook:socUrl(b.facebook,'facebook'),whatsapp:waNum(b.whatsapp),google:googleUrl(b.google)});

/* ---------- avaliações dos utentes ----------
   O Call Center, o CEO e a Administração enviam por WhatsApp um convite com duas ligações: a página da clínica no Google
   (para todos os utentes, sem escolher só os satisfeitos: regra do Google) e uma página do site com um código de uso único.
   No site o utente escreve o comentário e decide se autoriza a publicação. O CEO ou a Administração aprovam ou recusam;
   só os aprovados E autorizados aparecem no site e na imagem para as redes, e só com o primeiro nome.
   O programa não guarda o nome nem o telemóvel do utente: o convite guarda só o código, a clínica, a data e quem enviou. */
const REVIEW_DAYS=60;
function canInvite(s){const id=String(s.currentUser),u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{},r=N(e.role||u.role);return id==='u1'&&!s.ceoViewingAs||['CEO','ADMINISTRACAO','CALL CENTER','CALLCENTER'].includes(r)}
function code(){const a=new Uint8Array(12);globalThis.crypto.getRandomValues(a);return Array.from(a,b=>'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%56]).join('')}
const firstName=v=>clip(String(v||'').trim().split(/\s+/)[0],40);
function invite(s,clinicId,now=new Date()){if(!canInvite(s))fail('Só o Call Center, o CEO e a Administração pedem avaliações.');const c=(s.clinics||[]).find(x=>String(x.id)===String(clinicId)&&x.active!==false);if(!c)fail('Escolha a clínica.');
 const limit=now.getTime()-REVIEW_DAYS*864e5;s.reviewInvites=(Array.isArray(s.reviewInvites)?s.reviewInvites:[]).filter(x=>Date.parse(x.at)>limit);
 const i={code:code(),clinic:String(c.id),at:now.toISOString(),by:String(s.currentUser)};s.reviewInvites.push(i);
 s.audit||=[];s.audit.unshift({at:i.at,by:i.by,module:'Avaliações',action:'Pedido de avaliação enviado por WhatsApp',detail:c.name||c.id});return i}
function inviteStatus(s,k,now=Date.now()){const i=(s.reviewInvites||[]).find(x=>x.code===String(k||''));if(!i)return{ok:false,reason:'missing'};if(i.usedAt)return{ok:false,reason:'used',clinic:i.clinic};if(now-Date.parse(i.at)>REVIEW_DAYS*864e5)return{ok:false,reason:'expired',clinic:i.clinic};return{ok:true,clinic:i.clinic}}
function addReview(s,b,now=new Date()){const st=inviteStatus(s,b.code,now.getTime());if(!st.ok)fail(st.reason==='used'?'Esta ligação já foi usada. Obrigado pela sua opinião!':'Esta ligação já não é válida. Peça uma nova à clínica.');
 const text=clip(b.text,800),stars=Number(b.stars);if(text.length<3)fail('Escreva o seu comentário.');if(!(stars>=1&&stars<=5&&Number.isInteger(stars)))fail('Escolha de 1 a 5 estrelas.');
 const i=s.reviewInvites.find(x=>x.code===String(b.code));i.usedAt=now.toISOString();
 const r={id:'rv_'+code(),clinic:i.clinic,name:firstName(b.name),stars,text,publish:b.publish===true,status:'pending',at:now.toISOString()};s.siteReviews=Array.isArray(s.siteReviews)?s.siteReviews:[];s.siteReviews.push(r);return r}
function decideReview(s,id,status){guard(s);if(!['approved','rejected','pending'].includes(status))fail('Decisão inválida.');const r=(s.siteReviews||[]).find(x=>x.id===id);if(!r)fail('Comentário não encontrado.');r.status=status;r.decidedAt=new Date().toISOString();r.decidedBy=String(s.currentUser);
 s.audit||=[];s.audit.unshift({at:r.decidedAt,by:r.decidedBy,module:'Site',action:status==='approved'?'Comentário aprovado':status==='rejected'?'Comentário recusado':'Comentário voltou a pendente',detail:r.id});return r}
/* Apagar de vez (ex.: o utente pediu). Só fica registado que foi apagado, sem o texto nem o nome. */
function deleteReview(s,id){guard(s);const r=(s.siteReviews||[]).find(x=>x.id===id);if(!r)fail('Comentário não encontrado.');s.siteReviews=s.siteReviews.filter(x=>x.id!==id);
 s.audit||=[];s.audit.unshift({at:new Date().toISOString(),by:String(s.currentUser),module:'Site',action:'Comentário apagado',detail:id});return true}
function reviewMessage(clinicName,name,google,link){return[`Olá${firstName(name)?', '+firstName(name):''}. Obrigado por ter vindo à clínica ${clinicName}. A sua opinião ajuda-nos a melhorar e ajuda outras pessoas a escolher.`,google?`Avaliar no Google: ${google}`:'',link?`Deixar um comentário à clínica: ${link}`:''].filter(Boolean).join('\n')}
function phoneWa(v){let d=String(v??'').replace(/[^\d+]/g,'').replace(/^\+|^00/,'');if(/^9\d{8}$/.test(d))d='351'+d;if(!/^3519\d{8}$/.test(d)&&!/^(?!351)\d{10,15}$/.test(d))fail('Indique um telemóvel válido (ex.: 912 345 678).');return d}
function setClinic(s,id,b){guard(s);if(!(s.clinics||[]).some(c=>String(c.id)===String(id)))fail('Clínica desconhecida.');const x=site(s);const spt={};for(const [k,v] of Object.entries(b))if(k.startsWith('spt::')&&clip(v,4000).trim())spt[clip(k.slice(5),120)]=clip(v,4000);x.clinics[id]={hidden:b.hidden===true,siteName:clip(b.siteName,120),area:clip(b.area,80),specTexts:spt,director:clip(b.director,200),description:clip(b.description,1500),photo:url(b.photo),gallery:String(b.gallery||'').split(/[\n,]+/).map(url).filter(Boolean).slice(0,8),social:social(b)};return x.clinics[id]}
/* RGPD: só aparece no site quem autorizou; regista-se a data e quem registou a autorização */
function setStaff(s,id,b){guard(s);const p=(s.professionals||{})[id];if(!p)fail('Profissional desconhecido.');const x=site(s),old=x.staff[id]||{};if(b.public===true&&b.consent!==true&&!old.consentAt)fail('Só pode aparecer no site com autorização da pessoa (marque «Autorizou»).');
 x.staff[id]={public:b.public===true,consentAt:b.consent===true?(old.consentAt||new Date().toISOString()):b.public===true?old.consentAt:'',consentBy:b.consent===true?(old.consentBy||String(s.currentUser)):old.consentBy||'',displayName:clip(b.displayName,120),role:clip(b.role,120),cedula:clip(b.cedula,40),order:clip(b.order,120),photo:url(b.photo)};return x.staff[id]}
/* Logótipo da entidade (seguradora, subsistema, convenção): imagem pequena (reduzida no ecrã) ou endereço https.
   Só aparece no site com a autorização da entidade registada (uso de marca de terceiros). */
const LOGO_MAX=90000;
function logo(v){const x=String(v??'').trim();if(!x)return'';if(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)){if(x.length>LOGO_MAX)fail('Logótipo demasiado grande (use uma imagem mais pequena).');return x}return url(x)}
function setAgreement(s,name,b){guard(s);const x=site(s),k=clip(name,200),old=x.agreements[k]||{},lg=b.logo===undefined?(old.logo||''):logo(b.logo);
 const auth=b.logoAuthorized===true;
 x.agreements[k]={hidden:b.hidden===true,type:clip(b.type,60),obs:clip(b.obs,400),logo:lg,logoAuthorizedAt:lg?(auth?(old.logoAuthorizedAt||new Date().toISOString()):(b.logoAuthorized===false?'':old.logoAuthorizedAt||'')):'',logoRequestedAt:b.logoRequested===undefined?clip(old.logoRequestedAt,30):b.logoRequested===true?(old.logoRequestedAt||new Date().toISOString().slice(0,10)):''};return x.agreements[k]}
/* Acordos ativos sem logótipo autorizado (para pedir às entidades). */
function missingLogos(s){const x=(s.siteContent||{}).agreements||{};return[...new Set(Object.values(s.agreements||{}).flatMap(l=>(Array.isArray(l)?l:[]).filter(a=>a.active!==false).map(a=>a.name)))].filter(n=>!(x[n]?.hidden)&&!(x[n]?.logo&&x[n]?.logoAuthorizedAt)).sort((a,b)=>a.localeCompare(b,'pt'))}
/* Texto de uma especialidade no site (vazio = volta ao texto base) */
function setSpecialtyText(s,name,text){guard(s);const x=site(s),k=clip(name,120);if(!k)fail('Especialidade inválida.');x.specialtyTexts||={};const t=clip(text,4000);if(/\bcura\b|curar|milagr|garantid|100\s*%/i.test(t))fail('O texto não pode prometer cura ou resultados (publicidade em saúde).');if(!t||t===SPX.base(k).text)delete x.specialtyTexts[k];else x.specialtyTexts[k]={text:t,updatedAt:new Date().toISOString(),by:String(s.currentUser)};return t}
function setOpening(s,id,show){guard(s);const o=(s.jobOpenings||[]).find(x=>String(x.id)===String(id));if(!o)fail('Vaga não encontrada.');o.hideOnSite=show!==true;return o}
function saveArticle(s,b){guard(s);const x=site(s),title=clip(b.title,200);if(title.length<3)fail('Dê um título à notícia.');let a=b.id?x.articles.find(y=>y.id===b.id):null;if(b.id&&!a)fail('Notícia não encontrada.');if(!a){a={id:uid('n')};x.articles.unshift(a)}Object.assign(a,{title,summary:clip(b.summary,400),body:clip(b.body,20000),date:/^\d{4}-\d{2}-\d{2}$/.test(b.date)?b.date:new Date().toISOString().slice(0,10),image:url(b.image),source:clip(b.source,300),reviewer:clip(b.reviewer,160),published:b.published===true,updatedAt:new Date().toISOString()});return a}
function saveSeller(s,b){guard(s);const x=site(s),name=clip(b.name,120);if(name.length<2)fail('Indique o nome do vendedor.');let v=b.id?x.sellers.find(y=>y.id===b.id):null;if(!v){v={id:uid('v')};x.sellers.push(v)}Object.assign(v,{name,entity:clip(b.entity,200),nif:clip(b.nif,20),address:clip(b.address,300),email:clip(b.email,200),approved:b.approved===true,notes:clip(b.notes,1000)});return v}
/* fotografia do produto: imagem reduzida no ecrã (fica no programa e o site mostra-a com endereço próprio) ou endereço https */
const CATEGORIES={dm:'Dispositivos médicos',sup:'Suplementos alimentares',cos:'Cosméticos e higiene',fit:'Bem-estar e fitness'};
const PHOTO_MAX=160000;
function photo(v){const x=String(v??'').trim();if(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)){if(x.length>PHOTO_MAX)fail('Fotografia demasiado grande (use uma imagem mais pequena).');return x}return url(x)}
function saveProduct(s,b,now=new Date()){guard(s);const x=site(s),name=clip(b.name,160);if(name.length<2)fail('Indique o nome do produto.');if(!x.sellers.some(v=>v.id===b.seller))fail('Escolha o vendedor.');if(b.cat==='dm'&&b.ce!==true)fail('Um dispositivo médico só se vende com marcação CE.');const price=Number(String(b.price).replace(',','.'));if(!(price>=0))fail('Preço inválido.');if(/cura|milagr|garantid/i.test(String(b.desc||'')))fail('A descrição não pode prometer cura ou resultados.');let p=b.id?x.products.find(y=>y.id===b.id):null;if(!p){p={id:uid('p')};x.products.push(p)}const stock=Math.max(0,Math.floor(Number(b.stock)||0));if(p.stock!==stock||!p.stockAt&&!b.id)p.stockAt=now.toISOString();Object.assign(p,{name,cat:clip(b.cat,40),seller:b.seller,price,stock,desc:clip(b.desc,2000),maker:clip(b.maker,200),ce:b.ce===true,reg:clip(b.reg,200),pickup:b.pickup===true,photo:photo(b.photo),active:b.active!==false});return p}
function remove(s,kind,id){guard(s);const x=site(s);if(!['articles','products','sellers'].includes(kind))fail('Tipo inválido.');if(kind==='sellers'&&x.products.some(p=>p.seller===id))fail('Retire primeiro os produtos deste vendedor.');x[kind]=x[kind].filter(y=>y.id!==id);return true}
/* ---------- conteúdos públicos ---------- */
function publicContent(state){const site=state.siteContent||{},xc=site.clinics||{},xs=site.staff||{},xa=site.agreements||{},settings=site.settings||{};
 const master=new Map((state.masterSpecialties||[]).filter(x=>x.active!==false).map(x=>[String(x.id),x.name]));
 const clinics=(state.clinics||[]).filter(c=>c.active!==false&&c.operational!==false&&String(c.id)!=='administracao'&&xc[c.id]?.hidden!==true).map(c=>{const x=xc[c.id]||{},sp=state.clinicSpecialties?.[c.id];const ids=Array.isArray(sp)?sp:Array.isArray(sp?.v)?sp.v:[];
  return{id:String(c.id),name:clip(x.siteName,120)||c.name,area:clip(x.area,80),city:c.city||'',address:c.address||'',phone:(c.phones&&c.phones[0])||c.phone||'',phones:c.phones||(c.phone?[c.phone]:[]),email:c.email||'',hours:c.hours||{},geo:c.gps?.lat&&c.gps?.lng?{lat:Number(c.gps.lat),lng:Number(c.gps.lng)}:null,
   entity:c.legalEntity?.name||'',nif:c.legalEntity?.nif||'',ers:c.ers?.registration||c.ers?.number||'',license:c.ers?.license||'',director:clip(x.director,200),description:clip(x.description,1500),photo:clip(x.photo,500),gallery:(Array.isArray(x.gallery)?x.gallery:[]).map(g=>clip(g,500)).slice(0,8),social:{instagram:/^https:\/\//.test(x.social?.instagram||'')?clip(x.social.instagram,300):'',facebook:/^https:\/\//.test(x.social?.facebook||'')?clip(x.social.facebook,300):'',whatsapp:/^\d{11,15}$/.test(x.social?.whatsapp||'')?x.social.whatsapp:'',google:GOOGLE.test(x.social?.google||'')?clip(x.social.google,500):''},
   specialties:ids.map(id=>master.get(String(id))).filter(Boolean),specTexts:Object.fromEntries(Object.entries(x.specTexts||{}).map(([k,v])=>[clip(k,120),clip(v,4000)]).filter(([k,v])=>v))}});
 const ids=new Set(clinics.map(c=>c.id));
 /* equipa: só quem tem autorização registada para aparecer no site (RGPD) */
 const staff=Object.values(state.professionals||{}).filter(p=>p.active!==false&&xs[p.id]?.public===true&&xs[p.id]?.consentAt).map(p=>{const x=xs[p.id];return{id:String(p.id),name:clip(x.displayName||p.clinicalName||p.name,120),role:clip(x.role,120),cedula:clip(x.cedula,40),order:clip(x.order,120),photo:clip(x.photo,500),specialties:[...new Set([...(p.specialtyIds||[]),...(p.specialties||[]),p.specialtyId,p.specialty].filter(Boolean).map(v=>master.get(String(v))||(typeof v==='string'?clip(v,120):'')).filter(Boolean))],clinics:(p.clinicIds||[]).map(String).filter(c=>ids.has(c))}}).filter(p=>p.clinics.length);
 /* acordos: só o nome e as clínicas (preços e documentos ficam no programa) */
 const ag=new Map();for(const [cid,list] of Object.entries(state.agreements||{})){if(!ids.has(String(cid)))continue;for(const a of Array.isArray(list)?list:[]){if(a.active===false||xa[a.name]?.hidden===true)continue;const k=a.name;if(!ag.has(k))ag.set(k,{name:k,type:clip(xa[k]?.type,60),obs:clip(xa[k]?.obs,400),logo:xa[k]?.logo&&xa[k]?.logoAuthorizedAt?String(xa[k].logo).slice(0,LOGO_MAX):'',clinics:[]});ag.get(k).clinics.push(String(cid))}}
 /* vagas: as vagas abertas do Recrutamento (a menos que o CEO as esconda do site) */
 const jobs=site.showJobs===false?[]:(state.jobOpenings||[]).filter(o=>o.status==='Aberta'&&o.hideOnSite!==true).map(o=>({id:String(o.id),title:clip(o.title,160),role:clip(o.role,120),clinic:o.clinicId&&ids.has(String(o.clinicId))?String(o.clinicId):'',description:clip(o.description,3000)}));
 const articles=(site.articles||[]).filter(a=>a.published===true).map(a=>({id:String(a.id),title:clip(a.title,200),summary:clip(a.summary,400),body:clip(a.body,20000),date:clip(a.date,10),image:clip(a.image,500),source:clip(a.source,300),reviewer:clip(a.reviewer,160)})).sort((x,y)=>y.date.localeCompare(x.date)).slice(0,60);
 /* quem vende é a empresa do grupo; o fornecedor fica só no programa */
 const sh=SH(),shop=sh?sh.publicShop(state):{open:false},sellers=[{id:'grupo',name:'Grupo Saúde',entity:clip(shop.entity,200),nif:clip(shop.nif,20),address:clip(shop.address,300),email:clip(shop.email,200)}];
 const sid=new Set((site.sellers||[]).filter(v=>yes(v.approved)).map(v=>String(v.id)));
 const products=(site.products||[]).filter(p=>p.active!==false&&sid.has(String(p.seller))).map(p=>({id:String(p.id),name:clip(p.name,160),cat:clip(p.cat,40),seller:'grupo',price:Number(p.price)||0,stock:sh?sh.available(state,p):Math.max(0,Number(p.stock)||0),desc:clip(p.desc,2000),maker:clip(p.maker,200),ce:yes(p.ce),reg:clip(p.reg,200),pickup:yes(p.pickup),photo:/^data:/.test(p.photo||'')?String(p.photo).slice(0,PHOTO_MAX):clip(p.photo,500)}));
 /* comentários dos utentes: só os aprovados pelo CEO/Administração e com autorização do utente; só o primeiro nome */
 const reviews=(state.siteReviews||[]).filter(r=>r.status==='approved'&&r.publish===true&&ids.has(String(r.clinic))).map(r=>({id:String(r.id),clinic:String(r.clinic),name:firstName(r.name),stars:Math.min(5,Math.max(1,Number(r.stars)||5)),text:clip(r.text,800),date:clip(r.at,10)})).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60);
 /* especialidades usadas nas clínicas: endereço e texto (o do Site › Especialidades ou o texto base) */
 const xt=site.specialtyTexts||{},specialties=[...new Set(clinics.flatMap(c=>c.specialties))].sort((a,b)=>a.localeCompare(b,'pt')).map(n=>{const b=SPX.base(n);return{name:n,slug:b.slug,text:clip(xt[n]?.text||b.text,4000)}});
 /* clínicas onde já se podem marcar consultas online (ativas, com ERS, pagamento e pelo menos um médico). Vazio = a página fica escondida. */
 const oc=OC(),online=oc&&state.onlineSettings?clinics.map(c=>c.id).filter(id=>oc.ready(state,id)&&oc.doctors(state,id).length):[];
 return{version:1,generatedAt:new Date().toISOString(),settings:{name:clip(settings.name||'Grupo Saúde',120),assistant:clip(settings.assistant||'Gui',40),email:clip(settings.email,200),rhEmail:clip(settings.rhEmail,200),ral:clip(settings.ral,300),about:clip(settings.about,6000),privacy:clip(settings.privacy,30000)},
  seo:site.seo&&typeof site.seo==='object'?{title:clip(site.seo.title,120),description:clip(site.seo.description,300)}:{},clinics,specialties,staff,agreements:[...ag.values()],jobs,articles,products,sellers,shop,reviews,online}}

return{guard,canInvite,invite,inviteStatus,addReview,decideReview,deleteReview,reviewMessage,phoneWa,firstName,REVIEW_DAYS,publicContent,setSpecialtyText,saveSettings,setClinic,setStaff,setAgreement,missingLogos,setOpening,saveArticle,saveSeller,saveProduct,CATEGORIES,remove,site}});
