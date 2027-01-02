'use strict';
/* Emails marcados para uma hora certa: saem só do noreply, uma vez, para o email da conta ativa nesse momento. */
const assert=require('node:assert/strict'),M=require('../lib/scheduled-mail');
const A='44444444-4444-4444-8444-444444444444',B='55555555-5555-4555-8555-555555555555',X='66666666-6666-4666-8666-666666666666';
const ENV={GS_NOREPLY_MAIL_USER:'gruposaude.noreply@gmail.com',GS_NOREPLY_MAIL_APP_PASSWORD:'abcdefghijklmnop',GS_PUBLIC_ORIGIN:'https://gruposaude.online'};
function db(items){const st={v:{items},users:[{id:A,name:'Ana Teste',email:'ana.teste@gmail.com',role:'Administrativa',active:true},{id:B,name:'Maria de Fátima X',email:'maria@hotmail.com',role:'Técnico/a',active:true},{id:X,name:'Saiu',email:'saiu@gmail.com',role:'Básico',active:false}]};
 return{st,query:async(q,p=[])=>{q=q.replace(/\s+/g,' ');if(q.startsWith('select value from app_settings')){if(p[0]!=='mail:scheduled')return[];return[{value:structuredClone(st.v)}]}
  if(q.startsWith('update app_settings')){if(JSON.stringify(st.v)!==JSON.stringify(JSON.parse(p[2])))return[];st.v=JSON.parse(p[1]);return[{key:p[0]}]}
  if(q.startsWith('select id,name,lower(email)'))return st.users.filter(u=>u.id===p[0]);if(q.startsWith('select c.name from user_clinics'))return[{name:'Loures'}];if(q.startsWith('insert into audit_log')){(st.audit||=[]).push(p);return[]}throw Error(q)}}}
const at='2027-01-04T07:30:00Z',now=new Date('2027-01-04T08:00:00Z');
(async()=>{const s=db([{id:'1',at,userId:A,name:'Ana',subject:'Começamos hoje',text:'Bom dia, [nome],\n\nTexto'},{id:'2',at,userId:B,kind:'access'},{id:'3',at,userId:X,subject:'S',text:'T'},{id:'4',at:'2027-01-05T07:30:00Z',userId:A,subject:'Amanhã',text:'T'}]),sent=[],deps={transport:async b=>({sendMail:async m=>{sent.push({box:b.user,...m});return{messageId:'x'}}})};
 assert.equal((await M.run(s,{},now,deps)).sent,0);assert.equal(s.st.v.items[0].status,undefined,'sem noreply fica à espera');
 let r=await M.run(s,ENV,now,deps);assert.equal(r.sent,2);assert.equal(r.failed,1);assert.ok(sent.every(m=>m.box==='gruposaude.noreply@gmail.com'));
 assert.equal(sent[0].to,'ana.teste@gmail.com');assert.match(sent[0].text,/^Bom dia, Ana,/);assert.match(sent[1].text,/Entrar com código por email/);assert.equal(sent[1].to,'maria@hotmail.com');
 assert.match(s.st.v.items[2].error,/ativa/);assert.equal(s.st.v.items[3].status,undefined,'o de amanhã espera');
 r=await M.run(s,ENV,now,deps);assert.equal(r.sent,0);assert.equal(sent.length,2,'não repete');
 const f=db([{id:'1',at,userId:A,subject:'S',text:'T'}]);r=await M.run(f,ENV,now,{transport:async()=>({sendMail:async()=>{throw Error('535')}})});assert.equal(r.failed,1);assert.equal(f.st.v.items[0].status,'Falhou');assert.equal((await M.run(f,ENV,now,deps)).sent,0,'falhado não repete sozinho');
 assert.ok(!JSON.stringify(s.st.audit).includes('@'),'auditoria sem emails');
 /* empresas de fora: destino escrito na linha, com endereço de resposta; sem o rodapé «não responda» */
 const out=[],od={transport:async b=>({sendMail:async m=>{out.push({box:b.user,...m});return{messageId:'x'}}})},e=db([{id:'1',at,to:'info@empresa.pt',replyTo:'compras@gmail.com',subject:'Condições de revenda',text:'Bom dia,\n\nTexto'},{id:'2',at,to:'info@empresa.pt',subject:'S',text:'T'},{id:'3',at,to:'a@b.pt, c@d.pt',replyTo:'compras@gmail.com',subject:'S',text:'T'}]);
 r=await M.run(e,ENV,now,od);assert.equal(r.sent,1);assert.equal(r.failed,2,'sem endereço de resposta, ou com vários destinos, não sai');
 assert.equal(out[0].box,'gruposaude.noreply@gmail.com');assert.equal(out[0].to,'info@empresa.pt');assert.equal(out[0].replyTo,'compras@gmail.com');assert.equal(out[0].text,'Bom dia,\n\nTexto');assert.equal(out[0].from.name,'Grupo Saúde');
 assert.ok(!JSON.stringify(e.st.audit).includes('@'));assert.equal((await M.run(e,ENV,now,od)).sent,0,'não repete');
 console.log('PASS emails agendados pelo noreply')})().catch(e=>{console.error(e);process.exit(1)});
