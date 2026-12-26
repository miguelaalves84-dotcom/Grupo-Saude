/* Faturas de fornecedores por clínica (conta corrente do fornecedor).
   - Cada clínica tem os seus fornecedores (o mesmo NIF em duas clínicas são dois fornecedores, um em cada).
   - As faturas do mesmo fornecedor juntam-se na mesma conta corrente (por pagar / paga).
   - A caixa de documentos lê a fatura: clínica pelo NIF do cliente (+ nome/morada quando a empresa tem várias clínicas),
     fornecedor pelo NIF do emissor. Fornecedor novo é criado logo e fica «por rever» (aviso no sino). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSSupplierInvoices=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const digits=v=>String(v||'').replace(/\D/g,'');
const text=(v,n=200)=>String(v??'').trim().slice(0,n);
const copy=x=>JSON.parse(JSON.stringify(x));
const fail=(m,status=400)=>{throw Object.assign(Error(m),{status})};
const STATUS=['Por pagar','Paga'];
function empty(){return{suppliers:[],invoices:[]}}
function ledger(s){const l=s&&typeof s==='object'&&!Array.isArray(s)?s:{};return{suppliers:Array.isArray(l.suppliers)?l.suppliers:[],invoices:Array.isArray(l.invoices)?l.invoices:[]}}
function validNif(n){n=digits(n);if(!/^[1235689]\d{8}$/.test(n)&&!/^(45|70|71|72|74|75|77|79|90|91|98|99)\d{7}$/.test(n))return false;let s=0;for(let i=0;i<8;i++)s+=Number(n[i])*(9-i);const c=11-s%11;return Number(n[8])===(c>=10?0:c)}
function nifsIn(t){const out=[];for(const m of String(t||'').matchAll(/(?<!\d)(\d{3})[ .]?(\d{3})[ .]?(\d{3})(?!\d)/g)){const n=m[1]+m[2]+m[3];if(validNif(n)&&!out.includes(n))out.push(n)}return out}
function clinicNif(c){return digits(c?.legalEntity?.nif||c?.nif||c?.company?.nif||c?.employer?.nif||c?.billing?.nif)}
const real=c=>c&&!c.virtual&&c.id!=='administracao';
/* palavras próprias da clínica (nome, localidade, código postal) para separar clínicas da mesma empresa */
function marks(c){const out=new Set();const name=norm(c.name).replace(/\b(clinica|centro|grupo|saude|medica|medico|de|da|do|e|lda|unipessoal)\b/g,' ');for(const w of name.split(/[^a-z0-9]+/))if(w.length>=4)out.add(w);const addr=norm(c.address);const cp=addr.match(/\b\d{4}-\d{3}\b/);if(cp)out.add(cp[0]);const city=norm(c.city||c.locality||'');if(city.length>=4)out.add(city);return[...out]}
function clinicFor(t,clinics){const nifs=nifsIn(t),txt=norm(t),list=(clinics||[]).filter(real);const byNif=list.filter(c=>{const n=clinicNif(c);return n&&nifs.includes(n)});
 if(!byNif.length)return{clinicId:null,reason:'O NIF de nenhuma clínica aparece na fatura.'};if(byNif.length===1)return{clinicId:String(byNif[0].id)};
 const hits=byNif.filter(c=>marks(c).some(w=>new RegExp('(^|[^a-z0-9])'+w.replace(/[.*+?^${}()|[\]\\-]/g,'\\$&')+'($|[^a-z0-9])').test(txt)));
 return hits.length===1?{clinicId:String(hits[0].id)}:{clinicId:null,reason:'A empresa tem várias clínicas e a fatura não diz qual (nome ou morada).'}}
