'use strict';
/* Entrada de muita gente ao mesmo tempo (abertura das clínicas): cada clínica conta pelo seu endereço de internet, uma clínica inteira
   consegue entrar com Google em poucos minutos, e as tentativas de adivinhar a palavra-passe de uma conta continuam travadas aos 10. */
const assert=require('node:assert/strict'),O='https://identity.example.invalid',host='ep-synthetic.c-7.eu-central-1.aws.neon.tech';let n=0;const ok=(m,c)=>{assert.ok(c,m);n++;console.log('✓',m)};
process.on('unhandledRejection',e=>{if(!/Failed to initialize database adapter/.test(String(e?.message)))throw e});
const env={GS_SECURITY_ENVIRONMENT:'synthetic-test',GS_IDENTITY_ENGINE:'better-auth',GS_IDENTITY_SECRET:'x'.repeat(48),GS_IDENTITY_BASE_URL:O+'/',GS_SECURITY_REMOTE_TEST:'approved-synthetic',GS_IDENTITY_ALLOWED_HOST:host,GS_IDENTITY_DATABASE_URL:'postgresql://gs_identity_runtime:pw@'+host+'/gs_v4_identity_test?sslmode=verify-full',GS_GOOGLE_CLIENT_ID:'test-client.apps.googleusercontent.com',GS_GOOGLE_CLIENT_SECRET:'test-secret'};
(async()=>{const make=async()=>{const seen=new Map(),pool={query:async(q,p=[])=>{if(/gs_security_environment/.test(q))return{rows:[{environment:'synthetic-only'}]};if(/gs_security_limits/.test(q)){seen.set(p[0],(seen.get(p[0])||0)+1);return{rows:[{attempts:seen.get(p[0])}]}}return{rows:[]}}};
  const id=await require('../lib/security-identity.cjs').createIdentity({pool,env});id.auth.handler=async rq=>new Response(JSON.stringify(/social/.test(rq.url)?{url:'https://accounts.google.com/o/oauth2/v2/auth?x=1'}:{}),{status:/sign-in\/email/.test(rq.url)?401:200,headers:{'content-type':'application/json'}});return id};
 const Runtime=require('../lib/identity-runtime.cjs');
 const hit=(id,action,{real,remote='127.0.0.1',body={}}={})=>new Promise((done,no)=>{let code=200;const res={setHeader(){},getHeader(){},status(c){code=c;return this},json(){done(code)},send(){done(code)},end(){done(code)}};Runtime.handler({method:'POST',headers:{origin:O,'content-type':'application/json',...(real?{'x-real-ip':real}:{})},query:{action},body,socket:{remoteAddress:remote}},res,{env,identity:async()=>id}).catch(no)});
 const many=async(k,f)=>{const r=[];for(let i=0;i<k;i++)r.push(await f(i));return r},blocked=r=>r.filter(c=>c===429).length;
 let id=await make();const morning=await many(60,i=>hit(id,'googleStart',{real:'203.0.113.'+(1+i%4)}));ok('60 pessoas em 4 clínicas entram com Google no mesmo quarto de hora',blocked(morning)===0&&morning.every(c=>c===200));
 id=await make();ok('30 pessoas na mesma clínica (mesma internet) entram com Google',blocked(await many(30,()=>hit(id,'googleStart',{real:'203.0.113.9'})))===0);
 ok('terminar sessão não fica bloqueado',blocked(await many(100,()=>hit(id,'signOut',{real:'203.0.113.9'})))===0);
 id=await make();ok('um abuso continua a ser travado',blocked(await many(400,()=>hit(id,'googleStart',{real:'198.51.100.7'})))>0);
 ok('e não trava as outras clínicas',await hit(id,'googleStart',{real:'203.0.113.10'})===200);
 id=await make();const guess=await many(14,i=>hit(id,'signIn',{real:'198.51.100.'+i,body:{email:'alvo@example.invalid',password:'errada-errada-'+i}}));ok('adivinhar a palavra-passe de uma conta: travado depois de 10, mesmo mudando de endereço',blocked(guess)===4&&guess.slice(0,10).every(c=>c!==429));
 id=await make();ok('quem fala diretamente com o servidor não escolhe o seu endereço',blocked(await many(400,i=>hit(id,'googleStart',{remote:'198.51.100.8',real:'203.0.113.'+(i%250)})))>0);
 const rl=id.options.rateLimit;ok('o motor de contas não corta a entrada com Google aos 3 em 10 segundos',rl.enabled===true&&rl.customRules['/sign-in/social']?.max>=30&&rl.customRules['/sign-out']?.max>=60);
 ok('nem o código por email aos 3 por minuto (várias pessoas na mesma clínica)',rl.customRules['/email-otp/send-verification-otp']?.max>=30&&rl.customRules['/sign-in/email-otp']?.max>=30);
 id=await make();ok('20 pessoas da mesma clínica pedem e usam o código no mesmo quarto de hora',blocked(await many(20,i=>hit(id,'emailCodeSend',{real:'203.0.113.9',body:{email:'p'+i+'@example.invalid'}})))===0&&blocked(await many(20,i=>hit(id,'emailCodeVerify',{real:'203.0.113.9',body:{email:'p'+i+'@example.invalid',otp:'123456'}})))===0);
 ok('adivinhar o código de uma pessoa: travado depois de 10, mesmo mudando de endereço',blocked(await many(14,i=>hit(id,'emailCodeVerify',{real:'198.51.100.'+i,body:{email:'alvo@example.invalid',otp:'00000'+(i%10)}})))===4);
 ok('recuperar a palavra-passe continua limitado a 3',rl.customRules['/request-password-reset'].max===3);
 console.log('login-limits: OK',n);process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
