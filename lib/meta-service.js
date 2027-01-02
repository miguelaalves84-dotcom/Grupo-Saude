'use strict';
/* Ligação à Meta (Facebook/Instagram) no servidor. Desligada até existirem as chaves no servidor:
   META_APP_SECRET (assinatura dos avisos), META_VERIFY_TOKEN (confirmação do endereço), META_PAGE_TOKENS (JSON {pageId:token}),
   META_ADS_TOKEN (leitura de anúncios), GS_META_ENABLED=true. Nunca cria nem altera orçamentos de anúncios. */
const crypto=require('crypto');const M=require('../meta-core-v4.js');
const VERSION=v=>/^v\d+\.\d+$/.test(String(v||''))?v:'v21.0';
function configured(env){return env.GS_META_ENABLED==='true'&&String(env.META_APP_SECRET||'').length>=16&&String(env.META_VERIFY_TOKEN||'').length>=16}
/* Assinatura X-Hub-Signature-256 = sha256 HMAC do corpo em bruto com o segredo da app. Comparação em tempo constante. */
function verifySignature(raw,header,secret){if(!raw||!secret||!/^sha256=[0-9a-f]{64}$/.test(String(header||'')))return false;const want=Buffer.from('sha256='+crypto.createHmac('sha256',secret).update(raw).digest('hex')),got=Buffer.from(String(header));return want.length===got.length&&crypto.timingSafeEqual(want,got)}
/* Confirmação do endereço (GET): a Meta envia hub.mode=subscribe, hub.verify_token e hub.challenge. */
function verifyChallenge(q,token){const t=String(q?.['hub.verify_token']||'');if(q?.['hub.mode']!=='subscribe'||!token||t.length!==token.length||!crypto.timingSafeEqual(Buffer.from(t),Buffer.from(token)))return null;const c=String(q['hub.challenge']||'');return /^[A-Za-z0-9_-]{1,200}$/.test(c)?c:null}
/* Lê o aviso da Meta e devolve contactos (leadgen) e mensagens (Messenger/Instagram). */
function parseWebhook(body){const leads=[],messages=[];if(!body||!Array.isArray(body.entry))return{leads,messages};const platform=body.object==='instagram'?'Instagram':'Facebook';
 for(const e of body.entry.slice(0,50)){for(const ch of (e.changes||[]).slice(0,50))if(ch.field==='leadgen'&&ch.value?.leadgen_id)leads.push({leadgenId:String(ch.value.leadgen_id),pageId:String(ch.value.page_id||e.id||''),formId:String(ch.value.form_id||''),adId:String(ch.value.ad_id||''),createdTime:ch.value.created_time?new Date(Number(ch.value.created_time)*1000).toISOString():undefined});
  for(const m of (e.messaging||[]).slice(0,50)){if(!m.message||m.message.is_echo||!m.message.mid)continue;messages.push({mid:String(m.message.mid),senderId:String(m.sender?.id||''),recipientId:String(m.recipient?.id||e.id||''),text:String(m.message.text||''),attachment:!!m.message.attachments,time:m.timestamp?new Date(Number(m.timestamp)).toISOString():undefined,platform})}}
 return{leads,messages}}
function tokens(env){try{const t=JSON.parse(env.META_PAGE_TOKENS||'{}');return t&&typeof t==='object'?t:{}}catch{return{}}}
async function graph(env,fetchFn,path,{method='GET',params={},token}={}){if(!token)throw Error('Sem acesso à Meta para este pedido.');const u=new URL('https://graph.facebook.com/'+VERSION(env.META_GRAPH_VERSION)+'/'+String(path).replace(/^\/+/,''));const body=new URLSearchParams();
 for(const [k,v] of Object.entries(params))(method==='GET'?u.searchParams:body).set(k,typeof v==='string'?v:JSON.stringify(v));
 /* O acesso vai no cabeçalho, nunca no endereço (não fica em registos). */
 const r=await fetchFn(u.toString(),{method,headers:{Authorization:'Bearer '+token,...(method==='GET'?{}:{'Content-Type':'application/x-www-form-urlencoded'})},body:method==='GET'?undefined:body.toString()});const d=await r.json().catch(()=>({}));if(!r.ok||d.error)throw Object.assign(Error('Meta: '+String(d.error?.message||r.status).slice(0,200)),{status:502});return d}
