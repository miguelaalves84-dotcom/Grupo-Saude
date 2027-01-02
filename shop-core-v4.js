/* Encomendas do site (marketplace) — regras puras, usadas no navegador e no servidor.
   - Quem vende e fatura é a empresa do grupo escrita em Site › Loja. O fornecedor do produto fica só no programa.
   - O cliente paga na clínica (só se levantar lá), por MB WAY ou por transferência. A equipa confirma o pagamento à mão.
   - Receber: levantar numa clínica ou envio para casa (os portes são escritos pela Administração).
   - Os preços, os portes e o total são sempre calculados aqui, nunca pelo que o navegador do cliente envia.
   - Código do técnico: não dá desconto; serve só para o bónus. A venda conta quando está paga e deixa de contar se for cancelada.
   - Stock: o que se pode vender = stock escrito no produto − unidades encomendadas depois de esse número ter sido escrito.
   - Só o servidor grava as encomendas (lib/shop-service.js); aqui ficam as regras.
   Dados: state.siteOrders = [ … ] e state.siteContent.shop = { … }. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSShop=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const fail=m=>{throw Object.assign(Error(m),{shopDomain:true})};
const text=(v,max)=>String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const money=v=>{const x=String(v??'').trim().replace(/\s|€/g,'').replace(',','.');if(!x)return null;const n=Math.round(Number(x)*100);return Number.isSafeInteger(n)&&n>=0&&n<=10000000?n:NaN};
const euro=c=>(Number(c||0)/100).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' €';
const phoneOk=v=>/^\+?\d{9,15}$/.test(v),emailOk=e=>/^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i.test(e);
function nifOk(n){if(!/^([1235689]\d{8}|(45|7\d)\d{7})$/.test(n))return false;let t=0;for(let i=0;i<8;i++)t+=Number(n[i])*(9-i);const r=t%11;return Number(n[8])===(r<2?0:11-r)}
const PAY={clinic:'Na clínica, ao levantar',mbway:'MB WAY',transfer:'Transferência bancária'};
const METHODS=['Dinheiro','Multibanco na clínica','MB WAY','Transferência'];
/* ---------- pessoas ---------- */
const isManager=a=>['CEO','ADMINISTRACAO'].includes(norm(a?.role||a?.kind));
const isStaff=a=>!!a?.id&&a.active!==false&&(isManager(a)||norm(a?.role||a?.kind).startsWith('ADMINISTRATIV'));
const ids=p=>new Set([...(p?.clinics||[]),...(p?.clinicIds||[]),p?.clinic,p?.clinicId].filter(Boolean).map(String));
function people(s){const all=new Set([...(s.users||[]).map(u=>String(u.id)),...Object.keys(s.employees||{})]);return[...all].map(id=>{const u=(s.users||[]).find(x=>String(x.id)===id),e=s.employees?.[id];return{...u,...e,id,hr:{...u?.hr,...e?.hr},active:(e?.active??u?.active)!==false&&!e?.archived}})}
/* ---------- definições da loja ---------- */
const settings=s=>s.siteContent?.shop||{};
function problems(x){const m=[];if(!x.entity)m.push('o nome da empresa que fatura');if(!x.nif)m.push('o NIF da empresa');if(!x.address)m.push('a morada da empresa');if(!x.email)m.push('o email de apoio ao cliente');
 if(!x.pickup&&!x.delivery)m.push('uma forma de receber (levantamento ou envio)');if(!(x.pickup&&x.payClinic)&&!x.mbway&&!x.iban)m.push('uma forma de pagamento');
 if(x.delivery&&x.deliveryCents==null)m.push('o preço dos portes (0 se for grátis)');if(x.delivery&&!x.dispatchClinic)m.push('a clínica de onde saem os envios');if(x.delivery&&!x.mbway&&!x.iban)m.push('MB WAY ou IBAN para pagar os envios');return m}
