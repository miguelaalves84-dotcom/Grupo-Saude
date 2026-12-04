'use strict';
/* Agendamentos sem segredo: só bilhetes assinados pelo GitHub, do repositório do Grupo Saúde, ramo main e ficheiro certo. */
const assert=require('assert'),crypto=require('crypto'),O=require('../lib/github-oidc.cjs');
const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),other=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'k1',alg:'RS256',use:'sig'};
const fetcher=async url=>{assert.strictEqual(url,O.ISS+'/.well-known/jwks');return{ok:true,json:async()=>({keys:[jwk]})}};
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const NOW=1796200000000,t=Math.floor(NOW/1000);
const base={iss:O.ISS,aud:O.AUD,repository:O.REPO,repository_id:O.REPO_ID,ref:'refs/heads/main',event_name:'schedule',workflow_ref:O.REPO+'/.github/workflows/rh-mailbox.yml@refs/heads/main',iat:t-10,nbf:t-10,exp:t+300};
function token(claims={},{key=privateKey,head={alg:'RS256',kid:'k1',typ:'JWT'}}={}){const a=enc(head)+'.'+enc({...base,...claims});return a+'.'+crypto.sign('RSA-SHA256',Buffer.from(a),key).toString('base64url')}
const v=(tok,res='rh-mail-run')=>O.verify(tok,res,{now:NOW,fetcher});
const results=[];async function check(name,fn){O._reset();assert.ok(await fn(),name);results.push(name);console.log(JSON.stringify({case:name,passed:true}))}
(async()=>{
 await check('aceita o agendamento do repositório (ramo main, rh-mailbox.yml)',async()=>await v(token()));
 await check('aceita o arranque manual',async()=>await v(token({event_name:'workflow_dispatch'})));
 await check('serve também docs e notificações (mesmo ficheiro)',async()=>await v(token(),'docs-mail-run')&&await v(token(),'push-run')&&await v(token(),'ad-publish-run'));
 await check('recusa assinatura de outra chave',async()=>!await v(token({},{key:other.privateKey})));
 await check('recusa outro repositório (fork/cópia)',async()=>!await v(token({repository:'atacante/Grupo-Saude',repository_id:'999'})));
 await check('recusa o mesmo nome com outro número de repositório',async()=>!await v(token({repository_id:'1'})));
 await check('recusa outro ramo',async()=>!await v(token({ref:'refs/heads/dev',workflow_ref:O.REPO+'/.github/workflows/rh-mailbox.yml@refs/heads/dev'})));
 await check('recusa outro ficheiro de agendamento',async()=>!await v(token({workflow_ref:O.REPO+'/.github/workflows/ci.yml@refs/heads/main'})));
 await check('recusa pedidos de pull request',async()=>!await v(token({event_name:'pull_request'})));
 await check('recusa outro público',async()=>!await v(token({aud:'outro'})));
 await check('recusa outro emissor',async()=>!await v(token({iss:'https://example.com'})));
 await check('recusa bilhete caducado',async()=>!await v(token({exp:t-120})));
 await check('recusa algoritmo diferente (none/HS256)',async()=>!await v(token({},{head:{alg:'HS256',kid:'k1'}}))&&!await v(enc({alg:'none',kid:'k1'})+'.'+enc(base)+'.'));
 await check('recusa conteúdo alterado depois de assinado',async()=>{const [h,,s]=token().split('.');return!await v(h+'.'+enc({...base,repository_id:O.REPO_ID,event_name:'schedule',exp:t+999999})+'.'+s)});
 await check('o ficheiro comercial só serve para o comercial',async()=>{const c=token({workflow_ref:O.REPO+'/.github/workflows/commercial.yml@refs/heads/main'});return await v(c,'commercial-run')&&!await v(c,'rh-mail-run')});
 await check('recurso desconhecido é recusado',async()=>!await v(token(),'appstate'));
 await check('lixo e falha a obter as chaves não rebentam',async()=>!await v('a.b.c')&&!await O.verify(token(),'rh-mail-run',{now:NOW,fetcher:async()=>({ok:false})}));
 await check('caixa de documentos sem Financeiro no servidor: responde «Não configurado» (não falha o agendamento)',async()=>{const H=require('../api/v4-extensions.js');let code=0,body=null;const res={setHeader(){},status(c){code=c;return this},json(b){body=b;return this}};
  await H({method:'POST',query:{resource:'docs-mail-run'},headers:{'x-gs-cron':'s'.repeat(40)},body:{}},res,{context:async()=>({}),env:{GS_RH_MAIL_CRON_SECRET:'s'.repeat(40),VERCEL_ENV:'production'}});return code===200&&body.status==='Não configurado'});
 await check('pedido sem segredo nem bilhete não corre a caixa',async()=>{const H=require('../api/v4-extensions.js');let code=0,body=null;const res={setHeader(){},status(c){code=c;return this},json(b){body=b;return this}};
  await H({method:'POST',query:{resource:'docs-mail-run'},headers:{'x-gs-oidc':'a.b.c'},body:{}},res,{context:async()=>{throw Object.assign(Error('x'),{authStatus:401})},env:{VERCEL_ENV:'production'}});return code!==200});
 console.log(JSON.stringify({passed:results.length,scope:'Agendamentos assinados pelo GitHub'}))
})().catch(e=>{console.error(e);process.exit(1)});
