'use strict';
/* Lançamento — importa para a base de PRODUÇÃO (gs_v4_producao) os dados reais limpos:
   1. Clínicas, contas de acesso já existentes (só as reais que ficam; o login Google volta a ligar-se na 1.ª entrada),
      fichas de RH dessas contas e as clínicas de cada uma — lidas da base de testes.
   2. Blocos do programa (estado partilhado) a partir do ficheiro limpo (scripts/launch-clean.cjs com retirar.json).
   3. Fichas antigas («u_…») convertidas para código novo e contas de acesso criadas para quem tem email e função
      (scripts/access-migrate.cjs), em nome do CEO.
   source/target: funções query(sql,params)→linhas. Por omissão é ensaio (dry): lê tudo e diz o que faria, sem gravar. */
const APP=require('../lib/app-state-service'),Migrate=require('./access-migrate.cjs');
async function run({source,target,state,keepIds,actor,dry=true}){
 if((await target('select current_database() d'))[0].d!=='gs_v4_producao')throw Error('TARGET_MUST_BE_gs_v4_producao');
 if((await target("select environment from gs_security_environment where id='isolation'"))[0]?.environment!=='production')throw Error('TARGET_NOT_PRODUCTION');
 if((await target('select count(*)::int n from users'))[0].n>0||(await target("select count(*)::int n from app_settings where key like 'appstate:%'"))[0].n>0)throw Error('TARGET_NOT_EMPTY');
 const keep=new Set(keepIds.map(String));
 const clinics=await source('select * from clinics order by id');
 const users=(await source('select * from users order by name')).filter(u=>keep.has(String(u.id))&&u.active);
 const ids=users.map(u=>String(u.id));
 const employees=(await source('select * from employees')).filter(e=>ids.includes(String(e.user_id)));
 const links=(await source('select * from user_clinics')).filter(l=>ids.includes(String(l.user_id))&&clinics.some(c=>String(c.id)===String(l.clinic_id)));
 const blocks=[];for(const [k,v] of Object.entries(state)){if(APP.LOCAL.has(k)||v===undefined)continue;if(APP.SPLIT.has(k)&&v&&typeof v==='object'&&!Array.isArray(v)){for(const [sub,x] of Object.entries(v))blocks.push([k+'/'+sub,x])}else blocks.push([k,v])}
 const plan={clinics:clinics.length,users:users.map(u=>u.name),employees:employees.length,userClinics:links.length,blocks:blocks.length};
 if(dry)return{dry:true,...plan,migration:'(depois da importação)'};
 const insert=async(table,row,over={})=>{const r={...row,...over},ks=Object.keys(r);await target(`insert into ${table}(${ks.map(k=>'"'+k+'"').join(',')}) values(${ks.map((_,i)=>'$'+(i+1)).join(',')})`,ks.map(k=>r[k]!==null&&typeof r[k]==='object'&&!(r[k] instanceof Date)?JSON.stringify(r[k]):r[k]))};
 for(const c of clinics)await insert('clinics',c);
 for(const u of users)await insert('users',u,{auth_subject:null});
 for(const e of employees)await insert('employees',e);
 for(const l of links)await insert('user_clinics',l);
 const s={query:async(q,p)=>target(q,p)};
 for(const [k,v] of blocks)if(await APP._service.put(s,k,v,0)===null)throw Error('BLOCO_JA_EXISTE '+k);
 const migration=await Migrate.migrate((q,p)=>target(q,p),actor,{dry:false});
 return{dry:false,...plan,migration:{rows:migration.rows,accounts:migration.accounts.map(a=>({name:a.name,status:a.status,reason:a.reason}))}}}
module.exports={run};