const isOpen=s=>{const x=settings(s);return x.open===true&&!problems(x).length};
function saveSettings(s,a,b,at=new Date().toISOString()){if(!isManager(a))fail('Só o CEO e a Administração mudam a loja.');
 const price=money(b.deliveryPrice),free=money(b.freeAbove),nif=String(b.nif||'').replace(/\D/g,''),email=text(b.email,200).toLowerCase(),mbway=String(b.mbway||'').replace(/[\s()-]/g,''),iban=String(b.iban||'').replace(/\s/g,'').toUpperCase();
 if(Number.isNaN(price)||Number.isNaN(free))fail('Preço dos portes inválido.');if(nif&&!nifOk(nif))fail('NIF da empresa inválido.');if(email&&!emailOk(email))fail('Email de apoio inválido.');if(mbway&&!phoneOk(mbway))fail('Número MB WAY inválido.');if(iban&&!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban))fail('IBAN inválido.');
 const clinic=String(b.dispatchClinic||'');if(clinic&&!clinics(s).some(c=>String(c.id)===clinic))fail('Escolha a clínica de onde saem os envios.');
 const x={open:b.open===true,entity:text(b.entity,200),nif,address:text(b.address,300),email,phone:text(b.phone,20),pickup:b.pickup===true,delivery:b.delivery===true,deliveryCents:price,freeAboveCents:free||null,deliveryDays:text(b.deliveryDays,60),islands:b.islands===true,dispatchClinic:clinic,payClinic:b.payClinic===true,mbway,iban,ibanHolder:text(b.ibanHolder,120),terms:String(b.terms||'').trim().slice(0,8000),at,by:String(a.id)};
 const miss=problems(x);if(x.open&&miss.length)fail('Para abrir a loja falta: '+miss.join('; ')+'.');s.siteContent||={};s.siteContent.shop=x;return x}
