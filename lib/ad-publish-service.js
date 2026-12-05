'use strict';
/* Publicação automática depois da aprovação.
   Meta (Graph API, acesso da página no servidor: META_PAGE_TOKENS {pageId:token}, GS_META_ENABLED=true):
     Instagram — imagem (media + media_publish), carrossel (itens + CAROUSEL), história (media_type=STORIES).
     Facebook  — fotografia (/photos), várias fotografias (fotos não publicadas + /feed com attached_media),
                 história (/photos não publicada + /photo_stories).
   Perfil Google (Business Profile, publicações locais): GS_GBP_CLIENT_ID, GS_GBP_CLIENT_SECRET, GS_GBP_REFRESH_TOKEN e,
     em Integrações, o local de cada clínica («accounts/…/locations/…»).
   Sem estas ligações devolve «Aguarda ligação» (nada falha, nada se perde). */
const M=require('./meta-service');
const metaReady=env=>env.GS_META_ENABLED==='true'&&Object.keys(M_tokens(env)).length>0;
function M_tokens(env){try{const t=JSON.parse(env.META_PAGE_TOKENS||'{}');return t&&typeof t==='object'?t:{}}catch{return{}}}
const googleReady=env=>!!(env.GS_GBP_CLIENT_ID&&env.GS_GBP_CLIENT_SECRET&&env.GS_GBP_REFRESH_TOKEN);
const status=env=>({meta:metaReady(env),google:googleReady(env),publicImages:/^https:\/\//.test(String(env.GS_PUBLIC_ORIGIN||''))});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const short=e=>String(e?.message||e).replace(/^Meta: /,'').slice(0,200);

async function igPublish(env,f,igId,token,creation){for(let i=0;i<4;i++){try{return await M.graph(env,f,igId+'/media_publish',{method:'POST',params:{creation_id:creation},token})}catch(e){if(i===3||!/not ready|9007|2207027/i.test(String(e.message)))throw e;await wait(2500)}}}
async function instagram(env,f,x,page,urls,token){const ig=page.igId,cap=x.captions.instagram||'';
 if(x.kind==='story'){const c=await M.graph(env,f,ig+'/media',{method:'POST',params:{image_url:urls[0],media_type:'STORIES'},token});return igPublish(env,f,ig,token,c.id)}
 if(x.kind==='carousel'){const kids=[];for(const u of urls.slice(0,10)){const c=await M.graph(env,f,ig+'/media',{method:'POST',params:{image_url:u,is_carousel_item:'true'},token});kids.push(c.id)}const c=await M.graph(env,f,ig+'/media',{method:'POST',params:{media_type:'CAROUSEL',children:kids.join(','),caption:cap},token});return igPublish(env,f,ig,token,c.id)}
 const c=await M.graph(env,f,ig+'/media',{method:'POST',params:{image_url:urls[0],caption:cap},token});return igPublish(env,f,ig,token,c.id)}
async function facebook(env,f,x,page,urls,token){const pg=page.pageId,cap=x.captions.facebook||'';
 if(x.kind==='story'){const p=await M.graph(env,f,pg+'/photos',{method:'POST',params:{url:urls[0],published:'false'},token});return M.graph(env,f,pg+'/photo_stories',{method:'POST',params:{photo_id:p.id},token})}
 if(x.kind==='carousel'){const media=[];for(const u of urls.slice(0,10)){const p=await M.graph(env,f,pg+'/photos',{method:'POST',params:{url:u,published:'false'},token});media.push({media_fbid:p.id})}return M.graph(env,f,pg+'/feed',{method:'POST',params:{message:cap,attached_media:media},token})}
 return M.graph(env,f,pg+'/photos',{method:'POST',params:{url:urls[0],message:cap},token})}
async function google(env,f,x,loc,urls){const t=await f('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',client_id:env.GS_GBP_CLIENT_ID,client_secret:env.GS_GBP_CLIENT_SECRET,refresh_token:env.GS_GBP_REFRESH_TOKEN}).toString()});const tj=await t.json().catch(()=>({}));if(!t.ok||!tj.access_token)throw Error('Google recusou o acesso ao Perfil da Empresa.');
 const r=await f('https://mybusiness.googleapis.com/v4/'+loc+'/localPosts',{method:'POST',headers:{authorization:'Bearer '+tj.access_token,'content-type':'application/json'},body:JSON.stringify({languageCode:'pt-PT',topicType:'STANDARD',summary:String(x.captions.google||'').slice(0,1500),media:[{mediaFormat:'PHOTO',sourceUrl:urls[0]}]})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error('Google: '+String(j.error?.message||r.status).slice(0,180));return{id:j.name||''}}

async function publishItem(env,f,x,{page={},urls=[],google:loc=''}){const out=[],at=new Date().toISOString(),pub=urls.length&&urls.every(Boolean);
 for(const n of x.networks){const done=(x.results||[]).find(r=>r.network===n&&r.status==='Publicada');if(done){out.push(done);continue}
  const wait_=e=>out.push({network:n,status:'Aguarda ligação',error:e,at});
  try{if(!pub){wait_('Endereço público das imagens não configurado (GS_PUBLIC_ORIGIN).');continue}
   if(n==='google'){if(!googleReady(env)){wait_('Perfil Google por ligar.');continue}if(!/^accounts\/\d+\/locations\/\d+$/.test(String(loc))){wait_('Local do Perfil Google desta clínica por indicar em Integrações.');continue}const r=await google(env,f,x,loc,urls);out.push({network:n,status:'Publicada',id:r.id,at});continue}
   if(!metaReady(env)){wait_('Meta por ligar.');continue}const token=M_tokens(env)[page.pageId];
   if(n==='instagram'){if(!page.igId||!token){wait_('Instagram desta clínica por ligar em Integrações.');continue}const r=await instagram(env,f,x,page,urls,token);out.push({network:n,status:'Publicada',id:r?.id||'',at});continue}
   if(n==='facebook'){if(!page.pageId||!token){wait_('Página de Facebook desta clínica por ligar em Integrações.');continue}const r=await facebook(env,f,x,page,urls,token);out.push({network:n,status:'Publicada',id:r?.post_id||r?.id||'',at});continue}
  }catch(e){out.push({network:n,status:'Falhou',error:short(e),at})}}
 return out}
module.exports={publishItem,status,metaReady,googleReady};
