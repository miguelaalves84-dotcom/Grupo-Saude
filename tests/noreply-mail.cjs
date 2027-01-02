/* Emails automáticos: saem do noreply quando ligado, sempre com «não responda» e os contactos por assunto. */
const assert=require('assert'),N=require('../lib/noreply-mail');
(async()=>{const sent=[];const deps={transport:async box=>({sendMail:async m=>{sent.push({box:box.user,...m});return{messageId:'<x@y>'}}})};
 const env={GS_NOREPLY_MAIL_USER:'gruposaude.noreply@gmail.com',GS_NOREPLY_MAIL_APP_PASSWORD:'abcd efgh ijkl mnop',GS_RH_MAIL_USER:'gruposaude.rh@gmail.com',GS_DOCS_MAIL_USER:'gruposaude.documentos@gmail.com'};
 const clinics=[{id:'loures',name:'Loures',email:'loures@gruposaude.pt'},{id:'lagoa',name:'Lagoa',email:'lagoa@gruposaude.pt',active:false},{id:'administracao',name:'Administração',email:'adm@x.pt'},{id:'x',name:'Sem email'}];
 const fb={user:'gruposaude.rh@gmail.com',pass:'1234567890123456',name:'Recursos Humanos — Grupo Saúde'};
 let r=await N.send(env,{to:'a@b.pt',subject:'Teste',text:'Olá\n\nSe tiver alguma dúvida, responda a este email.'},{fallback:fb,clinics,deps});
 assert.equal(r.noreply,true);assert.equal(sent[0].box,'gruposaude.noreply@gmail.com');assert.equal(sent[0].from.address,'gruposaude.noreply@gmail.com');assert.match(sent[0].from.name,/não responder/);
 const t=sent[0].text;assert.match(t,/não responda a este email/);assert.match(t,/gruposaude\.rh@gmail\.com[\s\S]*Candidaturas/);assert.match(t,/gruposaude\.documentos@gmail\.com[\s\S]*fornecedores/);
 assert.match(t,/Loures — loures@gruposaude\.pt/);assert.doesNotMatch(t,/lagoa@|adm@x\.pt/);assert.match(t,/gruposaude\.website/);
 assert.doesNotMatch(t,/dúvida, responda a este email/);assert.match(t,/dúvida, escreva para o email indicado/);
 /* nenhum email sai de outra caixa: sem o noreply ligado, não é enviado */
 await assert.rejects(N.send({...env,GS_NOREPLY_MAIL_APP_PASSWORD:''},{to:'a@b.pt',subject:'T',text:'Olá'},{fallback:fb,clinics,deps}),/por configurar/);assert.equal(sent.length,1);
 await N.send(env,{to:'a@b.pt',subject:'T',text:'Olá',inReplyTo:'<m@id>'},{clinics,deps});assert.equal(sent[1].inReplyTo,'<m@id>');
 /* avisos de erro e módulo comercial também */
 await require('../lib/error-log')._send(env,['ceo@b.pt'],'Erro','x',{transport:deps.transport});assert.equal(sent[2].from.address,'gruposaude.noreply@gmail.com');
 await require('../lib/commercial-service')._smtp({mail:{user:'parcerias@gmail.com',pass:'x'}},{to:'rh@ex.pt',subject:'P',text:'Olá'},env,deps);assert.equal(sent[3].from.address,'gruposaude.noreply@gmail.com');assert.match(sent[3].text,/parcerias@gmail\.com/,'diz para onde responder');
 {const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'../lib'),own=fs.readdirSync(dir).filter(f=>/createTransport\(/.test(fs.readFileSync(path.join(dir,f),'utf8'))).sort();assert.deepEqual(own,['backup-mail-service.js','mail-check-service.js','noreply-mail.js'],'só o noreply envia (backup: cópias para a própria caixa; mail-check: só testa a ligação)')}
 await assert.rejects(N.send({},{to:'a',subject:'s',text:'t'},{deps}),/por configurar/);
 const A=require('../lib/access-email');assert.doesNotMatch(A.compose({name:'Ana',email:'a@b.pt',role:'X',clinics:[],origin:'https://x'}).text,/responda a este email/);
 const R=require('../lib/rh-mailbox-service');assert.doesNotMatch(JSON.stringify(R.DEFAULTS),/responda a este email/);
 console.log('PASS noreply-mail: só o noreply envia, rodapé com contactos por assunto e clínicas ativas')})().catch(e=>{console.error(e);process.exit(1)});
