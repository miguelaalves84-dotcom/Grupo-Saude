/* Folhas em papel da Operação diária (uma só face A4 cada), para preencher à mão e depois inserir no programa.
   1) Folha de ABERTURA — em branco: equipa presente e números de cada profissional, listas, vagas e registos novos.
   2) Folha DURANTE O DIA + FECHO + CAIXA — sai depois de guardar a abertura, já com a clínica, a data, os profissionais
      presentes, as especialidades da clínica, os turnos das faltas, os técnicos e os produtos; tem uma caixa para cada
      número que o programa pede durante o dia e no fecho (incluindo a folha de caixa).
   Abrem na pré-visualização (GSDocViewer) com «Imprimir». */
(()=>{'use strict';if(window.OperationSheetsV4)return;
const K='grupo_saude_v4_demo_2',O=()=>window.GSOperationCore,SC=()=>window.GSStockClosing;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const pt=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d||''));return m?`${m[3]}/${m[2]}/${m[1]}`:''};
const box='<span class="sb"></span>',yn='<span class="yn">☐ Sim ☐ Não</span>';
const CATS={consultations:'Consultas',techniques:'Técnicas',treatments:'Tratamentos'};
const PERIODS=['10h','12h','14h','16h','18h'],SUB=['R','F','D','Rm'];
const CSS=`<style>
.os{display:flex;flex-direction:column;gap:.45em;height:100%}
.os h1{font-size:1.45em;margin:0}.os h2{font-size:1.02em;margin:.15em 0 .2em;padding:.1em .35em;background:#e8e8e8;border-left:3px solid #000}
.os .hd{display:flex;justify-content:space-between;align-items:flex-end;gap:1em;border-bottom:2px solid #000;padding-bottom:.25em}
.os .hd .f{display:flex;gap:1.2em;flex-wrap:wrap}.os .ln{display:inline-block;border-bottom:1px solid #000;min-width:9em;height:1.1em;vertical-align:bottom}
.os .ln.s{min-width:4em}.os .ln.l{min-width:16em}
.os table{border-collapse:collapse;width:100%}.os th,.os td{border:1px solid #000;padding:.12em .25em;text-align:center;font-weight:normal}
.os th{background:#f0f0f0;font-weight:bold;font-size:.92em}.os td.h{height:2.2em}.os td{height:1.75em}
.os .cols{display:grid;gap:.5em}.os .c2{grid-template-columns:repeat(2,minmax(0,1fr))}.os .c3{grid-template-columns:repeat(3,minmax(0,1fr))}.os td.n{white-space:normal!important;text-align:left;word-break:break-word}
.os .kv{display:flex;flex-wrap:wrap;gap:.3em 1.4em}.os .kv span{white-space:nowrap}
.os .sb{display:inline-block;width:3.2em;height:1.2em;border:1px solid #000;vertical-align:middle;margin-left:.3em}
.os .yn{white-space:nowrap;margin-left:.3em}.os .note{font-size:.85em;color:#333}.os .ck{white-space:nowrap}
.os .foot{margin-top:auto;display:flex;justify-content:space-between;gap:1em;border-top:1px solid #000;padding-top:.25em;font-size:.9em}
</style>`;
function clinicName(s,id){return(s.clinics||[]).find(c=>String(c.id)===String(id))?.name||''}
/* ---------- 1) Abertura (em branco) ---------- */
function openingHtml(){const lines=n=>Array.from({length:n});
 return CSS+`<div class="os"><div class="hd"><div><h1>Folha de abertura</h1><div class="note">Grupo Saúde · preencher à mão e depois inserir em Operação diária › Abertura</div></div><div class="f"><span>Clínica <span class="ln l"></span></span><span>Data <span class="ln s"></span></span><span>Responsável <span class="ln"></span></span></div></div>
 <h2>Equipa presente — médicos</h2><table><tr><th style="width:42%">Médico</th><th>N.º de consultas</th><th>N.º de técnicas médicas</th><th>N.º de tratamentos</th></tr>${lines(8).map(()=>'<tr><td class="h"></td><td></td><td></td><td></td></tr>').join('')}</table>
 <h2>Equipa presente — técnicos</h2><table><tr><th style="width:42%">Técnico</th><th>Capacidade máxima</th><th>Vagas livres hoje</th><th>Vagas disponíveis amanhã</th></tr>${lines(8).map(()=>'<tr><td class="h"></td><td></td><td></td><td></td></tr>').join('')}</table>
 <div>Sem profissionais hoje — justificação administrativa (obrigatória): <span class="ln" style="min-width:60%"></span></div>
 <h2>Listas de espera e suspensos</h2><div class="kv"><span>Lista de espera fisioterapia ${box}</span><span>Lista de suspensos fisioterapia ${box}</span></div>
 <h2>Registos novos (só o total; os n.º de utente inserem-se no programa)</h2>
 <div class="kv"><span>Utentes que terminam o tratamento amanhã ${box}</span><span>Consultas de avaliação por marcar ${box}</span></div>
 <div class="kv"><span>Consultas para confirmar ${box} — data da consulta <span class="ln s"></span></span><span>Sessões de fisioterapia a repor (utentes novos) ${box}</span></div>
 <h2>Tarefas de abertura</h2><div class="kv"><span class="ck">☐ Equipa presente registada</span><span class="ck">☐ Lista de espera registada</span><span class="ck">☐ Lista de suspensos registada</span><span class="ck">☐ Utentes que terminam amanhã</span></div>
 <h2>Observações</h2><div style="border:1px solid #000;flex:1;min-height:3em"></div>
 <div class="foot"><span>Inserido no programa às <span class="ln s"></span> por <span class="ln"></span></span><span>Assinatura <span class="ln l"></span></span></div></div>`}
