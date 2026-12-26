/* Faturas de fornecedores: clínica pelo NIF (+ nome/morada), fornecedor por clínica, conta corrente, caixa de documentos. */
const assert=require('assert'),S=require('../supplier-invoices-core-v4');
(async()=>{
 const clinics=[{id:'loures',name:'Grupo Saúde — Loures',address:'Rua A, 2670-001 Loures',legalEntity:{nif:'500000000'}},{id:'lagoa',name:'Clínica Particular de Lagoa',address:'Rua B, 8400-369 Lagoa',legalEntity:{nif:'500000018'}},{id:'portimao',name:'Portimão',address:'Rua C, 8500-001 Portimão',legalEntity:{nif:'500000018'}},{id:'administracao',name:'Adm',nif:'500000026'}];
 const inv=(buyer,extra='')=>`Farmácia Central Lda\nNIF 500000034\nFATURA FT A/123\nData 2026-12-10\nCliente: NIF ${buyer}\n${extra}\nTotal 123,45`;
 assert.equal(S.clinicFor(inv('500000000'),clinics).clinicId,'loures');
 assert.equal(S.clinicFor(inv('500000018'),clinics).clinicId,null,'empresa com duas clínicas sem nome/morada');
 assert.equal(S.clinicFor(inv('500000018','Morada: Rua B, 8400-369 Lagoa'),clinics).clinicId,'lagoa');
 assert.equal(S.clinicFor(inv('500000018','Entrega: Portimão'),clinics).clinicId,'portimao');
 assert.equal(S.issuer(inv('500000000'),{companyNifs:['500000000']}),'500000034');
 assert.equal(S.supplierName(inv('500000000')),'Farmácia Central Lda');
 const a=S.analyse(inv('500000000'),{clinics,fields:{number:'123',series:'FT A',invoiceDate:'2026-12-10',value:123.45}});
 assert.equal(a.certain,true);assert.equal(a.clinicId,'loures');assert.equal(a.nif,'500000034');
 assert.equal(S.analyse(inv('500000018'),{clinics,fields:{number:'1',invoiceDate:'2026-12-10',value:1}}).certain,false);
 // conta corrente: um fornecedor por clínica, faturas juntas, repetida ignorada
 let r=S.add(null,{clinicId:'loures',nif:'500000034',name:'Farmácia Central',invoice:{number:'123',series:'FT A',date:'2026-12-10',value:'123,45',fileId:'findoc-x'}},{auto:true,by:'caixa'});
 assert.equal(r.created,true);assert.equal(r.supplier.reviewedAt,null);
 r=S.add(r.ledger,{clinicId:'loures',nif:'500000034',invoice:{number:'124',series:'FT A',date:'2026-12-12',value:10}},{auto:true});assert.equal(r.created,false);
 r=S.add(r.ledger,{clinicId:'loures',nif:'500000034',invoice:{number:'124',series:'FT A',date:'2026-12-12',value:10}},{auto:true});assert.equal(r.duplicate,true);
 r=S.add(r.ledger,{clinicId:'lagoa',nif:'500000034',invoice:{number:'9',date:'2026-12-01',value:5}},{auto:true});assert.equal(r.created,true,'mesmo NIF noutra clínica é outro fornecedor');
 let l=r.ledger;assert.equal(l.suppliers.length,2);let acc=S.accounts(l,'loures');assert.equal(acc.length,1);assert.equal(acc[0].count,2);assert.equal(acc[0].open,133.45);
 l=S.setPaid(l,acc[0].invoices.find(i=>i.number==='123').id,true,{by:'CEO'});assert.equal(S.accounts(l,'loures')[0].open,10);
 assert.equal(S.unreviewed(l).length,2);l=S.review(l,acc[0].id,{name:'Farmácia Central, Lda'},{by:'CEO'});assert.equal(S.unreviewed(l).length,1);
 assert.throws(()=>S.add(l,{clinicId:'loures',nif:'123',invoice:{number:'1',date:'2026-01-01',value:1}}),/NIF/);
 // caixa de documentos: fatura de fornecedor certa vai direta para a conta; com dúvidas fica na fila com sugestão
 const D=require('../lib/docs-mail-service');const stored=[],placed=[];
 const files={store:async(s,env,x)=>{stored.push(x);return{}},retention:async()=>({status:'ok'})};
 const s={query:async()=>[]};
 const text={'a.pdf':inv('500000000'),'b.pdf':inv('500000018')};
 const out=await D.runInbox(s,{GS_DOCS_MAIL_ENABLED:'true',GS_DOCS_MAIL_USER:'docs@x.pt',GS_DOCS_MAIL_APP_PASSWORD:'1234567890123456'},{files,people:[],clinics,supplierActor:{id:'ceo'},placeSupplier:async(s,a,x,m)=>{placed.push({x,m});return{supplier:{name:x.name},created:true}},pdfText:async b=>text[Buffer.from(b).toString()],imapFetch:async()=>({messages:[{uid:1,messageId:'<m1>',from:'f@x.pt',fromAddress:'f@x.pt',subject:'Faturas',attachments:[{filename:'a.pdf',mime:'application/pdf',data:Buffer.from('a.pdf')},{filename:'b.pdf',mime:'application/pdf',data:Buffer.from('b.pdf')}]}],maxUid:1}),smtp:async()=>({})});
 assert.equal(placed.length,1);assert.equal(placed[0].x.clinicId,'loures');assert.equal(placed[0].x.nif,'500000034');assert.equal(placed[0].m.auto,true);
 assert.equal(stored[0].kind,'supplier-invoice');assert.equal(stored[0].clinicId,'loures');assert.equal(stored[0].extra.queue,false);
 assert.equal(stored[1].extra.queue,true);assert.equal(stored[1].extra.suggestion.kind,'supplier');assert.equal(stored[1].extra.suggestion.nif,'500000034');assert.equal(stored[1].extra.suggestion.certain,false);
 assert.equal(out.placed.length,1);assert.equal(out.queued.length,1);
 // o estado partilhado só é lido/gravado por quem gere o Financeiro
 const St=require('../lib/app-state-service');assert.ok(St.POLICY.supplierLedger);
 console.log('PASS supplier-invoices: clínica por NIF+morada, fornecedor por clínica, conta corrente, caixa de documentos')})().catch(e=>{console.error(e);process.exit(1)});
