'use strict';
/* Acesso automático ao programa (entrada com Google).
   Quando o CEO ou a Administração gravam a ficha de um colaborador, a conta de acesso acompanha a ficha:
   - colaborador ativo, com email válido e função com acesso → conta criada/atualizada (mesma função e clínicas);
   - colaborador desativado, apagado ou sem função com acesso → acesso cortado (a conta fica, inativa);
   - só o CEO dá ou mexe em acessos de CEO; ninguém corta o próprio acesso por aqui;
   - um email já usado por outra conta não é reaproveitado (fica para o CEO resolver).
   A ficha e a conta usam o mesmo código (uuid), para o servidor reconhecer a pessoa em todo o lado.
   Fichas antigas (código «u_…») passam a uuid com migrateLegacy (uma vez, com autorização). */
const A=require('./authorization-service');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().trim();
const ROLES={'CEO':'CEO','ADMINISTRACAO':'Administração','ADMINISTRATIVA':'Administrativa','MEDICO/A':'Médico/a','MEDICO':'Médico/a','TECNICO/A':'Técnico/a','TECNICO':'Técnico/a','CALL CENTER':'Call Center','BASICO':'Básico','SOCIO':'Sócio','SOCIA':'Sócio','SOCIO/A':'Sócio'};
const sqlRole=r=>ROLES[norm(r)]||null;
const TEST_ID=/^(gstest_|__gs_test_|test_|__view_)/;
function emailOf(e){const v=String(e?.email||e?.hr?.email||'').trim().toLowerCase();if(!/^[^\s@<>"',;]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(v)||v.length>200)return'';if(/\.(invalid|local|test|example)$/.test(v)||/@example\./.test(v))return'';
 /* Gmail exige 6 a 30 caracteres antes do «@»: «ab@gmail.com» é um email provisório, não serve para entrar. */
 const [local,dom]=v.split('@');if(['gmail.com','googlemail.com'].includes(dom)&&local.split('+')[0].replace(/\./g,'').length<6)return'';return v}
const inactive=e=>!e||e.active===false||['INATIVO','ARQUIVADO','DESATIVADO'].includes(norm(e.status||e.hr?.status));
const manager=a=>['CEO','ADMINISTRACAO'].includes(norm(a?.role))&&A.has(a,'hrManage');
async function audit(s,a,id,action,detail){await s.query("insert into audit_log(actor_id,module,action,entity_type,entity_id,detail) values($1,'Acessos',$2,'user',$3,$4::jsonb)",[String(a.id),action,String(id),JSON.stringify(detail||{})]).catch(()=>{})}
async function clinicsFor(s,id,list){const want=[...new Set((list||[]).map(String))];const ok=want.length?(await s.query('select id from clinics where id = any($1::text[])',[want])).map(r=>String(r.id)):[];
 await s.query('delete from user_clinics where user_id=$1 and not (clinic_id = any($2::text[]))',[id,ok]);for(const c of ok)await s.query('insert into user_clinics(user_id,clinic_id) values($1,$2) on conflict do nothing',[id,c]);return ok}
/* Devolve {status, reason?}: created | updated | disabled | unchanged | skip | denied | conflict. Nunca lança por regras de negócio. */
async function provision(s,a,id,e,{deleted=false}={}){
 id=String(id||'');if(!UUID.test(id)||TEST_ID.test(id))return{status:'skip',reason:'código antigo ou de teste'};
 if(!manager(a))return{status:'skip',reason:'sem permissão para gerir acessos'};
 const me=norm(a.role)==='CEO',cur=(await s.query('select id,lower(email) email,role,active,auth_subject from users where id=$1',[id]))[0];
 const role=sqlRole(e?.role||e?.kind),email=emailOf(e),off=deleted||inactive(e)||!role;
 if(off){if(!cur||!cur.active)return{status:'unchanged'};if(String(a.id)===id)return{status:'denied',reason:'não pode cortar o seu próprio acesso'};if(cur.role==='CEO'&&!me)return{status:'denied',reason:'só o CEO mexe em acessos de CEO'};
  await s.query('update users set active=false,updated_at=now() where id=$1',[id]);await s.query("update employees set status='Inativo',updated_at=now() where user_id=$1",[id]);await audit(s,a,id,'ACESSO_CORTADO',{motivo:deleted?'ficha apagada':!role?'função sem acesso':'colaborador inativo'});return{status:'disabled'}}
 if((role==='CEO'||cur?.role==='CEO')&&!me)return{status:'denied',reason:'só o CEO dá acesso de CEO'};
 const name=String(e?.name||e?.fullName||'').trim().slice(0,200)||email;
 if(!cur){if(!email)return{status:'skip',reason:'sem email válido'};
  if((await s.query('select 1 from users where lower(email)=$1',[email])).length)return{status:'conflict',reason:'email já usado por outra conta'};
  await s.query('insert into users(id,email,name,role,active) values($1,$2,$3,$4,true)',[id,email,name,role]);
  await s.query("insert into employees(user_id,name,status,role,data) values($1,$2,'Ativo',$3,'{}'::jsonb)",[id,name,role]);
  const clinics=await clinicsFor(s,id,[...(e.clinics||[]),...(e.clinicIds||[])]);await audit(s,a,id,'ACESSO_CRIADO',{role,clinics:clinics.length});return{status:'created'}}
 /* conta existente: o email só muda se a ficha tiver um email válido diferente (a ligação ao Google antigo é desfeita) */
 let newEmail=cur.email;if(email&&email!==cur.email){if((await s.query('select 1 from users where lower(email)=$1 and id<>$2',[email,id])).length)return{status:'conflict',reason:'email já usado por outra conta'};newEmail=email}
 const changed=newEmail!==cur.email||cur.role!==role||!cur.active;
 await s.query('update users set name=$2,role=$3,active=true,email=$4,auth_subject=case when lower(email)=$4 then auth_subject else null end,updated_at=now() where id=$1',[id,name,role,newEmail]);
 if(!(await s.query('select 1 from employees where user_id=$1',[id])).length)await s.query("insert into employees(user_id,name,status,role,data) values($1,$2,'Ativo',$3,'{}'::jsonb)",[id,name,role]);else await s.query("update employees set name=$2,role=$3,status='Ativo',archived_at=null,updated_at=now() where user_id=$1",[id,name,role]);
 const cl=[...(e.clinics||[]),...(e.clinicIds||[])];if(cl.length)await clinicsFor(s,id,cl);
 if(changed)await audit(s,a,id,'ACESSO_ATUALIZADO',{role,emailMudou:newEmail!==cur.email,reativado:!cur.active});return{status:changed?'updated':'unchanged'}}
/* Fichas antigas («u_…»): passam a ter código uuid em todo o estado partilhado e recebem conta de acesso.
   store: {rows():[{key,value}], replace(key,value), remove(key)} — o chamador decide onde grava (ensaio = nada). */
function legacyCandidates(employees){return Object.entries(employees||{}).filter(([id,e])=>!UUID.test(id)&&!TEST_ID.test(id)&&e&&typeof e==='object'&&!e.deleted&&!inactive(e)&&sqlRole(e.role||e.kind)&&emailOf(e)).map(([id,e])=>({id,name:e.name,role:sqlRole(e.role||e.kind),email:emailOf(e)}))}
function rewriteIds(value,map){let t=JSON.stringify(value);for(const [o,n] of map)t=t.split(JSON.stringify(o)).join(JSON.stringify(n));return JSON.parse(t)}
module.exports={provision,legacyCandidates,rewriteIds,emailOf,sqlRole,UUID,TEST_ID,inactive};
