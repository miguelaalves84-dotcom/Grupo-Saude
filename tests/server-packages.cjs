'use strict';
/* Os servidores da Vercel não deixam abrir com require() um pacote só ESM (o Node normal deixa).
   Em 22/12/2026 uma atualização passou em todos os testes e deixou as caixas de email por ler durante uma semana.
   Aqui o Node corre com a mesma regra da Vercel: abre todos os pacotes que o servidor pede e lê emails de exemplo. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),names=new Set();
for(const dir of ['lib','api'])for(const f of fs.readdirSync(path.join(root,dir),{recursive:true}))if(/\.(c?js)$/.test(f))for(const m of fs.readFileSync(path.join(root,dir,f),'utf8').matchAll(/require\(['"]([^.\/'"][^'"]*)['"]\)/g))if(!m[1].startsWith('node:'))names.add(m[1]);
assert(names.has('mailparser')&&names.has('imapflow'),'a lista de pacotes do servidor inclui os do email');
const run=code=>spawnSync(process.execPath,['--no-experimental-require-module','-e',code],{cwd:root,encoding:'utf8',timeout:60000});
const load=run(`const bad=[];for(const n of ${JSON.stringify([...names])}){try{require(n)}catch(e){bad.push(n+': '+(e.code||e.message))}}console.log(JSON.stringify(bad))`);
assert.equal(load.status,0,load.stderr);assert.deepEqual(JSON.parse(load.stdout.trim().split('\n').pop()),[],'todos os pacotes abrem com a regra da Vercel');
const head='From: Ana Teste <ana@teste.invalid>\r\nTo: rh@teste.invalid\r\nSubject: =?UTF-8?Q?Candidatura_=C3=A0_cl=C3=ADnica?=\r\nMIME-Version: 1.0\r\n';
const html=head+'Content-Type: text/html; charset=utf-8\r\n\r\n<p>Olá, <b>envio</b> o currículo</p>\r\n';
const mixed=head+'Content-Type: multipart/mixed; boundary=b\r\n\r\n--b\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nSegue o currículo\r\n--b\r\nContent-Type: application/pdf; name=cv.pdf\r\nContent-Disposition: attachment; filename=cv.pdf\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBERi0=\r\n--b--\r\n';
const mail=run(`const {simpleParser}=require('mailparser');(async()=>{const o=[];for(const m of ${JSON.stringify([html,mixed])}){const p=await simpleParser(m);o.push({s:p.subject,t:p.text||'',f:p.from.value[0].address,a:p.attachments.map(a=>[a.filename,a.size])})}console.log(JSON.stringify(o))})()`);
assert.equal(mail.status,0,mail.stderr);const [h,x]=JSON.parse(mail.stdout.trim().split('\n').pop());
assert.equal(h.s,'Candidatura à clínica');assert.match(h.t,/Olá, envio o currículo/,'email só com HTML dá texto');
assert.equal(x.f,'ana@teste.invalid');assert.match(x.t,/Segue o currículo/);assert.deepEqual(x.a,[['cv.pdf',5]]);
console.log(JSON.stringify({passed:3,packages:names.size,scope:'Server packages under the Vercel require() rule'}));
