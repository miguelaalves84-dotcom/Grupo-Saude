/* Painel do Sócio — o único ecrã do perfil Sócio.
   Mostra, só para as clínicas associadas ao sócio: faturação (Caixa + Caixa Rubrica Ponderada), consultas, técnicas e
   tratamentos realizados, faltas e desmarcações, nos últimos 7 dias ou no mês até ao dia escolhido, comparados com as
   mesmas datas do ano anterior. Só números: nenhum nome de colaborador ou utente, nenhum botão para alterar dados.
   Com sessão real os totais vêm do servidor (o sócio não recebe os dados do programa); na demonstração e no
   «Ver como» do CEO são calculados no aparelho com as mesmas regras (partner-panel-core-v4.js). */
(()=>{'use strict';if(window.PartnerPanelV4)return;
const K='grupo_saude_v4_demo_2',E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const P=()=>window.GSAccessPolicy,C=()=>window.GSPartnerPanel;
const lisbonDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const pt=d=>d.split('-').reverse().join('/');
const eur=c=>(Number(c||0)/100).toLocaleString('pt-PT',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:0});
const eurAxis=c=>{const v=Number(c||0)/100;return v>=1000?(Math.round(v/100)/10).toString().replace('.',',')+' mil':String(Math.round(v))};
const pct=v=>v==null?'—':(Math.round(v*1000)/10).toString().replace('.',',')+'%';
const rate=t=>t.done+t.missed?t.missed/(t.done+t.missed):null;
let st={date:null,mode:'7d',clinic:'',data:null,loading:false,error:''},seq=0;
function me(s){const id=String(s.currentUser||'');return s.employees?.[id]||(s.users||[]).find(u=>String(u.id)===id)||null}
function isPartner(s=read()){try{return!!P()?.isPartner(me(s))}catch{return false}}
const serverMode=s=>document.documentElement.dataset.sync==='server'&&!s.ceoViewingAs;
function localClinics(s,u){const mine=new Set((u?.clinics||u?.clinicIds||[]).map(String));return(s.clinics||[]).filter(c=>c&&c.active!==false&&c.operational!==false&&!c.virtual&&String(c.id)!=='administracao'&&mine.has(String(c.id))).map(c=>({id:String(c.id),name:c.name||String(c.id)}))}
async function load(){const s=read(),my=++seq;st.loading=true;st.error='';render();
 try{let d;if(serverMode(s)){const r=await fetch('/api/v4-extensions?resource=partner-panel&date='+encodeURIComponent(st.date)+'&mode='+st.mode,{credentials:'same-origin',cache:'no-store'});d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Não foi possível obter os números.')}
  else d=C().build({days:s.days||{},clinics:localClinics(s,me(s)),date:st.date,mode:st.mode});
  if(my!==seq)return;st.data=d;if(st.clinic&&!d.clinics.some(c=>c.id===st.clinic))st.clinic=''}
 catch(e){if(my!==seq)return;st.error=e.message||'Erro.';st.data=null}
 st.loading=false;render()}
function delta(a,b,lowerIsBetter){if(a==null||b==null||!Number.isFinite(b)||b===0)return'<span class="pp-d">sem comparação</span>';const v=(a-b)/b,flat=Math.abs(v)<.005,good=lowerIsBetter?v<0:v>0;return`<span class="pp-d ${flat?'':good?'pp-up':'pp-down'}">${flat?'=':v>0?'▲':'▼'} ${Math.abs(Math.round(v*100))}% <small>${flat?'igual':good?'melhor':'pior'}</small></span>`}
/* Gráfico de linhas: este período (contínua) e ano anterior (tracejada); dias sem registo ficam em branco. */
function lineChart(id,label,now,prev,hasPrev,dates,fmt,axis){const narrow=matchMedia('(max-width:600px)').matches,W=narrow?340:640,H=narrow?190:180,L=narrow?44:52,R=10,T=12,B=26,n=dates.length;
 const vals=[...now,...(hasPrev?prev:[])].filter(v=>v!=null),max=Math.max(1,...vals),mag=Math.pow(10,Math.floor(Math.log10(max/4))),step=Math.ceil(max/4/mag)*mag||1,top=step*4;
 const x=i=>n<2?L+(W-L-R)/2:L+i*(W-L-R)/(n-1),y=v=>T+(H-T-B)*(1-v/top);
 const path=a=>{let s='',pen=false;a.forEach((v,i)=>{if(v==null){pen=false;return}s+=(pen?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)+' ';pen=true});return s.trim()||'M0 0'};
 const dots=a=>a.map((v,i)=>v!=null&&(n<=7||a[i-1]==null&&a[i+1]==null)?`<circle cx="${x(i)}" cy="${y(v)}" r="4"/>`:'').join('');
 const grid=[0,1,2,3,4].map(k=>`<line x1="${L}" x2="${W-R}" y1="${y(k*step)}" y2="${y(k*step)}" class="pp-grid"/><text x="${L-6}" y="${y(k*step)+4}" text-anchor="end" class="pp-ax">${axis(k*step)}</text>`).join('');
 const every=n<=7?1:Math.ceil(n/(narrow?5:8)),xl=dates.map((d,i)=>i%every&&i!==n-1?'':`<text x="${x(i)}" y="${H-8}" text-anchor="middle" class="pp-ax">${n<=7?pt(d).slice(0,5):d.slice(8)}</text>`).join('');
 return`<div class="pp-chart" data-pp-chart="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${E(label)}">${grid}${xl}${hasPrev?`<g class="pp-prev"><path d="${path(prev)}"/>${dots(prev)}</g>`:''}<g class="pp-now"><path d="${path(now)}"/>${dots(now)}</g><line class="pp-cross" y1="${T}" y2="${H-B}" x1="-10" x2="-10" visibility="hidden"/><rect class="pp-hit" x="${L}" y="0" width="${W-L-R}" height="${H}" data-n="${n}" data-l="${L}" data-w="${W-L-R}" data-vw="${W}"/></svg><div class="pp-tip" hidden></div></div>`}
function view(){const d=st.data;if(!d)return null;const cl=st.clinic?d.clinics.filter(c=>c.id===st.clinic):d.clinics,C0=C();
 const daily=d.dates.map((_,i)=>C0.sum(cl.map(c=>c.daily[i]))),dailyPrev=d.prev.map((_,i)=>C0.sum(cl.map(c=>c.dailyPrev[i])));
 return{d,cl,daily,dailyPrev,now:C0.sum(daily),prev:C0.sum(dailyPrev),hasPrev:cl.some(c=>c.prev.open>0||c.prev.cashDays>0)}}
let tipData=null;
function body(){if(st.error)return`<p class="pp-note pp-err" role="alert">${E(st.error)}</p>`;const v=view();if(!v)return'<p class="pp-note">A carregar…</p>';
 const {d,cl,daily,dailyPrev,now:a,prev:b,hasPrev:Pv}=v,y=Number(d.dates.at(-1).slice(0,4));
 if(!d.clinics.length)return'<p class="pp-note">Ainda não tem clínicas associadas. Peça ao CEO para associar as suas clínicas na sua ficha.</p>';
 tipData={dates:d.dates,prev:d.prev,daily,dailyPrev,hasPrev:Pv};
 const range=`${pt(d.dates[0])} a ${pt(d.dates.at(-1))}`,rangePrev=`${pt(d.prev[0])} a ${pt(d.prev.at(-1))}`;
 const rev=daily.map(r=>r.cashDays||r.open?r.revenueCents:null),revP=dailyPrev.map(r=>r.cashDays||r.open?r.revenueCents:null),done=daily.map(r=>r.open?r.done:null),doneP=dailyPrev.map(r=>r.open?r.done:null);
 const cards=d.clinics.map(c=>`<article class="pp-card${st.clinic&&st.clinic!==c.id?' pp-dim':''}"><h3>${E(c.name)}</h3><p class="pp-big">${eur(c.now.revenueCents)}</p><p class="pp-sub">faturação${c.prev.cashDays||c.prev.open?' · '+delta(c.now.revenueCents,c.prev.revenueCents).replace('class="pp-d','class="pp-d pp-inline'):''}</p><dl><div><dt>Realizados</dt><dd>${c.now.done}</dd></div><div><dt>Faltas</dt><dd>${c.now.missed}</dd></div><div><dt>Desmarcações</dt><dd>${c.now.cancelled}</dd></div><div><dt>Dias abertos</dt><dd>${c.now.open}</dd></div></dl></article>`).join('');
 return`<p class="pp-sub pp-range">${E(range)} · comparado com ${E(rangePrev)}${st.clinic?' · '+E(cl[0]?.name||''):d.clinics.length>1?' · todas as suas clínicas':''}</p>
${Pv?'':`<p class="pp-note">Ainda não há registos no programa para ${E(rangePrev)}: a comparação com o ano anterior aparece quando existirem dias desse período.</p>`}
<div class="pp-kpis"><div class="pp-k pp-k-main"><b>${eur(a.revenueCents)}</b><small>faturação</small>${Pv?delta(a.revenueCents,b.revenueCents):''}</div><div class="pp-k"><b>${a.done}</b><small>realizados</small>${Pv?delta(a.done,b.done):''}</div><div class="pp-k"><b>${a.missed}</b><small>faltas</small>${Pv?delta(a.missed,b.missed,true):''}</div><div class="pp-k"><b>${pct(rate(a))}</b><small>taxa de faltas</small>${Pv?delta(rate(a),rate(b),true):''}</div></div>
<div class="pp-mini"><span><b>${a.consultations}</b> consultas</span><span><b>${a.techniques}</b> técnicas</span><span><b>${a.treatments}</b> tratamentos</span><span><b>${a.cancelled}</b> desmarcações</span></div>
<div class="pp-legend"><span><i class="pp-sw pp-sw-now"></i>${y} (este período)</span>${Pv?`<span><i class="pp-sw pp-sw-prev"></i>${y-1} (mesmas datas)</span>`:''}</div>
<div class="pp-charts"><figure><figcaption>Faturação por dia</figcaption>${lineChart('rev','Faturação por dia: este ano e o mesmo período do ano anterior',rev,revP,Pv,d.dates,eur,eurAxis)}</figure><figure><figcaption>Realizados por dia</figcaption>${lineChart('done','Realizados por dia: este ano e o mesmo período do ano anterior',done,doneP,Pv,d.dates,String,String)}</figure></div>
<h2 class="pp-h">Por clínica</h2><div class="pp-cards">${cards}</div>
<details class="pp-table"><summary>Ver em tabela (por dia)</summary><div class="pp-wrap"><table><thead><tr><th class="l">Dia</th><th>Faturação</th><th>Realizados</th><th>Faltas</th><th>Desmarc.</th>${Pv?'<th class="l">Ano anterior</th><th>Faturação</th><th>Realizados</th><th>Faltas</th>':''}</tr></thead><tbody>${d.dates.map((x,i)=>`<tr><td class="l">${pt(x)}</td><td>${daily[i].cashDays?eur(daily[i].revenueCents):'—'}</td><td>${daily[i].open?daily[i].done:'—'}</td><td>${daily[i].open?daily[i].missed:'—'}</td><td>${daily[i].open?daily[i].cancelled:'—'}</td>${Pv?`<td class="l">${pt(d.prev[i])}</td><td>${dailyPrev[i].cashDays?eur(dailyPrev[i].revenueCents):'—'}</td><td>${dailyPrev[i].open?dailyPrev[i].done:'—'}</td><td>${dailyPrev[i].open?dailyPrev[i].missed:'—'}</td>`:''}</tr>`).join('')}</tbody></table></div></details>`}
function render(){const root=document.getElementById('gsPartner');if(!root)return;const s=read(),u=me(s),d=st.data,viewing=!!s.ceoViewingAs;
 const clinicOpts=(d?.clinics||[]).length>1?`<label class="pp-field">Clínica<select data-pp="clinic"><option value="">Todas as suas clínicas</option>${d.clinics.map(c=>`<option value="${E(c.id)}" ${st.clinic===c.id?'selected':''}>${E(c.name)}</option>`).join('')}</select></label>`:'';
 root.innerHTML=`<header class="pp-top"><img src="official-logo-v4.svg" alt="" width="36" height="38"><div class="pp-title"><h1>Painel do Sócio</h1><p>${E(u?.name||'')}${(d?.clinics||[]).length?' · '+d.clinics.length+' '+(d.clinics.length===1?'clínica':'clínicas'):''}</p></div>${viewing?'<button type="button" data-pp="leave">Voltar a CEO</button>':'<button type="button" data-pp="logout">Sair</button>'}</header>
<section class="pp-controls" aria-label="Período"><div class="pp-seg" role="group" aria-label="Período"><button type="button" data-pp-mode="7d" aria-pressed="${st.mode==='7d'}">Últimos 7 dias</button><button type="button" data-pp-mode="month" aria-pressed="${st.mode==='month'}">Mês até ao dia</button></div><label class="pp-field">Até ao dia<input type="date" data-pp="date" value="${E(st.date)}" max="${E(lisbonDay())}"></label>${clinicOpts}</section>
<div class="pp-body" aria-busy="${st.loading}">${body()}</div>
<p class="pp-foot">Só leitura. Faturação = Caixa + Caixa Rubrica Ponderada do Fecho de Caixa de cada dia.</p>`}
function onMove(e){const hit=e.target.closest?.('.pp-hit'),root=document.getElementById('gsPartner');root?.querySelectorAll('.pp-tip').forEach(t=>{if(!hit||t.parentElement!==hit.closest('.pp-chart'))t.hidden=true});if(!hit||!tipData)return;
 const wrap=hit.closest('.pp-chart'),svg=hit.ownerSVGElement,r=svg.getBoundingClientRect(),vw=Number(hit.dataset.vw),k=r.width/vw,n=Number(hit.dataset.n),l=Number(hit.dataset.l),w=Number(hit.dataset.w),i=Math.max(0,Math.min(n-1,Math.round(((e.clientX-r.left)/k-l)/(n<2?1:w/(n-1)))));
 const xx=n<2?l+w/2:l+i*w/(n-1),cross=svg.querySelector('.pp-cross');cross.setAttribute('x1',xx);cross.setAttribute('x2',xx);cross.setAttribute('visibility','visible');
 const id=wrap.dataset.ppChart,a=tipData.daily[i],b=tipData.dailyPrev[i],val=x=>id==='rev'?(x.cashDays||x.open?eur(x.revenueCents):'sem registo'):(x.open?x.done+' realizados':'sem registo');
 const tip=wrap.querySelector('.pp-tip');tip.innerHTML=`<b>${pt(tipData.dates[i])}</b>: ${E(val(a))}${tipData.hasPrev?`<br>${pt(tipData.prev[i])}: ${E(val(b))}`:''}`;tip.style.left=(xx*k)+'px';tip.style.top=((e.clientY-r.top))+'px';tip.hidden=false}
const CSS=`body.gs-partner>*:not(#gsPartner):not(dialog):not(#toast):not(#gsViewAsBar):not(script):not(style){display:none!important}
#gsPartner{--pp-now:#257de0;--pp-prev:#f47230;max-width:1100px;margin:0 auto;padding:16px 16px 32px;color:var(--ink);font-size:16px}
:root[data-theme=dark] #gsPartner{--pp-now:#338ced;--pp-prev:#e76624}
#gsPartner .pp-top{display:flex;align-items:center;gap:12px;margin-bottom:14px}#gsPartner .pp-title{flex:1;min-width:0}#gsPartner h1{margin:0;font-size:1.35rem}#gsPartner .pp-title p{margin:2px 0 0;color:var(--muted);font-size:.9rem}
#gsPartner button,#gsPartner select,#gsPartner input{min-height:44px;font-size:1rem}
#gsPartner .pp-controls{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;margin-bottom:12px}#gsPartner .pp-field{display:flex;flex-direction:column;gap:4px;font-size:.85rem;color:var(--muted);flex:1 1 180px;max-width:280px}
#gsPartner .pp-seg{display:inline-flex;border:1px solid var(--line,#ddd);border-radius:10px;overflow:hidden}#gsPartner .pp-seg button{border:0;border-radius:0;background:transparent;padding:0 14px}#gsPartner .pp-seg button[aria-pressed=true]{background:var(--primary);color:var(--surface)}:root[data-theme=dark] #gsPartner .pp-seg button[aria-pressed=true]{color:#001322}
#gsPartner .pp-sub{color:var(--muted);font-size:.85rem;margin:4px 0}#gsPartner .pp-note{background:var(--surface-subtle,#f3f6fb);border-radius:8px;padding:10px 12px;font-size:.9rem}#gsPartner .pp-err{color:var(--danger)}
#gsPartner .pp-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:10px 0}#gsPartner .pp-k{border:1px solid var(--line,#ddd);border-radius:12px;padding:10px 12px;background:var(--surface)}#gsPartner .pp-k b{display:block;font-size:1.45rem;font-variant-numeric:tabular-nums}#gsPartner .pp-k small{color:var(--muted)}#gsPartner .pp-k-main{border-color:var(--pp-now)}
#gsPartner .pp-d{display:block;font-size:.8rem;margin-top:2px;color:var(--muted)}#gsPartner .pp-d.pp-inline{display:inline}#gsPartner .pp-up{color:var(--success)}#gsPartner .pp-down{color:var(--danger)}
#gsPartner .pp-mini{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:.9rem;color:var(--muted);margin:4px 0 10px}#gsPartner .pp-mini b{color:var(--ink);font-variant-numeric:tabular-nums}
#gsPartner .pp-legend{display:flex;gap:16px;flex-wrap:wrap;font-size:.85rem;margin:4px 0 6px}#gsPartner .pp-sw{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}#gsPartner .pp-sw-now{background:var(--pp-now)}#gsPartner .pp-sw-prev{background:var(--pp-prev)}
#gsPartner .pp-charts{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}#gsPartner figure{margin:0;border:1px solid var(--line,#e5e5e5);border-radius:12px;padding:10px;background:var(--surface)}#gsPartner figcaption{font-weight:650;font-size:.9rem;margin-bottom:6px}
#gsPartner .pp-chart{position:relative}#gsPartner .pp-chart svg{width:100%;height:auto;display:block;overflow:visible}#gsPartner .pp-grid{stroke:var(--line,#e5e5e5);stroke-width:1}#gsPartner .pp-ax{fill:var(--muted);font-size:11px}
#gsPartner .pp-now path,#gsPartner .pp-prev path{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}#gsPartner .pp-now path{stroke:var(--pp-now)}#gsPartner .pp-prev path{stroke:var(--pp-prev);stroke-dasharray:5 4}#gsPartner .pp-now circle{fill:var(--pp-now);stroke:var(--surface);stroke-width:2}#gsPartner .pp-prev circle{fill:var(--pp-prev);stroke:var(--surface);stroke-width:2}
#gsPartner .pp-cross{stroke:var(--muted);stroke-width:1;opacity:.6}#gsPartner .pp-hit{fill:transparent;cursor:crosshair}#gsPartner .pp-tip{position:absolute;pointer-events:none;background:var(--surface);color:var(--ink);border:1px solid var(--line);box-shadow:var(--shadow-dialog);border-radius:8px;padding:6px 8px;font-size:.8rem;white-space:nowrap;transform:translate(-50%,-115%);z-index:2}
#gsPartner .pp-h{font-size:1.05rem;margin:18px 0 8px}#gsPartner .pp-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}#gsPartner .pp-card{border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;background:var(--surface)}#gsPartner .pp-card.pp-dim{opacity:.55}#gsPartner .pp-card h3{margin:0 0 4px;font-size:1rem}#gsPartner .pp-big{font-size:1.4rem;font-weight:700;margin:0;color:var(--ink);font-variant-numeric:tabular-nums}
#gsPartner dl{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin:8px 0 0}#gsPartner dl div{display:flex;justify-content:space-between;gap:6px;font-size:.88rem}#gsPartner dt{color:var(--muted)}#gsPartner dd{margin:0;font-weight:600;font-variant-numeric:tabular-nums}
#gsPartner details.pp-table{margin-top:14px}#gsPartner details.pp-table summary{cursor:pointer;min-height:44px;display:flex;align-items:center}#gsPartner .pp-wrap{overflow-x:auto}#gsPartner table{width:100%;border-collapse:collapse;font-size:.9rem}#gsPartner th,#gsPartner td{padding:6px 8px;border-bottom:1px solid var(--line,#e5e5e5);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}#gsPartner .l{text-align:left}
#gsPartner .pp-foot{color:var(--muted);font-size:.8rem;margin-top:18px}
@media(max-width:760px){#gsPartner .pp-charts{grid-template-columns:1fr}#gsPartner .pp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#gsPartner .pp-field{max-width:none}#gsPartner .pp-seg{width:100%}#gsPartner .pp-seg button{flex:1}}`;
function mount(){if(document.getElementById('gsPartner'))return;const css=document.createElement('style');css.id='gsPartnerCss';css.textContent=CSS;document.head.appendChild(css);
 const root=document.createElement('main');root.id='gsPartner';root.setAttribute('aria-label','Painel do Sócio');document.body.appendChild(root);document.body.classList.add('gs-partner');
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ppMode){st.mode=b.dataset.ppMode;load();return}
  if(b.dataset.pp==='logout'){b.disabled=true;Promise.resolve(window.GSSessionV4?.signOut?.()).catch(()=>{}).finally(()=>location.replace('/account.html'));return}
  if(b.dataset.pp==='leave'){try{window.CEOViewAsV4?.leave()}catch{}}});
 root.addEventListener('change',e=>{const t=e.target;if(t.dataset.pp==='date'&&t.value){st.date=t.value>lisbonDay()?lisbonDay():t.value;load()}if(t.dataset.pp==='clinic'){st.clinic=t.value;render()}});
 root.addEventListener('pointermove',onMove);root.addEventListener('pointerleave',()=>{root.querySelectorAll('.pp-tip').forEach(t=>t.hidden=true);root.querySelectorAll('.pp-cross').forEach(c=>c.setAttribute('visibility','hidden'))})}
function unmount(){document.getElementById('gsPartner')?.remove();document.getElementById('gsPartnerCss')?.remove();document.body.classList.remove('gs-partner')}
let lastKey='';
function sync(){const s=read(),on=isPartner(s),key=on?String(s.currentUser)+'|'+(s.ceoViewingAs?'v':'r')+'|'+document.documentElement.dataset.sync:'';
 if(!on){if(lastKey){lastKey='';unmount()}return}if(key===lastKey&&document.getElementById('gsPartner'))return;lastKey=key;st={date:lisbonDay(),mode:st.mode||'7d',clinic:'',data:null,loading:false,error:''};mount();load()}
window.PartnerPanelV4={sync,load,isPartner,_state:()=>st};
['gs:state-changed','gs:user-changed'].forEach(ev=>document.addEventListener(ev,()=>setTimeout(sync,0)));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(sync,0));else setTimeout(sync,0);
setInterval(sync,1500);
})();
