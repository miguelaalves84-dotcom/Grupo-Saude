'use strict';
/* Estrutura da base de dados (tabelas, regras, índices, funções e gatilhos), para a cópia diária poder levantar uma base nova.
   read(db)      → objeto simples com os comandos SQL, lido do catálogo do PostgreSQL. Não lê dados.
   restore(c,d)  → numa base VAZIA, dentro de uma transação: cria a estrutura, põe os dados, liga as regras e confere as contagens.
   Os gatilhos só são criados no fim, para os registos de auditoria entrarem exatamente como estavam. Permissões de utilizadores da base não vão na cópia. */
const NS="(select oid from pg_namespace where nspname=current_schema())",q=n=>'"'+String(n).replace(/"/g,'""')+'"';
const NOEXT=(cls,oid)=>`not exists(select 1 from pg_depend x where x.classid='${cls}'::regclass and x.objid=${oid} and x.deptype='e')`;
async function read(db){const rows=async s=>db.query(s,[]);
 const ext=await rows("select extname as n from pg_extension where extname<>'plpgsql' order by 1");
 const fn=await rows(`select p.oid::regprocedure::text as n,pg_get_functiondef(p.oid) as sql from pg_proc p where p.pronamespace=${NS} and p.prokind in('f','p') and ${NOEXT('pg_proc','p.oid')} order by 1`);
 const seq=await rows(`select s.sequencename as n,s.data_type::text as t,s.start_value::text as start,s.increment_by::text as inc,s.min_value::text as min,s.max_value::text as max,s.last_value::text as last,(select d.refobjid::regclass::text from pg_depend d where d.classid='pg_class'::regclass and d.objid=c.oid and d.deptype='a' limit 1) as tab,(select a.attname from pg_depend d join pg_attribute a on a.attrelid=d.refobjid and a.attnum=d.refobjsubid where d.classid='pg_class'::regclass and d.objid=c.oid and d.deptype='a' limit 1) as col from pg_sequences s join pg_class c on c.relname=s.sequencename and c.relnamespace=${NS} where s.schemaname=current_schema() order by 1`);
 const cols=await rows(`select c.relname as t,a.attname as n,format_type(a.atttypid,a.atttypmod) as type,a.attnotnull as nn,a.attidentity::text as ident,a.attgenerated::text as gen,pg_get_expr(d.adbin,d.adrelid) as def from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum where c.relnamespace=${NS} and c.relkind='r' order by c.relname,a.attnum`);
 const cons=await rows(`select c.conrelid::regclass::text as t,c.conname as n,c.contype::text as k,pg_get_constraintdef(c.oid) as def from pg_constraint c where c.connamespace=${NS} and c.contype in('p','u','c','f','x') and c.conrelid<>0 order by 1,2`);
 const idx=await rows(`select i.indexrelid::regclass::text as n,pg_get_indexdef(i.indexrelid) as sql from pg_index i join pg_class c on c.oid=i.indrelid where c.relnamespace=${NS} and not exists(select 1 from pg_constraint k where k.conindid=i.indexrelid and k.contype in('p','u','x')) order by 1`);
 const trg=await rows(`select t.tgname as n,t.tgrelid::regclass::text as t,pg_get_triggerdef(t.oid) as sql from pg_trigger t join pg_class c on c.oid=t.tgrelid where c.relnamespace=${NS} and not t.tgisinternal order by 2,1`);
 const odd=cols.filter(c=>c.ident||c.gen);if(odd.length)throw Error('Colunas automáticas ainda não suportadas na cópia: '+odd.map(c=>c.t+'.'+c.n).join(', '));
 const other=await rows(`select relname as n from pg_class c where relnamespace=${NS} and relkind in('v','m','p','f') and ${NOEXT('pg_class','c.oid')}`);if(other.length)throw Error('Vistas ou tabelas especiais ainda não suportadas na cópia: '+other.map(x=>x.n).join(', '));
 const tables={};for(const c of cols)(tables[c.t]||=[]).push({n:c.n,type:c.type,nn:c.nn===true,def:c.def||''});
 return{version:1,extensions:ext.map(x=>x.n),functions:fn.map(x=>({n:x.n,sql:x.sql})),sequences:seq.map(x=>({...x})),tables,constraints:cons.map(x=>({...x})),indexes:idx.map(x=>({...x})),triggers:trg.map(x=>({...x}))}}
/* c: ligação «pg» (uma só, por causa da transação); data: o que sai de unpack(). */
async function restore(c,data){const S=data.structure;if(!S?.tables)throw Error('Esta cópia é antiga e não traz a estrutura da base. Use uma cópia mais recente.');
 const run=(s,p)=>c.query(s,p),missing=Object.keys(data.tables).filter(t=>!S.tables[t]);if(missing.length)throw Error('Faltam tabelas na estrutura: '+missing.join(', '));
 const used=(await run("select count(*)::int as n from information_schema.tables where table_schema=current_schema()")).rows[0].n;if(used)throw Error('A base de destino não está vazia ('+used+' tabelas). Nada foi alterado.');
 await run('begin');try{await run("set local check_function_bodies=off");await run("set local timezone='UTC'");
  for(const e of S.extensions)await run('create extension if not exists '+q(e));for(const f of S.functions)await run(f.sql);
  for(const s of S.sequences)await run(`create sequence ${q(s.n)} as ${s.t} increment by ${s.inc} minvalue ${s.min} maxvalue ${s.max} start with ${s.start}`);
  for(const [t,cs] of Object.entries(S.tables))await run(`create table ${q(t)} (${cs.map(x=>`${q(x.n)} ${x.type}${x.def?' default '+x.def:''}${x.nn?' not null':''}`).join(',')})`);
  const counts={};for(const [t,v] of Object.entries(data.tables)){counts[t]=v.rows.length;for(let i=0;i<v.rows.length;i+=200)await run(`insert into ${q(t)} select * from jsonb_populate_recordset(null::${q(t)},$1::jsonb)`,[JSON.stringify(v.rows.slice(i,i+200))])}
  for(const k of ['p','u','x','c','f'])for(const x of S.constraints.filter(y=>y.k===k))await run(`alter table ${x.t} add constraint ${q(x.n)} ${x.def}`);
  for(const x of S.indexes)await run(x.sql);
  for(const s of S.sequences){if(s.tab&&s.col)await run(`alter sequence ${q(s.n)} owned by ${s.tab}.${q(s.col)}`);if(s.last!=null)await run('select setval($1::regclass,$2::bigint,true)',[q(s.n),s.last])}
  for(const x of S.triggers)await run(x.sql);
  for(const [t,n] of Object.entries(counts)){const g=(await run(`select count(*)::int as n from ${q(t)}`)).rows[0].n;if(g!==n)throw Error(`Contagem diferente em ${t}: ${g} em vez de ${n}.`)}
  await run('commit');return{tabelas:Object.keys(S.tables).length,registos:Object.values(counts).reduce((a,b)=>a+b,0),regras:S.constraints.length,indices:S.indexes.length,gatilhos:S.triggers.length}}
 catch(e){await run('rollback').catch(()=>{});throw e}}
module.exports={read,restore};
