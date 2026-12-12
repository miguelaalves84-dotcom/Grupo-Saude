/* Meta (Facebook / Instagram) — regras partilhadas pelo programa e pelo servidor.
   - Uma página por clínica: metaSettings.pages[clinicId] = {pageId, pageName, igId, igName, adAccountId}.
   - Contactos dos formulários dos anúncios → pedidos «Por marcar» do Call Center (origem Facebook/Instagram, campanha ligada).
   - Mensagens privadas (Messenger/Instagram) → caixa do Call Center (metaInbox).
   - Resultados dos anúncios → marketing.expenseFacts (gasto por campanha e dia), usados no custo por contacto/marcação.
   - Publicar: só publicações «Aprovado» por CEO/Administração entram na fila (metaPublishQueue). Nunca cria nem altera orçamentos.
   Nenhum token ou segredo é guardado aqui: os acessos ficam só no servidor. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSMeta=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const PLATFORMS=['Facebook','Instagram'];
const clean=(v,n=300)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const multiline=(v,n=4000)=>String(v??'').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').trim().slice(0,n);
const id=v=>{const x=clean(v,80);if(!/^[A-Za-z0-9_.:-]{1,80}$/.test(x))throw Error('Identificador Meta inválido.');return x};
const optId=v=>v===undefined||v===null||v===''?'':id(v);
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
const manager=role=>['CEO','ADMINISTRACAO'].includes(norm(role));
const iso=v=>{const d=new Date(v||Date.now());return isNaN(d)?new Date().toISOString():d.toISOString()};
const settings=s=>{s.metaSettings=s.metaSettings&&typeof s.metaSettings==='object'?s.metaSettings:{};s.metaSettings.pages=s.metaSettings.pages&&typeof s.metaSettings.pages==='object'?s.metaSettings.pages:{};return s.metaSettings};
const list=(s,k)=>(s[k]=Array.isArray(s[k])?s[k]:[]);
/* Páginas por clínica (só CEO/Administração). */
function setPage(s,clinicId,b,actor){if(!manager(actor?.role))throw Error('Só o CEO ou a Administração ligam páginas.');if(!(s.clinics||[]).some(c=>String(c.id)===String(clinicId)))throw Error('Clínica desconhecida.');
 const p={pageId:optId(b.pageId),pageName:clean(b.pageName,120),igId:optId(b.igId),igName:clean(b.igName,120),adAccountId:optId(String(b.adAccountId||'').replace(/^act_/,'')),gbpLocation:/^accounts\/\d{1,30}\/locations\/\d{1,30}$/.test(String(b.gbpLocation||'').trim())?String(b.gbpLocation).trim():'',updatedAt:iso(),updatedBy:String(actor.id||'')};
 if(b.gbpLocation&&!p.gbpLocation)throw Error('Perfil Google: use o formato accounts/…/locations/… (números).');if(!p.pageId&&!p.igId&&!p.adAccountId&&!p.gbpLocation){delete settings(s).pages[clinicId];return null}
 for(const [cid,o] of Object.entries(settings(s).pages))if(cid!==String(clinicId)&&((p.pageId&&o.pageId===p.pageId)||(p.igId&&o.igId===p.igId)))throw Error('Esta página já está ligada a outra clínica.');
 settings(s).pages[String(clinicId)]=p;return p}
