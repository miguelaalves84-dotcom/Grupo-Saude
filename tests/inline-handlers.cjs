'use strict';
/* Regra de segurança CSP sem 'unsafe-inline': o intérprete dos botões antigos (inline-handlers-v4.js)
   corre as chamadas do programa e recusa tudo o resto. Também confirma que nenhum ficheiro volta a ter onclick="…". */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),calls=[],errors=[];
const dlg={close(){calls.push('close')}};
const ctx={console:{error:m=>errors.push(String(m))},setTimeout,Error,Object,String,Number,WeakMap,MutationObserver:class{observe(){}}};
ctx.window={print(){calls.push('print')},App:{showView(v){calls.push('show:'+v)},sendMessage(){calls.push('send')},refreshRequestReason(){calls.push('rr')}},GSSafeActionsV4:{composing(){return false}},MyScheduleV4:{open(){calls.push('sched')}},AttendanceV4:{shiftMonth(n){calls.push('shift'+n)}}};
ctx.document={documentElement:{nodeType:9},getElementById:id=>id==='modal'?dlg:null,addEventListener(){}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'inline-handlers-v4.js'),'utf8'),ctx);
const X=ctx.window.GSInlineHandlersV4,el={dataset:{auto:'1'},value:'abc'};let prevented=0;const event={key:'Enter',shiftKey:false,preventDefault(){prevented++}};
for(const c of ["App.showView('hr');document.getElementById('modal').close()","window.MyScheduleV4&&MyScheduleV4.open()","window.GSTestAgentV4?.runPersistentUI?.()","AttendanceV4.shiftMonth(-1)","window.print()","delete this.dataset.auto;App.refreshRequestReason()","if(event.key==='Enter'&&!event.shiftKey&&!GSSafeActionsV4.composing(this,event)){event.preventDefault();App.sendMessage()}"])X.execute(c,el,event);
assert.deepEqual(calls,['show:hr','close','sched','shift-1','print','rr','send']);assert.equal(el.dataset.auto,undefined);assert.equal(prevented,1);assert.deepEqual(errors,[]);
const bad=["alert(1)","window.eval('1')","App.constructor.constructor('x')()","fetch('x')","window.location.href","document.cookie","window.App.showView.call(null,'x')","x=1","App.showView`x`","document.body.innerHTML","this.setAttribute('onclick','x')","top.App.showView('x')"];
for(const b of bad)X.execute(b,el,{});
assert.equal(errors.length,bad.length,'todas as expressões perigosas são recusadas: '+errors.join(' | '));assert.equal(calls.length,7,'nada perigoso correu');
/* Todos os botões do programa usam a forma segura, e o intérprete percebe cada um. */
const pat=/(\s)(data-gs-)?on(click|change|input|keydown)=(\\?["'])([\s\S]*?)(?<!\\)\4/g;let seen=0;
for(const f of fs.readdirSync(root).filter(n=>/\.(js|html)$/.test(n)&&n!=='inline-handlers-v4.js')){const s=fs.readFileSync(path.join(root,f),'utf8');
 for(const m of s.matchAll(pat)){assert.equal(m[2],'data-gs-',f+': use data-gs-on'+m[3]+' em vez de on'+m[3]+' (regra de segurança CSP)');
  let code=m[5].replace(/\\(['"])/g,'$1');if(/\$\{/.test(code))code=code.replace(/\$\{[^}]*\}/g,'x');
  code=code.replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&');X.parse(code);seen++}}
assert(seen>=100,'encontrei '+seen+' botões');
/* Programa (gruposaude.online): sem 'unsafe-inline' nos scripts. O site público mantém a regra própria. */
const v=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8')),main=v.headers.find(h=>h.source==='/(.*)'&&(h.missing||[]).some(x=>x.type==='host'&&x.value==='gruposaude.website'));
assert(main,'regra principal do programa');const csp=main.headers.find(h=>h.key==='Content-Security-Policy').value;assert.match(csp,/script-src 'self';/);assert.doesNotMatch(csp,/script-src[^;]*unsafe-inline/);
for(const f of ['index.html','complaints.html','recruitment.html','finance.html']){const s=fs.readFileSync(path.join(root,f),'utf8');assert.doesNotMatch(s,/<script(?![^>]*\bsrc=)[^>]*>/,f+': sem scripts escritos dentro da página');assert.match(s,/<script src="inline-handlers-v4\.js"><\/script>/,f+': carrega o intérprete')}
console.log('PASS inline handlers: '+seen+' botões compreendidos; '+bad.length+' expressões perigosas recusadas; CSP do programa sem unsafe-inline');
