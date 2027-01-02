'use strict';
/* Faturas de fornecedores no servidor: junta a fatura à conta corrente do fornecedor da clínica (estado partilhado «supplierLedger»).
   - automático (caixa de documentos): só quando a leitura é certa (clínica, NIF do fornecedor, n.º, data e valor);
   - à mão (Documentos por classificar): o CEO/Administração escolhe a clínica e confirma os dados. */
const Sup=require('../supplier-invoices-core-v4'),St=require('./app-state-service');
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const fail=(m,status=400)=>{throw Object.assign(Error(m),{status})};
const KEY='supplierLedger';
async function mutate(s,actor,fn){for(let attempt=0;attempt<5;attempt++){const r=await St.read(s,actor,0),cur=(r.state||{})[KEY],rev=Number((r.revisions||{})[KEY]||0);const out=fn(Sup.ledger(cur));if(out.duplicate)return out;const w=await St.write(s,actor,{changes:[{key:KEY,value:out.ledger,rev}]});if((w.denied||[]).length)fail('Gravação recusada: '+w.denied.join(','),403);if(!(w.conflicts||[]).length)return out}fail('Conflito ao gravar; tentar de novo.',409)}
/* coloca a fatura (o PDF já está guardado com o id fileId) */
async function place(s,actor,{clinicId,nif,name,invoice},meta={}){return mutate(s,actor,l=>Sup.add(l,{clinicId,nif,name,invoice},{at:meta.at||new Date().toISOString(),by:meta.by||String(actor.id||''),auto:!!meta.auto}))}
/* aprovação na fila «Documentos por classificar» */
async function approve(s,a,b,env,deps={}){if(!['CEO','ADMINISTRACAO'].includes(norm(a?.role))||a?.active!==true)fail('Reservado ao CEO e à Administração.',403);
 const Files=deps.files||require('./finance-files-service');const id=String(b?.id||'');const clinicId=String(b?.clinicId||'');
 const clinics=await clinicsOf(s);if(!clinics.some(c=>String(c.id)===clinicId))fail('Clínica desconhecida.');
 const value=Sup.money(b?.value);const invoice={number:b?.number,series:b?.series,date:b?.invoiceDate,value,fileId:id};
 const r=await place(s,a,{clinicId,nif:b?.nif,name:b?.name,invoice},{by:String(a.id)});
 if(!r.duplicate)await Files.toSupplier(s,a,{id,clinicId});
 return{ok:true,duplicate:!!r.duplicate,created:!!r.created,supplierId:r.supplier.id}}
async function clinicsOf(s){const r=(await s.query("select value from app_settings where key='appstate:clinics'"))[0];const v=r?(typeof r.value==='string'?JSON.parse(r.value):r.value)?.v:null;return Array.isArray(v)?v:[]}
module.exports={place,approve,clinicsOf,KEY};
