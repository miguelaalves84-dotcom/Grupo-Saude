'use strict';
/* Agendamento da Vercel para ler as caixas de email: só com CRON_SECRET, só no horário, e corre RH + documentos + notificações mesmo que um falhe. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../api/v4-extensions.js');let passed=0;const pass=n=>{passed++;console.log('PASS',n)};
const res=()=>{const r={code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(b){this.body=b;return this},send(b){this.body=b;return this}};return r};
(async()=>{
 const SECRET='s'.repeat(32),calls=[];const deps={context:{},env:{CRON_SECRET:SECRET,GS_MAIL_HOURS:'8-21'},now:new Date('2026-12-21T10:00:00Z'),rhRun:async()=>(calls.push('rh'),{status:'OK',received:1,sent:[{}],failed:[]}),docsRun:async()=>{calls.push('docs');throw Error('caixa indisponível')},pushRun:async()=>(calls.push('push'),{status:'OK',sent:0,failed:0}),remindRun:async()=>(calls.push('lembretes'),{status:'OK',sent:0})};
 const h=H.createHandler(deps),call=async(auth,method='GET')=>{const r=res();await h({method,query:{resource:'mail-tick'},headers:auth?{authorization:auth}:{},body:{}},r);return r};
 assert.equal((await call()).code,401);assert.equal((await call('Bearer errado')).code,401);assert.equal(calls.length,0);pass('refused without the Vercel secret');
 {const h2=H.createHandler({...deps,env:{GS_MAIL_HOURS:'8-21'}}),r=res();await h2({method:'GET',query:{resource:'mail-tick'},headers:{authorization:'Bearer '},body:{}},r);assert.equal(r.code,401);assert.equal(calls.length,0);pass('refused when CRON_SECRET is not set')}
 let r=await call('Bearer '+SECRET);assert.equal(r.code,200);assert.deepEqual(calls,['rh','docs','push','lembretes']);assert.equal(r.body.rh.received,1);assert.equal(r.body.rh.sent,1);assert.equal(r.body.docs.status,'Erro');assert.match(r.body.docs.error,/indisponível/);assert.equal(r.body.push.status,'OK');pass('reads RH and documents and sends notifications; one failure does not stop the others');
 calls.length=0;r=await H.mailTick(deps.env,{...deps,now:new Date('2026-12-21T22:30:00Z')});assert.equal(r.status,'Fora do horário');assert.equal(calls.length,0);pass('outside mail hours nothing runs');
 for(const f of ['vercel.json']){const v=JSON.parse(fs.readFileSync(path.join(__dirname,'..',f),'utf8')),s=v.schedules?.['mail-tick'];assert.ok(s,'schedule declared');assert.equal(s.path,'/api/v4-extensions?resource=mail-tick');assert.equal(s.requestMethod,'GET');assert.equal(s.timezone,'Europe/Lisbon');assert.match(s.schedule,/^\*\/15 /,'every 15 minutes (Hobby minimum)')}pass('Vercel schedule every 15 minutes in Lisbon time');
 console.log(JSON.stringify({passed}))})().catch(e=>{console.error(e);process.exit(1)});
