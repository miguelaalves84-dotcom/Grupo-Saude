'use strict';
/* Verificação diária automática + /.well-known/security.txt */
const assert=require('node:assert/strict'),D=require('../lib/daily-check'),T=require('../lib/security-txt');let n=0;const t=async(name,fn)=>{await fn();n++;console.log('PASS daily-check: '+name)};
const page='<!doctype html><title>GS</title><link rel="stylesheet" href="a.css"><script src="/b.js"></script><script src="https://cdn.example/x.js"></script><link rel="icon" href="data:image/png;base64,AA">';
const fake=map=>async(url,o={})=>{const v=map[url];if(v===undefined)return{status:404,text:async()=>''};if(v instanceof Error)throw v;return{status:v.status||200,text:async()=>v.body||''}};
const errlog=()=>{const rec=[];return{rec,record:async(e,w)=>{rec.push(w+': '+e.message)},health:async()=>({ok:true,ms:20})}};
(async()=>{
await t('ficheiros pedidos pela página: só os do próprio endereço',()=>{assert.deepEqual(D.assetsOf(page,'https://x.pt'),['https://x.pt/a.css','https://x.pt/b.js'])});
await t('tudo bem: nada é registado',async()=>{const E=errlog();const r=await D.run({GS_PUBLIC_URL:'https://x.pt'},{errlog:E,fetch:fake({'https://x.pt/':{body:page},'https://x.pt/a.css':{},'https://x.pt/b.js':{},'https://x.pt/manifest.webmanifest':{},'https://x.pt/robots.txt':{}})});assert.equal(r.ok,true);assert.equal(E.rec.length,0)});
await t('ficheiro em falta, base parada e site em baixo: cada problema vira um aviso',async()=>{const E=errlog();E.health=async()=>({ok:false});
 const r=await D.run({GS_PUBLIC_URL:'https://x.pt',GS_SITE_PUBLIC_URL:'https://site.pt/'},{errlog:E,fetch:fake({'https://x.pt/':{body:page},'https://x.pt/a.css':{},'https://x.pt/manifest.webmanifest':{},'https://x.pt/robots.txt':{},'https://site.pt/':new Error('rede')})});
 assert.equal(r.ok,false);assert.ok(E.rec.some(x=>x.includes('/b.js respondeu 404')));assert.ok(E.rec.some(x=>x.includes('Base de dados sem resposta')));assert.ok(E.rec.some(x=>x.includes('https://site.pt/')));assert.ok(E.rec.every(x=>x.startsWith('verificação diária')))});
await t('página sem o conteúdo esperado é aviso',async()=>{const E=errlog();await D.run({GS_PUBLIC_URL:'https://x.pt'},{errlog:E,fetch:fake({'https://x.pt/':{body:'erro'},'https://x.pt/manifest.webmanifest':{},'https://x.pt/robots.txt':{}})});assert.ok(E.rec.some(x=>x.includes('conteúdo esperado')))});
await t('security.txt: contacto dos avisos e validade',async()=>{const e=await T.contact({GS_ALERT_EMAILS:'Alertas@Exemplo.pt, outro@x.pt'});assert.equal(e,'alertas@exemplo.pt');const x=T.text(e,new Date('2026-01-01T00:00:00Z'));assert.match(x,/^Contact: mailto:alertas@exemplo\.pt\nExpires: 2026-06-30T00:00:00Z\n/)});
await t('rotas: security.txt público; verificação só com o segredo do agendamento',async()=>{const handler=require('../api/v4-extensions');
 const mk=(q,method='GET',headers={})=>{const r={code:0,h:{},body:null,setHeader(k,v){this.h[k]=v},status(c){this.code=c;return this},json(b){this.body=b;return this},send(b){this.body=b;return this}};return[{query:q,method,headers},r]};
 let [q,r]=mk({resource:'security-txt'});await handler(q,r,{env:{GS_ALERT_EMAILS:'a@b.pt'}});assert.equal(r.code,200);assert.match(r.body,/Contact: mailto:a@b\.pt/);
 [q,r]=mk({resource:'daily-check-run'},'POST',{'x-gs-cron':'errado'});await handler(q,r,{env:{GS_RH_MAIL_CRON_SECRET:'x'.repeat(40)}});assert.equal(r.code,401);
 [q,r]=mk({resource:'daily-check-run'},'POST',{'x-gs-cron':'x'.repeat(40)});await handler(q,r,{env:{GS_RH_MAIL_CRON_SECRET:'x'.repeat(40)},daily:{errlog:errlog(),fetch:fake({})}});assert.equal(r.code,500);assert.equal(r.body.ok,false)});
console.log(JSON.stringify({passed:n}))})().catch(e=>{console.error(e);process.exit(1)});
