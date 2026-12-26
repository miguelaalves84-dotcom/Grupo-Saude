'use strict';
const assert=require('node:assert'),B=require('../lib/db-backup-service'),{randomBytes}=require('node:crypto');
const env={GS_BACKUP_ENCRYPTION_KEY:randomBytes(32).toString('base64'),GS_BACKUP_MAIL_ENABLED:'true',GS_BACKUP_MAIL_USER:'gruposaude.backup@gmail.com',GS_BACKUP_MAIL_APP_PASSWORD:'abcd efgh ijkl mnop'};
function fakeDb(tables){const settings=new Map();return{settings,query:async(q,p)=>{if(/information_schema\.tables/.test(q))return Object.keys(tables).map(t=>({table_name:t}));if(/information_schema\.columns/.test(q))return Object.keys(tables[p[0]][0]||{x:1}).map(c=>({column_name:c}));if(/^select value from app_settings/.test(q))return settings.has('dbbackup:last')?[{value:settings.get('dbbackup:last')}]:[];if(/^insert into app_settings/.test(q)){settings.set('dbbackup:last',JSON.parse(p[0]));return[]}const m=/from "([^"]+)"/.exec(q);return m&&tables[m[1]]?tables[m[1]].map(r=>({r})):[]}}}
const res=[];const ck=(n,v)=>{res.push(n);assert.ok(v,n)};
(async()=>{
 const big='x'.repeat(100);const db=fakeDb({users:[{id:1,name:'Ana'},{id:2,name:'Rui'}],app_settings:[{key:'a',value:{n:'ç'}}],empty:[]});
 const sent=[];const deps={smtp:async(c,m)=>{sent.push(m);return{id:'1'}},prune:async()=>3,now:()=>new Date('2026-12-04T03:00:00Z')};
 let r=await B.run(db,env,deps);ck('corre e envia',r.status==='OK'&&sent.length===1&&r.tabelas===3&&r.registos===3&&r.antigas_apagadas===3);
 ck('assunto com dia de Lisboa',/^\[Backup diário\] 2026-12-04/.test(sent[0].subject));
 ck('anexo cifrado (não legível)',!sent[0].attachments[0].content.toString('latin1').includes('Ana'));
 const back=B.unpack(env,[sent[0].attachments[0].content]);ck('repõe os dados iguais',back.tables.users.rows[1].name==='Rui'&&back.tables.app_settings.rows[0].value.n==='ç'&&back.tables.users.columns.join()==='id,name');
 ck('leva a estrutura e di-lo no email',back.structure?.version===1&&r.estrutura==='incluída'&&/Estrutura da base: incluída/.test(sent[0].text));
 {const bad=fakeDb({t:[{a:1}]}),q0=bad.query;bad.query=(q,p)=>/pg_extension/.test(q)?Promise.reject(Error('sem acesso')):q0(q,p);const m=[],x=await B.run(bad,env,{...deps,smtp:async(c,y)=>{m.push(y)}});ck('estrutura falhada não impede os dados e avisa',x.status==='OK'&&/^Erro/.test(x.estrutura)&&/NÃO incluída/.test(m[0].text)&&B.unpack(env,[m[0].attachments[0].content]).tables.t.rows.length===1)}
 r=await B.run(db,env,deps);ck('só uma vez por dia',r.status==='Já feito hoje'&&sent.length===1);
 ck('chave errada não abre',(()=>{try{B.unpack({GS_BACKUP_ENCRYPTION_KEY:randomBytes(32).toString('base64')},[sent[0].attachments[0].content]);return false}catch{return true}})());
 r=await B.run(fakeDb({t:[{a:1}]}),{...env,GS_BACKUP_ENCRYPTION_KEY:''},deps);ck('sem chave: não configurado',r.status==='Não configurado');
 // partes: ficheiro grande (dados aleatórios não comprimem)
 const rows=[];for(let i=0;i<40;i++)rows.push({id:i,blob:randomBytes(600000).toString('base64')});const sent2=[];
 r=await B.run(fakeDb({docs:rows}),env,{...deps,smtp:async(c,m)=>{sent2.push(m);return{}}});ck('divide em partes ≤18 MB',r.partes>1&&sent2.length===r.partes&&sent2.every(m=>m.attachments[0].content.length<=18*1024*1024)&&/parte 1\//.test(sent2[0].subject));
 const back2=B.unpack(env,sent2.map(m=>m.attachments[0].content));ck('repõe a partir das partes',back2.tables.docs.rows.length===40&&back2.tables.docs.rows[39].blob===rows[39].blob);
 const fail=await B.run(fakeDb({t:[{a:1}]}),env,{...deps,smtp:async()=>{throw Error('x')}}).then(()=>false,()=>true);ck('falha no envio dá erro (não marca como feito)',fail);
 console.log(JSON.stringify({passed:res.length,scope:'Cópia de segurança diária da base de dados'}));
})().catch(e=>{console.error(e);process.exit(1)});