function issuer(t,{companyNifs=[],employeeNifs=[]}={}){const skip=new Set([...companyNifs,...employeeNifs].map(digits));const n=nifsIn(t).filter(x=>!skip.has(x));return n.length===1?n[0]:null}
function supplierName(t){for(const raw of String(t||'').split('\n')){const l=raw.trim();if(l.length<3||l.length>90||!/[a-zà-ú]{3}/i.test(l))continue;if(/fatura|factura|recibo|original|duplicado|p[áa]gina|data|nif|contribuinte|cliente|exmo|morada|tel|email|www|iban|atcud|n\.?º/i.test(l))continue;return l.replace(/\s+/g,' ').slice(0,120)}return''}
function money(v){const n=typeof v==='number'?v:Number(String(v??'').replace(/\s/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'));return Number.isFinite(n)?Math.round(n*100)/100:NaN}
function key(x){return norm(String(x.series||'')+'/'+String(x.number||''))}
function find(l,clinicId,nif){return l.suppliers.find(x=>String(x.clinicId)===String(clinicId)&&x.nif===digits(nif))}
/* junta uma fatura à conta do fornecedor nessa clínica; cria o fornecedor se ainda não existir */
function add(state,{clinicId,nif,name,invoice={}},meta={}){const l=copy(ledger(state));clinicId=text(clinicId,80);nif=digits(nif);if(!clinicId)fail('Indique a clínica.');if(!validNif(nif))fail('NIF do fornecedor inválido.');
 const value=money(invoice.value);if(!(value>0))fail('Valor da fatura inválido.');if(!/^\d{4}-\d{2}-\d{2}$/.test(String(invoice.date||'')))fail('Data da fatura inválida.');if(!text(invoice.number,40))fail('Indique o n.º da fatura.');
 const at=meta.at||new Date().toISOString(),by=text(meta.by||'',80);let sup=find(l,clinicId,nif),created=false;
 if(!sup){sup={id:'sup-'+clinicId+'-'+nif,clinicId,nif,name:text(name,120)||'Fornecedor '+nif,createdAt:at,createdBy:by,auto:!!meta.auto,reviewedAt:meta.auto?null:at};l.suppliers.push(sup);created=true}
 const inv={id:'sinv-'+clinicId+'-'+nif+'-'+norm(String(invoice.series||'')+'-'+String(invoice.number)).replace(/[^a-z0-9]+/g,'-').slice(0,60),supplierId:sup.id,clinicId,number:text(invoice.number,40),series:text(invoice.series,40),date:invoice.date,value,status:'Por pagar',fileId:text(invoice.fileId,80)||null,createdAt:at,createdBy:by,source:meta.auto?'email':'manual'};
 if(l.invoices.some(x=>x.supplierId===sup.id&&key(x)===key(inv)))return{ledger:l,supplier:sup,created,duplicate:true};
 l.invoices.push(inv);return{ledger:l,supplier:sup,invoice:inv,created,duplicate:false}}
function setPaid(state,id,paid,meta={}){const l=copy(ledger(state)),x=l.invoices.find(i=>i.id===id);if(!x)fail('Fatura não encontrada.',404);x.status=paid?'Paga':'Por pagar';x.paidAt=paid?(meta.at||new Date().toISOString()):null;x.paidBy=paid?text(meta.by,80):null;return l}
function review(state,id,{name}={},meta={}){const l=copy(ledger(state)),x=l.suppliers.find(i=>i.id===id);if(!x)fail('Fornecedor não encontrado.',404);if(name!=null){const n=text(name,120);if(n.length<2)fail('Indique o nome do fornecedor.');x.name=n}x.reviewedAt=meta.at||new Date().toISOString();x.reviewedBy=text(meta.by,80);return l}
/* conta corrente por fornecedor (de uma clínica ou de todas) */
function accounts(state,clinicId){const l=ledger(state);return l.suppliers.filter(x=>!clinicId||String(x.clinicId)===String(clinicId)).map(sup=>{const inv=l.invoices.filter(i=>i.supplierId===sup.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));const sum=f=>Math.round(inv.filter(f).reduce((n,i)=>n+Number(i.value||0),0)*100)/100;return{...sup,invoices:inv,total:sum(()=>true),open:sum(i=>i.status!=='Paga'),count:inv.length}}).sort((a,b)=>b.open-a.open||String(a.name).localeCompare(String(b.name),'pt'))}
function unreviewed(state){return ledger(state).suppliers.filter(x=>x.auto&&!x.reviewedAt)}
/* leitura de uma fatura de fornecedor (texto do PDF) */
function analyse(t,{clinics=[],companyNifs=[],employeeNifs=[],fields={}}={}){const reasons=[];const where=clinicFor(t,clinics);if(!where.clinicId)reasons.push(where.reason);
 const nif=issuer(t,{companyNifs:[...companyNifs,...clinics.filter(real).map(clinicNif).filter(Boolean)],employeeNifs});if(!nif)reasons.push('NIF do fornecedor não encontrado (ou há mais do que um).');
 const name=supplierName(t);if(!fields.number)reasons.push('Número da fatura não encontrado.');if(!fields.invoiceDate)reasons.push('Data da fatura não encontrada.');if(!(fields.value>0))reasons.push('Valor da fatura não encontrado.');
 return{kind:'supplier',clinicId:where.clinicId,nif,name,fields,certain:!reasons.length,reasons}}
return{STATUS,empty,ledger,validNif,nifsIn,clinicNif,clinicFor,issuer,supplierName,money,add,setPaid,review,accounts,unreviewed,analyse}});
