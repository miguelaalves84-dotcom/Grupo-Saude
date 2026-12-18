/* Painel do Sócio — cálculo (o mesmo no servidor e no navegador).
   Só números por clínica e por dia: abertas, consultas/técnicas/tratamentos realizados, faltas, desmarcações e
   faturação (soma da Caixa e da Caixa Rubrica Ponderada do Fecho de Caixa). Nunca devolve nomes de pessoas.
   Período: últimos 7 dias ou mês até ao dia escolhido, comparado com as mesmas datas do ano anterior
   (a comparação só aparece quando há dados desse período: conta o que for inserido a partir de agora). */
(function(root,factory){const api=factory(typeof module==='object'?require('./operation-core-v4'):root.GSOperationCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.GSPartnerPanel=api})(typeof globalThis!=='undefined'?globalThis:this,O=>{'use strict';
const CATS=['consultations','techniques','treatments'];
const okDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const addDays=(x,n)=>{const t=new Date(x+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const lastYear=x=>{const [y,m,d]=x.split('-').map(Number);const dd=Math.min(d,new Date(Date.UTC(y-1,m,0)).getUTCDate());return`${y-1}-${String(m).padStart(2,'0')}-${String(dd).padStart(2,'0')}`};
function periodDates(date,mode){if(mode==='month'){const out=[];for(let x=date.slice(0,8)+'01';x<=date;x=addDays(x,1))out.push(x);return out}return Array.from({length:7},(_,i)=>addDays(date,i-6))}
const cents=v=>{const n=Math.round(Number(v));return Number.isFinite(n)?n:0};
function empty(){return{open:0,done:0,missed:0,cancelled:0,consultations:0,techniques:0,treatments:0,revenueCents:0,cashDays:0}}
/* Um dia de uma clínica: usa o fecho se gravado, senão a soma das atualizações dos períodos. */
function dayRow(d){const r=empty();if(!d||typeof d!=='object')return r;
 if(d.cash||d.cashRP){r.cashDays=1;r.revenueCents=cents(d.cash?.totalCents)+cents(d.cashRP?.totalCents)}
 if(!d.open?.saved)return r;r.open=1;
 const live=O?.periodTotals?O.periodTotals(d):{},closeRows=d.close?.saved?d.close.professionals||[]:null;
 for(const p of d.open.professionals||[]){if(!p||!p.employeeId||p.selected===false||!CATS.includes(p.category))continue;const q=closeRows?closeRows.find(x=>x.rowId===p.rowId):live[p.rowId];if(!q)continue;
  const done=Number(q.done)||0;r.done+=done;r[p.category]+=done;r.missed+=Number(q.missed)||0;r.cancelled+=Number(q.cancelled)||0}
 return r}
function add(a,b){const o=empty();for(const k of Object.keys(o))o[k]=(a[k]||0)+(b[k]||0);return o}
const sum=rows=>rows.reduce(add,empty());
/* days: mapa «AAAA-MM-DD_clínica» → dia; clinics: [{id,name}] já filtradas pelo chamador (as do sócio). */
function build({days,clinics,date,mode}){if(!okDate(date))throw Object.assign(Error('Data inválida.'),{status:400});mode=mode==='month'?'month':'7d';
 const dates=periodDates(date,mode),prev=dates.map(lastYear),get=(x,c)=>dayRow((days||{})[x+'_'+c]);
 const list=(clinics||[]).map(c=>{const daily=dates.map(x=>get(x,c.id)),dailyPrev=prev.map(x=>get(x,c.id));return{id:String(c.id),name:String(c.name||c.id),daily,dailyPrev,now:sum(daily),prev:sum(dailyPrev)}});
 const hasPrev=list.some(c=>c.prev.open>0||c.prev.cashDays>0);
 return{date,mode,dates,prev,clinics:list,hasPrev}}
/* Chaves dos dias que o cálculo precisa (para o servidor ler só essas). */
function keys(clinicIds,date,mode){const dates=periodDates(date,mode==='month'?'month':'7d'),all=[...dates,...dates.map(lastYear)];return clinicIds.flatMap(c=>all.map(x=>x+'_'+c))}
return{build,dayRow,sum,add,empty,keys,periodDates,lastYear,addDays,okDate,CATS}});
