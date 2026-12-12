/* Comercial (IA) — regras partilhadas pelo programa e pelo servidor. Só o CEO.
   Fluxo: a IA propõe uma APRESENTAÇÃO (quem são, porque interessa, proposta, fontes/contactos) → o CEO valida, rejeita ou pede
   mais informação → validada: rascunho de email que o CEO revê e aprova → enviado pela caixa comercial → respostas e resultado
   ficam na lista de contactadas. Nada é enviado sem aprovação; empresas rejeitadas ou já contactadas não voltam a ser propostas. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSCommercial=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const TYPES={empresa:'Empresa com muitos trabalhadores',seguradora:'Seguradora / subsistema',publica:'Instituição pública ou social',desporto:'Desporto e bem-estar'};
const STATUS=['Por validar','Mais informação','Validada','Rejeitada'];
const OUTCOMES=['Por enviar','Enviado','Respondeu','Reunião marcada','Parceria fechada','Recusou','Sem resposta'];
const DEFAULTS={radiusKm:10,weekday:1,perWeek:5,types:Object.keys(TYPES),signature:'Grupo Saúde — Parcerias'};
const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const clean=(v,n=300)=>String(v??'').replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const multiline=(v,n=6000)=>String(v??'').replace(/<[^>]*>/g,'').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,n);
const url=v=>{const s=String(v||'').trim();try{const u=new URL(s);return u.protocol==='https:'||u.protocol==='http:'?u.toString().slice(0,500):''}catch{return''}};
const email=v=>{const s=String(v||'').trim().toLowerCase();return/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/.test(s)&&s.length<=160?s:''};
const iso=v=>{const d=new Date(v||Date.now());return isNaN(d)?new Date().toISOString():d.toISOString()};
const ts=v=>v==null||v===''?Date.now():typeof v==='number'?v:Date.parse(v);
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const isCEO=a=>norm(a?.role)==='ceo';
function guard(a){if(!isCEO(a))throw Error('O módulo comercial é só para o CEO.')}
function data(s){s.commercial=s.commercial&&typeof s.commercial==='object'?s.commercial:{};const c=s.commercial;if(!c.settings||typeof c.settings!=='object')c.settings={};for(const [k,v] of Object.entries(DEFAULTS))if(c.settings[k]===undefined)c.settings[k]=Array.isArray(v)?[...v]:v;c.prospects=Array.isArray(c.prospects)?c.prospects:[];return c}
const key=p=>p.nif?'nif:'+String(p.nif).replace(/\D/g,''):'n:'+norm(p.name)+'|'+norm(p.city||'');
/* Nomes já conhecidos (para a IA não repetir): todos os estados, incluindo rejeitadas e contactadas. */
function exclusions(s){return data(s).prospects.map(p=>p.name+(p.city?' ('+p.city+')':''))}
/* A resposta da IA é tratada como dados não confiáveis: só campos esperados, texto limpo, links http(s), emails válidos. */
function fromAI(x,clinics){const p=x&&typeof x==='object'?x:{};const who=p.who||{},why=p.why||{},prop=p.proposal||{};
 const type=Object.keys(TYPES).includes(p.type)?p.type:'empresa';const clinicIds=(clinics||[]).map(c=>String(c.id));
 const out={name:clean(p.name,140),nif:clean(p.nif,20).replace(/[^0-9]/g,'').slice(0,9),type,city:clean(p.city||who.city,80),
  who:{activity:clean(who.activity,400),size:clean(who.size,200),employees:Math.max(0,Math.round(Number(who.employees)||0))||null,revenue:clean(who.revenue,120),addresses:(Array.isArray(who.addresses)?who.addresses:[]).map(a=>clean(a,200)).filter(Boolean).slice(0,5),website:url(who.website)},
  why:{opportunity:multiline(why.opportunity,1200),specialties:(Array.isArray(why.specialties)?why.specialties:[]).map(a=>clean(a,60)).filter(Boolean).slice(0,8),nearestClinicId:clinicIds.includes(String(why.nearestClinicId))?String(why.nearestClinicId):'',distanceKm:Number.isFinite(Number(why.distanceKm))?Math.round(Number(why.distanceKm)*10)/10:null,potential:clean(why.potential,300)},
  proposal:{kind:clean(prop.kind,200),summary:multiline(prop.summary,1500),emailSubject:clean(prop.emailSubject,160),emailBody:multiline(prop.emailBody,4000)},
  sources:(Array.isArray(p.sources)?p.sources:[]).map(x=>({title:clean(x?.title,160),url:url(x?.url)})).filter(x=>x.url).slice(0,10),
  contacts:(Array.isArray(p.contacts)?p.contacts:[]).map(x=>({label:clean(x?.label,80),email:email(x?.email),phone:clean(x?.phone,30).replace(/[^0-9+ ]/g,''),url:url(x?.url)})).filter(x=>x.email||x.phone||x.url).slice(0,5)};
 if(!out.name)throw Error('Apresentação sem nome.');if(!out.sources.length)throw Error('Apresentação sem fontes públicas — não é aceite.');return out}
