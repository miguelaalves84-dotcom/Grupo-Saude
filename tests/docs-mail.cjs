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
