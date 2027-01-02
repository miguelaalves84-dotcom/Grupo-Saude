'use strict';
/* Publicidade: fila «Por aprovar» → aprovação (CEO/Administração) → publicação automática.
   - Imagens (JPEG) guardadas no servidor (app_settings «ad_asset:<id>»). Só ficam públicas depois de aprovadas, num
     endereço com código impossível de adivinhar (a Meta e a Google precisam de ir buscar a imagem).
   - Cada publicação é verificada outra vez no servidor pelas regras de publicidade em saúde.
   - A aprovação é decidida aqui (servidor), nunca pelo navegador. Depois de aprovada, publica nas redes escolhidas:
     Instagram (imagem, carrossel, história), Facebook (fotografia, várias fotografias, história) e Perfil Google.
   - Sem ligação à Meta/Google no servidor, fica «Aprovada — aguarda ligação» e é publicada quando a ligação existir
     (botão «Publicar agora» ou agendamento). */
const crypto=require('crypto'),A=require('./authorization-service'),HC=require('../health-ad-compliance-v4');
const QUEUE='ad_queue',ASSET='ad_asset:';
const KINDS=Object.freeze({post:'Publicação',carousel:'Carrossel',story:'História',google:'Perfil Google'});
const NETS=Object.freeze({post:['instagram','facebook'],carousel:['instagram','facebook'],story:['instagram','facebook'],google:['google']});
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
const manager=a=>a?.active===true&&/^(CEO|ADMINISTRACAO)$/.test(norm(a.role));
const fail=(m,status=400)=>Object.assign(Error(m),{status});
const txt=(v,n)=>String(v??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').trim().slice(0,n);
const rid=p=>p+crypto.randomBytes(9).toString('hex');
const now=()=>new Date().toISOString();
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon'}).format(new Date());
const MAX_TRIES=3;
/* histórias da abertura são do próprio dia: as de dias anteriores que não foram publicadas expiram (não se publicam atrasadas) */
function expire(q){const t=today();let n=0;for(const x of q){if(x.kind==='story'&&x.date&&x.date<t&&['Por aprovar','Aprovada','Aprovada — aguarda ligação','Falhou'].includes(x.status)&&!(x.results||[]).some(r=>r.status==='Publicada')){x.status='Expirada';x.history.push({at:now(),by:'servidor',action:'Expirada (história de um dia anterior)'});n++}}return n}

async function getKey(s,k){const r=(await s.query('select value from app_settings where key=$1',[k]))[0];if(!r)return null;try{return JSON.parse(r.value)}catch{return null}}
async function putKey(s,a,k,v){await s.query('insert into app_settings(key,value,updated_by) values($1,$2,$3) on conflict(key) do update set value=excluded.value,updated_at=now(),updated_by=excluded.updated_by',[k,JSON.stringify(v),a?.id||'servidor'])}
async function delKey(s,k){await s.query('delete from app_settings where key=$1',[k])}
const queue=async s=>{const q=await getKey(s,QUEUE);return Array.isArray(q)?q:[]};
async function saveQueue(s,a,q){/* guarda as últimas 400; as mais antigas já publicadas/rejeitadas saem e as imagens são apagadas */const keep=q.slice(-400),gone=q.slice(0,-400);for(const x of gone)for(const id of x.assetIds||[])await delKey(s,ASSET+id);await putKey(s,a,QUEUE,keep)}

/* quem pode submeter: Marketing; ou, para as histórias da abertura, quem abre a clínica */
function canSubmit(a,kind){return A.has(a,'marketing')||A.has(a,'marketingApprove')||(kind==='story'&&A.has(a,'openClinic'))}
function canSee(a){return A.has(a,'marketing')||A.has(a,'marketingApprove')||manager(a)}

/* 1) imagem: JPEG até 3 MB, fica privada até à aprovação */
async function putAsset(s,a,b){if(!canSubmit(a,b?.kind==='story'?'story':'post'))A.deny();const m=String(b?.data||'').match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);if(!m)throw fail('Imagem inválida (JPEG).');const buf=Buffer.from(m[1],'base64');if(buf.length<500||buf.length>3e6||buf[0]!==0xff||buf[1]!==0xd8)throw fail('Imagem inválida ou demasiado grande.');
 const id=rid('ada_');await putKey(s,a,ASSET+id,{mime:'image/jpeg',data:m[1],token:crypto.randomBytes(16).toString('hex'),by:a.id,at:now(),public:false,item:''});return{id}}

