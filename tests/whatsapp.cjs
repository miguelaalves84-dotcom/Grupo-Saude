'use strict';
/* WhatsApp Business: só novos pedidos passam pela IA; rascunho com aprovação humana; resto para o call center. */
const assert=require('assert'),crypto=require('crypto'),W=require('../lib/whatsapp-service');
let pass=0;const test=async(n,f)=>{await f();pass++;console.log('PASS whatsapp: '+n)};
const ENV={GS_WA_ENABLED:'true',WA_PHONE_NUMBER_ID:'123',WA_TOKEN:'tok',WA_APP_SECRET:'s'.repeat(32),WA_VERIFY_TOKEN:'v'.repeat(20),ANTHROPIC_API_KEY:'k',GS_AD_AI_MONTHLY_EUR:'10'};
function ctx(){const db={};return{db,query:async(q,p)=>{if(/^select/i.test(q))return db[p[0]]?[{value:db[p[0]]}]:[];db[p[0]]=p[1];return[]},people:async()=>[{id:'ceo',role:'CEO',active:true}]}}
function store(){const d={clinics:{v:[{id:'faro',name:'Clínica Faro',city:'Faro',active:true}],rev:1},clinicSpecialties:{v:{faro:['f']},rev:1},masterSpecialties:{v:[{id:'f',name:'Fisioterapia'}],rev:1},requests:{v:[],rev:1}};return{d,get:async k=>d[k]||null,put:async(k,v,rev)=>{d[k]={v,rev:rev+1}}}}
const ai=reply=>({beta:{messages:{create:async()=>({stop_reason:'end_turn',usage:{input_tokens:100,output_tokens:50},content:[{type:'text',text:JSON.stringify(reply)}]})}}});
const msg=(from,id,text,name='Maria')=>({object:'whatsapp_business_account',entry:[{id:'w',changes:[{field:'messages',value:{messaging_product:'whatsapp',metadata:{},contacts:[{wa_id:from,profile:{name}}],messages:[{from,id,timestamp:String(Math.floor(Date.now()/1000)),type:'text',text:{body:text}}]}}]}]});
const CEO={id:'ceo',role:'CEO',active:true,name:'CEO'},CC={id:'cc',role:'Call Center',active:true,name:'Ana'},MED={id:'m',role:'Médico',active:true};
const BK={intent:'new_booking',reply:'Obrigado, Maria! O call center vai ligar para marcar.',complete:true,booking:{name:'Maria Silva',clinic:'faro',specialty:'Fisioterapia',when:'Esta semana',period:'Manhã',insurance:''}};
(async()=>{
await test('desligado sem chaves; assinatura obrigatória; confirmação do endereço',async()=>{assert.equal(W.configured({}),false);assert.equal(W.configured(ENV),true);
 const res=()=>{const r={code:0,body:null,headers:{},setHeader(k,v){r.headers[k]=v},status(c){r.code=c;return r},json(j){r.body=j;return r},send(t){r.body=t;return r}};return r};
 let r=res();await W.webhook({method:'GET',query:{}},r,{});assert.equal(r.code,503);
 r=res();await W.webhook({method:'GET',query:{'hub.mode':'subscribe','hub.verify_token':ENV.WA_VERIFY_TOKEN,'hub.challenge':'abc123'}},r,ENV);assert.equal(r.code,200);assert.equal(r.body,'abc123');
 const body=Buffer.from(JSON.stringify(msg('351912345678','m0','Olá')));r=res();await W.webhook({method:'POST',headers:{'x-hub-signature-256':'sha256='+'0'.repeat(64)},rawBody:body},r,ENV,{context:ctx(),store:store()});assert.equal(r.code,401);
 const sig='sha256='+crypto.createHmac('sha256',ENV.WA_APP_SECRET).update(body).digest('hex');const s=ctx();r=res();await W.webhook({method:'POST',headers:{'x-hub-signature-256':sig},rawBody:body},r,ENV,{context:s,store:store(),anthropic:ai({intent:'other',reply:'',complete:false,booking:{name:'',clinic:'',specialty:'',when:'',period:'',insurance:''}})});assert.equal(r.code,200);assert.deepEqual(r.body,{ok:true})});
await test('supervisionado: novo pedido fica em rascunho, nada é enviado; aprovar envia e cria o Pedido (origem WhatsApp)',async()=>{const s=ctx(),st=store();let sent=[];const fetch=async(u,o)=>{sent.push(JSON.parse(o.body));return{ok:true,json:async()=>({messages:[{id:'out1'}]})}};
 const out=await W.applyWebhook(s,st,ENV,fetch,msg('351912345678','m1','Queria marcar fisioterapia em Faro, sou a Maria Silva'),{anthropic:ai(BK)});assert.equal(out.drafts,1);assert.equal(sent.length,0);
 const l=await W.handle(s,CC,{action:'list'},ENV,{store:st});assert.equal(l.pending,1);const c=l.conversations[0];assert.equal(c.draft.complete,true);
 await assert.rejects(W.handle(s,MED,{action:'list'},ENV,{store:st}),/Sem acesso/);
 const ap=await W.handle(s,CC,{action:'approve',id:c.id,text:'Olá Maria! Recebemos o pedido; o call center liga hoje.'},ENV,{store:st,fetch});assert.ok(ap.requestId);assert.equal(sent[0].to,'351912345678');assert.equal(sent[0].text.body,'Olá Maria! Recebemos o pedido; o call center liga hoje.');
 const req=st.d.requests.v[0];assert.equal(req.source,'WhatsApp');assert.equal(req.stage,'Novo pedido');assert.equal(req.clinic,'faro');assert.equal(req.phone,'912345678');
 const v=JSON.parse(s.db.wa_inbox);assert.equal(v.examples.length,1);assert.equal(v.examples[0].edited,true)});
await test('outros assuntos vão para o call center sem resposta da IA; resposta dada na app cala a IA',async()=>{const s=ctx(),st=store();
 await W.applyWebhook(s,st,ENV,async()=>{throw Error('não deve enviar')},msg('351911111111','m2','Quero saber o resultado das análises'),{anthropic:ai({intent:'other',reply:'',complete:false,booking:BK.booking})});
 let v=JSON.parse(s.db.wa_inbox);assert.equal(v.conversations[0].status,'callcenter');assert.equal(v.conversations[0].draft,null);
 const s2=ctx();await W.applyWebhook(s2,st,ENV,null,msg('351922222222','m3','Queria uma consulta'),{anthropic:ai({...BK,complete:false})});
 await W.applyWebhook(s2,st,ENV,null,{object:'whatsapp_business_account',entry:[{changes:[{field:'smb_message_echoes',value:{message_echoes:[{from:'351200000000',to:'351922222222',id:'e1',timestamp:String(Math.floor(Date.now()/1000)),type:'text',text:{body:'Olá, fala a Ana'}}]}}]}]},{});
 v=JSON.parse(s2.db.wa_inbox);assert.equal(v.conversations[0].status,'callcenter');assert.equal(v.conversations[0].draft,null);
 let called=0;await W.applyWebhook(s2,st,ENV,null,msg('351922222222','m4','É para amanhã'),{anthropic:{beta:{messages:{create:async()=>{called++;return{}}}}}});assert.equal(called,0)});
await test('urgência passa logo ao call center; mensagens repetidas são ignoradas; sem chave da IA tudo vai para o call center',async()=>{const s=ctx(),st=store();
 await W.applyWebhook(s,st,ENV,null,msg('351933333333','m5','Dor no peito forte'),{anthropic:ai({intent:'urgent',reply:'Ligue já 112.',complete:false,booking:BK.booking})});let v=JSON.parse(s.db.wa_inbox);assert.equal(v.conversations[0].urgent,true);assert.equal(v.conversations[0].status,'callcenter');
 const o=await W.applyWebhook(s,st,ENV,null,msg('351933333333','m5','Dor no peito forte'),{});assert.equal(o.received,0);
 const s3=ctx();await W.applyWebhook(s3,st,{...ENV,ANTHROPIC_API_KEY:''},null,msg('351944444444','m6','Queria marcar'),{});v=JSON.parse(s3.db.wa_inbox);assert.equal(v.conversations[0].status,'callcenter');assert.equal(v.conversations[0].reason,'IA não ligada')});
await test('modo automático só pelo CEO/Administração e depois de 10 respostas aprovadas; clínica desconhecida não passa',async()=>{const s=ctx();
 await assert.rejects(W.handle(s,CC,{action:'settings',mode:'auto'},ENV,{store:store()}),/Só o CEO/);await assert.rejects(W.handle(s,CEO,{action:'settings',mode:'auto'},ENV,{store:store()}),/10 respostas/);
 s.db.wa_inbox=JSON.stringify({examples:Array.from({length:10},(_,i)=>({incoming:'x'+i,draft:'a',final:'a'}))});assert.equal((await W.handle(s,CEO,{action:'settings',mode:'auto'},ENV,{store:store()})).mode,'auto');
 const st=store();let sent=0;await W.applyWebhook(s,st,ENV,async()=>{sent++;return{ok:true,json:async()=>({messages:[{id:'o'}]})}},msg('351955555555','m7','Marcar fisioterapia'),{anthropic:ai(BK)});assert.equal(sent,1);assert.equal(st.d.requests.v.length,1);
 const b=W.cleanBooking({name:'Rui',clinic:'lisboa',specialty:'X'},{clinics:[{id:'faro'}]});assert.equal(b.clinic,'');assert.equal(W.bookingComplete(b),false)});
await test('fora das 24 h não se envia pelo programa',async()=>{const s=ctx(),st=store();await W.applyWebhook(s,st,ENV,null,msg('351966666666','m8','Marcar consulta'),{anthropic:ai(BK)});const v=JSON.parse(s.db.wa_inbox);v.conversations[0].messages[0].at=new Date(Date.now()-25*3600e3).toISOString();s.db.wa_inbox=JSON.stringify(v);
 await assert.rejects(W.handle(s,CC,{action:'approve',id:v.conversations[0].id},ENV,{store:st,fetch:async()=>{throw Error('x')}}),/24 h/)});
console.log(JSON.stringify({passed:pass}))})().catch(e=>{console.error(e);process.exit(1)});
