'use strict';
/* Encomendas do site no servidor: o site cria (público), a equipa trata (com sessão). Regras em shop-core-v4.js.
   As encomendas só se gravam aqui: assim duas pessoas ao mesmo tempo não levam a mesma última unidade nem o mesmo número.
   Os emails saem sempre da caixa «não responder»; se o envio falhar, a encomenda fica feita na mesma e quem a fez é avisado. */
const {randomUUID}=require('node:crypto');
const G=require('../shop-core-v4'),St=require('./app-state-service'),N=require('./noreply-mail');
const fail=(m,status=400)=>{throw Object.assign(Error(m),{extDomain:true,siteDomain:true,status})};
const domain=f=>{try{return f()}catch(e){if(e.shopDomain)fail(e.message);throw e}};
const v=async(s,k)=>(await St._service.get(s,k))?.v;
const siteUrl=env=>String(env.GS_SITE_PUBLIC_URL||'').replace(/\/$/,'')||'https://'+N.SITE;
async function change(s,base,fn){for(let i=0;i<30;i++){if(i)await new Promise(r=>setTimeout(r,Math.random()*Math.min(150,10*i)));const cur=await St._service.get(s,'siteOrders'),state={...base,siteOrders:Array.isArray(cur?.v)?JSON.parse(JSON.stringify(cur.v)):[]},o=domain(()=>fn(state));if(await St._service.put(s,'siteOrders',state.siteOrders,Number(cur?.rev||0))!==null)return{o,state}}fail('Muitas encomendas ao mesmo tempo. Tente de novo dentro de momentos.',409)}
async function mail(env,state,o,kind,deps){const m=G.mail(state,o,kind,siteUrl(env));if(!m)return null;try{await N.send(env,{to:o.customer.email,...m},{clinics:state.clinics||[],deps});return true}catch(e){console.error('[loja] email não enviado:',String(e&&e.message||e).slice(0,160));return false}}
const audit=(s,who,action,o,detail)=>s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values($1,'Encomendas do site',$2,'siteOrder',$3,$4::jsonb)",[who,action,o.id,JSON.stringify(detail)]).catch(e=>require('./error-log').record(e,'registo de encomendas',process.env));
/* Cliente, pelo site: b = { items:[{id,qty}], name, phone, email, nif, method, clinic, address, postalCode, city, payment, promo, terms, consent } */
async function order(s,b,env,now=new Date(),deps={}){const {state:full}=await require('./site-public-service').readState(s),base={clinics:full.clinics||[],users:full.users||[],employees:full.employees||{},siteContent:full.siteContent||{}};
 /* a mesma encomenda enviada outra vez (rede que falhou a meio) devolve a que já existe */
 const key=/^[A-Za-z0-9-]{8,64}$/.test(String(b.key||''))?String(b.key):'';let again=false;
 const {o,state}=await change(s,base,st=>{const old=key&&st.siteOrders.find(x=>x.key===key);again=!!old;if(old)return old;const n=G.create(st,b,{id:'so_'+randomUUID(),at:now.toISOString()});if(key)n.key=key;return n});
 const emailed=again?true:await mail(env,state,o,'new',deps);
 return{ok:true,number:o.number,totalCents:o.totalCents,shippingCents:o.shippingCents,method:o.method,payment:o.payment,pay:G.payLines(state,o),email:o.customer.email,emailed}}
/* Equipa: b = { id, action, … } */
async function action(s,a,b,env,now=new Date(),deps={}){if(!a?.id||a.active===false)fail('Sessão inválida.',401);if(a.readOnly||a.simulatedBy)fail('Simulação apenas de leitura.',403);if(!G.isStaff(a))fail('Só o CEO, a Administração e as administrativas tratam das encomendas.',403);
 const base={clinics:await v(s,'clinics')||[],siteContent:await v(s,'siteContent')||{}},kind=String(b?.action||''),{o,state}=await change(s,base,st=>G.act(st,a,b?.id,kind,b||{},now.toISOString()));
 await audit(s,String(a.id),'SHOP_'+kind.toUpperCase(),o,{number:o.number});
 const emailed=['ready','ship','cancel'].includes(kind)?await mail(env,state,o,kind,deps):null;return{ok:true,order:o,emailed}}
module.exports={order,action};