const clinics=s=>(s.clinics||[]).filter(c=>c&&c.active!==false&&c.operational!==false&&!c.virtual&&!/^administra/i.test(String(c.id)));
/* O que o site mostra da loja. O número MB WAY e o IBAN só seguem para quem já encomendou. */
function publicShop(s){const x=settings(s),open=isOpen(s);return{open,name:'Grupo Saúde',entity:x.entity||'',nif:x.nif||'',address:x.address||'',email:x.email||'',phone:x.phone||'',pickup:open&&x.pickup===true,delivery:open&&x.delivery===true,deliveryCents:x.deliveryCents??0,freeAboveCents:x.freeAboveCents||0,deliveryDays:x.deliveryDays||'',islands:x.islands===true,payments:open?[...(x.pickup&&x.payClinic?['clinic']:[]),...(x.mbway?['mbway']:[]),...(x.iban?['transfer']:[])]:[],terms:x.terms||''}}
/* ---------- produtos e stock ---------- */
const list0=s=>Array.isArray(s.siteOrders)?s.siteOrders:[];
const taken=(s,p)=>list0(s).filter(o=>!o.cancelled&&!o.slim&&String(o.at)>String(p.stockAt||'')).flatMap(o=>o.items||[]).filter(i=>String(i.id)===String(p.id)).reduce((n,i)=>n+Number(i.qty||0),0);
const available=(s,p)=>Math.max(0,Math.floor(Number(p.stock)||0)-taken(s,p));
function onSale(s){const x=s.siteContent||{},ok=new Set((x.sellers||[]).filter(v=>v.approved===true||/^(sim|yes|true|1)$/i.test(String(v.approved||''))).map(v=>String(v.id)));return(x.products||[]).filter(p=>p.active!==false&&ok.has(String(p.seller)))}
/* ---------- encomendar ---------- */
const codeOf=v=>norm(v).replace(/[^A-Z0-9]/g,'').slice(0,40);
function ownerOf(s,code){const c=codeOf(code);return c?people(s).find(p=>p.active&&codeOf(p.hr?.promoCode)===c)||null:null}
function create(s,b,{id,at}){if(!isOpen(s))fail('A loja está fechada. Nenhuma encomenda foi registada.');const x=settings(s);
 const want=new Map();for(const i of Array.isArray(b.items)?b.items.slice(0,40):[]){const q=Number(i?.qty);if(!Number.isInteger(q)||q<1||q>99)fail('Quantidade inválida.');want.set(String(i.id),(want.get(String(i.id))||0)+q)}if(!want.size)fail('O carrinho está vazio.');
 const sale=onSale(s),items=[...want].map(([pid,qty])=>{const p=sale.find(y=>String(y.id)===pid);if(!p)fail('Um dos produtos já não está à venda. Retire-o do carrinho.');const have=available(s,p);if(!have)fail('«'+text(p.name,160)+'» está esgotado. Retire-o do carrinho.');if(qty>have)fail('De «'+text(p.name,160)+'» só há '+have+'.');return{id:pid,name:text(p.name,160),qty,priceCents:Math.round(Number(p.price||0)*100)}});
 const name=text(b.name,120),phone=String(b.phone||'').replace(/[\s()-]/g,''),email=text(b.email,200).toLowerCase(),nif=String(b.nif||'').replace(/\s/g,'');
 if(name.length<3)fail('Indique o seu nome.');if(!phoneOk(phone))fail('Indique um telefone válido.');if(!emailOk(email))fail('Indique um email válido: é para lá que seguem os dados da encomenda.');if(nif&&!nifOk(nif))fail('NIF inválido.');
 const method=b.method==='delivery'?'delivery':'pickup';if(!x[method])fail(method==='delivery'?'De momento não fazemos envios. Escolha levantar na clínica.':'De momento não há levantamento na clínica. Escolha envio para casa.');
 let clinicId=String(x.dispatchClinic||''),to=null;if(method==='pickup'){clinicId=String(b.clinic||'');if(!clinics(s).some(c=>String(c.id)===clinicId))fail('Escolha a clínica onde quer levantar.')}
 else{to={address:text(b.address,200),postalCode:text(b.postalCode,8),city:text(b.city,80)};if(to.address.length<5)fail('Indique a morada de entrega.');if(!/^\d{4}-\d{3}$/.test(to.postalCode))fail('Código postal inválido (ex.: 1000-001).');if(to.city.length<2)fail('Indique a localidade.');if(to.postalCode[0]==='9'&&!x.islands)fail('De momento não enviamos para os Açores nem para a Madeira.')}
 const payment=String(b.payment||'');if(!Object.hasOwn(PAY,payment))fail('Escolha como quer pagar.');if(method==='delivery'&&payment==='clinic')fail('Para envio para casa, escolha MB WAY ou transferência.');if(!publicShop(s).payments.includes(payment))fail('Escolha outra forma de pagamento.');
 const code=codeOf(b.promo),owner=code?ownerOf(s,code):null;if(text(b.promo,40)&&!owner)fail('Não conhecemos esse código. Corrija-o ou deixe o campo vazio.');
 if(b.terms!==true)fail('É preciso aceitar as condições de venda.');if(b.consent!==true)fail('É preciso aceitar o tratamento dos dados para tratarmos da encomenda.');
 const goodsCents=items.reduce((n,i)=>n+i.qty*i.priceCents,0),shippingCents=method==='delivery'&&!(x.freeAboveCents&&goodsCents>=x.freeAboveCents)?Number(x.deliveryCents||0):0;
 const year=at.slice(0,4),last=list0(s).map(o=>String(o.number||'')).filter(v=>v.startsWith('E-'+year+'-')).reduce((n,v)=>Math.max(n,Number(v.slice(7))||0),0);
 const o={id,number:'E-'+year+'-'+String(last+1).padStart(4,'0'),at,updatedAt:at,clinicId,method,payment,customer:{name,phone,email,nif,...(to?{to}:{})},items,goodsCents,shippingCents,totalCents:goodsCents+shippingCents,code:owner?code:'',employeeId:owner?owner.id:'',consent:{at,data:true,terms:true},history:[{at,by:'site',action:'Encomenda recebida pelo site'}]};
 if(!Array.isArray(s.siteOrders))s.siteOrders=[];s.siteOrders.push(o);return o}
