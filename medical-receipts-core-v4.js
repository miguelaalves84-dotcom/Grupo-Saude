/* Recibos de conferência para médicos (sem valor contabilístico).
   Um por médico, clínica e mês. A Administração cria-o a partir das consultas realizadas nos fechos do dia, confere os valores e envia;
   o médico confirma (e manda a fatura) ou diz que há um erro. Não cria movimentos: o crédito nasce só quando a fatura é validada.
   Dados: state.financeV2.medicalReceipts. Valores em cêntimos. */
(function(root,make){const api=make(typeof module==='object'?require('./finance-core-v4'):root.GSFinanceCore);if(typeof module==='object')module.exports=api;else root.GSMedicalReceipts=api})(typeof globalThis==='undefined'?this:globalThis,function(F){'use strict';
const fail=m=>{throw Object.assign(Error(m),{financeDomain:true})},copy=x=>JSON.parse(JSON.stringify(x)),text=(v,max)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max),arr=v=>Array.isArray(v)?v:[];
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const ISSUED=['Enviado','Confirmado','Com erro'],label=x=>MONTHS[x.month-1]+' de '+x.year,ym=x=>x.year+'-'+String(x.month).padStart(2,'0');
const ids=p=>[...new Set([...(p?.clinics||[]),...(p?.clinicIds||[]),p?.clinic,p?.clinicId].filter(Boolean).map(String))];
const list=s=>arr(s.financeV2?.medicalReceipts),find=(s,id)=>list(s).find(x=>String(x.id)===String(id))||null;
function person(s,id){const u=(s.users||[]).find(x=>String(x.id)===String(id)),e=s.employees?.[id];return u||e?{...u,...e,id:String(id),hr:{...u?.hr,...e?.hr}}:null}
const isDoctor=p=>/MEDIC/.test(F.norm(p?.role||p?.kind)),isManager=a=>F.manager(a)&&!a.readOnly;
function manage(a){if(!F.manager(a))fail('Reservado ao CEO e à Administração.');if(a.readOnly)fail('Está em «Ver como»: só consulta.')}
/* CEO: todas as clínicas. Administração: as suas (sem clínicas atribuídas = todas). */
const seesClinic=(a,id)=>F.norm(a.role)==='CEO'||!ids(a).length||ids(a).includes(String(id));
function period(b){const year=Number(b?.year),month=Number(b?.month);if(!Number.isInteger(year)||year<2020||year>2100||!Number.isInteger(month)||month<1||month>12)fail('Mês inválido.');return{year,month}}
/* consultas realizadas do mês, por dia (faltas e desmarcações não contam); «open» = dias em que o médico esteve e falta guardar o fecho */
function activity(s,employeeId,clinicId,p){const key=ym(p),days=[],open=[];for(const d of Object.values(s.days||{})){if(!d||String(d.clinic)!==String(clinicId)||!String(d.date||'').startsWith(key))continue;const rows=new Set(arr(d.open?.professionals).filter(r=>String(r.employeeId)===String(employeeId)&&r.selected!==false).map(r=>r.rowId));
  if(!d.close?.saved){if(rows.size)open.push(d.date);continue}const done=arr(d.close.professionals).filter(r=>String(r.employeeId)===String(employeeId)||rows.has(r.rowId)).reduce((n,r)=>n+(Number(r.done)||0),0);if(done>0)days.push({date:d.date,counted:done,quantity:done})}
 const by=(a,b)=>String(a.date||a).localeCompare(String(b.date||b));return{days:days.sort(by),open:open.sort(by)}}
/* forma de pagamento escrita na ficha: valor fixo por consulta ou percentagem */
function rule(p,x){const h=p?.hr||{},num=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:0},fixed=num(h.consultationFixed),last=ym(x)+'-31',v=arr(h.percentageHistory).filter(y=>y.from<=last).sort((a,b)=>a.from.localeCompare(b.from)).at(-1),pct=num(v?.treatment)||num(v?.technique)||num(h.percentageRate);
 return fixed||!pct?{mode:'fixed',unitCents:Math.round(fixed*100),percentage:0}:{mode:'percentage',unitCents:0,percentage:pct}}
