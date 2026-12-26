/* «Credenciais» (menu Operação) — ecrã. Só Administrativas, Administração e CEO.
   «Pedir credencial» → À espera de aprovação → Administração/CEO aprova (recebe número) ou recusa campo a campo com motivo →
   a administrativa corrige só o que ficou errado e volta a pedir. Aprovadas: folha A4 (PDF) para imprimir ou descarregar.
   O ecrã mostra só o nome do utente e o subsistema, dividido por estado; ao carregar abre a ficha completa numa janela
   (onde se edita enquanto não estiver aprovada, se aprova, recusa, imprime ou anula).
   Regras em credentials-core-v4.js. */
(function(){'use strict';
 if(typeof document==='undefined')return;
 const K='grupo_saude_v4_demo_2',C=()=>window.GSCredentialsCore,E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
 const W=s=>{localStorage.setItem(K,JSON.stringify(s));document.dispatchEvent(new Event('gs:state-changed'))};
 const say=m=>window.GSDialog?GSDialog.alert(m):alert(m);
 const ask=async(m,o)=>{try{return window.GSDialog?.confirm?await GSDialog.confirm(m,o):confirm(m)}catch{return confirm(m)}};
 const askText=async(m,o)=>{try{return window.GSDialog?.prompt?await GSDialog.prompt(m,o):prompt(m)}catch{return prompt(m)}};
 const nowIso=()=>{try{return new Date(window.GSClock?.now?.()??Date.now()).toISOString()}catch{return new Date().toISOString()}};
 const dmy=at=>{try{return new Date(at).toLocaleDateString('pt-PT',{timeZone:'Europe/Lisbon'})}catch{return String(at).slice(0,10)}};
 const uid=()=>'cred-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 const HOST='credentialsContent';
 const ui={form:null,open:null,busy:false};
 function actor(s){const id=String(s.currentUser||'');const u=(s.users||[]).find(x=>String(x.id)===id)||{},e=s.employees?.[id]||{};return{...u,...e,id,active:(e.active??u.active)!==false}}
 const clinicName=(s,id)=>(s.clinics||[]).find(c=>String(c.id)===String(id))?.name||String(id);
 function audit(s,a,action,detail){(s.audit||(s.audit=[])).unshift({id:'log-'+uid(),at:nowIso(),by:a.id,module:'Credenciais',action,detail})}
 const yesNo=v=>v===true?'Sim':v===false?'Não':'—';
 /* ---------- formulário (pedido novo, edição ou correção) — dentro da janela ---------- */
 function formHtml(s,a){const f=ui.form,c=C(),cls=c.clinicsOf(s,a),locked=new Set(f.locked||[]),wrong=new Set(f.wrong||[]),ags=c.agreements(s,f.clinicId);
  const lk=k=>locked.has(k)?' disabled':'',tag=k=>locked.has(k)?'<span class="cred-ok">✓ validado</span>':wrong.has(k)?'<span class="cred-bad">✗ corrigir</span>':'';
  const lines=Array.from({length:c.LINES},(_,i)=>{const l=f.lines[i]||{text:'',sessions:''};return`<div class="cred-line${wrong.has('line'+i)?' cred-wrong':''}"><label>Tratamento ${i+1} ${tag('line'+i)}<input data-cred-f="text" data-i="${i}" maxlength="200" value="${E(l.text)}" placeholder="${i===0?'Ex.: Fisioterapia — coluna lombar':''}"${lk('line'+i)}></label><label class="cred-ses">Nº sessões<input data-cred-f="sessions" data-i="${i}" type="number" inputmode="numeric" min="1" max="99" value="${E(l.sessions??'')}"${lk('line'+i)}></label></div>`}).join('');
  return`<div class="cred-form" id="credForm">
  ${f.reason?`<p class="notice req-warn" role="alert"><b>Motivo da recusa:</b> ${E(f.reason)}</p>`:''}
  <div class="form-grid">${f.id||cls.length<2?`<div><label>Clínica</label><p><b>${E(clinicName(s,f.clinicId))}</b></p></div>`:`<div><label for="credClinic">Clínica</label><select id="credClinic" data-cred-f="clinic">${cls.map(x=>`<option value="${E(x.id)}"${String(x.id)===String(f.clinicId)?' selected':''}>${E(x.name)}</option>`).join('')}</select></div>`}
  <div class="${wrong.has('patient')?'cred-wrong':''}"><label for="credPatient">Nome do utente ${tag('patient')}</label><input id="credPatient" data-cred-f="patient" maxlength="120" autocomplete="off" value="${E(f.patient)}"${lk('patient')}></div>
  <div class="${wrong.has('agreement')?'cred-wrong':''}"><label for="credAgreement">Subsistema ${tag('agreement')}</label>${ags.length?`<select id="credAgreement" data-cred-f="agreement"${lk('agreement')}><option value="">Escolher…</option>${ags.map(x=>`<option value="${E(x.id)}"${x.id===f.agreementId?' selected':''}>${E(x.name)}</option>`).join('')}</select>`:'<p class="notice">Esta clínica ainda não tem acordos na «Tabela de acordos».</p>'}</div></div>
  <h3>Tratamentos prescritos</h3>${lines}
  <fieldset class="cred-yn${wrong.has('insurerAsked')?' cred-wrong':''}"><legend>Já foi pedido à seguradora? ${tag('insurerAsked')}</legend><label><input type="radio" name="credIns" data-cred-f="ins" value="1"${f.insurerAsked===true?' checked':''}${lk('insurerAsked')}> Sim</label><label><input type="radio" name="credIns" data-cred-f="ins" value="0"${f.insurerAsked===false?' checked':''}${lk('insurerAsked')}> Não</label></fieldset>
  <p class="cred-err" role="alert" id="credErr"></p>
  <div class="cred-actions"><button type="button" class="primary" data-cred-act="send">${f.mode==='fix'?'Enviar de novo para aprovação':f.mode==='edit'?'Guardar alterações':'Enviar para aprovação'}</button><button type="button" class="secondary" data-cred-act="cancelForm">Cancelar</button></div></div>`}
 function readForm(){const f=ui.form,h=document.getElementById('credForm');if(!h)return f;const v=sel=>h.querySelector(sel);
  if(v('[data-cred-f=clinic]'))f.clinicId=v('[data-cred-f=clinic]').value;f.patient=v('[data-cred-f=patient]')?.value??f.patient;if(v('[data-cred-f=agreement]'))f.agreementId=v('[data-cred-f=agreement]').value;
  const ins=h.querySelector('[data-cred-f=ins]:checked');f.insurerAsked=ins?ins.value==='1':f.insurerAsked;
  f.lines=Array.from({length:C().LINES},(_,i)=>({text:h.querySelector(`[data-cred-f=text][data-i="${i}"]`)?.value??'',sessions:h.querySelector(`[data-cred-f=sessions][data-i="${i}"]`)?.value??''}));return f}
 function send(){if(ui.busy)return;const f=readForm(),s=R(),a=actor(s),err=document.getElementById('credErr');ui.busy=true;
  try{const input={clinicId:f.clinicId,patient:f.patient,agreementId:f.agreementId,insurerAsked:f.insurerAsked,lines:f.lines.map(l=>({text:l.text,sessions:l.sessions===''?null:Number(l.sessions)}))};let msg;
   if(f.id){const c=C().edit(s,a,f.id,input,{at:nowIso()});audit(s,a,f.mode==='fix'?'Credencial corrigida':'Credencial editada',clinicName(s,c.clinicId));msg=f.mode==='fix'?'Correção enviada. Fica à espera de aprovação.':'Alterações guardadas.'}
   else{C().request(s,a,input,{id:uid(),at:nowIso()});audit(s,a,'Credencial pedida',clinicName(s,f.clinicId));msg='Pedido enviado. Fica à espera de aprovação da Administração/CEO.'}
   W(s);closeDlg();flash(msg)}
  catch(e){if(!e.credentialsDomain)throw e;if(err)err.textContent=e.message;else say(e.message)}finally{ui.busy=false}}
 let flashMsg='';function flash(m){flashMsg=m;render()}
 /* ---------- ficha completa (janela) ---------- */
 const linesHtml=c=>(c.lines||[]).filter(l=>l.text).map(l=>`<li>${E(l.text)} — <b>${E(l.sessions)}</b> ${l.sessions===1?'sessão':'sessões'}</li>`).join('');
 function fieldRow(c,f,label,val,review){const done=(c.locked||[]).includes(f);return`<tr><th>${E(label)}</th><td>${val}</td>${review?`<td>${done?'<span class="cred-ok">✓ já validado</span>':`<label class="cred-chk"><input type="checkbox" data-cred-ok="${E(f)}" checked> Certo</label>`}</td>`:''}</tr>`}
 function detail(c,review){const rows=[fieldRow(c,'patient','Utente',E(c.patient),review),fieldRow(c,'agreement','Subsistema',E(c.agreementName),review),...(c.lines||[]).map((l,i)=>l.text?fieldRow(c,'line'+i,'Tratamento '+(i+1),`${E(l.text)} — <b>${E(l.sessions)}</b> sess.`,review):'').filter(Boolean),fieldRow(c,'insurerAsked','Pedido à seguradora',yesNo(c.insurerAsked),review)];return`<table class="cred-table">${rows.join('')}</table>`}
 const TAG={Pendente:'<span class="cred-tag wait">À espera de aprovação</span>',Recusada:'<span class="cred-tag bad">Recusada</span>',Aprovada:'<span class="cred-tag ok">Aprovada</span>',Anulada:'<span class="cred-tag bad">Anulada</span>'};
 function view(s,a,c){const mgr=C().isManager(a),id=E(c.id),who=`${E(clinicName(s,c.clinicId))} · pedido por ${E(c.byName||c.by)} em ${E(dmy(c.at))}${c.round>1?' · '+c.round+'.º envio':''}`;let body='',acts='';
  if(c.status==='Pendente'){body=detail(c,mgr);if(mgr){body+=`<label for="credWhy-${id}">Motivo (obrigatório para recusar)</label><textarea id="credWhy-${id}" data-cred-why="${id}" maxlength="500" rows="2" placeholder="Ex.: falta a zona a tratar no tratamento 2"></textarea><p class="meta">Para recusar: tire o visto «Certo» do que está errado ou incompleto. A administrativa só poderá alterar isso.</p>`;acts=`<button type="button" class="primary" data-cred-act="approve" data-id="${id}">Aprovar</button><button type="button" class="secondary danger" data-cred-act="refuse" data-id="${id}">Recusar</button>`}else body+='<p class="meta">A Administração/CEO vai aprovar ou recusar. Até lá pode editar.</p>';acts+=`<button type="button" class="secondary" data-cred-act="edit" data-id="${id}">✎ Editar</button>`}
  else if(c.status==='Recusada'){body=`<p class="notice req-warn"><b>Motivo:</b> ${E(c.review?.reason)}<br><b>A corrigir:</b> ${E((c.review?.wrong||[]).map(f=>C().LABEL[f]).join(', '))}</p>${detail(c,false)}`;acts=mgr?`<button type="button" class="secondary" data-cred-act="edit" data-id="${id}">✎ Editar</button>`:`<button type="button" class="primary" data-cred-act="fix" data-id="${id}">Corrigir</button>`}
  else{const off=c.status==='Anulada';body=`<p><span class="cred-num">${E(c.number)}</span></p><p class="meta">Aprovada por ${E(c.approvedByName||c.approvedBy)} em ${E(dmy(c.approvedAt))}${off?` · anulada em ${E(dmy(c.cancelledAt))}: ${E(c.cancelReason)}`:''}</p>${detail(c,false)}`;acts=`<button type="button" class="primary" data-cred-act="pdf" data-id="${id}">🖨 Ver, imprimir ou descarregar</button>${mgr&&!off?`<button type="button" class="secondary danger" data-cred-act="void" data-id="${id}">Anular</button>`:''}`}
  return`<div class="cred-view" data-cred-id="${id}"><p class="cred-status">${TAG[c.status]||''}</p><p class="meta">${who}</p>${body}<div class="cred-actions">${acts}</div></div>`}
 function dlg(){let d=document.getElementById('credDialog');if(!d){d=document.createElement('dialog');d.id='credDialog';d.className='cred-dialog';document.body.appendChild(d);bind(d);d.addEventListener('close',()=>{ui.form=null;ui.open=null})}return d}
 function closeDlg(){ui.form=null;ui.open=null;const d=document.getElementById('credDialog');if(d?.open)d.close()}
 const sig=x=>x?[x.status,x.updatedAt,x.number||''].join('|'):'';
 function showDlg(){const s=R(),a=actor(s),c=C(),d=dlg();let title,body;
  if(ui.form){title=ui.form.mode==='fix'?'Corrigir credencial':ui.form.mode==='edit'?'Editar credencial':'Pedir credencial';body=formHtml(s,a)}
  else{const x=c.visible(s,a,nowIso()).find(i=>String(i.id)===String(ui.open));if(!x){closeDlg();return}ui.sig=sig(x);title=x.patient||'Credencial';body=view(s,a,x)}
  const x=ui.form?null:c.visible(s,a,nowIso()).find(i=>String(i.id)===String(ui.open));
  GSCompact.panel(d,{title,titleId:'credDlgTitle',body,closeAttrs:'data-cred-act="close"',tone:x?TONE[x.status]:''})}
 /* ---------- ecrã: só nome e subsistema, por estado ---------- */
 const TONE={Pendente:'wait',Recusada:'bad',Aprovada:'ok',Anulada:'off'};
 const row=x=>`<li>${GSCompact.row({title:`<span class="cred-name">${E(x.patient||'—')}</span>`,sub:`<span class="cred-sub">${E(x.agreementName||'')}</span>`,tone:TONE[x.status]||'',cls:'cred-row'+(x.status==='Anulada'?' cred-off':''),attrs:`data-cred-act="open" data-id="${E(x.id)}" data-cred-id="${E(x.id)}"`})}</li>`;
 /* Barra de pesquisa comum: procura no nome, subsistema e número; filtro por clínica quando há mais do que uma. */
 const SB='credenciais';
 function searchBar(s,cls){return GSSearch.bar(SB,{placeholder:'Utente, subsistema ou número',filters:cls.length>1?[{name:'clinic',label:'Clínica',options:[['','Todas'],...cls.map(c=>[String(c.id),c.name||String(c.id)])]}]:[]})}
 function sieve(list){const {q,f}=GSSearch.get(SB);return list.filter(x=>(!f.clinic||String(x.clinicId)===f.clinic)&&GSSearch.match([x.patient,x.agreementName,x.number].join(' '),q))}
 function render(){const h=document.getElementById(HOST);if(!h||!C())return;const s=R(),a=actor(s),c=C();
  if(!c.canUse(a)){h.innerHTML='<div class="notice">As credenciais são só para Administrativas, Administração e CEO.</div>';closeDlg();return}
  if(c.isManager(a)&&c.purge(s,nowIso())){W(s);return render()}
  const g0=c.groups(s,a,nowIso()),cls=c.clinicsOf(s,a),mgr=c.isManager(a),g={fix:sieve(g0.fix),pending:sieve(g0.pending),approved:sieve(g0.approved)},filtered=GSSearch.get(SB).q||GSSearch.count(SB);
  const sec=(title,list,kind,empty)=>`<section class="cred-sec" data-cred-sec="${kind}"><h2>${title} <span class="cred-count">${list.length}</span></h2>${list.length?`<ul class="cred-rows">${list.map(row).join('')}</ul>`:`<p class="meta">${empty}</p>`}</section>`;
  const fix=sec(mgr?'Recusadas':'Recusadas — para corrigir',g.fix,'fix','Nenhuma credencial recusada.'),pend=sec('Por aprovar',g.pending,'pending','Nada à espera de aprovação.');
  h.innerHTML=`${flashMsg?`<p class="notice ok" role="status">${E(flashMsg)}</p>`:''}<div class="card cred-top"><button type="button" class="primary" data-cred-act="new"${cls.length?'':' disabled'}>+ Pedir credencial</button><p class="meta">Carregue no nome para ver a ficha completa. As aprovadas ficam aqui ${mgr?'2 meses':'1 mês'}; ao fim de 2 meses o nome do utente e os tratamentos são apagados e fica só o número.</p></div>
  ${searchBar(s,cls)}${filtered&&!g.fix.length&&!g.pending.length&&!g.approved.length?'<p class="meta gs-sbar-empty" role="status">Nenhuma credencial encontrada com esta pesquisa.</p>':''}<div class="cred-board">${mgr?pend+fix:fix+pend}${sec('Aprovadas',g.approved,'approved','Ainda não há credenciais aprovadas.')}</div>`;flashMsg='';
  /* Janela aberta: só se refaz se a credencial mudou (não apaga o que se está a escrever no motivo). */
  const d=document.getElementById('credDialog');if(d?.open&&!ui.form&&sig(c.visible(s,a,nowIso()).find(i=>String(i.id)===String(ui.open)))!==ui.sig)showDlg()}
 /* ---------- ações ---------- */
 const formFrom=(x,mode,mgr)=>({id:x.id,mode,clinicId:x.clinicId,patient:x.patient,agreementId:x.agreementId,insurerAsked:x.insurerAsked,lines:JSON.parse(JSON.stringify(x.lines||[])),locked:mgr?[]:(x.locked||[]),wrong:x.status==='Recusada'?(x.review?.wrong||[]):[],reason:x.status==='Recusada'?(x.review?.reason||''):''});
 async function act(b){const s=R(),a=actor(s),id=b.dataset.id,c=C(),item=()=>c.block(s).items.find(i=>i.id===id);
  try{switch(b.dataset.credAct){
   case'new':{const cls=c.clinicsOf(s,a),pref=cls.find(x=>String(x.id)===String(s.opClinic))||cls[0];ui.open=null;ui.form={clinicId:String(pref?.id||''),patient:'',agreementId:'',insurerAsked:null,lines:[],locked:[],wrong:[]};showDlg();document.getElementById('credPatient')?.focus();break}
   case'open':ui.form=null;ui.open=id;showDlg();break;
   case'close':closeDlg();break;
   case'cancelForm':if(ui.form?.id){ui.open=ui.form.id;ui.form=null;showDlg()}else closeDlg();break;
   case'send':send();break;
   case'fix':case'edit':{const x=item();if(!x)return;ui.form=formFrom(x,b.dataset.credAct,c.isManager(a));ui.open=x.id;showDlg();break}
   case'approve':{const x=item();if(!x||!(await ask(`Aprovar a credencial de ${x.patient}? Recebe o número e fica disponível para imprimir.`,{ok:'Aprovar'})))return;const r=c.approve(s,a,id,{at:nowIso()});audit(s,a,'Credencial aprovada',r.number+' · '+clinicName(s,r.clinicId));W(s);ui.form=null;ui.open=id;flash('Credencial aprovada: '+r.number+'.');showDlg();break}
   case'refuse':{const art=b.closest('[data-cred-id]'),ok={};art.querySelectorAll('[data-cred-ok]').forEach(i=>ok[i.dataset.credOk]=i.checked);const why=art.querySelector('[data-cred-why]')?.value||'';const r=c.refuse(s,a,id,{ok,reason:why},{at:nowIso()});audit(s,a,'Credencial recusada',clinicName(s,r.clinicId)+' · '+r.review.wrong.map(f=>c.LABEL[f]).join(', '));W(s);closeDlg();flash('Credencial recusada. A administrativa vai corrigir.');break}
   case'void':{const x=item();if(!x)return;const why=await askText(`Anular a credencial ${x.number}? O número não volta a ser usado. Escreva o motivo:`,{required:true,ok:'Anular'});if(why==null)return;const r=c.cancel(s,a,id,why,{at:nowIso()});audit(s,a,'Credencial anulada',r.number);W(s);flash('Credencial '+r.number+' anulada.');showDlg();break}
   case'pdf':{const x=item();if(x)await openPdf(s,x);break}}}
  catch(e){if(!e.credentialsDomain)throw e;say(e.message)}}
 /* ---------- folha A4 (PDF) ---------- */
 let lib=null;async function pdfLib(){if(window.PDFLib)return window.PDFLib;if(!lib)lib=new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='vendor/pdf-lib.min.js';sc.onload=()=>ok(window.PDFLib);sc.onerror=()=>{lib=null;no(Error('Não foi possível preparar o PDF. Tente de novo.'))};document.head.appendChild(sc)});return lib}
 async function pdfBytes(s,x){const{PDFDocument,StandardFonts,rgb}=await pdfLib(),doc=await PDFDocument.create(),page=doc.addPage([595.28,841.89]),reg=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle('Credencial '+x.number);doc.setAuthor('Grupo Saúde');doc.setCreator('Programa Grupo Saúde');
  const safe=(t,f=reg)=>[...String(t??'')].map(ch=>{try{f.widthOfTextAtSize(ch,10);return ch}catch{return'?'}}).join('');
  const ink=rgb(.07,.11,.2),grey=rgb(.38,.42,.5),line=rgb(.82,.85,.9),M=48,Wd=595.28-2*M;let y=841.89-M;
  const txt=(t,x0,yy,size=10,f=reg,color=ink)=>page.drawText(safe(t,f),{x:x0,y:yy,size,font:f,color});
  const wrap=(t,size,f,w)=>{const words=safe(t,f).split(' '),out=[];let cur='';for(const wd of words){const nx=cur?cur+' '+wd:wd;if(f.widthOfTextAtSize(nx,size)>w&&cur){out.push(cur);cur=wd}else cur=nx}if(cur)out.push(cur);return out};
  const cl=(s.clinics||[]).find(c=>String(c.id)===String(x.clinicId))||{},phones=(Array.isArray(cl.phones)?cl.phones:[cl.phone]).filter(Boolean).join(' · ');
  try{const png=await(await fetch('app-icon-192.png')).arrayBuffer();const img=await doc.embedPng(png);page.drawImage(img,{x:M,y:y-46,width:46,height:46})}catch{}
  txt('Grupo Saúde',M+58,y-16,15,bold);txt(cl.name||clinicName(s,x.clinicId),M+58,y-32,11,reg);let hy=y-46;for(const t of [cl.address,phones&&('Tel.: '+phones),cl.email].filter(Boolean)){for(const ln of wrap(t,9,reg,Wd-260)){txt(ln,M+58,hy,9,reg,grey);hy-=11}}
  txt('CREDENCIAL',595.28-M-bold.widthOfTextAtSize('CREDENCIAL',11),y-14,11,bold,grey);txt(x.number,595.28-M-bold.widthOfTextAtSize(safe(x.number,bold),20),y-38,20,bold);
  y=Math.min(hy,y-60)-14;page.drawLine({start:{x:M,y},end:{x:595.28-M,y},thickness:1,color:line});y-=28;
  const field=(label,value)=>{txt(label,M,y,9,bold,grey);const ls=wrap(value,12,reg,Wd-150);ls.forEach((ln,i)=>txt(ln,M+150,y-i*15,12,reg));y-=Math.max(1,ls.length)*15+10};
  field('Nome do utente',x.patient);field('Subsistema',x.agreementName);field('Pedido à seguradora',yesNo(x.insurerAsked));
  y-=8;txt('Tratamentos prescritos aprovados',M,y,12,bold);y-=10;page.drawRectangle({x:M,y:y-20,width:Wd,height:20,color:rgb(.94,.95,.97)});txt('Nº',M+8,y-14,9,bold,grey);txt('Tratamento',M+34,y-14,9,bold,grey);txt('Sessões',595.28-M-58,y-14,9,bold,grey);y-=20;
  (x.lines||[]).filter(l=>l.text).forEach((l,i)=>{const ls=wrap(l.text,11,reg,Wd-120),h=Math.max(1,ls.length)*14+10;ls.forEach((ln,j)=>txt(ln,M+34,y-16-j*14,11,reg));txt(String(i+1),M+8,y-16,11,reg);txt(String(l.sessions),595.28-M-44,y-16,11,bold);y-=h;page.drawLine({start:{x:M,y},end:{x:595.28-M,y},thickness:.6,color:line})});
  y-=30;txt('Pedido em '+dmy(x.at)+' por '+(x.byName||x.by),M,y,10,reg);y-=15;txt('Aprovado em '+dmy(x.approvedAt)+' por '+(x.approvedByName||x.approvedBy),M,y,10,reg);
  if(x.status==='Anulada'){y-=34;txt('ANULADA em '+dmy(x.cancelledAt)+' — '+(x.cancelReason||''),M,y,13,bold,rgb(.75,.1,.1));page.drawText('ANULADA',{x:120,y:330,size:96,font:bold,color:rgb(.85,.15,.15),opacity:.18,rotate:{type:'degrees',angle:35}})}
  txt('Credencial '+x.number+' · número único emitido pela clínica '+(cl.name||x.clinicId)+' · Programa Grupo Saúde',M,M-10,8,reg,grey);
  return doc.save()}
 async function openPdf(s,x){const bytes=await pdfBytes(s,x),blob=new Blob([bytes],{type:'application/pdf'}),name='Credencial '+x.number+'.pdf';
  if(window.GSDocViewer?.open)return window.GSDocViewer.open(blob,{name});const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 function bind(h){if(!h||h.dataset.credBound)return;h.dataset.credBound='1';h.addEventListener('click',e=>{const b=e.target.closest('[data-cred-act]');if(!b||b.disabled||e.detail>1)return;act(b)});
  h.addEventListener('change',e=>{if(e.target.dataset.credF==='clinic'){readForm();ui.form.agreementId='';showDlg()}})}
 const css=document.createElement('style');css.textContent=`#credentialsContent .cred-board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start;margin-top:18px}#credentialsContent .cred-sec{margin:0;min-width:0}#credentialsContent .cred-sec>h2::before{content:'';width:12px;height:12px;border-radius:50%;background:var(--cred-tone,#94a3b8);flex:none}[data-cred-sec=pending]{--cred-tone:#e0a400}[data-cred-sec=fix]{--cred-tone:#d64545}[data-cred-sec=approved]{--cred-tone:#2e9b55}@media(max-width:900px){#credentialsContent .cred-board{grid-template-columns:1fr}}#credentialsContent .cred-sec>h2{display:flex;align-items:center;gap:8px}.cred-count{background:var(--surface-subtle,#eef1f6);border-radius:999px;padding:0 10px;font-size:.8em}.cred-rows{list-style:none;margin:0;padding:0;display:grid;gap:8px}.cred-row.cred-off @keyframes gsPanelIn{from{transform:translateX(40px);opacity:.4}to{transform:none;opacity:1}}.cred-status{margin:0 0 4px}.cred-tag{font-size:.75rem;border-radius:999px;padding:2px 10px;font-weight:700}.cred-tag.ok{background:#d6f5df;color:#14612c}.cred-tag.bad{background:#fde2e1;color:#9b1c1c}.cred-tag.wait{background:#fff1cc;color:#7a5200}.cred-num{font-family:ui-monospace,Menlo,monospace;font-weight:800;font-size:1.2em}.cred-table{width:100%;border-collapse:collapse;margin:8px 0}.cred-table td{overflow-wrap:anywhere}.cred-table{table-layout:fixed;min-width:0!important}.cred-table td:nth-child(3){width:92px;white-space:nowrap;padding-left:8px}.cred-table th{text-align:left;width:30%;font-weight:600;color:var(--muted,#5b6475)}.cred-table th,.cred-table td{padding:6px 4px;border-bottom:1px solid var(--line,#e3e7ee);vertical-align:top}.cred-ok{color:#14612c;font-weight:700;font-size:.85em}.cred-bad{color:#9b1c1c;font-weight:700;font-size:.85em}.cred-wrong input,.cred-wrong select{outline:2px solid #d33}.cred-line{display:grid;grid-template-columns:1fr 120px;gap:10px;align-items:end;margin-bottom:6px}.cred-line label,.cred-ses{display:block}.cred-yn{border:0;padding:0;margin:12px 0;display:flex;gap:18px;flex-wrap:wrap}.cred-yn legend{font-weight:600;margin-bottom:6px}.cred-yn label{display:flex;gap:6px;align-items:center;min-height:44px}.cred-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.cred-actions button{min-height:44px}.cred-err{color:#b42318;font-weight:600;min-height:1em}.cred-chk{display:flex;gap:6px;align-items:center;min-height:36px}#credentialsContent textarea,.cred-dialog textarea{width:100%}@media(max-width:560px){.cred-line{grid-template-columns:1fr 90px}}`;document.head.appendChild(css);
 function start(){const h=document.getElementById(HOST);bind(h);render();document.addEventListener('gs:state-changed',()=>render());document.addEventListener('gs:user-changed',()=>{closeDlg();render()});
  /* Ao abrir o ecrã (aviso do programa ao mudar de ecrã) e ao pesquisar/filtrar. */
  document.addEventListener('gs:view-changed',()=>{const h=document.getElementById(HOST);if(h?.closest('.view')?.classList.contains('active')){bind(h);render()}});GSSearch.on(SB,()=>render())}
 document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start();
 window.CredentialsV4={render,open(id){try{window.App?.showView?.('credentials')}catch{}render();if(id){ui.form=null;ui.open=id;showDlg()}},pdfBytes,_ui:ui};
})();
