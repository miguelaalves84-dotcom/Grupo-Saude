/* Ligação de todos os módulos ao servidor (ambiente de testes).
   - Sem sessão: a aplicação continua em demonstração, exatamente como antes.
   - Com sessão real (/api/auth?action=session): os dados vêm do servidor e cada alteração é enviada para lá,
     bloco a bloco, com as permissões do perfil verificadas no servidor. A cada 20 s traz o que outros mudaram.
   - Os módulos não mudam: continuam a ler/gravar o mesmo estado local; este script sincroniza esse estado.
   - Em caso de conflito (duas pessoas a mudar o mesmo bloco ao mesmo tempo) fica a versão do servidor e aparece aviso. */
(function(){'use strict';
 const K='grupo_saude_v4_demo_2',META='gs-sync-meta-v1',FLAG='gs-sync-server',API='/api/v4-extensions?resource=appstate';
 const LOCAL=new Set(['currentUser','ceoRealUser','ceoViewingAs','opClinic','opDate','opPhase','version','security','accessLogs','notificationPrefs','gsTestBatches','fictitiousSeedV1','demoCatalogFixV1','demoPilotPortimaoV1','testBaseSeededV1','syntheticClerkClinicRepair','syntheticProfileClinicRepairs','documentCatalogMigration','authenticatedSubject','authMode']);
 const SPLIT=new Set(['days','employees','clinicSpecialties','clinicCalendars']);
 const root=document.documentElement,ss=(()=>{try{return sessionStorage}catch{return null}})();
 const nativeSet=Storage.prototype.setItem,nativeGet=Storage.prototype.getItem,nativeRemove=Storage.prototype.removeItem;let lastSet=null;
 /* O navegador só guarda cerca de 5 MB por endereço. Se os dados não couberem, o programa continua a trabalhar com tudo em memória (e no servidor)
    e no aparelho fica uma cópia reduzida, só para a abertura rápida. Antes, a gravação falhava e o programa parava de responder. */
 /* Cada separador trabalha com a SUA cópia dos dados (own) depois de ligado ao servidor; a cópia guardada no aparelho só serve para abrir depressa.
    Antes, os separadores partilhavam-na: ao abrir um segundo, a fotografia do servidor (ou os dados de partida) passava por cima do que o primeiro
    ainda estava a gravar, e perdia-se sem aviso. O que cada um muda junta-se no servidor. */
 let memory=null,last=null,own=false,elsewhere=false;const MARK='{"__reduced":1,',LIMIT=4.5e6;/* a cópia reduzida leva uma marca: se outro separador a gravar, este continua com os seus dados completos (senão os dias em falta pareciam apagados e o servidor apagava-os) */
 const local=x=>{try{return x===localStorage}catch{return false}};
 function reduced(text,level){try{const s=JSON.parse(text),days=s.days;if(days&&typeof days==='object'){if(level>1)s.days={};else{const keep=Object.keys(days).sort().slice(-20);s.days=Object.fromEntries(keep.map(k=>{const{history,...d}=days[k]||{};return[k,{...d,history:[]}]}))}}if(level>1)for(const k of ['audit','chatMessages','conversations','requests'])if(Array.isArray(s[k]))s[k]=[];delete s.__reduced;return JSON.stringify({__reduced:1,...s})}catch{return'{}'}}
 function origGet(k){if(k!==K||!local(this))return nativeGet.call(this,k);if(own&&last!==null)return last;if(memory!==null)return memory;const t=nativeGet.call(this,k);if(t&&t.startsWith(MARK)){if(last!==null)return memory=last;return t}last=t;return t}
 function origSet(k,v){if(k!==K||!local(this))return nativeSet.call(this,k,v);v=String(v);last=v;try{if(v.length>LIMIT)throw{name:'quota'};nativeSet.call(this,k,v);memory=null;return}catch(e){if(!/quota/i.test(String(e?.name)+String(e?.message)))throw e}
  if(memory===null)console.info('[GSServerSync] dados maiores do que o navegador guarda: a trabalhar em memória.');memory=v;for(const level of [1,2])try{nativeSet.call(this,k,reduced(v,level));return}catch{}try{nativeRemove.call(this,k)}catch{}}
 Storage.prototype.getItem=function(k){return origGet.call(this,k)};
 Storage.prototype.removeItem=function(k){if(k===K&&local(this))memory=last=null;return nativeRemove.call(this,k)};
 window.GSBigStore={get inMemory(){return memory!==null},reduced};
 /* Conta de acesso acabada de criar: o servidor envia à pessoa, pelo noreply, o email a informar (só uma vez). */
 async function welcome(id,name){let d={};try{const r=await fetch('/api/v4-extensions?resource=access-email',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({employeeId:String(id),welcome:true})});d=await r.json().catch(()=>({}));if(r.ok&&d.already)return}catch{}
  notice(d.sent?name+': email a informar enviado para '+d.to+'.':name+': o email a informar não seguiu'+(d.error?' ('+d.error.replace(/\.$/,'')+')':'')+'. Use «Enviar email de acesso» na ficha.',d.sent?'ok':'warn')}
 /* Leitura partilhada, só para ler: com muitos dados (1 MB ou mais) descodificar tudo a cada pergunta tornava a abertura
    muito lenta (centenas de vezes). Quem só lê para desenhar o ecrã usa esta cópia, que só é refeita quando os dados mudam.
    Nunca alterar o objeto devolvido; para gravar, ler com JSON.parse e gravar como sempre. */
 const view={raw:null,val:{}};
 window.GSStateView=()=>{let raw;try{raw=origGet.call(localStorage,K)||'{}'}catch{return{}}if(raw!==view.raw){try{view.val=JSON.parse(raw)}catch{view.val={}}view.raw=raw}return view.val};
 window.GSStateView.is=s=>s===view.val&&view.raw!==null;
 /* Se a página recarregou a meio de um «Ver como», repõe a área do CEO antes de qualquer módulo ler os dados. */
 try{const snap=ss?.getItem('gs-viewas-snapshot');if(snap){origSet.call(localStorage,K,snap);ss.removeItem('gs-viewas-snapshot');ss.removeItem('gs-viewas-label')}}catch{}
  /* Com login real abre sempre na conta de quem entrou: um «Ver como» deixado a meio (separador fechado) ou uma troca de utilizador de testes não ficam presos. */
  try{const s0=JSON.parse(localStorage.getItem(K)||'{}')||{};if(s0.authMode==='real'&&s0.authenticatedSubject&&(s0.ceoViewingAs||String(s0.currentUser)!==String(s0.authenticatedSubject)||(s0.users||[]).some(u=>u?.virtualView))){s0.currentUser=String(s0.authenticatedSubject);s0.ceoRealUser=String(s0.authenticatedSubject);delete s0.ceoViewingAs;s0.users=(s0.users||[]).filter(u=>!u?.virtualView);origSet.call(localStorage,K,JSON.stringify(s0))}}catch{}
 const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),/* o servidor devolve os campos por outra ordem: o que conta é o conteúdo */eq=(a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);return x===y||!!x&&!!y&&x.length===y.length&&!!window.GSStateStamp&&GSStateStamp.text(a)===GSStateStamp.text(b)};
 const readLocal=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')||{}}catch{return{}}};
 const writeLocal=s=>origSet.call(localStorage,K,JSON.stringify(s));
 let subject='',base={},revs={},seq=0,active=false,timer=0,busy=false,again=false,writable=null,bootAt=0;const KNOWN=new Set(['siteOrders','onlineConsults','onlineSettings','clinicOccupancy','supplierLedger','credentials','commercial','patientMakeups','metaSettings','metaInbox','metaPublishQueue','clinics','clinicSpecialties','clinicStructure','clinicCalendars','masterSpecialties','jobRoles','contractTypes','documentCatalog','masterDocuments','roleActionPermissions','tasks','days','internalQueue','requests','reports','alerts','users','professionals','employees','candidates','rhMail','employeeDocuments','leave','timeEntries','timeOccurrences','chatMessages','conversations','audit','finance','marketing','surveys','hrDataRequests','supportTickets','vacationAdmin','celebrationSettings','lastAccess','clinicAccounting','hrDocReminders','contracts','contractTemplates','hrOnboardingModels','jobOpenings','interviewEvaluations','trainingCatalog','trainingPlans','trainingAssignments','trainingSubmissions','dataProtection','dataRequests','consents','dataExports','dataAccessLog','declarationSettings']);
 const mayWrite=k=>!writable||writable.has(k)||(!KNOWN.has(k)&&writable.has('__settings'));
 /* Marca cedo (antes dos outros scripts) para que a demonstração não semeie dados fictícios. */
 if(ss?.getItem(FLAG)==='1'){root.dataset.sync='server'}
 function notice(text,kind){let el=document.getElementById('gsSyncNotice');if(!el){el=document.createElement('div');el.id='gsSyncNotice';el.setAttribute('role','status');el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:9999;width:max-content;max-width:min(560px,calc(100vw - 32px));padding:10px 16px;border-radius:12px;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2)';document.body.append(el)}el.style.background=kind==='warn'?'#7a4b00':'#0f5f5a';el.style.color='#fff';el.textContent=text;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>{el.hidden=true},6000)}
 function isList(v){return Array.isArray(v)&&v.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&x.id!=null)}
 const MAPS=new Set(window.GSStateStamp?.MAPS||[]),plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 function ownFill(a,b){const v=clone(a);for(const f of [...GSFirstFill.keys(),...GSFirstFill.CHOICES])if(!eq(a.hr?.[f],b.hr?.[f])&&b.hr?.[f]!==undefined)v.hr={...v.hr,[f]:clone(b.hr[f])};return v}
 /* Diferenças entre o que o servidor tem (base) e o estado local atual. */
 function diff(cur,all){const out=[];const keys=new Set([...Object.keys(cur),...Object.keys(base)]);
  for(const k of keys){if(LOCAL.has(k)||k.startsWith('__'))continue;/* exceção: a própria ficha (1.º preenchimento) segue sempre; o servidor só aceita se for preencher campos vazios */const own=k==='employees'&&!all&&!mayWrite(k);if(!all&&!mayWrite(k)&&!own)continue;const a=base[k],b=cur[k];if(eq(a,b))continue;
   if(SPLIT.has(k)){const A=a&&typeof a==='object'?a:{},B=b&&typeof b==='object'?b:{};for(const sk of new Set([...Object.keys(A),...Object.keys(B)])){if(eq(A[sk],B[sk]))continue;if(own&&(String(sk)!==String(cur.authenticatedSubject||'')||!(sk in B)))continue;
    /* Da própria ficha só segue o que a pessoa preencheu em «Complete a sua ficha». O que os módulos arrumam sozinhos (ex.: nome da especialidade) fica neste aparelho: o servidor recusaria tudo. */
    if(own&&A[sk]&&window.GSFirstFill){const v=ownFill(A[sk],B[sk]);if(!eq(A[sk],v))out.push({key:k,sub:sk,value:v});continue}
    out.push(sk in B?{key:k,sub:sk,value:B[sk]}:{key:k,sub:sk,deleted:true})}continue}
   /* um bloco com uma parte por clínica ou por pessoa: segue só a parte mudada, para não chocar com as outras clínicas */
   if(MAPS.has(k)&&(a===undefined||plain(a))&&plain(b)&&Object.keys(a||{}).every(x=>x in b)){const set={},was={};for(const sk of Object.keys(b))if(!eq(a?.[sk],b[sk])){set[sk]=b[sk];was[sk]=GSStateStamp.stamp(a?.[sk])}out.push({key:k,map:{set,was}});continue}
   if(isList(b)&&(a===undefined||isList(a))){const old=new Map((a||[]).map(x=>[String(x.id),x])),now=new Set(b.map(x=>String(x.id)));out.push({key:k,list:{upsert:b.filter(x=>!eq(old.get(String(x.id)),x)),remove:[...old.keys()].filter(id=>!now.has(id))}});continue}
   out.push({key:k,value:b===undefined?null:b,rev:revs[k]||0})}
  return out}
 function setPath(obj,key,sub,value,deleted){if(sub===undefined){if(deleted)delete obj[key];else obj[key]=clone(value);return}obj[key]=obj[key]&&typeof obj[key]==='object'?obj[key]:{};if(deleted)delete obj[key][sub];else obj[key][sub]=clone(value)}
 /* «Ver como» do CEO: enquanto está a ver outra área nada é enviado nem recebido (só leitura). */const viewing=()=>{try{return !!ss?.getItem('gs-viewas-snapshot')}catch{return false}};
 /* Trava: se a cópia deste separador foi apagada ou substituída (sessão terminada, dados de partida), não é a da pessoa ligada: nunca se envia, senão o que falta parecia apagado. */
 const mine=s=>!!subject&&String(s.authenticatedSubject||'')===subject;
 /* O servidor recusa um envio muito grande, e com ele iam todas as outras alterações por gravar. Segue por partes; um registo que sozinho já não cabe
    (ex.: ficheiro enorme) é retirado e a pessoa é avisada, para não travar o resto. */
 const FIT=window.GS_SYNC_MAX_BYTES||3.2e6,bytes=x=>new Blob([JSON.stringify(x)??'']).size;
 function portion(changes){if(JSON.stringify(changes).length<FIT/3||bytes(changes)<=FIT)return{send:changes,big:[],more:false};
  const send=[],big=[];let room=FIT,more=false;
  for(const c of changes){const n=bytes(c)+1;if(n<=room){send.push(c);room-=n;continue}
   if(c.list){const rows=[];for(const x of c.list.upsert){const m=bytes(x)+1;if(m>FIT-300)big.push({key:c.key,row:String(x.id)});else if(m<=room-300){rows.push(x);room-=m}else more=true}if(rows.length||c.list.remove.length)send.push({key:c.key,list:{upsert:rows,remove:c.list.remove}});continue}
   if(n>FIT)big.push({key:c.key,sub:c.sub});else more=true}
  return{send,big,more}}
 async function push(){if(!active||viewing()||readLocal().ceoViewingAs)return;if(busy){again=true;return}busy=true;try{const cur=readLocal();if(!mine(cur))return;
   /* Blocos que este perfil não pode gravar (o servidor recusaria): normalmente arrumações automáticas dos módulos; ficam só neste aparelho e não são enviados. */
   const ro=[...new Set(diff(cur,true).map(c=>c.key).filter(k=>!mayWrite(k)))];if(ro.length)console.info('[GSServerSync] não enviado (sem permissão):',ro.join(', '));
   const all=diff(cur);if(!all.length)return;const {send:changes,big,more}=portion(all);
   if(big.length){const s=readLocal();for(const c of big){if(c.row!==undefined){const old=(base[c.key]||[]).find(x=>String(x.id)===c.row);s[c.key]=(s[c.key]||[]).flatMap(x=>String(x.id)!==c.row?[x]:old?[clone(old)]:[])}else{const has=c.sub===undefined?c.key in base:c.sub in(base[c.key]||{});setPath(s,c.key,c.sub,c.sub===undefined?base[c.key]:base[c.key]?.[c.sub],!has)}}writeLocal(s);rerender();notice('Um registo é grande demais para guardar e foi anulado. Se juntou um ficheiro, escolha um mais pequeno (até 3 MB).','warn');window.GSClientErrorsV4?.capture({msg:'Registo grande demais: '+[...new Set(big.map(c=>c.key))].join(', '),src:'server-sync-v4.js',type:'TooLarge'})}
   if(more||big.length)again=true;if(!changes.length)return;const parts=new Map(changes.filter(c=>c.list&&all.find(x=>x.key===c.key)!==c).map(c=>[c.key,c.list]));
   const r=await fetch(API,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({changes})});
   if(r.status===401){stop('A sessão terminou. Inicie sessão de novo para continuar a gravar no servidor.');return}
   const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao gravar');
   for(const x of d.done||[]){const [k,sk]=x.key.split('/');revs[x.key]=x.rev;/* não avança seq: entre a última leitura e esta gravação outra pessoa pode ter mudado dados, e só a leitura seguinte (pull) os traz */if(parts.has(k)){/* só seguiu uma parte da lista */const p=parts.get(k),up=new Map(p.upsert.map(r=>[String(r.id),r])),gone=new Set(p.remove),next=(base[k]||[]).filter(r=>!gone.has(String(r.id))).map(r=>{const u=up.get(String(r.id));up.delete(String(r.id));return u||r});base[k]=clone([...next,...up.values()]);continue}setPath(base,k,sk,sk===undefined?cur[k]:cur[k]?.[sk],sk!==undefined&&!(cur[k]&&sk in cur[k]))}
   /* Conta de acesso que acompanha a ficha do colaborador: avisa quando não foi possível dar/cortar o acesso. */
   {const acc=(d.done||[]).filter(x=>x.access&&['conflict','denied','error'].includes(x.access.status));if(acc.length)notice('Acesso ao programa não atualizado: '+acc.map(x=>{const e=cur.employees?.[x.key.split('/')[1]];return(e?.name||'colaborador')+' — '+(x.access.reason||x.access.status)}).join('; ')+'.','warn');const ok=(d.done||[]).filter(x=>['created','disabled'].includes(x.access?.status));if((d.done||[]).some(x=>x.access?.migratedTo)){/* ficha antiga convertida no servidor: recarrega para ficar com o código novo */setTimeout(()=>{try{ss?.setItem(FLAG,'1')}catch{}location.reload()},2500)}ok.filter(x=>x.access.status==='created').forEach(x=>welcome(x.access.migratedTo||x.key.split('/')[1],cur.employees?.[x.key.split('/')[1]]?.name||'Colaborador'));if(ok.length)notice(ok.map(x=>{const e=cur.employees?.[x.key.split('/')[1]];return(e?.name||'Colaborador')+(x.access.status==='created'?': já pode entrar no programa':': acesso ao programa cortado')}).join('; ')+'.','ok')}
   let changedLocal=false;const local=readLocal();
   for(const c of d.conflicts||[]){const [k,sk]=c.key.split('/');revs[c.key]=c.rev;setPath(base,k,sk,c.value);setPath(local,k,sk,c.value);changedLocal=true}
   for(const raw of d.denied||[]){const k=String(raw).split(':')[0].trim();if(k in base){local[k]=clone(base[k])}else delete local[k];changedLocal=true}
   if(changedLocal){writeLocal(local);rerender();if(d.conflicts?.length)notice('Outra pessoa alterou os mesmos dados ao mesmo tempo. Foram carregados os dados mais recentes do servidor.','warn');if(d.denied?.length){const msgs=[...new Set(d.denied.map(x=>String(x).includes(': ')?String(x).split(': ').slice(1).join(': '):''))].filter(Boolean),keys=[...new Set(d.denied.filter(x=>!String(x).includes(': ')))];notice((msgs.length?msgs.join(' '):'Sem permissão para gravar: '+keys.join(', ')+'.')+' A alteração foi anulada.','warn')}}
   /* listas muito disputadas que o servidor não conseguiu gravar agora: continuam por enviar e seguem já a seguir */if(d.busy?.length)again=true;
   saveMeta()}catch(e){failed('gravar',e)}finally{busy=false;if(again){again=false;schedule()}}}
 /* Falha a gravar ou a receber: distingue «sem rede» de um erro verdadeiro, que fica registado em Auditoria › Erros do programa (antes parecia sempre falta de rede). */
 const offline=e=>navigator.onLine===false||e?.name==='TypeError'&&/fetch|network|load failed/i.test(String(e?.message));
 function failed(what,e){if(what==='gravar'){clearTimeout(timer);timer=setTimeout(push,window.GS_SYNC_RETRY_MS||30000)}if(offline(e)){notice('Sem ligação ao servidor. As alterações ficam neste aparelho e são enviadas quando voltar a ligação.','warn');return}window.GSClientErrorsV4?.capture({msg:'Sincronização ('+what+'): '+String(e?.message||e),src:'server-sync-v4.js',type:e?.name||'Error'});if(what==='gravar')notice('Não foi possível gravar a última alteração no servidor: '+String(e?.message||'erro desconhecido').slice(0,120)+' O programa volta a tentar; se continuar, avise a Administração.','warn')}
 function schedule(){clearTimeout(timer);timer=setTimeout(push,700)}
 async function pull(){if(!active||busy||viewing())return;try{const r=await fetch(API+'&since='+seq,{credentials:'same-origin',cache:'no-store'});if(r.status===401)return stop('A sessão terminou.');const d=await r.json();if(!r.ok)return;
   const local=readLocal();if(!mine(local))return;const pending=new Set(diff(local).map(c=>c.key));let changed=false;const kept=[];/* partes por enviar: fica a revisão antiga, para o servidor perceber que outra pessoa mudou o mesmo (com a nova, gravava-se por cima) */
   for(const [k,v] of Object.entries(d.state||{})){if(LOCAL.has(k)||k==='__deleted')continue;if(SPLIT.has(k)){for(const [sk,sv] of Object.entries(v||{})){if(eq(local[k]?.[sk],sv)){setPath(base,k,sk,sv);continue}if(pending.has(k)&&!eq(base[k]?.[sk],local[k]?.[sk])){kept.push(k+'/'+sk);continue}setPath(base,k,sk,sv);setPath(local,k,sk,sv);changed=true}}else if(eq(local[k],v)){/* já está igual (ex.: acabou de ser gravado aqui): não redesenha */base[k]=clone(v)}else{if(pending.has(k)&&isList(v)&&isList(local[k]||[])){const old=new Map((base[k]||[]).map(x=>[String(x.id),x])),mine=new Map((local[k]||[]).map(x=>[String(x.id),x])),out=[];for(const x of v){const id=String(x.id);if(mine.has(id)&&!eq(old.get(id),mine.get(id)))out.push(mine.get(id));else if(!old.has(id)||mine.has(id))out.push(x)}for(const [id,x] of mine)if(!old.has(id)&&!v.some(y=>String(y.id)===id))out.push(x);base[k]=clone(v);local[k]=out;changed=true;continue}if(pending.has(k)){kept.push(k);continue}base[k]=clone(v);local[k]=clone(v);changed=true}}
   for(const p of d.state?.__deleted||[]){const [k,sk]=p.split('/');setPath(base,k,sk,null,true);setPath(local,k,sk,null,true);changed=true}
   for(const x of kept)if(d.revisions)delete d.revisions[x];Object.assign(revs,d.revisions||{});seq=Math.max(seq,d.seq||0);saveMeta();if(changed){writeLocal(local);rerender()}}catch(e){if(!offline(e))failed('receber',e)}}
 function rerender(){const typing=document.activeElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);if(typing||document.querySelector('dialog[open]'))return notice('Há dados novos de outros utilizadores; a página atualiza quando terminar o que está a escrever.');try{const v=document.querySelector('.view.active')?.id;if(window.App?.showView&&v)window.App.showView(v)}catch{}document.dispatchEvent(new CustomEvent('gs:state-changed'))}
 function saveMeta(){try{origSet.call(localStorage,META,JSON.stringify({seq,revs,at:Date.now()}))}catch{}}
 function stop(msg){active=false;root.dataset.sync='';ss?.removeItem(FLAG);notice(msg,'warn')}
 /* Abertura rápida: se este aparelho já tem os dados do MESMO utilizador (há menos de 12 h), o programa abre logo com eles
   e atualiza em segundo plano, sem recarregar a página. Os dois pedidos ao servidor (sessão e dados) seguem em paralelo. */
 function wipeLocal(){try{localStorage.removeItem(K);localStorage.removeItem(META);ss?.removeItem(FLAG)}catch{}}
 window.addEventListener('gs-session-ended',()=>{wipeLocal()});
 async function boot(){/* espera pela regra da sessão (separador novo / 30 min sem uso) antes de pedir ou mostrar dados */await window.GSSessionGuard?.ready;const local0=readLocal();let meta0={};try{meta0=JSON.parse(localStorage.getItem(META)||'{}')||{}}catch{}
  const fast=local0.authMode==='real'&&!!local0.authenticatedSubject&&Date.now()-Number(meta0.at||0)<12*3600e3;
  root.dataset.syncBoot=fast?'done':'pending';if(fast)root.dataset.syncStale='1';
  const sp=fetch('/api/auth?action=session',{credentials:'same-origin',cache:'no-store'}),ap=fetch(API+'&since=0',{credentials:'same-origin',cache:'no-store'});ap.catch(()=>{});
  let session;try{const r=await sp;if(!r.ok)throw 0;session=await r.json();if(session.mfaRequired){location.assign('/account.html?next=/');return}if(!session.user?.id)throw 0}catch{if(fast||local0.authMode==='real'){/* sessão terminou: não deixar dados no aparelho */wipeLocal();root.dataset.sync='';location.reload();return}if(root.dataset.launch==='1'){wipeLocal();location.replace('/account.html?next=%2F');return}if(ss?.getItem(FLAG)==='1'){ss.removeItem(FLAG);root.dataset.sync='';location.reload();return}root.dataset.syncBoot='done';return}
  if(fast&&String(session.user.id)!==String(local0.authenticatedSubject)){wipeLocal();location.reload();return}
  root.dataset.sync='server';const first=ss?.getItem(FLAG)!=='1';ss?.setItem(FLAG,'1');
  const r=await ap;const d=await r.json().catch(()=>({}));if(!r.ok){notice('O servidor recusou os dados: '+(d.error||r.status)+'. A aplicação continua em demonstração.','warn');ss?.removeItem(FLAG);root.dataset.sync='';return}
  const local=readLocal(),next={};for(const k of LOCAL)if(k in local)next[k]=local[k];
  for(const [k,v] of Object.entries(d.state||{}))if(k!=='__deleted')next[k]=v;
  /* Base de dados nova (lançamento): blocos que ainda não existem no servidor começam vazios, com a forma que o programa espera. */
  for(const [k,v] of Object.entries(local))if(!LOCAL.has(k)&&!(k in next)&&v&&typeof v==='object')next[k]=Array.isArray(v)?[]:{};
  const u=d.user||{},users=Array.isArray(next.users)?next.users:[];if(!users.some(x=>String(x.id)===String(u.id)))users.push({id:u.id,name:u.name,role:u.role,kind:u.role,clinics:u.clinics||[],active:true});next.users=users;
  next.users=next.users.filter(x=>!x?.virtualView);delete next.ceoViewingAs;next.currentUser=String(u.id);next.ceoRealUser=String(u.id);next.authenticatedSubject=String(u.id);next.authMode='real';const mine=(u.clinics||[]).map(String);if(!next.opClinic||!(next.clinics||[]).some(c=>String(c.id)===String(next.opClinic))||(mine.length&&!mine.includes(String(next.opClinic))))next.opClinic=mine[0]||(next.clinics||[])[0]?.id||'';
  base=clone(next);for(const k of LOCAL)delete base[k];revs=d.revisions||{};seq=d.seq||0;writable=new Set(d.writable||[]);for(const k of d.known||[])KNOWN.add(k);if(writable.has('settings')||writable.has('clinics'))writable.add('__settings');bootAt=Date.now();saveMeta();
  const changed=localStorage.getItem(K)!==JSON.stringify(next);writeLocal(next);own=true;subject=String(u.id);active=true;
  const banner=document.querySelector('aside.notice');if(banner&&root.dataset.launch!=='1')banner.textContent='Ligado ao servidor de testes como '+(u.name||'utilizador')+' · '+(u.role||'')+'. As alterações são gravadas no servidor.';
  delete root.dataset.syncStale;if(fast){if(changed){try{document.dispatchEvent(new CustomEvent('gs:state-changed'));document.dispatchEvent(new CustomEvent('gs:user-changed'));window.App?.renderAll?.()}catch{}}}else if(first&&changed){/* Recarrega já com os dados novos, sem mostrar o programa antigo a desaparecer: o ecrã de carregamento fica visível. */try{ss?.setItem('gs-boot-reloading','1')}catch{}const t=document.getElementById('gsBootText');if(t)t.textContent='A atualizar com os dados mais recentes…';root.classList.add('gs-booting');location.reload();return}/* perfil que precisa dos módulos de gestão e abriu sem eles */if(window.GSRoleLoad?.reloadIfMissing())return;root.dataset.syncBoot='done';
  setInterval(tick,20000);addEventListener('focus',wake);document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});for(const e of ['pointerdown','pointermove','keydown','wheel','touchstart'])addEventListener(e,wake,{passive:true,capture:true});addEventListener('online',schedule);schedule()}
 /* Qualquer gravação do estado (por qualquer módulo) é enviada ao servidor. */
 /* Gravar exatamente o mesmo texto não muda nada: não se escreve (na abertura, cerca de 9 em cada 10 gravações eram iguais e custavam segundos num tablet). */
 Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===K){const t=String(v);if(t===lastSet&&origGet.call(this,k)===t)return;origSet.call(this,k,t);lastSet=t;if(active)schedule();return}origSet.call(this,k,v)};
 /* Poupança na base de dados: só pergunta ao servidor quando alguém está a usar o programa. Separador escondido: não
    pergunta. À vista mas sem ninguém mexer há 15 minutos: pausa e mostra um aviso; ao tocar, mexer no rato ou voltar ao
    separador, atualiza logo. As gravações (push) nunca param. */
 const IDLE=Number(window.GS_SYNC_IDLE_MS)>0?Number(window.GS_SYNC_IDLE_MS):15*60000;let lastAct=Date.now(),paused=false;
 function pauseNote(show){let el=document.getElementById('gsSyncPaused');if(!show){el?.remove();return}if(el||!document.body)return;el=document.createElement('button');el.type='button';el.id='gsSyncPaused';el.setAttribute('role','status');el.textContent='Atualização automática em pausa (ninguém mexeu há 15 min). Toque para atualizar.';el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:9998;max-width:min(560px,calc(100vw - 32px));padding:10px 16px;border-radius:12px;border:0;font:600 14px/1.4 system-ui,sans-serif;background:#fff7e0;color:#5c4400;box-shadow:0 8px 24px rgba(0,0,0,.2);cursor:pointer';el.addEventListener('click',wake);document.body.append(el)}
 function wake(){lastAct=Date.now();if(paused){paused=false;pauseNote(false);pull()}}
 function tick(){if(!active||document.hidden)return;if(Date.now()-lastAct>=IDLE){if(!paused){paused=true;pauseNote(true)}return}pull()}
 /* Outro separador mudou os dados: vai buscá-los ao servidor (este nunca lê a cópia do outro). Se o outro apagou a cópia (terminou a sessão), pergunta logo ao servidor: sem sessão, pára; a cópia deste separador nunca é tomada por «tudo apagado». */
 let otherTimer=0;const fromOther=()=>{if(!active||document.hidden||!elsewhere)return;elsewhere=false;clearTimeout(otherTimer);otherTimer=setTimeout(pull,1500)};
 addEventListener('storage',e=>{if(e.key!==K||!active)return;if(e.newValue===null){pull();return}elsewhere=true;fromOther()});
 document.addEventListener('visibilitychange',fromOther);
 window.GSServerSync={get active(){return active},get paused(){return paused},tick,wake,push,pull,diff:c=>diff(c||readLocal()),_test:{setBase:b=>{base=clone(b)},isList}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
