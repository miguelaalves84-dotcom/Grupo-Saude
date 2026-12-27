'use strict';
/* Caixa de documentos: distingue recibo de vencimento de fatura de prestador, encontra o colaborador pelo NIF
   e só coloca automaticamente quando há certeza; o resto vai para a fila. */
const assert=require('assert'),D=require('../lib/docs-mail-service'),mk=require('./fixtures/mini-pdf.cjs');
const nif=b=>{let s=0;for(let i=0;i<8;i++)s+=Number(b[i])*(9-i);const c=11-s%11;return b+(c>=10?0:c)};
const VERA=nif('24567890'),TEC=nif('21234567'),GRUPO=nif('51234567');
const people=[{id:'p-vera',name:'Vera Monteiro',taxId:VERA,active:true,role:'Administrativa'},{id:'p-tec',name:'Rui Técnico',taxId:TEC,active:true,role:'Técnico/a'},{id:'p-ceo',name:'CEO',role:'CEO',active:true,taxId:''}],opt={people,companyNifs:[GRUPO]};
const ok=(m,c)=>{assert.ok(c,m);console.log('✓',m)};
const slip=`Grupo Saúde, Lda NIF ${GRUPO}\nRecibo de Vencimento\nPeríodo: Novembro de 2026\nColaborador: Vera Monteiro NIF ${VERA.slice(0,3)} ${VERA.slice(3,6)} ${VERA.slice(6)}\nVencimento base 1.100,00\nLíquido a receber 1.034,56 €`;
const fr=`FATURA-RECIBO N.º FR ATSIRE01FR/12\nData: 30-11-2026\nNIF do prestador: ${TEC}\nAdquirente: Grupo Saúde NIF ${GRUPO}\nValor Base 800,00\nImportância recebida 736,00`;
(async()=>{
 let a=D.analyse(slip,opt);ok('recibo de vencimento: tipo, colaborador pelo NIF (com espaços), mês e líquido',a.certain&&a.kind==='payslip'&&a.employeeId==='p-vera'&&a.fields.year===2026&&a.fields.month===11&&a.fields.value===1034.56);
 a=D.analyse(fr,opt);ok('fatura-recibo do Portal das Finanças: emissor, número, data e valor',a.certain&&a.kind==='invoice'&&a.employeeId==='p-tec'&&a.fields.series==='FR ATSIRE01FR'&&a.fields.number==='12'&&a.fields.invoiceDate==='2026-11-30'&&a.fields.value===736);
 ok('NIF desconhecido → fila',!D.analyse(slip.replaceAll(VERA.slice(6),'000'),opt).certain);
 ok('dois meses diferentes → fila',!D.analyse(slip+'\nPeríodo: Outubro 2026',opt).certain);
 ok('fatura sem o NIF do Grupo como cliente → fila',!D.analyse(fr.replace(GRUPO,'999999990'),opt).certain);
 ok('dois colaboradores no mesmo documento → fila',!D.analyse(slip+'\nNIF '+TEC,opt).certain);
 ok('documento que não é recibo nem fatura → fila',!D.analyse('Declaração de IRS '+VERA,opt).certain);
 const text=await D.pdfText(mk(['Recibo de Vencimento','Periodo: Novembro 2026','NIF: '+VERA,'Liquido a receber 1.034,56']));
 ok('lê o texto de um PDF verdadeiro no servidor',/Recibo de Vencimento/.test(text)&&text.includes(VERA));
 /* ciclo completo com caixa e fila simuladas */
 const placed=[],queued=[],q=async(sql,p)=>{if(/select value from app_settings/.test(sql))return /clinics/.test(sql)?[{value:{v:[{id:'c1',nif:GRUPO}]}}]:[];return[]};
 const s={people:async()=>people,query:q},Queue={ingest:async(_s,_a,d)=>({item:{id:d.sourceKey,revision:0}}),classify:async(_s,_a,d)=>{placed.push(d)}};
 const att=(n,b)=>({filename:n,mime:'application/pdf',data:b});
 const r=await D.run(s,{GS_DOCS_MAIL_ENABLED:'true',GS_DOCS_MAIL_USER:'docs@gmail.com',GS_DOCS_MAIL_APP_PASSWORD:'abcdabcdabcdabcd'},{queue:Queue,imapFetch:async()=>({maxUid:9,messages:[{uid:9,messageId:'m1',attachments:[att('recibo.pdf',mk(slip.split('\n'))),att('fatura.pdf',mk(fr.split('\n'))),att('scan.pdf',mk(['x'])),{filename:'foto.jpg',mime:'image/jpeg',data:Buffer.from('x')}]}]})});
 ok('ciclo: recibo e fatura colocados automaticamente; digitalização e foto na fila',r.placed.length===2&&r.queued.length===2&&placed[0].kind==='payslip'&&placed[1].kind==='invoice'&&placed.every(d=>d.confirmed===true));
 ok('desligada sem configuração',(await D.run(s,{},{})).status==='Desligado');
 console.log('docs-mail: OK')})().catch(e=>{console.error(e);process.exit(1)});
