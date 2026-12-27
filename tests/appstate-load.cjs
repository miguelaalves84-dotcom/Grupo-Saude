'use strict';
/* Abertura das 4 clínicas ao mesmo tempo, numa base PostgreSQL verdadeira e temporária (dados SYN): nada do que se grava se perde
   e tudo chega a quem já tem o programa aberto e só pede as novidades. */
const assert=require('node:assert/strict'),pg=require('./pg-temp.cjs').start(),St=require('../lib/app-state-service'),{Pool}=require('pg');
if(!pg){if(process.env.CI)throw Error('O CI tem de ter PostgreSQL para este teste.');console.log('SALTADO appstate-load: não há PostgreSQL neste computador');process.exit(0)}
const CL=['abranfir','algarfisio','loures','medisobral'],ROUNDS=8,wait=ms=>new Promise(r=>setTimeout(r,ms)),dayOf=c=>'2027-01-04_'+c;
(async()=>{let pool;try{const a=await pg.create('carga');await a.query('create table app_settings(key text primary key,value jsonb,updated_at timestamptz default now());create table audit_log(id bigserial primary key,actor_id text,module text,action text,entity_type text,entity_id text,detail jsonb);create table clinics(id text primary key,name text,active boolean);create table employees(user_id text,data jsonb,updated_at timestamptz)');await a.end();
 pool=new Pool({connectionString:pg.url('carga'),max:30});const s={query:async(q,p)=>{await wait(2+Math.random()*6);return(await pool.query(q,p)).rows},people:async()=>[]};
 const who=(id,role)=>({id,name:'SYN',role,clinics:CL,active:true,permissions:{}}),people=[];for(const c of CL)for(let i=0;i<6;i++)people.push({c,a:who(`syn-${c}-${i}`,i<4?'ADMINISTRATIVA':'CALL CENTER')});const adm=who('syn-adm','ADMINISTRACAO');
 for(const c of CL)assert.equal((await St.write(s,adm,{changes:[{key:'days',sub:dayOf(c),rev:0,value:{marks:{},history:[]}}]})).done.length,1);
 let over=false,again=0;const readers=[0,1,2,3].map(()=>({seq:0,days:{},requests:[]})),pull=async r=>{const d=await St.read(s,adm,r.seq);Object.assign(r.days,d.state.days||{});if(d.state.requests)r.requests=d.state.requests;r.seq=Math.max(r.seq,d.seq||0)},reading=Promise.all(readers.map(async r=>{while(!over){await pull(r);await wait(Math.random()*20)}await pull(r)}));
 /* como o programa: o que o servidor diz que ficou por gravar volta a ser enviado */
 const send=async(a,change)=>{for(let n=0;n<20;n++){const r=await St.write(s,a,{changes:[change]});assert.deepEqual(r.denied,[]);if(r.done.length||r.conflicts.length)return r;assert.deepEqual(r.busy,[change.key],'uma gravação que não ficou feita é sempre comunicada');again++;await wait(50+Math.random()*100)}throw Error('não gravou')};
 await Promise.all(people.map(async({c,a},p)=>{for(let i=0;i<ROUNDS;i++){const id=`r-${p}-${i}`;await send(a,{key:'requests',list:{upsert:[{id,clinic:c,stage:'Novo'}],remove:[]}});
  await St.write(s,adm,{changes:[{key:'days',sub:`2027-02-${String(i+1).padStart(2,'0')}_p${p}`,rev:0,value:{marks:{},history:[]}}]});
  if(i%3===0)await send(a,{key:'requests',list:{upsert:[{id,clinic:c,stage:'Marcado'}],remove:[]}});
  let cur=await St._service.get(s,'days/'+dayOf(c)),v=cur.v,rev=cur.rev;if(a.role!=='ADMINISTRATIVA')continue;for(let n=0;;n++){assert.ok(n<200);const r=await send(a,{key:'days',sub:dayOf(c),rev,value:{...v,marks:{...v.marks,[id]:1}}});if(r.done.length)break;({value:v,rev}=r.conflicts[0]);await wait(Math.random()*20)}}}));
 over=true;await reading;const req=(await St._service.get(s,'requests')).v;assert.equal(req.length,people.length*ROUNDS);assert.equal(new Set(req.map(x=>x.id)).size,req.length);for(let p=0;p<people.length;p++)for(let i=0;i<ROUNDS;i++)assert.equal(req.find(x=>x.id===`r-${p}-${i}`).stage,i%3===0?'Marcado':'Novo');
 console.log(`PASS appstate-load: ${people.length} pessoas ao mesmo tempo, ${req.length} pedidos guardados, nenhum perdido nem repetido`);
 for(const c of CL)assert.equal(Object.keys((await St._service.get(s,'days/'+dayOf(c))).v.marks).length,4*ROUNDS);console.log('PASS appstate-load: o dia de cada clínica fica com as marcas de todos');
 for(const r of readers){assert.equal(Object.keys(r.days).length,CL.length+people.length*ROUNDS,'dias que nunca chegaram a quem estava a ler');assert.deepEqual(r.requests,req)}console.log('PASS appstate-load: quem tinha o programa aberto recebeu todas as alterações');
 /* apagar: o número de ordem e a marca de apagado aparecem juntos */
 const id=dayOf('loures'),rev=(await St._service.get(s,'days/'+id)).rev,before=(await St.read(s,adm,0)).seq;assert.equal((await St.write(s,adm,{changes:[{key:'days',sub:id,rev,deleted:true}]})).done.length,1);const d=await St.read(s,adm,before);assert.deepEqual(d.state.__deleted,['days/'+id]);console.log('PASS appstate-load: apagar chega aos outros como apagado');
 /* nunca consegue gravar: avisa em vez de se calar */
 const stuck={...s,query:async(q,p)=>/^with n as/.test(q)?[]:(await pool.query(q,p)).rows},r=await St.write(stuck,adm,{changes:[{key:'requests',list:{upsert:[{id:'x'}],remove:[]}}]});assert.deepEqual([r.done,r.busy],[[],['requests']]);console.log('PASS appstate-load: o que não ficou gravado é comunicado ao programa');
}finally{await pool?.end().catch(()=>{});pg.stop()}})().catch(e=>{console.error(e);process.exitCode=1});
