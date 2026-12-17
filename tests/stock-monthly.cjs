'use strict';
/* Stock das administrativas: encomenda do mês (fecha no dia 10), produto novo com página da internet,
   aviso de stock mínimo, guarda do servidor e pesquisa mensal de preços (dia 5) — tudo com dados sintéticos. */
const assert=require('node:assert/strict'),S=require('../stock-core-v4'),Price=require('../lib/stock-price-search'),St=require('../lib/app-state-service'),fake=require('./appstate-fake-db.cjs');
let count=0,seq=0;const pass=l=>{count++;console.log('PASS Stock mensal: '+l)};
const actor=(role,id)=>({id:id||'syn-'+role,role,active:true,clinics:['a'],activeClinicIds:['a'],permissions:{}});
const boss=actor('Administração','boss'),adm=actor('Administrativa','adm'),adm2=actor('Administrativa','adm2');
let states={a:S.empty()};
const call=(a,action,data,at)=>{const o=S.execute(states,a,action,{clinicId:'a',idempotencyKey:'monthly_'+(++seq),...data},{at});states=o.states;return o.result};
(async()=>{
 /* período: até dia 9 é o mês corrente; a partir do dia 10 vai para o mês seguinte */
 assert.equal(S.period('2026-12-09'),'2026-12');assert.equal(S.period('2026-12-10'),'2027-01');assert.equal(S.period('2026-12-31'),'2027-01');
 assert.equal(S.releaseOn('2027-01'),'2027-01-10');
 assert.equal(S.released({releaseOn:'2026-12-10'},'2026-12-09'),false);assert.equal(S.released({releaseOn:'2026-12-10'},'2026-12-10'),true);assert.equal(S.released({},'2026-12-01'),true);
 pass('dia 10 fecha a encomenda do mês; depois disso vai para o mês seguinte');

 call(boss,'category-save',{id:'cat',name:'Consumíveis'},'2026-12-01T09:00:00Z');
 call(boss,'product-save',{id:'luvas',name:'Luvas',reference:'LUV',unit:'cx',categoryId:'cat',minimum:3,maximum:20},'2026-12-01T09:00:00Z');
 call(boss,'product-save',{id:'gaze',name:'Gaze',reference:'GAZ',unit:'un',categoryId:'cat',minimum:0,maximum:10},'2026-12-01T09:00:00Z');

 /* aviso de mínimo: Luvas (0 em stock, mínimo 3) pede para juntar; Gaze (sem mínimo) não */
 let mins=S.minPrompts(states.a,'2026-12-02');assert.deepEqual(mins.map(m=>m.productId),['luvas']);assert.equal(mins[0].suggested,20);assert.equal(mins[0].period,'2026-12');
 call(adm,'min-dismiss',{productId:'luvas'},'2026-12-02T09:00:00Z');assert.equal(S.minPrompts(states.a,'2026-12-03').length,0,'«agora não» cala o aviso este mês');
 assert.equal(S.minPrompts(states.a,'2026-12-11').length,1,'no mês seguinte volta a perguntar');
 states.a.minSnooze={};
 pass('produto no mínimo: pergunta à administrativa; «agora não» só cala até à próxima encomenda');

 /* pedido durante o mês: fica na encomenda do mês e ainda não aparece à Administração */
 const r1=call(adm,'request-create',{productId:'luvas',quantity:5},'2026-12-02T10:00:00Z');
 assert.equal(r1.batch,'2026-12');assert.equal(r1.releaseOn,'2026-12-10');
 assert.equal(S.minPrompts(states.a,'2026-12-02').length,0,'já está na encomenda → não volta a perguntar');
 const again=call(adm,'request-create',{productId:'luvas',quantity:2},'2026-12-03T10:00:00Z');assert.equal(again.id,r1.id,'mesmo produto junta-se ao pedido');assert.equal(states.a.requests.find(r=>r.id===r1.id).quantity,7);
 const alertsBefore=S.alerts(states.a,'a','2026-12-05');assert.ok(!alertsBefore.some(x=>x.kind==='request'),'antes do dia 10 a Administração não vê');
 assert.throws(()=>call(boss,'request-approve',{lines:[{requestId:r1.id,quantity:7}]},'2026-12-05T10:00:00Z'),/dia 10/);
 assert.equal(S.minPrompts(states.a,'2026-12-11').length,0,'pedido ainda pendente (mesmo de outro mês) → não volta a perguntar');
 pass('pedidos do mês juntam-se e só aparecem à Administração no dia 10');

 /* editar/retirar até ao dia 10, só os próprios */
 call(adm,'request-update',{id:r1.id,quantity:4},'2026-12-04T10:00:00Z');assert.equal(states.a.requests.find(r=>r.id===r1.id).quantity,4);
 assert.throws(()=>call(adm2,'request-update',{id:r1.id,quantity:9},'2026-12-04T10:00:00Z'));
 const rg=call(adm,'request-create',{productId:'gaze',quantity:3},'2026-12-04T10:00:00Z');call(adm,'request-update',{id:rg.id,remove:true},'2026-12-04T11:00:00Z');assert.equal(states.a.requests.find(r=>r.id===rg.id).status,'Retirado');
 assert.throws(()=>call(adm,'request-update',{id:r1.id,quantity:6},'2026-12-10T10:00:00Z'),'depois do dia 10 já não muda');
 pass('a administrativa muda ou retira os seus pedidos até ao dia 10; nunca os das colegas');

 /* produto novo: página da internet obrigatória */
 assert.throws(()=>call(adm,'request-create',{proposal:{name:'Pinças',unit:'un'},quantity:2},'2026-12-04T10:00:00Z'),/página da internet/);
 assert.throws(()=>call(adm,'request-create',{proposal:{name:'Pinças',unit:'un',url:'javascript:alert(1)'},quantity:2},'2026-12-04T10:00:00Z'),/página da internet/);
 const np=call(adm,'request-create',{proposal:{name:'Pinças descartáveis',unit:'un',url:'https://loja.example.pt/pincas',note:'para pensos'},quantity:10},'2026-12-04T10:00:00Z');
 const np2=call(adm,'request-create',{proposal:{name:'Termómetro',unit:'un',url:'https://loja.example.pt/termo'},quantity:1},'2026-12-04T10:05:00Z');
 assert.throws(()=>call(boss,'proposal-decide',{id:np.id,accept:true,categoryId:'cat'},'2026-12-05T10:00:00Z'),/dia 10/);
 assert.throws(()=>call(adm,'proposal-decide',{id:np.id,accept:true,categoryId:'cat'},'2026-12-10T10:00:00Z'),'administrativa não decide');
 const alerts=S.alerts(states.a,'a','2026-12-10');assert.ok(alerts.some(x=>/Produto novo por aceitar: Pinças/.test(x.title)));
 assert.throws(()=>call(boss,'request-approve',{lines:[{requestId:np.id,quantity:10}]},'2026-12-10T10:00:00Z'),/Aceite primeiro/);
 call(boss,'proposal-decide',{id:np.id,accept:true,categoryId:'cat',minimum:2,maximum:15},'2026-12-10T10:00:00Z');
 const prod=states.a.products.find(p=>p.fromProposal===np.id);assert.ok(prod,'produto entrou na lista');assert.equal(prod.name,'Pinças descartáveis');assert.equal(prod.links[0].url,'https://loja.example.pt/pincas');assert.equal(states.a.requests.find(r=>r.id===np.id).productId,prod.id);
 assert.throws(()=>call(boss,'proposal-decide',{id:np2.id,accept:false,reason:''},'2026-12-10T10:00:00Z'),/motivo/);
 call(boss,'proposal-decide',{id:np2.id,accept:false,reason:'Já temos termómetros'},'2026-12-10T10:00:00Z');const ref=states.a.requests.find(r=>r.id===np2.id);assert.equal(ref.status,'Recusado');assert.equal(ref.decisionReason,'Já temos termómetros');
 pass('produto novo com página da internet: a Administração aceita (entra na lista) ou recusa com motivo');

 /* pedido depois do dia 10 vai para a encomenda seguinte */
 const late=call(adm,'request-create',{productId:'gaze',quantity:1},'2026-12-12T10:00:00Z');assert.equal(late.batch,'2027-01');
 pass('pedido feito depois do dia 10 vai para a encomenda do mês seguinte');

 /* guarda do servidor: a administrativa grava stock da sua clínica, mas não muda produtos, preços nem pedidos alheios */
 const P=(id,role)=>({id,name:id,role,clinics:['a'],active:true,email:id+'@x.invalid'});
 const people={ceo:P('ceo','CEO'),boss:P('boss','ADMINISTRAÇÃO'),adm:P('adm','ADMINISTRATIVA'),adm2:P('adm2','ADMINISTRATIVA'),tec:P('tec','TECNICO/A')};
 const db=fake({clinics:[{id:'a',name:'A',active:true}],people:Object.values(people)}),as=p=>({...p,permissions:{}});
 const read=async p=>St.read(db.s,as(p),0),write=async(p,value)=>{const r=await read(p);return St.write(db.s,as(p),{changes:[{key:'stockLedgers',value,rev:r.revisions.stockLedgers??0}]})};
 const base={a:JSON.parse(JSON.stringify(states.a))};
 assert.equal((await write(people.boss,base)).denied.length,0,'Administração grava');
 const cur=async()=>JSON.parse(JSON.stringify((await read(people.adm)).state.stockLedgers));
 let v=await cur();v.a.requests.push({id:'nr1',productId:'luvas',quantity:2,status:'Pendente',requestedBy:'adm',at:'2026-12-12T10:00:00Z',batch:'2027-01',releaseOn:'2027-01-10'});assert.equal((await write(people.adm,v)).denied.length,0,'administrativa junta o seu pedido');
 v=await cur();v.a.products[0].name='Mudado';assert.ok((await write(people.adm,v)).denied.length,'não muda produtos');
 v=await cur();v.a.requests.push({id:'nr2',productId:'luvas',quantity:2,status:'Pendente',requestedBy:'adm2',at:'2026-12-12T10:00:00Z'});assert.ok((await write(people.adm,v)).denied.length,'não cria pedidos em nome de outra');
 v=await cur();v.a.requests.find(r=>r.id==='nr1').status='Aprovado';assert.ok((await write(people.adm,v)).denied.length,'não se aprova a si própria');
 v=await cur();v.a.requests=v.a.requests.filter(r=>r.id!=='nr1');assert.ok((await write(people.adm,v)).denied.length,'não apaga pedidos');
 v=await cur();v.a.requests.find(r=>r.id==='nr1').status='Retirado';assert.equal((await write(people.adm,v)).denied.length,0,'retira o seu pedido');
 const pr=await St.write(db.s,as(people.adm),{changes:[{key:'stockPrices',value:{month:'2026-12'},rev:0}]});assert.ok(pr.denied.length,'relatório de preços só o servidor escreve');
 pass('servidor: a administrativa grava os seus pedidos, mas não muda produtos, pedidos alheios nem aprovações');

 /* pesquisa de preços */
 assert.deepEqual(Price.extractPrices('<script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"4.90","priceCurrency":"EUR"}}</script>'),[490]);
 assert.deepEqual(Price.extractPrices('<meta property="product:price:amount" content="12,50"><meta property="product:price:currency" content="EUR">'),[1250]);
 assert.deepEqual(Price.extractPrices('<script type="application/ld+json">{"@type":"Offer","price":"9","priceCurrency":"USD"}</script>'),[],'só euros');
 // Outros formatos das lojas: itemprop (PrestaShop), data-price-amount (Magento), WooCommerce; conta o preço do produto, não portes nem relacionados.
 assert.deepEqual(Price.extractPrices('<span class="current-price-value" itemprop="price" content="8.5">8,50 €</span><span itemprop="price" content="2.99"></span>'),[850],'PrestaShop: o primeiro preço é o do produto');
 assert.deepEqual(Price.extractPrices('<span itemprop="price">12,90 €</span>'),[1290]);
 assert.deepEqual(Price.extractPrices('<span data-price-amount="15.4">15,40 €</span><span data-price-amount="3"></span>'),[1540],'Magento');
 assert.deepEqual(Price.extractPrices('<p class="price"><span class="woocommerce-Price-amount amount"><bdi>1.234,56&nbsp;<span class="woocommerce-Price-currencySymbol">&euro;</span></bdi></span></p>'),[123456],'WooCommerce');
 assert.deepEqual(Price.extractPrices('<span itemprop="price" content="9"></span><meta itemprop="priceCurrency" content="USD">'),[],'só euros também nos outros formatos');
 assert.deepEqual(Price.extractPrices('<span data-price-amount="15.4"></span>'),[],'sem sinal de euros na página não conta');
 // IVA: mostra sempre com IVA quando se sabe (soma 23% se a loja mostra sem IVA); se não se percebe, fica o preço da loja com aviso.
 assert.deepEqual(Price.extractOffer('<span itemprop="price" content="5.80">5,80 €</span> <small>s/ IVA</small>'),{rawCents:580,vat:'excl',cents:713});
 assert.deepEqual(Price.extractOffer('<span itemprop="price" content="7.13">7,13 €</span> <small>IVA incluído</small>'),{rawCents:713,vat:'incl',cents:713});
 assert.deepEqual(Price.extractOffer('<span itemprop="price" content="5.80">5,80 €</span>'),{rawCents:580,vat:'unknown',cents:580});
 assert.equal(Price.extractOffer('<script type="application/ld+json">{"@type":"Offer","priceSpecification":{"price":"10","priceCurrency":"EUR","valueAddedTaxIncluded":false}}</script>').cents,1230,'dados organizados dizem «sem IVA»');
 assert.equal(Price.extractOffer('<span itemprop="price" content="5">5 €</span> s/ IVA <span>c/ IVA 6,15 €</span>').vat,'unknown','página com as duas indicações junto ao preço: não adivinha');
 assert.equal(Price.searchText({name:'Gel Ultrasom 5L',reference:'NOVO-3'}),'Gel ultrassom 5 litros preço','sem aspas, grafia corrigida, litros por extenso');
 assert.equal(Price.searchText({name:'Luvas "nitrilo" M',reference:'LUV'}),'Luvas nitrilo M LUV preço');
 // Espanha: nome traduzido (ou o «Nome em espanhol» do produto) e IVA espanhol (21%) convertido para 23%.
 assert.equal(Price.esText({name:'Gel Ultrasom 5L',reference:'NOVO-1'}),'gel ultrasonidos 5 litros precio');
 assert.equal(Price.esText({name:'Luvas nitrilo M',nameEs:'Guantes de nitrilo talla M'}),'Guantes de nitrilo talla M precio','o nome em espanhol do produto tem prioridade');
 assert.deepEqual(Price.extractOffer('<span itemprop="price" content="12.10">12,10 €</span> IVA incluido','ES'),{rawCents:1210,vat:'incl',cents:1230});
 assert.deepEqual(Price.extractOffer('<span itemprop="price" content="10">10 €</span> sin IVA','ES'),{rawCents:1000,vat:'excl',cents:1230});
 assert.equal(Price.catalog({a:{categories:[{id:'c',priceSearch:true}],products:[{id:'g',name:'Gel',reference:'G1',nameEs:'Gel ecografía',categoryId:'c'}]}},'2026-12-05')[0].nameEs,'Gel ecografía');
 // Só entram as categorias marcadas para a pesquisa (desligadas por omissão; categoria inativa também fica de fora).
 assert.equal(Price.catalog({a:{categories:[{id:'c'},{id:'d',priceSearch:true,active:false}],products:[{id:'g',name:'Gel',categoryId:'c'},{id:'h',name:'Papel',categoryId:'d'}]}},'2026-12-05').length,0);
 for(const bad of ['http://127.0.0.1/x','http://localhost/x','https://intranet/x','https://a.b:8443/x','file:///etc/passwd','https://user:pw@a.pt/'])assert.equal(Price.safeUrl(bad),null,bad);
 assert.ok(Price.safeUrl('https://www.loja.pt/p?x=1'));
 const ledgers={a:{categories:[{id:'cat',priceSearch:true},{id:'off'}],products:[{id:'papel',name:'Papel',reference:'PAP',categoryId:'off'},{id:'luvas',name:'Luvas',reference:'LUV',unit:'cx',categoryId:'cat',supplierPrices:[{supplierId:'s',unitCostCents:1000,validFrom:'2026-01-01'}]},{id:'p2',name:'Pinças',reference:'NOVO-1',categoryId:'cat',links:[{url:'https://loja.example.pt/pincas'}],supplierPrices:[]}]},b:{categories:[{id:'cat',priceSearch:true}],products:[{id:'x',name:'Luvas',reference:'LUV',categoryId:'cat',supplierPrices:[{supplierId:'t',unitCostCents:900,validFrom:'2026-01-01'}]}]}};
 const cat=Price.catalog(ledgers,'2026-12-05');assert.equal(cat.length,2,'mesma referência em duas clínicas conta uma vez; Papel fica de fora (categoria não marcada)');assert.equal(cat.find(x=>x.reference==='LUV').currentCents,900);
 const store=new Map([['appstate:stockLedgers',{v:ledgers,rev:1}]]);let searches=0;
 const q=async(sql,p=[])=>{if(/^select value from app_settings/.test(sql)){const v=store.get(p[0]);return v?[{value:v}]:[]}if(/appstate:__seq/.test(sql))return[{value:{n:1}}];if(/^insert into app_settings\(key,value,updated_at\) values\(\$1/.test(sql)){if(store.has(p[0]))return[];store.set(p[0],JSON.parse(p[1]));return[{key:p[0]}]}if(/^update app_settings/.test(sql)){const o=store.get(p[0]);if(!o||Number(o.rev)!==p[2])return[];store.set(p[0],JSON.parse(p[1]));return[{key:p[0]}]}throw Error('sql inesperado '+sql)};
 const html=c=>`<script type="application/ld+json">{"@type":"Offer","price":"${c}","priceCurrency":"EUR"}</script>`;
 const fetchMock=async(url,opts)=>{const u=String(url);if(u.startsWith('https://api.search.brave.com/')){searches++;assert.ok(opts.headers['X-Subscription-Token']);if(u.includes('country=ES')){assert.match(u,/search_lang=es/);return{ok:true,status:200,json:async()=>({web:{results:[{url:'https://tienda.example.es/b',title:'B'}]}})}}return{ok:true,status:200,json:async()=>({web:{results:[{url:'https://loja1.example.pt/a',title:'A'},{url:'http://127.0.0.1/admin',title:'mal'}]}})}}const price=u.includes('tienda')?'8.00':u.includes('loja1')?'7.50':u.includes('pincas')?'3.00':null;return{ok:!!price,status:price?200:404,headers:{get:()=> 'text/html'},text:async()=>html(price)}};
 let out=await Price.run(q,{},fetchMock,{now:'2026-12-04T10:00:00Z'});assert.equal(out.skipped,true,'antes do dia 5 não corre');
 out=await Price.run(q,{},fetchMock,{now:'2026-12-05T07:00:00Z'});let rep=store.get('appstate:stockPrices').v;assert.equal(rep.status,'Desligada');assert.match(rep.notice,/BRAVE_SEARCH_API_KEY/);assert.equal(searches,0,'sem chave não pesquisa');assert.equal(rep.results.find(r=>r.name==='Pinças').bestCents,300,'mesmo sem chave verifica as páginas guardadas');
 store.delete('appstate:stockPrices');
 out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2026-12-05T07:00:00Z'});rep=store.get('appstate:stockPrices').v;
 assert.equal(rep.status,'Concluída');assert.equal(rep.used,4,'uma pesquisa em Portugal e outra em Espanha por produto');assert.equal(searches,4);const lv=rep.results.find(r=>r.name==='Luvas');assert.equal(lv.bestCents,750);assert.equal(lv.cheaper,true);assert.equal(lv.bestStore,'loja1.example.pt');assert.equal(lv.es.bestStore,'tienda.example.es','coluna «Melhor em Espanha»');assert.equal(lv.es.bestCents,800);assert.equal(lv.es.bestVat,'unknown');assert.equal(rep.cheaper,1,'só conta quando já temos preço para comparar');assert.equal(rep.history[0].month,'2026-12');
 out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2026-12-06T07:00:00Z'});assert.equal(out.skipped,true,'já feito este mês');assert.equal(searches,4);
 out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2026-12-06T08:00:00Z',force:true});assert.equal(searches,8,'«Procurar agora» volta a procurar');
 out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2026-12-06T09:00:00Z',force:true});assert.equal(out.skipped,true,'no máximo uma vez a cada 6 horas');
 store.delete('appstate:stockPrices');const refused=async(u,o)=>String(u).startsWith('https://api.search.brave.com/')?{ok:false,status:401}:fetchMock(u,o);
 await Price.run(q,{BRAVE_SEARCH_API_KEY:'errada'},refused,{now:'2027-01-05T07:00:00Z'});rep=store.get('appstate:stockPrices').v;assert.match(rep.errors.join(' '),/recusada/);
 assert.ok(Price.MAX_QUERIES<1000,'fica dentro do crédito grátis');
 {const empty=new Map([['appstate:stockLedgers',{v:{a:{categories:[{id:'c'}],products:[{id:'g',name:'Gel',categoryId:'c'}]}},rev:1}]]);const qe=async(sql,p=[])=>{if(/^select value from app_settings/.test(sql)){const v=empty.get(p[0]);return v?[{value:v}]:[]}return q(sql,p)};const before=searches;const r=await Price.run(qe,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2027-05-05T07:00:00Z',force:true});assert.equal(r.skipped,true);assert.match(r.reason,/Nenhuma categoria/);assert.equal(searches,before,'sem categorias marcadas não gasta pesquisas')}
 // O Brave recusa parâmetros (422): tenta de novo sem língua/país; erros mostram o código.
 store.delete('appstate:stockPrices');const urls=[];const picky=async(u,o)=>{const x=String(u);if(x.startsWith('https://api.search.brave.com/')){urls.push(x);return /search_lang/.test(x)?{ok:false,status:422}:fetchMock(u,o)}return fetchMock(u,o)};
 await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},picky,{now:'2027-03-05T07:00:00Z'});rep=store.get('appstate:stockPrices').v;assert.match(urls[0],/search_lang=pt-pt/);assert.ok(urls.some(x=>!/search_lang/.test(x)),'tenta sem língua');assert.equal(rep.results.find(r=>r.name==='Luvas').bestCents,750,'encontra o preço na segunda tentativa');assert.equal(rep.errors.length,0);
 store.delete('appstate:stockPrices');const broken=async(u,o)=>String(u).startsWith('https://api.search.brave.com/')?{ok:false,status:500}:fetchMock(u,o);
 await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},broken,{now:'2027-04-05T07:00:00Z'});rep=store.get('appstate:stockPrices').v;assert.match(rep.errors.join(' '),/pesquisa indisponível \(código 500\)/);out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2027-04-05T07:30:00Z',force:true});assert.notEqual(out.skipped,true,'com avisos, «Procurar agora» pode repetir logo');assert.equal(store.get('appstate:stockPrices').v.errors.length,0);out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2027-04-05T07:40:00Z',force:true});assert.equal(out.skipped,true,'tudo com preço e sem avisos: espera 6 horas');{const o=store.get('appstate:stockPrices');o.v.results.forEach(r=>delete r.es);store.set('appstate:stockPrices',o)}out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},fetchMock,{now:'2027-04-05T07:45:00Z',force:true});assert.notEqual(out.skipped,true,'relatório antigo sem Espanha: pode repetir logo');store.delete('appstate:stockPrices');const empty=async(u,o)=>String(u).startsWith('https://api.search.brave.com/')?{ok:true,status:200,json:async()=>({web:{results:[]}})}:fetchMock(u,o);await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},empty,{now:'2027-05-05T07:00:00Z'});assert.equal(store.get('appstate:stockPrices').v.errors.length,0);out=await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},empty,{now:'2027-05-05T07:10:00Z',force:true});assert.notEqual(out.skipped,true,'produto sem preço: pode repetir logo');
 // Sites lentos: a pesquisa que não responde é cortada e o produto preso não bloqueia os outros (o servidor corta aos 300 s).
 store.delete('appstate:stockPrices');const hang=(u,o)=>new Promise((res,rej)=>{if(String(u).startsWith('https://api.search.brave.com/'))o?.signal?.addEventListener('abort',()=>rej(new Error('abortado')))});
 const t0=Date.now();await Price.run(q,{BRAVE_SEARCH_API_KEY:'chave-sintetica'},hang,{now:'2027-02-05T07:00:00Z',limits:{search:50,product:300}});rep=store.get('appstate:stockPrices').v;
 assert.ok(Date.now()-t0<3000,'não fica à espera para sempre');assert.equal(rep.status,'Concluída','o relatório fica guardado mesmo com sites lentos');assert.equal(rep.results.length,2);assert.match(rep.errors.join(' '),/demoraram demasiado/);
 pass('pesquisa de preços: dia 5, só euros, só páginas públicas, sem chave fica desligada, avisa quando há mais barato');
 console.log(count+' passed');
})().catch(e=>{console.error(e);process.exit(1)});
