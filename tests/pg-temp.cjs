'use strict';
/* PostgreSQL temporário para testes: só neste computador, por ficheiro (sem rede), apagado no fim. */
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
function bin(){try{const r='/usr/lib/postgresql',v=fs.readdirSync(r).sort((a,b)=>b-a).find(x=>fs.existsSync(path.join(r,x,'bin/initdb')));return v?path.join(r,v,'bin'):''}catch{return''}}
function start(){const B=bin();if(!B)return null;const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gspg-')),root=process.getuid?.()===0,sh=(c,a)=>root?execFileSync('runuser',['-u','postgres','--',c,...a],{stdio:['ignore','ignore','pipe'],cwd:'/'}):execFileSync(c,a,{stdio:['ignore','ignore','pipe'],cwd:'/'});
 if(root)execFileSync('chown',['postgres',dir]);sh(path.join(B,'initdb'),['-D',dir+'/d','-A','trust','-U','postgres','-E','UTF8','--no-sync','--no-locale']);
 sh(path.join(B,'pg_ctl'),['-D',dir+'/d','-l',dir+'/log','-w','-o',`-k ${dir} -p 55441 -h '' -c fsync=off`,'start']);
 const {Client}=require('pg'),url=db=>`postgres://postgres@/${db}?host=${encodeURIComponent(dir)}&port=55441`,open=async db=>{const c=new Client({host:dir,port:55441,user:'postgres',database:db});await c.connect();return c};
 return{url,open,create:async n=>{const c=await open('postgres');await c.query('create database '+n);await c.end();return open(n)},stop:()=>{try{sh(path.join(B,'pg_ctl'),['-D',dir+'/d','-m','immediate','stop'])}finally{fs.rmSync(dir,{recursive:true,force:true})}}}}
module.exports={start};