/* ---------- 2) Durante o dia + fecho + caixa (pré-preenchida) ---------- */
function dayHtml(s){const o=O(),cid=String(s.opClinic||''),date=s.opDate||'',d=s.days?.[date+'_'+cid];
 if(!d?.open?.saved)throw Error('Guarde primeiro a abertura: a folha do dia sai com os profissionais presentes.');
 const profs=(d.open.professionals||[]).filter(p=>p.employeeId&&p.selected!==false),therapists=[...new Map(profs.filter(p=>p.kind==='therapist').map(p=>[p.employeeId,p])).values()];
 const doctors=[...new Map(profs.filter(p=>p.kind==='doctor').map(p=>[p.employeeId,p])).values()];
 const physio=doctors.filter(p=>{try{return o.physiatrist(s,p.employeeId)}catch{return false}});
 let slots=[['08-10','08h–10h'],['10-12','10h–12h'],['12-14','12h–14h'],['14-16','14h–16h'],['16-18','16h–18h'],['18-20','18h–20h']];try{if(o.BOOKING_SLOTS)slots=o.BOOKING_SLOTS}catch{}
 let specs=[];try{specs=o.bookingSpecialties(s,cid).flatMap(g=>g.lines.map(l=>l.label||g.name))}catch{}
 let shifts=[];try{const t=o.absenceTargets(s,d),lab=x=>(x.shift==='morning'?'Turno da manhã':'Turno da tarde')+' de '+pt(x.date).slice(0,5);shifts=[lab(t.previous),lab(t.today)]}catch{shifts=['Turno anterior','Turno da manhã de hoje']}
 let products=[],commission=[];try{products=SC().catalog(s,cid);commission=products.filter(p=>p.commissionable)}catch{}
 const head=`<tr><th rowspan="2" style="width:21%">Profissional · tipo</th><th rowspan="2" style="width:4.2%">Abert.</th>${PERIODS.map(p=>`<th colspan="4">${p}</th>`).join('')}<th colspan="4">FECHO (total do dia)</th></tr><tr>${[...PERIODS,'F'].map(()=>SUB.map(x=>`<th>${x}</th>`).join('')).join('')}</tr>`;
 const rows=profs.map(p=>`<tr><td class="n">${E(p.name)} · <b>${E(CATS[p.category]||p.category)}</b></td><td>${E(p.openingBooked??'')}</td>${Array.from({length:24}).map(()=>'<td></td>').join('')}</tr>`).join('')+'<tr><td class="n h">&nbsp;</td><td></td>'+Array.from({length:24}).map(()=>'<td></td>').join('')+'</tr>';
 const listsHead=`<tr><th style="width:42%">Lista</th>${PERIODS.map(p=>`<th>${p}</th>`).join('')}<th>Final</th></tr>`;
 return CSS+`<div class="os"><div class="hd"><div><h1>Folha do dia e fecho</h1><div class="note">R = realizados · F = faltas · D = desmarcações · Rm = remarcações (só o que aconteceu desde a atualização anterior). O fecho é a soma do dia.</div></div><div class="f"><span><b>${E(clinicName(s,cid))}</b></span><span>Data <b>${E(pt(date))}</b></span><span>Responsável <span class="ln"></span></span></div></div>
 <h2>Atualizações do dia por profissional e resultados do fecho</h2><table>${head}${rows}</table>
 <div class="cols c2"><div><h2>Vagas dos técnicos e listas</h2>${therapists.length?`<table><tr><th rowspan="2" style="width:30%">Vagas — técnico<br><small>H = hoje · A = amanhã</small></th>${PERIODS.map(p=>`<th colspan="2">${p}</th>`).join('')}</tr><tr>${PERIODS.map(()=>'<th>H</th><th>A</th>').join('')}</tr>${therapists.map(t=>`<tr><td class="n">${E(t.name)}</td>${'<td></td>'.repeat(10)}</tr>`).join('')}</table>`:''}<table style="margin-top:.25em!important">${listsHead}<tr><td class="n">Lista de espera fisioterapia</td>${'<td></td>'.repeat(6)}</tr><tr><td class="n">Lista de suspensos fisioterapia</td>${'<td></td>'.repeat(6)}</tr></table></div>
 <div><h2>Marcação de novas consultas (n.º por intervalo)</h2><table><tr><th style="width:36%">Especialidade</th>${slots.map(x=>`<th>${E(x[1])}</th>`).join('')}</tr>${(specs.length?specs:['']).map(n=>`<tr><td class="n">${E(n)||'&nbsp;'}</td>${'<td></td>'.repeat(slots.length)}</tr>`).join('')}</table></div></div>
 <div class="cols c3"><div><h2>Durante o dia</h2><div>Há seguros para faturar? ${yn}</div><div>Plataforma SGTD (Bombeiros) preenchida? ${yn}</div><div>Pedidos não marcados: sem vaga ${box} sem profissional ${box}</div><div class="note">(nome e contacto de cada um vão para Pedidos de consulta)</div></div>
 <div><h2>Utentes que faltaram</h2><table><tr><th style="width:40%">Turno</th><th>Faltaram</th><th>Contact.</th><th>Ligaram</th></tr>${shifts.map(x=>`<tr><td class="n">${E(x)}</td><td></td><td></td><td></td></tr>`).join('')}</table><div class="note">Contactados + ligaram = faltaram. Obs.: <span class="ln l"></span></div></div>
 <div><h2>Registos (totais)</h2><div>Avaliações por marcar — novas ${box} resolvidas ${box}</div><div>Consultas para confirmar — novas ${box} confirmadas ${box}</div><div>Fim de tratamento — decididos ${box}</div><div>Sessões a repor — utentes novos ${box}</div></div></div>
 <div class="cols c3"><div><h2>Fecho</h2>${physio.length?`<table><tr><th style="width:34%">Fisiatria</th><th>Fisioterapia</th><th>Carta</th><th>Altas</th><th>Outra</th></tr>${physio.map(p=>`<tr><td class="n">${E(p.name)}</td><td></td><td></td><td></td><td></td></tr>`).join('')}</table><div class="note">A soma tem de dar as consultas realizadas do médico.</div>`:''}
 <div>Sessão particular de fisioterapia extra horário? ${yn}</div><div>Todos os emails lidos e resolvidos? ${yn}</div><div>Mensagem enviada aos médicos de amanhã (horário e nº de consultas)? ${yn}</div></div>
 <div><h2>Lasers e material vendido</h2><table><tr><th style="width:50%">Técnico</th><th>Lasers</th><th>Material (unid.)</th></tr>${(therapists.length?therapists:[{name:''}]).map(t=>`<tr><td class="n">${E(t.name)||'&nbsp;'}</td><td></td><td></td></tr>`).join('')}</table>
 ${commission.length&&therapists.length?`<div class="note" style="margin-top:.2em">Produtos com comissão (unid. por técnico):</div><table><tr><th style="width:44%">Produto</th>${therapists.map(t=>`<th>${E(String(t.name).split(' ')[0])}</th>`).join('')}</tr>${commission.map(p=>`<tr><td class="n">${E(p.name)}</td>${'<td></td>'.repeat(therapists.length)}</tr>`).join('')}</table>`:''}</div>
 <div><h2>Consumo diário de produtos (unid.)</h2>${products.length?`<table><tr><th style="width:70%">Produto</th><th>Consumo</th></tr>${products.map(p=>`<tr><td class="n">${E(p.name)}</td><td></td></tr>`).join('')}</table>`:'<div class="note">Sem produtos ativos nesta clínica.</div>'}</div></div>
 <h2>Folha de caixa</h2><table><tr><th style="width:24%"></th><th>Total (€)</th><th>Multibanco (€)</th><th>A depositar (€)</th><th>Valor depositado (€)</th><th>Data do depósito</th><th>Comprovativo / referência</th></tr><tr><td class="n">Caixa</td><td class="h"></td><td></td><td></td><td></td><td></td><td></td></tr><tr><td class="n">Caixa Rubrica Ponderada (material vendido)</td><td class="h"></td><td></td><td></td><td></td><td></td><td></td></tr></table>
 <div class="foot"><span>Inserido no programa às <span class="ln s"></span> por <span class="ln"></span></span><span>Assinatura <span class="ln l"></span></span></div></div>`}
