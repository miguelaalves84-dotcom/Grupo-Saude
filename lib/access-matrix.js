'use strict';
/* Permissões que o servidor aplica = as que se escolhem no programa (Funções e permissões, e as exceções de cada pessoa).
   Antes o servidor lia outra tabela («role_action_permissions»), que o programa nunca grava: o ecrã mudava, o servidor não.
   A tabela antiga continua a contar só para o que o programa não disser. */
const P=require('../access-policy-core-v4');
const json=v=>{try{return typeof v==='string'?JSON.parse(v):v}catch{return null}},obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},yes=v=>v===true||v===1;
const SQL="select key,value from app_settings where key in ('role_action_permissions','appstate:roleActionPermissions','appstate:userActionPermissions')";
const ADMIN=['CEO','ADMINISTRAÇÃO'],DESK=[...ADMIN,'ADMINISTRATIVA','CALL CENTER'];
/* Limites fixos do programa, seja qual for a tabela */
function limit(role,p){const off=k=>{if(p[k])p[k]=false};if(!ADMIN.includes(role))off('dashboard');if(!DESK.includes(role))off('agenda');if(role!=='CEO'){off('commercial');off('ceoPanel')}off('partnerPanel');return p}
async function load(s){const rows=await s.query(SQL),get=k=>json(rows.find(r=>r.key===k)?.value),old=obj(get('role_action_permissions')),roles=obj(obj(get('appstate:roleActionPermissions')).v),people=obj(obj(get('appstate:userActionPermissions')).v),table={};
 for(const src of [old,roles])for(const [r,p] of Object.entries(src))table[P.norm(r)]={...table[P.norm(r)],...obj(p)};return{table,people}}
/* Só o que foi escolhido (o resto vem de P.defaults, em authorization-service.has). extra = exceções antigas da ficha. */
function effective(m,id,roleName,...extra){const role=P.norm(roleName),base=P.defaults(role);if(role==='SÓCIO')return{partnerPanel:true};
 const out=Object.fromEntries(Object.entries(Object.assign({},m.table[role],...extra.map(obj),obj(m.people[String(id)]))).map(([k,v])=>[k,yes(v)]));limit(role,out);
 if(out.stockRead===false||out.stockRead===undefined&&!base.includes('stockRead'))for(const [k] of P.actions)if(k.startsWith('stock')&&(out[k]||base.includes(k)))out[k]=false;return out}
/* O CEO nunca fica fechado do lado de fora: as chaves das configurações e da segurança não se tiram ao CEO. */
const KEEP={settings:true,security:true};
/* Quem pode mudar a tabela: só CEO e Administração; as permissões do CEO, só o CEO. */
function guardRoles(a,old,next){const me=P.norm(a?.role);if(!ADMIN.includes(me))throw Object.assign(Error('Só o CEO e a Administração mudam permissões.'),{guard:true});const out={...obj(next)};if(me==='CEO'){for(const k of Object.keys(out))if(P.norm(k)==='CEO')out[k]={...obj(out[k]),...KEEP};return out}for(const k of Object.keys(out))if(P.norm(k)==='CEO')delete out[k];for(const [k,v] of Object.entries(obj(old)))if(P.norm(k)==='CEO')out[k]=v;return out}
function guardPeople(a,old,next,roleOf){const me=P.norm(a?.role);if(!ADMIN.includes(me))throw Object.assign(Error('Só o CEO e a Administração mudam permissões.'),{guard:true});old=obj(old);next={...obj(next)};if(me==='CEO'){for(const id of Object.keys(next))if(P.norm(roleOf(id))==='CEO'){const p={...obj(next[id])};for(const k of Object.keys(KEEP))delete p[k];next[id]=p}return next}
 for(const id of new Set([...Object.keys(old),...Object.keys(next)]))if(P.norm(roleOf(id))==='CEO'&&require('../state-stamp-core-v4').text(old[id])!==require('../state-stamp-core-v4').text(next[id]))throw Object.assign(Error('Apenas o CEO pode alterar as permissões do CEO.'),{guard:true});return next}
module.exports={SQL,load,effective,guardRoles,guardPeople};