/* Detalhe do contacto (nome, telefone, email) — o aviso só traz o identificador. */
async function fetchLead(env,fetchFn,lead){const tok=tokens(env)[lead.pageId];const d=await graph(env,fetchFn,lead.leadgenId,{params:{fields:'field_data,created_time,ad_id,form_id,campaign_id,platform'},token:tok});const fields={};for(const x of d.field_data||[])fields[String(x.name)]=x.values;return{...lead,fields,campaignId:d.campaign_id||lead.campaignId||'',adId:d.ad_id||lead.adId,formId:d.form_id||lead.formId,platform:/^ig$|instagram/i.test(String(d.platform||''))?'Instagram':'Facebook'}}
/* Resultados por campanha e dia (só leitura). */
async function fetchInsights(env,fetchFn,accountId,since,until){const d=await graph(env,fetchFn,'act_'+String(accountId).replace(/^act_/,'')+'/insights',{params:{level:'campaign',time_increment:'1',fields:'campaign_id,campaign_name,spend,impressions,clicks,actions,date_start',time_range:{since,until}},token:env.META_ADS_TOKEN});
 return(d.data||[]).map(x=>({accountId:String(accountId),campaignId:String(x.campaign_id),campaignName:x.campaign_name,date:x.date_start,spend:Number(x.spend||0),impressions:Number(x.impressions||0),clicks:Number(x.clicks||0),leads:Number((x.actions||[]).find(a=>a.action_type==='lead')?.value||0)}))}
async function publish(env,fetchFn,item){const tok=tokens(env)[item.pageId||item.targetId];if(item.platform==='Instagram'){const c=await graph(env,fetchFn,item.targetId+'/media',{method:'POST',params:{image_url:item.imageUrl,caption:item.message},token:tok});return graph(env,fetchFn,item.targetId+'/media_publish',{method:'POST',params:{creation_id:c.id},token:tok})}
 return graph(env,fetchFn,item.targetId+(item.imageUrl?'/photos':'/feed'),{method:'POST',params:item.imageUrl?{url:item.imageUrl,caption:item.message}:{message:item.message},token:tok})}
async function sendMessage(env,fetchFn,pageId,recipientId,text){return graph(env,fetchFn,pageId+'/messages',{method:'POST',params:{recipient:{id:recipientId},messaging_type:'RESPONSE',message:{text}},token:tokens(env)[pageId]})}
/* Aplica um aviso ao estado guardado no servidor (pedidos e caixa de mensagens). */
async function applyWebhook(store,env,fetchFn,body){const {leads,messages}=parseWebhook(body);const st={v:(await store.get('metaSettings'))?.v||{}},out={leads:0,messages:0,skipped:0};const state={metaSettings:st.v,clinics:(await store.get('clinics'))?.v||[],marketing:(await store.get('marketing'))?.v||{}};
 if(leads.length){const cur=await store.get('requests');state.requests=cur?.v||[];for(const l of leads){try{const full=await fetchLead(env,fetchFn,l);if(M.leadToRequest(state,full).created)out.leads++}catch{out.skipped++}}await store.put('requests',state.requests,cur?.rev||0)}
 if(messages.length){const cur=await store.get('metaInbox');state.metaInbox=cur?.v||[];for(const m of messages){try{if(M.addMessage(state,m))out.messages++}catch{out.skipped++}}await store.put('metaInbox',state.metaInbox,cur?.rev||0)}
 return out}
module.exports={configured,verifySignature,verifyChallenge,parseWebhook,fetchLead,fetchInsights,publish,sendMessage,applyWebhook,graph,VERSION};