function add(s,p,origin){const c=data(s),k=key(p);if(c.prospects.some(x=>key(x)===k))return null;const x={id:uid('cp_'),...p,status:'Por validar',origin:origin||'IA',createdAt:iso(),history:[{at:iso(),action:'Apresentação criada ('+(origin||'IA')+')'}]};c.prospects.unshift(x);return x}
function find(s,id){const p=data(s).prospects.find(x=>x.id===String(id));if(!p)throw Error('Apresentação não encontrada.');return p}
function decide(s,id,decision,note,a){guard(a);const p=find(s,id);if(!['Validada','Rejeitada','Mais informação'].includes(decision))throw Error('Decisão inválida.');if(p.outreach?.sentAt)throw Error('Já foi contactada.');
 if(decision!=='Validada'&&!clean(note,500))throw Error(decision==='Rejeitada'?'Indique o motivo da rejeição.':'Indique que informação falta.');
 p.status=decision;p.decisionNote=clean(note,500);p.decidedAt=iso();p.history.push({at:iso(),action:decision+(p.decisionNote?' — '+p.decisionNote:'')});
 if(decision==='Validada'&&!p.outreach){const to=(p.contacts||[]).find(x=>x.email)?.email||'';p.outreach={to,subject:p.proposal?.emailSubject||('Proposta de parceria — Grupo Saúde'),body:p.proposal?.emailBody||'',status:'Por enviar',messages:[]}}
 return p}
/* Rascunho revisto pelo CEO → fica «A enviar» (o servidor envia pela caixa comercial). */
function approveEmail(s,id,{to,subject,body},a){guard(a);const p=find(s,id);if(p.status!=='Validada')throw Error('Só apresentações validadas podem ser contactadas.');const t=email(to);if(!t)throw Error('Email do destinatário inválido.');
 const sub=clean(subject,160),txt=multiline(body,6000);if(!sub||txt.length<40)throw Error('Escreva o assunto e o texto do email.');if(p.outreach?.sentAt)throw Error('Este email já foi enviado.');
 p.outreach={...(p.outreach||{messages:[]}),to:t,subject:sub,body:txt,status:'A enviar',approvedAt:iso(),approvedBy:String(a.id||'')};p.history.push({at:iso(),action:'Email aprovado para '+t});return p}