function clinicFor(s,pageOrIgId){const k=String(pageOrIgId||'');for(const [cid,p] of Object.entries(settings(s).pages))if(k&&(p.pageId===k||p.igId===k))return{clinicId:cid,platform:p.igId===k&&p.pageId!==k?'Instagram':'Facebook'};return null}
function clinicForAdAccount(s,acc){const k=String(acc||'').replace(/^act_/,'');for(const [cid,p] of Object.entries(settings(s).pages))if(k&&p.adAccountId===k)return cid;return null}
function campaignFor(s,metaCampaignId){if(!metaCampaignId)return null;return(s.marketing?.campaigns||[]).find(c=>String(c.metaCampaignId||'')===String(metaCampaignId))||null}
function linkCampaign(s,campaignId,metaCampaignId,actor){if(!manager(actor?.role))throw Error('Só o CEO ou a Administração ligam campanhas.');const c=(s.marketing?.campaigns||[]).find(x=>String(x.id)===String(campaignId));if(!c)throw Error('Campanha não encontrada.');const m=optId(metaCampaignId);if(m&&(s.marketing.campaigns||[]).some(x=>x!==c&&String(x.metaCampaignId||'')===m))throw Error('Essa campanha da Meta já está ligada a outra.');c.metaCampaignId=m;return c}
/* Contacto de formulário de anúncio → pedido do Call Center (idempotente pelo leadgenId). */
function field(fields,...names){for(const n of names){const v=fields?.[n];if(v)return Array.isArray(v)?v[0]:v}return''}
function leadToRequest(s,lead,at){const leadgenId=id(lead.leadgenId);const req=list(s,'requests');const dup=req.find(r=>r.meta?.leadgenId===leadgenId);if(dup)return{request:dup,created:false};
 const page=clinicFor(s,lead.pageId);if(!page)throw Error('Página sem clínica ligada.');const f=lead.fields||{};
 const name=clean(field(f,'full_name','nome','name')||[field(f,'first_name'),field(f,'last_name')].filter(Boolean).join(' '),120)||'Contacto de anúncio';
 const phone=clean(field(f,'phone_number','telefone','phone'),40),email=clean(field(f,'email'),160).toLowerCase();
 const camp=campaignFor(s,lead.campaignId),platform=PLATFORMS.includes(lead.platform)?lead.platform:page.platform;
 const r={id:'r_meta_'+leadgenId.replace(/[^A-Za-z0-9]/g,'').slice(-40),created:iso(at||lead.createdTime),clinic:page.clinicId,specialty:clean(field(f,'especialidade','specialty'),100),doctor:'',name,phone,email,patientRef:'',
  notes:clean(['Contacto do formulário do anúncio'+(lead.formName?' «'+clean(lead.formName,80)+'»':''),field(f,'mensagem','message','observacoes')].filter(Boolean).join(' · '),1000),
  stage:'Novo pedido',owner:'',history:[],source:platform,unmetReason:'',recontactAt:'',contactAttempts:0,createdBy:'meta',createdByRole:'Meta',
  marketing:{source:platform,campaignId:camp?String(camp.id):'',auto:true,consent:{status:lead.consent===true?'granted':'unknown',evidence:lead.consent===true?'Formulário Meta '+leadgenId:''}},
  meta:{leadgenId,formId:optId(lead.formId),adId:optId(lead.adId),metaCampaignId:optId(lead.campaignId),pageId:optId(lead.pageId)}};
 if(!r.phone&&!r.email)r.notes=clean(r.notes+' · Sem telefone nem email no formulário — verificar na Meta.',1000);
 req.push(r);return{request:r,created:true}}
/* Mensagens privadas → caixa do Call Center. */
function addMessage(s,m){const mid=id(m.mid),box=list(s,'metaInbox');if(box.some(x=>x.mid===mid))return null;const page=clinicFor(s,m.recipientId||m.pageId);if(!page)throw Error('Página sem clínica ligada.');
 const x={id:'mx_'+mid.replace(/[^A-Za-z0-9]/g,'').slice(-40),mid,clinicId:page.clinicId,platform:PLATFORMS.includes(m.platform)?m.platform:page.platform,threadId:id(m.senderId),from:clean(m.senderName,120)||'Utilizador '+String(m.senderId).slice(-4),text:multiline(m.text,2000)||(m.attachment?'[anexo]':''),at:iso(m.time),direction:'in',status:'Por responder'};box.push(x);return x}
function threads(s,clinicIds){const by={};for(const m of list(s,'metaInbox')){if(clinicIds&&!clinicIds.includes(String(m.clinicId)))continue;const k=m.clinicId+'|'+m.platform+'|'+m.threadId;(by[k]=by[k]||{key:k,clinicId:m.clinicId,platform:m.platform,threadId:m.threadId,from:'',messages:[]}).messages.push(m);if(m.direction==='in')by[k].from=m.from}
 return Object.values(by).map(t=>{t.messages.sort((a,b)=>a.at.localeCompare(b.at));const last=t.messages[t.messages.length-1];return{...t,last,pending:last.direction==='in'}}).sort((a,b)=>Number(b.pending)-Number(a.pending)||b.last.at.localeCompare(a.last.at))}
