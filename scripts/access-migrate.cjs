'use strict';
/* Migração única: fichas de colaborador com código antigo («u_…») passam a ter código uuid em todo o estado
   partilhado e, quando têm email válido e função com acesso, recebem conta de acesso (entrada com Google).
   Uso: migrate(query, actor, {dry:true}) — por omissão é só ensaio (não grava). query(sql,params) → linhas.
   Não toca em contas de teste (gstest_, test_, __gs_test_) nem em fichas já com uuid. */
const {randomUUID}=require('node:crypto'),P=require('../lib/access-provision'),APP=require('../lib/app-state-service');
const PREFIX='appstate:';
async function migrate(query,actor,{dry=true,only=null}={}){const s={query},parse=v=>typeof v==='string'?JSON.parse(v):v;
 const rows=(await query("select key,value from app_settings where key like 'appstate:%' and key<>'appstate:__seq'")).map(r=>({key:r.key.slice(PREFIX.length),...(parse(r.value)||{})})).filter(r=>!r.deleted);
 const emps={};for(const r of rows)if(r.key.startsWith('employees/')&&r.v&&typeof r.v==='object')emps[r.key.slice(10)]=r.v;
 const legacy=Object.keys(emps).filter(id=>!P.UUID.test(id)&&!P.TEST_ID.test(id)&&(!only||only.includes(id))),map=new Map(legacy.map(id=>[id,randomUUID()]));
 const plan={codes:legacy.map(id=>({from:id,to:map.get(id),name:emps[id].name})),rows:[],accounts:[]};
 for(const r of rows){if(r.key==='__seq')continue;const t=JSON.stringify(r.v);if(![...map.keys()].some(o=>t.includes(JSON.stringify(o)))&&!(r.key.startsWith('employees/')&&map.has(r.key.slice(10))))continue;
  const nv=P.rewriteIds(r.v,map),[k,sub]=r.key.split('/');const nk=sub!==undefined&&map.has(sub)?k+'/'+map.get(sub):r.key;plan.rows.push({from:r.key,to:nk,rev:Number(r.rev||0),value:nv})}
 for(const id of legacy){const e=P.rewriteIds(emps[id],map),email=P.emailOf(e),role=P.sqlRole(e.role||e.kind);plan.accounts.push({id:map.get(id),name:e.name,role,email:email?email.replace(/^(.{3}).*@/,'$1…@'):'',willCreate:!!(email&&role&&!P.inactive(e)),e})}
 if(dry)return{dry:true,codes:plan.codes.length,rows:plan.rows.map(x=>x.from+(x.to!==x.from?' → '+x.to:'')),accounts:plan.accounts.map(({e,...x})=>x)};
 const done={rows:0,accounts:[]};
 for(const x of plan.rows){if(x.to!==x.from){const old=await APP._service.get(s,x.from);
   if(await APP._service.put(s,x.to,x.value,0)===null)throw Error('Já existe '+x.to);
   await APP._service.put(s,x.from,null,Number(old?.rev||0));await query("update app_settings set value=value||'{\"deleted\":true}'::jsonb where key=$1",[PREFIX+x.from])}
  else if(await APP._service.put(s,x.to,x.value,x.rev)===null)throw Error('Mudou entretanto: '+x.to+' (repita a migração)');done.rows++}
 for(const a of plan.accounts){const r=a.willCreate?await P.provision(s,actor,a.id,a.e):{status:'skip',reason:'sem email válido ou função com acesso'};done.accounts.push({id:a.id,name:a.name,status:r.status,reason:r.reason||''})}
 done.map=Object.fromEntries(map);
 return{dry:false,...done}}
module.exports={migrate};
