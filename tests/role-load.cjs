'use strict';
/* Arranque leve: quem não é gestão não descarrega os módulos de gestão, e ninguém fora deles depende deles sem proteção. */
const assert=require('assert'),fs=require('fs'),vm=require('vm'),M=require('../scripts/management-modules.cjs');
const html=fs.readFileSync('index.html','utf8'),files=[...html.matchAll(/<script src="([^"?#:]+\.js)/g)].map(m=>m[1]),src=Object.fromEntries([...new Set(files)].map(f=>[f,fs.readFileSync(f,'utf8')]));
for(const f of M)assert(src[f],'não está na página: '+f);
const code=t=>t.replace(/\/\*[\s\S]*?\*\//g,' '),bad=[];
/* protegido: «X?.», «window.X&&», «window.X)» ou «window.X?.y?X.y…» imediatamente antes */
for(const f of M)for(const [,g] of src[f].matchAll(/(?:window|root)\.([A-Z][A-Za-z0-9_]+)\s*=(?!=)/g))for(const [o,raw] of Object.entries(src)){if(M.has(o))continue;const t=code(raw);for(const m of t.matchAll(new RegExp('\\b'+g+'\\b','g'))){const after=t.slice(m.index+g.length,m.index+g.length+3),before=t.slice(Math.max(0,m.index-140),m.index),own=/(?:window|globalThis)\.$/.test(before);
 if(after.startsWith('?.')||own&&/^\s*(\)|&&|\?)/.test(after)||new RegExp('(?:window|globalThis)\\.'+g+'(\\?|\\s*&&)').test(before)||/^['"`]/.test(after)&&/['"`]$/.test(before))continue;bad.push(o+' usa '+g+': '+t.slice(m.index-40,m.index+50))}}
assert.deepEqual(bad,[]);console.log('PASS role-load: nenhum módulo comum depende dos de gestão');
const P=require('../access-policy-core-v4');
function env(state,{launch='1',tries={}}={}){const w=[],store=new Map(Object.entries(tries)),out={reloads:0,written:w};const document={documentElement:{dataset:{launch}},write:t=>w.push(t),addEventListener(){},querySelector:()=>null};
 const ctx={document,localStorage:{v:JSON.stringify(state),getItem(){return this.v}},sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},location:{reload(){out.reloads++}},GSAccessPolicy:P};ctx.window=ctx;vm.runInNewContext(fs.readFileSync('role-load-v4.js','utf8'),ctx);out.R=ctx.GSRoleLoad;out.ctx=ctx;return out}
const st=(role,x={})=>({authMode:'real',authenticatedSubject:'a',currentUser:'a',users:[{id:'a',role}],...x});
for(const r of ['CEO','Administração','Sócio'])assert.equal(env(st(r)).R.loaded,true,r);
for(const r of ['Administrativa','Call Center','Médico/a','Técnico/a','Básico'])assert.equal(env(st(r)).R.loaded,false,r);
console.log('PASS role-load: CEO, Administração e Sócio carregam tudo; as outras funções só o que usam');
assert.equal(env(st('Administrativa',{userActionPermissions:{a:{contracts:true}}})).R.loaded,true);assert.equal(env(st('Técnico/a',{roleActionPermissions:{'TECNICO/A':{marketing:true}}})).R.loaded,true);assert.equal(env(st('Técnico/a',{userActionPermissions:{a:{agenda:false,waiting:true}}})).R.loaded,false);
assert.equal(env({}, {launch:''}).R.loaded,true,'demonstração');assert.equal(env({}).R.loaded,false,'primeira entrada');
console.log('PASS role-load: permissões extra, demonstração e primeira entrada');
{const e=env({});assert.equal(e.R.reloadIfMissing(),false);e.ctx.localStorage.v=JSON.stringify(st('CEO'));assert.equal(e.R.reloadIfMissing(),true);assert.equal(e.R.reloadIfMissing(),false);assert.equal(e.reloads,1);const t=env({});t.ctx.localStorage.v=JSON.stringify(st('Técnico/a'));assert.equal(t.R.reloadIfMissing(),false);
 e.R.script('x.js','a.js');assert.equal(e.written.length,0);const c=env(st('CEO'));c.R.script('x.js','a.js b.js');assert.equal(c.written[0],'<script src="x.js" data-files="a.js b.js"></script>')}
console.log('PASS role-load: quem precisa recarrega uma só vez, nunca em ciclo');console.log(JSON.stringify({passed:4}));
