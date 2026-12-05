'use strict';
/* Backup antes de apagar: 1 email por documento para a caixa de backup; se a cópia falhar, nada é apagado. */
const assert=require('assert'),B=require('../lib/backup-mail-service'),St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs'),Chat=require('../lib/chat-files-service');
const ok=(m,c)=>{assert.ok(c,m);console.log('✓',m)};
const pdf='data:application/pdf;base64,'+Buffer.from('%PDF-1.4 contrato assinado '+'x'.repeat(200)).toString('base64'),foto='data:image/png;base64,'+Buffer.from('PNG'+'y'.repeat(200)).toString('base64');
const env={GS_BACKUP_MAIL_ENABLED:'true',GS_BACKUP_MAIL_USER:'gruposaude.backup@gmail.com',GS_BACKUP_MAIL_APP_PASSWORD:'abcdabcdabcdabcd'};
(async()=>{
 const rm=B.removedFiles({name:'Vera',hr:{photoDataUrl:foto},docs:[{name:'Contrato.pdf',dataUrl:pdf}]},{name:'Vera',hr:{photoDataUrl:foto},docs:[]});
 ok('deteta só o ficheiro retirado (o contrato), não a fotografia que fica',rm.length===1&&rm[0].name==='Contrato.pdf'&&rm[0].mime==='application/pdf');
 ok('registo apagado: todos os ficheiros dele',B.removedFiles({hr:{photoDataUrl:foto},docs:[{name:'Contrato.pdf',dataUrl:pdf}]},null).length===2);
 const sent=[],smtp=async(c,m)=>{sent.push(m);return{id:'x'}};
 const r=await B.backupFile(env,{bytes:Buffer.from('abc'),filename:'Contrato.pdf',mime:'application/pdf',meta:{kind:'Ficha de colaborador',person:'Vera Monteiro',who:'CEO',why:'Registo apagado',source:'teste'}},{smtp});
 ok('1 email por documento, para a própria caixa, com anexo, quem/quando/porquê e SHA-256',r.sent&&sent[0].attachments.length===1&&/\[Backup\] Ficha de colaborador · Vera Monteiro/.test(sent[0].subject)&&/Apagado por: CEO/.test(sent[0].text)&&/SHA-256/.test(sent[0].text));
 await assert.rejects(()=>B.backupFile({...env,GS_BACKUP_MAIL_APP_PASSWORD:''},{bytes:Buffer.from('a'),filename:'a.pdf'}),/não foi apagado/);console.log('✓ sem palavra-passe: recusa (o documento não é apagado)');
 /* gravar: apagar a ficha com documentos */
 const db=fake({}),s={...db.s,env,backupSmtp:smtp};const ceo={id:'11111111-1111-4111-8111-111111111111',name:'CEO',role:'CEO',active:true,permissions:{hrManage:true,settings:true}};
 await St.write(s,ceo,{changes:[{key:'employees',sub:'e1',value:{name:'Vera Monteiro',docs:[{name:'Contrato.pdf',dataUrl:pdf}]},rev:0}]});sent.length=0;
 const del=await St.write(s,ceo,{changes:[{key:'employees',sub:'e1',deleted:true}]});
 ok('apagar ficha: cópia enviada antes e só depois apagada',del.done.length===1&&sent.length===1&&/Vera Monteiro/.test(sent[0].subject));
 await St.write(s,ceo,{changes:[{key:'employees',sub:'e2',value:{name:'Rui',docs:[{name:'Doc.pdf',dataUrl:pdf.replace('contrato','outro')}]},rev:0}]});
 const s2={...s,backupSmtp:async()=>{throw Error('gmail em baixo')}},del2=await St.write(s2,ceo,{changes:[{key:'employees',sub:'e2',deleted:true}]});
 ok('se a cópia falhar, a ficha NÃO é apagada e o motivo é devolvido',del2.done.length===0&&/não foi apagado/.test(del2.denied.join(' '))&&!!(await St.read(s,ceo,0)).state.employees.e2);
 const s3={...db.s,env:{}},w=await St.write(s3,ceo,{changes:[{key:'employees',sub:'e2',deleted:true}]});ok('caixa de backup desligada: comportamento antigo',w.done.length===1);
 /* limpeza RGPD do chat */
 const rows=[{key:'chatfile:a',value:{name:'a.pdf',mime:'application/pdf',data:Buffer.from('A').toString('base64'),at:'2020-01-01T00:00:00Z'}},{key:'chatfile:b',value:{name:'b.pdf',mime:'application/pdf',data:Buffer.from('B').toString('base64'),at:'2020-01-01T00:00:00Z'}}],deleted=[];
 const cs={env,query:async(q,p)=>{if(/^select key,value from app_settings/.test(q))return rows;if(/^delete from app_settings where key=\$1/.test(q)){deleted.push(p[0]);return[]}return[]}};
 const pr=await Chat.purgeExpired(cs,Date.now(),{backupFile:async(_e,f)=>{if(f.filename==='b.pdf')throw Error('falhou');return{sent:true}}});
 ok('limpeza do chat: só apaga os anexos com cópia enviada',pr.removed===1&&deleted.join()==='chatfile:a');
 console.log('backup-mail: OK')})().catch(e=>{console.error(e);process.exit(1)});
/* Verificação das caixas (CEO): entra e sai, motivo claro, nunca a palavra-passe */
(async()=>{const M=require('../lib/mail-check-service'),assert=require('assert');const env={GS_DOCS_MAIL_USER:'gruposaude.documentos@gmail.com',GS_DOCS_MAIL_APP_PASSWORD:'abcdabcdabcdabcd',GS_BACKUP_MAIL_USER:'gruposaude.backup@gmail.com',GS_BACKUP_MAIL_APP_PASSWORD:'efghefghefghefgh'};
 const r=await M.check(env,{imap:async()=>{},smtp:async c=>{if(/backup/.test(c.user))throw{responseText:'535-5.7.8 Username and Password not accepted'}}});
 assert.ok(r.documentos.estado==='OK'&&r.backup.estado==='Com problemas'&&/recusada/.test(r.backup.enviar)&&!JSON.stringify(r).includes('efgh')&&!JSON.stringify(r).includes('abcd'));console.log('✓ verificação das caixas: ok / motivo claro, sem mostrar palavras-passe');
 const n=await M.check({},{});assert.ok(n.documentos.estado==='Sem endereço configurado');console.log('mail-check: OK')})().catch(e=>{console.error(e);process.exit(1)});