function reply(s,key,text,actor,live){const t=threads(s).find(x=>x.key===key);if(!t)throw Error('Conversa não encontrada.');const body=multiline(text,2000);if(!body)throw Error('Escreva a resposta.');
 /* A Meta só aceita respostas normais até 24 h depois da última mensagem do utilizador. */
 const lastIn=[...t.messages].reverse().find(m=>m.direction==='in');if(lastIn&&Date.now()-new Date(lastIn.at)>24*3600e3)throw Error('Passaram mais de 24 h desde a última mensagem: a Meta já não deixa responder por aqui. Contacte o utente por telefone ou email.');
 const x={id:'mo_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),mid:'',clinicId:t.clinicId,platform:t.platform,threadId:t.threadId,from:String(actor?.name||actor?.id||''),text:body,at:iso(),direction:'out',status:live?'A enviar':'Por enviar (Meta não ligada)',by:String(actor?.id||'')};list(s,'metaInbox').push(x);
 for(const m of t.messages)if(m.direction==='in'&&m.status==='Por responder')m.status='Respondida';return x}
/* Resultados dos anúncios (insights por campanha e dia) → factos de gasto do Marketing. */
function applyInsights(s,rows){s.marketing=s.marketing||{};const facts=(s.marketing.expenseFacts=Array.isArray(s.marketing.expenseFacts)?s.marketing.expenseFacts:[]);let n=0;
 for(const r of rows||[]){const camp=campaignFor(s,r.campaignId),clinic=clinicForAdAccount(s,r.accountId)||(camp&&(camp.clinicIds||[])[0]);if(!clinic)continue;const date=String(r.date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
  const fid='meta:'+String(r.campaignId)+':'+date,cents=Math.max(0,Math.round(Number(r.spend||0)*100));const f={id:fid,campaignId:camp?String(camp.id):'',metaCampaignId:String(r.campaignId),metaCampaignName:clean(r.campaignName,160),clinic:String(clinic),date,amountCents:cents,channel:r.platform||'Facebook',specialty:camp?.specialty||'',impressions:Math.max(0,Number(r.impressions)||0),clicks:Math.max(0,Number(r.clicks)||0),metaLeads:Math.max(0,Number(r.leads)||0),source:'Meta'};
  const k=facts.findIndex(x=>x.id===fid);if(k>=0)facts[k]=f;else facts.push(f);n++}
 settings(s).lastInsightsAt=iso();return n}
/* Publicar: só depois de aprovado por CEO/Administração. */
function queuePublish(s,postId,actor,when){if(!manager(actor?.role))throw Error('Só o CEO ou a Administração publicam.');const p=(s.marketing?.posts||[]).find(x=>String(x.id)===String(postId));if(!p)throw Error('Publicação não encontrada.');if(p.status!=='Aprovado')throw Error('Só publicações aprovadas podem ser publicadas.');
 const clinicId=String((p.clinicIds||[])[0]||p.clinicId||'');const page=settings(s).pages[clinicId];const platform=PLATFORMS.includes(p.platform)?p.platform:'Facebook';
 if(!page||(platform==='Instagram'?!page.igId:!page.pageId))throw Error('A clínica desta publicação não tem a página '+platform+' ligada.');
 const q=list(s,'metaPublishQueue');if(q.some(x=>x.postId===String(p.id)&&!['Falhou','Cancelada'].includes(x.status)))throw Error('Esta publicação já está na fila.');
 const x={id:'pq_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),postId:String(p.id),clinicId,platform,targetId:platform==='Instagram'?page.igId:page.pageId,message:multiline(p.body,5000),imageUrl:/^https:\/\//.test(String(p.imageUrl||''))?String(p.imageUrl):'',when:when?iso(when):'',status:settings(s).live?'Na fila':'Aguarda ligação à Meta',approvedBy:String(p.approvedBy||''),queuedBy:String(actor.id||''),queuedAt:iso()};
 if(platform==='Instagram'&&!x.imageUrl)throw Error('O Instagram exige uma imagem para publicar.');q.push(x);return x}
/* Lista de passos para ligar (mostra o que falta). */
function checklist(s){const st=settings(s),pages=Object.values(st.pages);return[
 {key:'business',label:'Gestor de Negócios da Meta criado e empresa verificada',done:!!st.businessVerified},
 {key:'app',label:'App da Meta criada (tipo Empresa) e ligada ao Gestor de Negócios',done:!!st.appReady},
 {key:'pages',label:'Página de Facebook (e Instagram) de cada clínica indicada aqui',done:pages.some(p=>p.pageId)},
 {key:'ads',label:'Conta de anúncios de cada clínica indicada aqui',done:pages.some(p=>p.adAccountId)},
 {key:'review',label:'Permissões aprovadas pela Meta (leitura de anúncios, contactos, mensagens, publicação)',done:!!st.permissionsApproved},
 {key:'keys',label:'Chaves guardadas no servidor (nunca no programa)',done:!!st.live}]}
function setStep(s,key,done,actor){if(!manager(actor?.role))throw Error('Só o CEO ou a Administração.');if(!['businessVerified','appReady','permissionsApproved'].includes(key))throw Error('Passo inválido.');settings(s)[key]=!!done}
return{PLATFORMS,manager,setPage,clinicFor,clinicForAdAccount,campaignFor,linkCampaign,leadToRequest,addMessage,threads,reply,applyInsights,queuePublish,checklist,setStep,settings}});