function total(x){const q=x.days.reduce((n,d)=>n+d.quantity,0),base=x.mode==='percentage'?Math.round(x.receivedCents*Math.round(x.percentage*100)/10000):q*x.unitCents;return base+x.extras.reduce((n,e)=>n+Math.round(e.quantity*e.unitCents),0)}
function month(s,a,b){if(!F.manager(a))fail('Reservado ao CEO e à Administração.');const p=period(b),out=[];
 for(const id of new Set([...(s.users||[]).map(u=>String(u.id)),...Object.keys(s.employees||{})])){const d=person(s,id);if(!isDoctor(d))continue;const clinics=new Set([...ids(d),...Object.values(s.days||{}).filter(x=>x&&String(x.date||'').startsWith(ym(p))&&arr(x.open?.professionals).some(r=>String(r.employeeId)===id)).map(x=>String(x.clinic))]);
  for(const c of clinics){if(!seesClinic(a,c))continue;const act=activity(s,id,c,p),receipt=list(s).find(x=>x.employeeId===id&&x.clinicId===c&&x.year===p.year&&x.month===p.month&&x.status!=='Anulado')||null;if(!receipt&&!act.days.length&&!act.open.length)continue;
   out.push({employeeId:id,clinicId:c,name:d.clinicalName||d.name||id,clinic:(s.clinics||[]).find(y=>String(y.id)===c)?.name||c,consultations:act.days.reduce((n,x)=>n+x.quantity,0),open:act.open,rule:rule(d,p),receipt})}}
 return out.sort((x,y)=>x.name.localeCompare(y.name,'pt')||x.clinic.localeCompare(y.clinic,'pt'))}
function store(s){s.financeV2||={invoices:[],payslips:[],entries:[],events:[]};return s.financeV2.medicalReceipts||=[]}
function own(s,a,id,b){manage(a);const x=find(s,id);if(!x||!seesClinic(a,x.clinicId))fail('Recibo não encontrado.');stale(x,b);return x}
function stale(x,b){if(Number(b?.revision)!==x.revision)fail('O recibo foi alterado por outra pessoa. Abra-o de novo.')}
function log(x,a,at,action){x.revision++;x.updatedAt=at;x.history=[...arr(x.history),{at,by:String(a.id),action}].slice(-60);return x}
const now=()=>new Date().toISOString();
function create(s,a,b,at=now()){manage(a);const p=period(b),d=person(s,b.employeeId),clinicId=String(b.clinicId||'');if(!d||!isDoctor(d))fail('Escolha um médico.');if(!(s.clinics||[]).some(c=>String(c.id)===clinicId)||!seesClinic(a,clinicId))fail('Sem acesso a esta clínica.');
 if(list(s).some(x=>x.employeeId===d.id&&x.clinicId===clinicId&&x.year===p.year&&x.month===p.month&&x.status!=='Anulado'))fail('Este recibo já existe.');
 const x={id:'mr_'+(globalThis.crypto?.randomUUID?.()||Date.now()+'_'+Math.random().toString(36).slice(2)),employeeId:d.id,clinicId,...p,status:'Rascunho',number:null,...rule(d,p),receivedCents:0,days:activity(s,d.id,clinicId,p).days,extras:[],notes:'',response:null,invoiceId:null,snapshot:null,revision:0,createdAt:at,createdBy:String(a.id),history:[{at,by:String(a.id),action:'Criado'}]};x.totalCents=total(x);store(s).unshift(x);return x}
const draftOnly=x=>{if(x.status!=='Rascunho')fail('O recibo já foi enviado ao médico e não se altera.')};
function save(s,a,id,b,at=now()){const x=own(s,a,id,b);draftOnly(x);const y=copy(x);
 if(b.mode!==undefined){if(!['fixed','percentage'].includes(b.mode))fail('Escolha a forma de pagamento.');y.mode=b.mode}
 const positive=(v,name)=>{const n=F.cents(v===''||v==null?0:v);if(n<0)fail(name+' não pode ser negativo.');return n};
 if(b.unit!==undefined)y.unitCents=positive(b.unit,'O valor por consulta');if(b.received!==undefined)y.receivedCents=positive(b.received,'O total recebido');
 if(b.percentage!==undefined){const n=Number(String(b.percentage||0).replace(',','.'));if(!Number.isFinite(n)||n<0||n>100)fail('Percentagem inválida.');y.percentage=Math.round(n*100)/100}
 if(b.quantities)for(const d of y.days)if(b.quantities[d.date]!==undefined){const n=Number(b.quantities[d.date]);if(b.quantities[d.date]===''||!Number.isInteger(n)||n<0||n>500)fail('Número de consultas inválido no dia '+d.date.split('-').reverse().join('/')+'.');d.quantity=n}
 if(b.extras)y.extras=b.extras.slice(0,40).map(e=>{const description=text(e.description,120),quantity=Number(String(e.quantity??1).replace(',','.')),unitCents=F.cents(e.unit);if(!description)fail('Escreva a descrição de cada ato ou acerto.');if(!Number.isFinite(quantity)||quantity<=0||quantity>1000)fail('Quantidade inválida em «'+description+'».');if(!unitCents)fail('Falta o valor de «'+description+'».');return{description,quantity,unitCents}});
 if(b.notes!==undefined)y.notes=text(b.notes,600);y.totalCents=total(y);return log(Object.assign(x,y),a,at,'Valores alterados')}
