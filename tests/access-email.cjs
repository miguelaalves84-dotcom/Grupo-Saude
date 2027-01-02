'use strict';
/* Email de acesso: só CEO/Administração; destino lido da conta no servidor; limite diário; contas inativas recusadas. */
const assert=require('assert'),M=require('../lib/access-email');
const V='44444444-4444-4444-8444-444444444444',X='55555555-5555-4555-8555-555555555555';
function db(){const users=[{id:V,name:'Vera Monteiro',email:'Vera.Monteiro@gmail.com',role:'Administrativa',active:true},{id:X,name:'Inativa',email:'ina.tiva@gmail.com',role:'Técnico/a',active:false}],audit=[];
 return{audit,query:async(q,p=[])=>{q=q.replace(/\s+/g,' ');
  if(q.startsWith('select id,name,lower(email) email'))return users.filter(u=>u.id===p[0]).map(u=>({...u,email:u.email.toLowerCase()}));
  if(q.startsWith('select count(*)::int n from audit_log'))return[{n:audit.filter(a=>a.action==='EMAIL_ACESSO_ENVIADO'&&a.id===p[0]).length}];
  if(q.startsWith('select c.name from user_clinics'))return[{name:'Abranfir'}];
  if(q.startsWith('insert into audit_log')){audit.push({action:q.includes('ENVIADO')?'EMAIL_ACESSO_ENVIADO':'EMAIL_ACESSO_FALHOU',id:p[1]});return[]}
  throw Error('consulta inesperada '+q)}}}
const env={GS_NOREPLY_MAIL_USER:'gruposaude.noreply@gmail.com',GS_NOREPLY_MAIL_APP_PASSWORD:'abcdabcdabcdabcd'},req={headers:{host:'grupo-saude-v4-login-testes.vercel.app'}};
const CEO={id:'1',name:'CEO',role:'CEO',active:true,permissions:{hrManage:true}},ADM={...CEO,id:'2',role:'Administração'},TEC={...CEO,id:'3',role:'Técnico/a'};
const ok=(m,c)=>{assert.ok(c,m);console.log('✓',m)};
(async()=>{const s=db(),sent=[],smtp=async(c,m)=>{sent.push(m)};
 const r=await M.send(s,ADM,env,{employeeId:V,req},{smtp});
 ok('Administração envia; vai para o email da conta no servidor',r.sent&&sent[0].to==='vera.monteiro@gmail.com'&&/Entrar com Google/.test(sent[0].text)&&/https:\/\/grupo-saude-v4-login-testes\.vercel\.app/.test(sent[0].text)&&/Abranfir/.test(sent[0].text));
 const er=async(a,o,st)=>{try{await M.send(s,a,env,{req,...o},{smtp});return false}catch(e){return e.status===st}};
 ok('técnico não envia',await er(TEC,{employeeId:V},403));
 ok('ficha sem conta (código antigo) é recusada com explicação',await er(CEO,{employeeId:'u_1_abc'},409));
 ok('conta inativa recusada',await er(CEO,{employeeId:X},409));
 for(let i=0;i<4;i++)await M.send(s,CEO,env,{employeeId:V,req},{smtp});
 ok('limite de '+M.LIMIT+' envios por dia',await er(CEO,{employeeId:V},429)&&sent.length===5);
 ok('sem o noreply ligado: erro claro',await (async()=>{try{await M.send(db(),CEO,{},{employeeId:V,req},{smtp});return false}catch(e){return e.status===503}})());
 const txt=e=>M.compose({name:'Ana Teste',email:e,role:'Técnico/a',clinics:['Abranfir'],origin:'https://gruposaude.online'}).text;
 ok('quem não tem Gmail recebe a explicação da entrada com código',/Entrar com código por email/.test(txt('ana@hotmail.com'))&&/ana@hotmail\.com/.test(txt('ana@hotmail.com'))&&!/Entrar com Google/.test(txt('ana@hotmail.com'))&&!/segundo passo/.test(txt('ana@hotmail.com')));
 ok('quem tem Gmail continua a entrar com Google',/Entrar com Google/.test(txt('ana@gmail.com'))&&!/código por email/.test(txt('ana@gmail.com')));
 ok('Administração sem Gmail: o email avisa do segundo passo',/aplicação de autenticação/.test(M.compose({name:'Ana',email:'ana@hotmail.com',role:'Administração',clinics:[],origin:'https://gruposaude.online'}).text));
 {const d=db(),m=[],post=async(c,x)=>{m.push(x)},w=()=>M.send(d,ADM,env,{employeeId:V,welcome:true,req},{smtp:post}),r1=await w(),r2=await w();
  ok('ficha nova: email a informar que a ficha foi criada, com a entrada no programa',r1.sent&&/ficha foi criada/.test(m[0].subject)&&/A sua ficha foi criada/.test(m[0].text)&&/Entrar com Google/.test(m[0].text)&&/dados que faltam/.test(m[0].text));
  ok('o email de boas-vindas só segue uma vez',r2.sent===false&&r2.already===true&&m.length===1);
  ok('o email pedido à mão mantém o assunto de acesso',(await M.send(db(),ADM,env,{employeeId:V,req},{smtp:post})).sent&&m[1].subject==='Acesso ao programa do Grupo Saúde')}
 const s2=db();ok('falha do Gmail fica registada',await (async()=>{try{await M.send(s2,CEO,env,{employeeId:V,req},{smtp:async()=>{throw Error('x')}});return false}catch(e){return e.status===502&&s2.audit[0].action==='EMAIL_ACESSO_FALHOU'}})());
 console.log('access-email: OK')})().catch(e=>{console.error(e);process.exit(1)});