function markSent(s,id,info){const p=find(s,id);p.outreach.status='Enviado';p.outreach.sentAt=iso(info?.at);p.outreach.messageId=clean(info?.messageId,300);p.outreach.messages.push({dir:'out',at:p.outreach.sentAt,subject:p.outreach.subject,text:p.outreach.body,messageId:p.outreach.messageId});p.history.push({at:iso(),action:'Email enviado'});return p}
function markFailed(s,id,err){const p=find(s,id);p.outreach.status='Falhou';p.outreach.error=clean(err,300);p.history.push({at:iso(),action:'Falha no envio: '+p.outreach.error});return p}
/* Resposta recebida: liga pela referência do email enviado ou pelo endereço/domínio do destinatário. */
function matchReply(s,m){const ps=data(s).prospects.filter(p=>p.outreach?.sentAt);const refs=String(m.inReplyTo||'')+' '+String(m.references||'');const from=email(m.fromAddress),dom=from.split('@')[1]||'';
 return ps.find(p=>p.outreach.messageId&&refs.includes(p.outreach.messageId))||ps.find(p=>p.outreach.to===from)||(dom&&!/gmail|hotmail|outlook|sapo|yahoo|icloud/.test(dom)?ps.find(p=>p.outreach.to.endsWith('@'+dom)):null)||null}
function addReply(s,m){const p=matchReply(s,m);if(!p)return null;const mid=clean(m.messageId,300);if(mid&&p.outreach.messages.some(x=>x.messageId===mid))return null;
 p.outreach.messages.push({dir:'in',at:iso(m.date),from:clean(m.from,160),subject:clean(m.subject,200),text:multiline(m.text,4000),messageId:mid});if(['Enviado','Sem resposta'].includes(p.outreach.status))p.outreach.status='Respondeu';p.history.push({at:iso(),action:'Resposta recebida'});return p}
function setOutcome(s,id,outcome,note,a){guard(a);const p=find(s,id);if(!OUTCOMES.includes(outcome))throw Error('Resultado inválido.');if(!p.outreach?.sentAt&&!['Por enviar'].includes(outcome))throw Error('Ainda não foi contactada.');p.outreach.status=outcome;if(note!==undefined)p.outreach.note=clean(note,500);p.history.push({at:iso(),action:'Resultado: '+outcome});return p}
/* Lista das empresas contactadas e respetivo resultado. */
function contacted(s){return data(s).prospects.filter(p=>p.outreach?.sentAt).map(p=>({id:p.id,name:p.name,type:TYPES[p.type],clinicId:p.why?.nearestClinicId||'',to:p.outreach.to,sentAt:p.outreach.sentAt,status:p.outreach.status,replies:p.outreach.messages.filter(m=>m.dir==='in').length,lastReplyAt:p.outreach.messages.filter(m=>m.dir==='in').map(m=>m.at).sort().pop()||'',note:p.outreach.note||''})).sort((a,b)=>b.sentAt.localeCompare(a.sentAt))}
/* Sem resposta ao fim de 14 dias. */
function ageOut(s,now){let n=0;for(const p of data(s).prospects)if(p.outreach?.status==='Enviado'&&ts(now)-Date.parse(p.outreach.sentAt)>14*864e5){p.outreach.status='Sem resposta';n++}return n}
function dueScan(s,now){const st=data(s).settings;if(!st.lastScanAt)return true;return ts(now)-Date.parse(st.lastScanAt)>=6.5*864e5}
function setSettings(s,b,a){guard(a);const st=data(s).settings;if(b.radiusKm!==undefined)st.radiusKm=Math.min(50,Math.max(1,Math.round(Number(b.radiusKm)||10)));if(b.perWeek!==undefined)st.perWeek=Math.min(10,Math.max(1,Math.round(Number(b.perWeek)||5)));if(Array.isArray(b.types))st.types=b.types.filter(t=>TYPES[t]);if(b.signature!==undefined)st.signature=clean(b.signature,200);return st}
function counts(s){const c={};for(const st of STATUS)c[st]=0;for(const p of data(s).prospects)c[p.status]=(c[p.status]||0)+1;c.contacted=contacted(s).length;c.toSend=data(s).prospects.filter(p=>p.outreach?.status==='A enviar').length;return c}
return{TYPES,STATUS,OUTCOMES,DEFAULTS,isCEO,guard,data,exclusions,fromAI,add,find,decide,approveEmail,markSent,markFailed,matchReply,addReply,setOutcome,contacted,ageOut,dueScan,setSettings,counts}});