/* endereço público (só depois de aprovada) */
function publicUrl(env,id,token){const o=String(env.GS_PUBLIC_ORIGIN||'').replace(/\/+$/,'');return /^https:\/\//.test(o)?o+'/api/v4-extensions?resource=ad-img&id='+id+'&t='+token:''}
async function servePublic(s,q){const id=String(q?.id||''),t=String(q?.t||'');if(!/^ada_[0-9a-f]{18}$/.test(id)||!/^[0-9a-f]{32}$/.test(t))return null;const x=await getKey(s,ASSET+id);if(!x||!x.public||x.token.length!==t.length||!crypto.timingSafeEqual(Buffer.from(x.token),Buffer.from(t)))return null;return{mime:x.mime,data:Buffer.from(x.data,'base64')}}
async function readAsset(s,a,id){if(!canSee(a))A.deny();const x=/^ada_[0-9a-f]{18}$/.test(String(id))?await getKey(s,ASSET+id):null;if(!x)throw fail('Imagem não encontrada.',404);return{mime:x.mime,data:Buffer.from(x.data,'base64')}}

/* 2) submeter */
async function submit(s,a,b){const kind=KINDS[b?.kind]?b.kind:'';if(!kind)throw fail('Tipo de publicação inválido.');if(!canSubmit(a,kind))A.deny();
 const St=require('./app-state-service')._service,clinics=(await St.get(s,'clinics'))||[],c=clinics.find(x=>String(x.id)===String(b.clinicId)&&x.active!==false);if(!c)throw fail('Clínica inválida.');
 if(kind==='story'&&!A.has(a,'marketing')&&!manager(a)){const ids=[...(a.clinics||[]),...(a.clinicIds||[]),a.clinic,a.clinicId].filter(Boolean).map(String);if(ids.length&&!ids.includes(String(c.id)))A.deny()}
 const ids=[...new Set((Array.isArray(b.assetIds)?b.assetIds:[]).map(String))].slice(0,10);if(!ids.length||(kind!=='carousel'&&ids.length!==1)||(kind==='carousel'&&ids.length<2))throw fail('Imagens em falta.');
 for(const id of ids){const x=await getKey(s,ASSET+id);if(!x||x.item||(x.by!==a.id&&!manager(a)))throw fail('Imagem inválida.')}
 const allowed=NETS[kind],nets=[...new Set((Array.isArray(b.networks)?b.networks:allowed).map(String))].filter(n=>allowed.includes(n));if(!nets.length)throw fail('Escolha pelo menos uma rede.');
 const captions={};for(const n of [...nets,'story'])if(b.captions?.[n]!==undefined)captions[n]=txt(b.captions[n],2200);
 for(const n of nets){if(n!=='story'&&!captions[n]&&kind!=='story')throw fail('Falta a legenda para '+n+'.')}
 const issues=HC.scanText(Object.values(captions).join('\n').replace(/Registo ERS n\.º\s*\S+/g,''));if(issues.some(i=>i.level==='block'))throw fail('A legenda não cumpre as regras de publicidade em saúde: '+issues.filter(i=>i.level==='block').map(i=>i.message).join('; '));
 if(kind==='story'&&/^\d{4}-\d{2}-\d{2}$/.test(String(b.date||''))&&b.date<today())throw fail('Esta história é de um dia anterior — já não pode ser publicada.');const q=await queue(s),key=kind==='story'?txt(b.key,200):'';
 if(key){const old=q.find(x=>x.key===key&&x.kind==='story');if(old){if(old.status!=='Por aprovar')return{item:view(old),existing:true};for(const id of old.assetIds)await delKey(s,ASSET+id);q.splice(q.indexOf(old),1)}}
 const item={id:rid('adq_'),kind,key,clinicId:String(c.id),clinic:c.name,specialty:txt(b.specialty,80),title:txt(b.title,160)||KINDS[kind],date:/^\d{4}-\d{2}-\d{2}$/.test(String(b.date||''))?b.date:today(),source:kind==='story'&&key?'abertura':'gerador',networks:nets,captions,assetIds:ids,status:'Por aprovar',createdBy:a.id,createdByName:txt(a.name,120),createdAt:now(),results:[],history:[{at:now(),by:a.id,action:'Enviada para aprovação'}]};
 for(const id of ids){const x=await getKey(s,ASSET+id);x.item=item.id;await putKey(s,a,ASSET+id,x)}
 q.push(item);await saveQueue(s,a,q);return{item:view(item)}}
const view=x=>({...x});

/* 3) decidir */
async function decide(s,a,b,env,deps){if(!manager(a))throw fail('Só o CEO ou a Administração aprovam publicações.',403);const q=await queue(s),ids=new Set((Array.isArray(b.ids)?b.ids:[b.id]).map(String)),ok=b.action!=='reject',out=[];if(expire(q))await saveQueue(s,a,q);
 for(const x of q){if(!ids.has(x.id))continue;if(x.status!=='Por aprovar'&&!(ok&&x.status==='Rejeitada'))continue;
  if(ok){x.status='Aprovada';x.approvedBy=a.id;x.approvedAt=now();x.history.push({at:now(),by:a.id,action:'Aprovada'});for(const id of x.assetIds){const r=await getKey(s,ASSET+id);if(r){r.public=true;await putKey(s,a,ASSET+id,r)}}}
  else{x.status='Rejeitada';x.history.push({at:now(),by:a.id,action:'Rejeitada',note:txt(b.note,500)})}out.push(x)}
 if(!out.length)throw fail('Nada para decidir (já decidido por outra pessoa?).');await saveQueue(s,a,q);
 if(ok&&b.publish!==false)await publishPending(s,a,env,deps,out.map(x=>x.id));return list(s,a,env)}

/* 4) publicar (Meta / Google) */
const P=require('./ad-publish-service');
/* only: ids escolhidos (aprovação / «Publicar agora»); auto: agendamento de 10 em 10 minutos — só tenta onde há ligação
   e desiste das que falham 3 vezes seguidas (ficam «Falhou» para alguém ver). */
async function publishPending(s,a,env,deps={},only,{auto=false}={}){const q=await queue(s),expired=expire(q);
 const st=P.status(env),todo=q.filter(x=>['Aprovada','Aprovada — aguarda ligação','Falhou','Publicada em parte'].includes(x.status)&&(!only||only.includes(x.id))&&(!auto||((x.tries||0)<MAX_TRIES&&x.networks.some(n=>n==='google'?st.google:st.meta))));
 if(!todo.length){if(expired)await saveQueue(s,a,q);return{published:0,expired}}
 const St=require('./app-state-service')._service,meta=(await St.get(s,'metaSettings'))||{},pages=meta.pages||{};let published=0,changed=expired>0;
 for(const x of todo){const urls=[];for(const id of x.assetIds){const r=await getKey(s,ASSET+id);urls.push(r?publicUrl(env,id,r.token):'')}
  const res=await P.publishItem(env,deps.fetch||fetch,x,{page:pages[x.clinicId]||{},urls,google:(pages[x.clinicId]||{}).gbpLocation||(meta.google||{})[x.clinicId]||''});
  const done=res.filter(r=>r.status==='Publicada').length,waiting=res.filter(r=>r.status==='Aguarda ligação').length,bad=res.filter(r=>r.status==='Falhou').length;
  const status=bad?'Falhou':waiting&&!done?'Aprovada — aguarda ligação':waiting?'Publicada em parte':'Publicada',sig=JSON.stringify(res.map(r=>[r.network,r.status,r.error||'']));
  if(auto&&!bad&&status===x.status&&sig===x.sig)continue;/* nada mudou: não escreve nem enche o histórico */
  const before=(x.results||[]).filter(r=>r.status==='Publicada').length;x.results=res;x.sig=sig;x.status=status;x.tries=bad?(x.tries||0)+1:0;changed=true;if(done>before)published++;
  x.history.push({at:now(),by:a?.id||'servidor',action:status+(bad?': '+res.filter(r=>r.status==='Falhou').map(r=>r.network+' — '+r.error).join('; '):'')+(auto?' (automático)':'')})}
 if(changed)await saveQueue(s,a,q);return{published,expired}}

async function list(s,a,env){if(!canSee(a)&&!A.has(a,'openClinic'))A.deny();const q=await queue(s);if(expire(q))await saveQueue(s,a,q);const mine=canSee(a)?q:q.filter(x=>x.createdBy===a.id);return{items:mine.slice().reverse().slice(0,200).map(view),canApprove:manager(a),connected:P.status(env)}}
async function remove(s,a,b){const q=await queue(s),x=q.find(y=>y.id===String(b.id));if(!x)throw fail('Publicação não encontrada.',404);if(!(manager(a)||x.createdBy===a.id)||/Publicada/.test(x.status))A.deny();for(const id of x.assetIds)await delKey(s,ASSET+id);q.splice(q.indexOf(x),1);await saveQueue(s,a,q);return list(s,a,{})}

async function handle(s,a,b,env,deps={}){const act=String(b?.action||'');
 if(act==='list')return list(s,a,env);if(act==='submit')return submit(s,a,b);if(act==='approve'||act==='reject')return decide(s,a,b,env,deps);
 if(act==='publish'){if(!manager(a))throw fail('Só o CEO ou a Administração.',403);const q0=await queue(s);for(const x of q0)if(!b.id||x.id===String(b.id))x.tries=0;await saveQueue(s,a,q0);const r=await publishPending(s,a,env,deps,b.id?[String(b.id)]:undefined);return{...r,...await list(s,a,env)}}
 if(act==='remove')return remove(s,a,b);throw fail('Pedido inválido.')}
module.exports={handle,expire,today,MAX_TRIES,putAsset,servePublic,readAsset,publishPending,submit,decide,list,publicUrl,KINDS,NETS,manager,QUEUE,ASSET};