/* ---------- tratar da encomenda ---------- */
const toPay=o=>!o.cancelled&&!o.paid,toInvoice=o=>!o.cancelled&&!!o.paid&&!o.invoice,toSend=o=>!o.cancelled&&!o.delivered&&!o.shipped&&(o.method==='pickup'||!!o.paid),toRefund=o=>!!o.cancelled&&!!o.paid&&!o.refunded;
/* [cor, estado] da linha */
function stage(o){if(o.cancelled)return toRefund(o)?['bad','Cancelada · devolver o dinheiro']:['off','Cancelada'];if(o.delivered)return toInvoice(o)?['wait','Entregue · por faturar']:['ok','Concluída'];if(o.shipped)return toInvoice(o)?['wait','Enviada · por faturar']:['info','Enviada'];if(o.ready)return['info','Pronta a levantar'];if(!o.paid)return['wait',o.payment==='clinic'?'Nova · paga ao levantar':'Por pagar'];return['info',o.method==='delivery'?'Paga · por enviar':'Paga · por preparar']}
const canClinic=(a,o)=>isManager(a)?(norm(a.role||a.kind)==='CEO'||!ids(a).size||ids(a).has(String(o.clinicId))):ids(a).has(String(o.clinicId));
const list=(s,a)=>isStaff(a)?list0(s).filter(o=>!o.slim&&canClinic(a,o)).sort((x,y)=>String(y.at).localeCompare(String(x.at))):[];
const slim=o=>({id:o.id,slim:true,number:o.number,at:o.at,employeeId:o.employeeId,paid:{at:o.paid.at},items:(o.items||[]).map(i=>({id:i.id,name:i.name,qty:i.qty}))});
/* Quem trata de encomendas vê as da sua clínica; do resto, toda a gente recebe só o que conta para o bónus (sem cliente nem valores). */
const redact=(a,v)=>(Array.isArray(v)?v:[]).flatMap(o=>isStaff(a)&&canClinic(a,o)?[o]:o.employeeId&&o.paid&&!o.cancelled?[slim(o)]:[]);
function act(s,a,id,action,b={},at=new Date().toISOString()){if(!isStaff(a)||a.readOnly)fail('Só o CEO, a Administração e as administrativas tratam das encomendas.');const o=list0(s).find(x=>String(x.id)===String(id));if(!o||o.slim||!canClinic(a,o))fail('Encomenda não encontrada nas suas clínicas.');
 const by=String(a.id),log=(t,extra)=>{o.updatedAt=at;o.history=[...(o.history||[]),{at,by,byName:text(a.name,120),action:t,...extra}].slice(-60);return o};
 if(action==='refund'){if(!isManager(a))fail('Só o CEO e a Administração registam devoluções.');if(!toRefund(o))fail('Não há dinheiro por devolver nesta encomenda.');o.refunded={at,by};return log('Dinheiro devolvido ao cliente')}
 if(o.cancelled)fail('Esta encomenda está cancelada.');
 if(action==='cancel'){if(!isManager(a))fail('Só o CEO e a Administração cancelam encomendas.');const reason=text(b.reason,300);if(reason.length<3)fail('Escreva o motivo.');o.cancelled={at,by,reason};return log('Encomenda cancelada: '+reason)}
 if(action==='pay'){if(o.paid)fail('O pagamento já está confirmado.');if(!METHODS.includes(b.method))fail('Escolha como foi paga.');o.paid={at,by,method:b.method,ref:text(b.ref,60)};return log('Pagamento confirmado: '+b.method)}
 if(action==='ready'){if(o.method!=='pickup')fail('Esta encomenda é para enviar.');if(o.ready||o.delivered)fail('Já está pronta.');o.ready={at,by};return log('Pronta a levantar')}
 if(action==='invoice'){if(!o.paid)fail('Confirme primeiro o pagamento.');const number=text(b.number,40),date=String(b.date||'');if(!/\d/.test(number))fail('Escreva o número da fatura.');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>new Date(Date.parse(at)+864e5).toISOString().slice(0,10))fail('Data da fatura inválida.');if(list0(s).some(x=>x!==o&&x.invoice&&norm(x.invoice.number)===norm(number)))fail('Essa fatura já foi usada noutra encomenda.');const old=o.invoice;if(old&&!isManager(a))fail('Só o CEO e a Administração corrigem uma fatura já registada.');o.invoice={number,date,at,by};return log(old?'Fatura corrigida: '+old.number+' → '+number:'Fatura emitida: '+number)}
 if(action==='ship'){if(o.method!=='delivery')fail('Esta encomenda é para levantar na clínica.');if(!o.paid)fail('Confirme primeiro o pagamento.');if(o.shipped)fail('Já foi enviada.');o.shipped={at,by,carrier:text(b.carrier,60),tracking:text(b.tracking,60)};return log('Enviada'+(o.shipped.carrier?' por '+o.shipped.carrier:'')+(o.shipped.tracking?' ('+o.shipped.tracking+')':''))}
 if(action==='deliver'){if(!o.paid)fail('Confirme primeiro o pagamento.');if(o.method==='delivery'&&!o.shipped)fail('Registe primeiro o envio.');if(o.delivered)fail('Já foi entregue.');o.delivered={at,by};return log('Entregue ao cliente')}
 fail('Ação desconhecida.')}