/* volta a contar as consultas dos fechos (as correções feitas à mão nos dias perdem-se; valores e acertos ficam) */
function refresh(s,a,id,b,at=now()){const x=own(s,a,id,b);draftOnly(x);x.days=activity(s,x.employeeId,x.clinicId,x).days;x.totalCents=total(x);return log(x,a,at,'Consultas contadas de novo')}
function warnings(s,x,today=now().slice(0,10)){const act=activity(s,x.employeeId,x.clinicId,x),out=[];if(today.slice(0,7)<=ym(x))out.push({kind:'month',text:'O mês ainda não acabou.'});if(act.open.length)out.push({kind:'open',text:(act.open.length===1?'Falta guardar o fecho do dia ':'Falta guardar o fecho dos dias ')+act.open.map(d=>d.slice(8)).join(', ')+': essas consultas não estão contadas.'});
 const key=d=>d.map(y=>y.date+':'+y.counted).join();if(key(act.days)!==key(x.days))out.push({kind:'changed',text:'Os fechos do dia mudaram depois de criar este recibo. Carregue em «Contar de novo».'});return out}
function send(s,a,id,b,at=now()){const x=own(s,a,id,b);draftOnly(x);if(x.mode==='fixed'&&!x.unitCents&&x.days.some(d=>d.quantity))fail('Falta o valor por consulta.');if(x.mode==='percentage'&&(!x.receivedCents||!x.percentage))fail('Falta o total recebido ou a percentagem: sem isso não há valor a pagar.');if(x.totalCents<=0)fail('O valor a faturar tem de ser maior do que zero.');
 if(b?.confirmed!==true)fail('Confirme que conferiu as consultas e os valores.');
 if(!x.number){const head='RC '+x.year+'/'+String(x.month).padStart(2,'0')+'-',last=Math.max(0,...list(s).filter(y=>String(y.number||'').startsWith(head)).map(y=>Number(y.number.slice(head.length))||0));x.number=head+String(last+1).padStart(3,'0')}
 const d=person(s,x.employeeId)||{},c=(s.clinics||[]).find(y=>String(y.id)===x.clinicId)||{},names=arr(d.specialtyIds).map(i=>(s.masterSpecialties||[]).find(y=>String(y.id)===String(i))?.name).filter(Boolean);
 x.snapshot={doctor:d.clinicalName||d.name||'',nif:d.hr?.nif||d.nif||'',specialty:names.join(', ')||d.specialty||arr(d.specialties).join(', ')||'',clinic:c.name||'',entity:c.legalEntity?.name||'',entityNif:c.legalEntity?.nif||'',address:c.address||''};
 x.status='Enviado';x.sentAt=at;x.sentBy=String(a.id);x.response=null;return log(x,a,at,'Conferido e enviado ao médico')}
