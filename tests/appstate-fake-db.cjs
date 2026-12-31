'use strict';
/* Base de dados em memória que entende só as instruções usadas pelo serviço de estado partilhado (testes). */
/* Como o jsonb da base verdadeira: os campos voltam por outra ordem (mais curtos primeiro). */
const jsonb=v=>Array.isArray(v)?v.map(jsonb):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort((a,b)=>a.length-b.length||(a<b?-1:1)).map(k=>[k,jsonb(v[k])])):v,parsed=x=>jsonb(JSON.parse(x));
module.exports=function fakeDb({clinics=[],people=[],employees=[]}={}){const settings=new Map(),audit=[],reads=[];
 const q=async(t,p=[])=>{t=t.replace(/\s+/g,' ').trim();
  if(t.startsWith("select key,value from app_settings where key like 'appstate:%'")||t.startsWith("select key,case when key like 'appstate:days/%'")){const bySeq=t.includes("(value->>'seq')");reads.push(bySeq?Number(p[1]):'tudo');return[...settings].filter(([k,v])=>k.startsWith('appstate:')&&k!=='appstate:__seq'&&k!==p[0]&&(!bySeq||v&&typeof v==='object'&&Number(v.seq||0)>Number(p[1]))).map(([key,value])=>({key,value}))}
  if(t.startsWith("select 1 from app_settings where key like 'appstate:%' and key<>$1 limit 1"))return[...settings.keys()].some(k=>k.startsWith('appstate:')&&k!==p[0])?[{x:1}]:[];
  if(t.startsWith('insert into app_settings(key,value,updated_at) values($1,\'{"n":1}\'')){const cur=settings.get(p[0]);const n=cur?Number(cur.n)+1:1;settings.set(p[0],{n});return[{value:{n}}]}
  if(t.startsWith('select value from app_settings where key=$1')){const v=settings.get(p[0]);return v?[{value:v}]:[]}
  if(t.startsWith('insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now()) on conflict(key) do nothing')){if(settings.has(p[0]))return[];settings.set(p[0],parsed(p[1]));return[{key:p[0]}]}
  /* lib/appstate-sql.js: número de ordem e dados na mesma instrução */
  if(t.startsWith('with n as (insert into app_settings')){const n=Number(settings.get('appstate:__seq')?.n||0)+1,up=t.includes('update app_settings t set'),cur=settings.get(p[0]);settings.set('appstate:__seq',{n});if(up?!cur||Number(cur.rev)!==Number(p[2]):!!cur)return[];settings.set(p[0],{...parsed(p[1]),seq:n});return[{n}]}
  if(t.startsWith('update app_settings set value=$2::jsonb')){const cur=settings.get(p[0]);if(!cur||Number(cur.rev)!==Number(p[2]))return[];settings.set(p[0],parsed(p[1]));return[{key:p[0]}]}
  if(t.startsWith('update app_settings set value=value||')){const cur=settings.get(p[0]);if(cur)settings.set(p[0],{...cur,deleted:true});return[]}
  if(t.startsWith("select key,value from app_settings where key like 'hrdoc:%'"))return[...settings].filter(([k,v])=>k.startsWith('hrdoc:')&&String(v?.employeeId)===String(p[0])).map(([key,value])=>({key,value}));
  if(t.startsWith("select key,value->>'at' as at from app_settings where key like 'onlinefile:%'"))return[...settings].filter(([k])=>k.startsWith('onlinefile:')).map(([key,v])=>({key,at:v.at}));
  if(t.startsWith("select key from app_settings where key like 'appstate:employees/%' and value#>>'{v,hr,birthdayVisible}'='false'"))return[...settings].filter(([k,v])=>k.startsWith('appstate:employees/')&&v?.v?.hr?.birthdayVisible===false).map(([key])=>({key}));
  if(t.startsWith('delete from app_settings where key=$1')){settings.delete(p[0]);return[]}
  if(t.startsWith('select 1 from app_settings where key=$1'))return settings.has(p[0])?[{x:1}]:[];
  if(t.startsWith('insert into app_settings(key,value,updated_at) values($1,$2::jsonb,now())')&&!t.includes('on conflict')){settings.set(p[0],parsed(p[1]));return[]}
  if(t.startsWith('select id,name,active from clinics'))return clinics;
  if(t.startsWith('select user_id,data from employees'))return employees;
  if(t.startsWith('insert into audit_log')){audit.push(p);return[]}
  throw Error('SQL não esperado: '+t.slice(0,90))};
 return{s:{query:q,people:async()=>people},settings,audit,reads}};