/* ---------- bónus ---------- */
const day=at=>new Date(at).toLocaleDateString('sv-SE',{timeZone:'Europe/Lisbon'});
const bonusRows=s=>list0(s).filter(o=>o.employeeId&&o.paid&&!o.cancelled).map(o=>({date:day(o.paid.at),employeeId:String(o.employeeId),orderRef:o.number,quantity:(o.items||[]).reduce((n,i)=>n+Number(i.qty||0),0),productName:(o.items||[]).map(i=>i.name).join(', ')}));
/* ---------- códigos dos técnicos ---------- */
const technicians=s=>people(s).filter(p=>p.active&&norm(p.role||p.kind).includes('TECNIC')).map(p=>({id:p.id,name:String(p.name||''),clinics:[...ids(p)],code:codeOf(p.hr?.promoCode)})).sort((x,y)=>x.name.localeCompare(y.name,'pt'));
function setCode(s,a,id,value){if(!isManager(a))fail('Só o CEO e a Administração mudam os códigos.');const code=codeOf(value);if(code.length<3)fail('O código precisa de pelo menos 3 letras ou números.');const p=people(s).find(x=>x.id===String(id));if(!p)fail('Pessoa não encontrada.');if(people(s).some(x=>x.id!==p.id&&codeOf(x.hr?.promoCode)===code))fail('O código '+code+' já é usado por outra pessoa.');
 s.employees||={};const e=s.employees[p.id]||{id:p.id,name:p.name,role:p.role||p.kind,clinics:[...ids(p)],active:true};s.employees[p.id]={...e,hr:{...e.hr,promoCode:code}};return code}