function reopen(s,a,id,b,at=now()){const x=own(s,a,id,b);if(x.status==='Confirmado')fail('O médico já confirmou. Anule este recibo e crie outro.');if(!['Enviado','Com erro'].includes(x.status))fail('Este recibo não está enviado.');x.status='Rascunho';return log(x,a,at,'Aberto para corrigir')}
function annul(s,a,id,b,at=now()){const x=own(s,a,id,b);if(x.status==='Anulado')fail('Já está anulado.');const reason=text(b?.reason,300);if(!reason)fail('Escreva o motivo.');const f=invoiceOf(s,x);if(f&&!['Recusada','Substituído'].includes(f.status))fail('Já há uma fatura para este recibo. Recuse primeiro a fatura.');x.status='Anulado';x.annulReason=reason;return log(x,a,at,'Anulado: '+reason)}
const invoiceOf=(s,x)=>x.invoiceId?arr(s.financeV2?.invoices).find(y=>y.id===x.invoiceId)||null:null;
function mine(s,a,id,b){if(a.readOnly)fail('Está em «Ver como»: só consulta.');const x=find(s,id);if(!x||x.employeeId!==String(a.id)||!ISSUED.includes(x.status))fail('Este recibo não está disponível.');stale(x,b);return x}
function respond(s,a,id,b,at=now()){const x=mine(s,a,id,b);if(x.status!=='Enviado')fail('Já respondeu a este recibo.');const reason=text(b.reason,600);if(!b.ok&&!reason)fail('Diga qual é o erro.');x.status=b.ok?'Confirmado':'Com erro';x.response={ok:!!b.ok,reason:b.ok?'':reason,at};return log(x,a,at,b.ok?'Confirmado pelo médico':'Erro indicado pelo médico: '+reason)}
function link(s,a,id,b,at=now()){const x=mine(s,a,id,b);if(x.status!=='Confirmado')fail('Confirme primeiro o recibo.');const f=arr(s.financeV2?.invoices).find(y=>y.id===b.invoiceId&&String(y.employeeId)===String(a.id));if(!f)fail('A fatura não foi encontrada.');x.invoiceId=f.id;return log(x,a,at,'Fatura enviada')}
/* recibo cujo valor não bate certo com a fatura (null = está certo ou não há recibo) */
function mismatch(s,f){const x=list(s).find(y=>y.invoiceId===f?.id&&y.status!=='Anulado');return x&&x.totalCents!==f.valueCents?x:null}
function visible(s,a){return F.manager(a)?list(s).filter(x=>seesClinic(a,x.clinicId)):forDoctor(a,list(s))}
const forDoctor=(a,rows)=>arr(rows).filter(x=>x&&String(x.employeeId)===String(a.id)&&ISSUED.includes(x.status));
/* Servidor: parte sempre do que está gravado e aceita do médico só a resposta e a ligação à sua fatura. */
function merge(a,old,next,invoices){const out=new Map(arr(old).map(x=>[String(x?.id),x])),same=(x,y)=>JSON.stringify(sort(x))===JSON.stringify(sort(y)),sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v,rest=x=>{const{status,response,invoiceId,revision,history,updatedAt,...r}=x;return r};
 for(const x of arr(next)){const p=out.get(String(x?.id));if(!p)fail('Só a Administração cria recibos.');if(same(p,x)||Number(x.revision||0)<=p.revision&&String(p.employeeId)===String(a.id))continue;
  if(!forDoctor(a,[p]).length||!same(rest(p),rest(x)))fail('Não pode alterar este recibo.');const s={financeV2:{medicalReceipts:[copy(p)],invoices}},at=now();let y=s.financeV2.medicalReceipts[0];
  if(x.status!==p.status)y=respond(s,a,p.id,{ok:x.status==='Confirmado'?true:x.status==='Com erro'?false:fail('Não pode alterar este recibo.'),reason:x.response?.reason,revision:y.revision},at);
  if((x.invoiceId||null)!==(p.invoiceId||null))y=link(s,a,p.id,{invoiceId:x.invoiceId,revision:y.revision},at);out.set(String(p.id),y)}
 return[...out.values()]}
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),pt=d=>String(d||'').slice(0,10).split('-').reverse().join('/');
function html(x,logo=''){const n=x.snapshot||{},q=v=>String(v).replace('.',','),row=(a,b,c,d)=>`<tr><td>${E(a)}</td><td>${E(b)}</td><td>${E(c)}</td><td>${E(d)}</td></tr>`,fixed=x.mode==='fixed',count=x.days.reduce((t,d)=>t+d.quantity,0);
 return `<div class="mr-doc"><header>${logo}<div><h1>Recibo de conferência de honorários</h1><p>${E(label(x))}${x.number?' · n.º '+E(x.number):' · rascunho'}</p></div></header><p class="mr-warn">DOCUMENTO SEM VALOR CONTABILÍSTICO — serve só para conferir antes de emitir a fatura.</p>
<div class="mr-two"><p><b>Médico:</b> ${E(n.doctor)}</p><p><b>NIF:</b> ${E(n.nif||'—')}</p><p><b>Especialidade:</b> ${E(n.specialty||'—')}</p><p><b>Clínica:</b> ${E(n.clinic)}</p></div>
<table><thead><tr><th>Serviço</th><th>Quantidade</th><th>Valor unitário</th><th>Total</th></tr></thead><tbody>${x.days.filter(d=>d.quantity).map(d=>row('Consultas — dia '+pt(d.date).slice(0,5),d.quantity,fixed?F.money(x.unitCents):'—',fixed?F.money(d.quantity*x.unitCents):'—')).join('')}${fixed?'':row('Percentagem sobre o total recebido no mês ('+count+' consultas)',q(x.percentage)+' %',F.money(x.receivedCents),F.money(Math.round(x.receivedCents*Math.round(x.percentage*100)/10000)))}${x.extras.map(e=>row(e.description,q(e.quantity),F.money(e.unitCents),F.money(Math.round(e.quantity*e.unitCents)))).join('')}</tbody><tfoot><tr><td colspan="3">Valor a faturar (isento de IVA)</td><td>${E(F.money(x.totalCents))}</td></tr></tfoot></table>
${x.notes?`<p><b>Observações:</b> ${E(x.notes)}</p>`:''}<section class="mr-box"><b>Dados para a fatura</b><p>${[n.entity||n.clinic,n.entityNif?'NIF '+n.entityNif:'',n.address].filter(Boolean).map(E).join(' · ')}</p></section><p class="mr-small">Conferido pela Administração${x.sentAt?' em '+pt(x.sentAt):''}. Contam só as consultas realizadas; faltas e desmarcações ficam de fora.</p></div>`}
return{MONTHS,ISSUED,label,month,activity,rule,total,create,save,refresh,warnings,send,reopen,annul,respond,link,mismatch,invoiceOf,visible,forDoctor,merge,find,html,isDoctor,isManager}});