function openOpening(){return window.GSDocViewer.openHtml(openingHtml(),{name:'Folha de abertura (em branco)',landscape:false})}
function openDay(){const s=R();try{return window.GSDocViewer.openHtml(dayHtml(s),{name:'Folha do dia e fecho — '+clinicName(s,s.opClinic)+' '+pt(s.opDate),landscape:true})}catch(e){(window.GSDialog?.alert||alert)(e.message)}}
function buttons(){const head=document.querySelector('#operation .page-head');if(!head)return;let bar=head.querySelector('.os-print');if(!bar){bar=document.createElement('div');bar.className='os-print';bar.innerHTML='<button type="button" class="secondary" data-os-print="opening">🖨 Folha de abertura</button><button type="button" class="secondary" data-os-print="day">🖨 Folha do dia e fecho</button>';head.appendChild(bar)}
 const s=R(),d=s.days?.[(s.opDate||'')+'_'+(s.opClinic||'')],ok=!!d?.open?.saved,b=bar.querySelector('[data-os-print=day]');b.disabled=!ok;b.title=ok?'':'Disponível depois de guardar a abertura'}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-os-print]');if(!b)return;e.preventDefault();b.dataset.osPrint==='opening'?openOpening():openDay()});
for(const ev of ['gs:state-changed','gs:user-changed'])document.addEventListener(ev,()=>setTimeout(buttons,0));
document.addEventListener('DOMContentLoaded',buttons);setTimeout(buttons,500);setInterval(buttons,5000);
const css=document.createElement('style');css.textContent='#operation .page-head{flex-wrap:wrap;gap:10px}.os-print{display:flex;gap:8px;flex-wrap:wrap}.os-print button{min-height:44px}';document.head?.appendChild?.(css);
window.OperationSheetsV4={openingHtml,dayHtml,openOpening,openDay,refresh:buttons};
})();