function makeCodes(s,a){if(!isManager(a))fail('Só o CEO e a Administração criam os códigos.');const used=new Set(people(s).map(p=>codeOf(p.hr?.promoCode)).filter(Boolean));let n=0;for(const t of technicians(s)){if(t.code)continue;const w=t.name.split(/\s+/).map(codeOf).filter(Boolean),root=((w[0]||'GS')+(w.length>1?w.at(-1)[0]:'')).slice(0,14);let i=10;while(used.has(root+i))i++;used.add(root+i);setCode(s,a,t.id,root+i);n++}return n}
/* ---------- textos para o cliente ---------- */
function payLines(s,o){const x=settings(s),mb=x.mbway?'MB WAY para o número '+x.mbway.replace(/^(\d{3})(\d{3})(\d{3})$/,'$1 $2 $3'):'';if(o.payment==='mbway')return[mb,'Na descrição escreva: '+o.number];if(o.payment==='transfer')return['IBAN: '+x.iban.replace(/(.{4})(?=.)/g,'$1 '),...(x.ibanHolder?['Titular: '+x.ibanHolder]:[]),'Na descrição escreva: '+o.number];return['Paga na clínica, quando levantar.']}
const clinicLine=(s,o)=>{const c=(s.clinics||[]).find(y=>String(y.id)===String(o.clinicId))||{};return[c.name,c.address].filter(Boolean).join(', ')};
const linesOf=o=>o.items.map(i=>'• '+i.qty+' × '+i.name+' — '+euro(i.qty*i.priceCents));
const WITHDRAW='Tem 14 dias, a contar do dia em que recebe a encomenda, para desistir da compra sem dizer o motivo. Basta escrever para o email de apoio.';
function mail(s,o,kind,site){const x=settings(s),hi='Olá '+o.customer.name.split(' ')[0]+',',end=['','Dúvidas sobre a encomenda: '+x.email+(x.phone?' ou '+x.phone:'')+'.'],to=o.customer.to;
 if(kind==='new')return{subject:'Encomenda '+o.number+' recebida',text:[hi,'','Recebemos a sua encomenda '+o.number+'.','',...linesOf(o),...(o.method==='delivery'?['Portes: '+(o.shippingCents?euro(o.shippingCents):'grátis')]:[]),'Total (IVA incluído): '+euro(o.totalCents),'','Como pagar',...payLines(s,o),'',...(o.method==='delivery'?['Entrega em: '+[to.address,to.postalCode+' '+to.city].join(', '),'Enviamos depois de recebermos o pagamento'+(x.deliveryDays?' ('+x.deliveryDays+')':'')+'.']:['Levantar em: '+clinicLine(s,o),'Enviamos um email quando estiver pronta.']),'','Desistir da compra',WITHDRAW,'Condições de venda: '+site+'/condicoes-de-venda','','Vendido por '+x.entity+', NIF '+x.nif+', '+x.address+'.',...end].join('\n')};
 if(kind==='ready')return{subject:'Encomenda '+o.number+' pronta a levantar',text:[hi,'','A sua encomenda '+o.number+' está pronta a levantar em '+clinicLine(s,o)+'.',...(o.paid?[]:['Total a pagar: '+euro(o.totalCents)+'.']),...end].join('\n')};
 if(kind==='ship')return{subject:'Encomenda '+o.number+' enviada',text:[hi,'','A sua encomenda '+o.number+' já foi enviada'+(o.shipped?.carrier?' por '+o.shipped.carrier:'')+'.',...(o.shipped?.tracking?['N.º para seguir o envio: '+o.shipped.tracking]:[]),...(x.deliveryDays?['Prazo previsto: '+x.deliveryDays+'.']:[]),...end].join('\n')};
 if(kind==='cancel')return{subject:'Encomenda '+o.number+' cancelada',text:[hi,'','A sua encomenda '+o.number+' foi cancelada.',...(o.paid?['Vamos devolver-lhe '+euro(o.totalCents)+' no prazo máximo de 14 dias.']:[]),...end].join('\n')};
 return null}
return{PAY,METHODS,WITHDRAW,settings,problems,isOpen,saveSettings,publicShop,available,onSale,create,toPay,toInvoice,toSend,toRefund,stage,isManager,isStaff,list,redact,act,bonusRows,technicians,setCode,makeCodes,codeOf,payLines,mail,euro,clinics,people}});