/* Agradecimento (só colaboradores) e aviso «foi pago» pela caixa de documentos */
(async()=>{const D=require('../lib/docs-mail-service'),PM=require('../lib/finance-payment-email'),assert=require('assert');const ok=(m,c)=>{assert.ok(c,m);console.log('✓',m)};
 const people=[{id:'p1',name:'Vera Monteiro',email:'Vera.Monteiro@gmail.com',active:true},{id:'p2',name:'CEO',role:'CEO',active:true,email:'apoio@exemplo.invalid'}];
 const sent=[],s={people:async()=>people,query:async(q)=>/appstate:clinics/.test(q)?[]:[]};
 const env={GS_DOCS_MAIL_ENABLED:'true',GS_DOCS_MAIL_USER:'gruposaude.documentos@gmail.com',GS_DOCS_MAIL_APP_PASSWORD:'abcdabcdabcdabcd',GS_DOCS_SUPPORT_EMAIL:'apoio@exemplo.invalid'};
 const r=await D.run(s,env,{queue:{ingest:async(_s,_a,d)=>({item:{id:d.sourceKey,revision:0}}),classify:async()=>{}},pdfText:async()=>'',paymentRun:async()=>[],smtp:async(c,m)=>{sent.push(m)},
  imapFetch:async()=>({maxUid:3,messages:[{uid:1,messageId:'<a@x>',fromAddress:'vera.monteiro@gmail.com',attachments:[{filename:'recibo.pdf',mime:'application/pdf',data:Buffer.from('%PDF')}]},{uid:2,messageId:'<b@x>',fromAddress:'promo@loja.pt',attachments:[]},{uid:3,messageId:'<c@x>',fromAddress:'gruposaude.documentos@gmail.com',attachments:[]},{uid:4,messageId:'<d@x>',fromAddress:'apoio@exemplo.invalid',attachments:[]}]})});
 ok('agradecimento só ao colaborador (não a desconhecidos, nem à própria caixa, nem ao email de apoio)',r.thanked===1&&sent.length===1&&sent[0].to==='vera.monteiro@gmail.com');
 ok('texto: obrigado, não responder, dúvidas para apoio@exemplo.invalid; sem desviar respostas',/Olá Vera/.test(sent[0].text)&&/1 documento\b/.test(sent[0].text)&&/não responda a este email/.test(sent[0].text)&&/apoio@exemplo\.invalid/.test(sent[0].text)&&!sent[0].replyTo&&sent[0].inReplyTo==='<a@x>');
 {const semApoio=D.thanks({name:'Vera',count:1,support:D.SUPPORT({})}).text;ok('sem email de apoio definido: o texto continua completo e não inventa um endereço',/Para qualquer dúvida fale com a sua clínica\./.test(semApoio)&&!/undefined|@/.test(semApoio));
  ok('nenhum endereço de apoio escrito no código do servidor',!/GS_DOCS_SUPPORT_EMAIL\|\|'[^']+@/.test(require('fs').readFileSync(require('path').join(__dirname,'../lib/docs-mail-service.js'),'utf8')))}
 /* aviso de pagamento */
 const mails=[],rows={mail:{id:'m1',payment_id:'pay1',user_id:'u1',recipient:'rui@gmail.com',status:'Queued',payload:{name:'Rui Técnico',valueCents:73600,date:'2026-12-05',description:'Fatura FR ATSIRE01FR/12'}}};
 const q=async(sql,p)=>{if(/from finance_payment_mail where payment_id/.test(sql))return[rows.mail];if(/select status from current_account_entries/.test(sql))return[{status:'Pago'}];if(/update finance_payment_mail set status='Sending'/.test(sql))return[rows.mail];if(/from employees where user_id/.test(sql))return[{data:{hr:{iban:'PT50000201231234567890154',billingProfiles:[{from:'2026-01-01',company:{iban:'PT50003506510000123456789'}}]}}}];if(/value from app_settings/.test(sql))return[];return[]};
 const s2={query:q,db:{batch:async(b)=>{mails.push(b[0].params);return[]}},event:()=>({sql:'',params:[]})};
 const env2={...env,__docsSmtp:async(c,m)=>{mails.push(m);return{id:'smtp-1'}}};
 const res=await PM.send(s2,{id:'ceo',role:'CEO',active:true,permissions:{financeManage:true,account:true}},'pay1',env2);
 const m=mails.find(x=>x.subject);
 ok('aviso «foi pago» sai pela caixa de documentos com documento, valor e só os 4 últimos dígitos do IBAN',res.status==='Sent'&&m&&/Fatura FR ATSIRE01FR\/12/.test(m.text)&&/736,00 €/.test(m.text)&&/05\/12\/2026/.test(m.text)&&/terminado em 6789/.test(m.text)&&!/PT500035/.test(m.text)&&/não responda/.test(m.text)&&!m.replyTo);
 rows.mail={...rows.mail,recipient:'apoio@exemplo.invalid'};mails.length=0;const r2=await PM.send(s2,{id:'ceo',role:'CEO',active:true,permissions:{financeManage:true,account:true}},'pay1',env2);
 ok('o email de apoio nunca recebe avisos de pagamento',r2.status==='Failed'&&!mails.some(x=>x.subject));
 console.log('docs-mail (respostas e pagamentos): OK')})().catch(e=>{console.error(e);process.exit(1)});
