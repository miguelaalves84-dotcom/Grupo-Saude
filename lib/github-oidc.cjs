'use strict';
/* Agendamentos sem segredo: o GitHub Actions assina um bilhete (OIDC, RS256) que diz de que repositório, ramo e
   ficheiro de agendamento vem o pedido. O servidor só aceita bilhetes:
   - assinados pelo GitHub (chaves públicas em token.actions.githubusercontent.com), dentro da validade;
   - para o público «gruposaude-cron»;
   - do repositório do Grupo Saúde (pelo número, que não muda com o nome), ramo principal (main);
   - de um dos ficheiros de agendamento permitidos e só por agendamento ou arranque manual.
   Ninguém fora deste repositório consegue obter um bilhete assim. */
const crypto=require('crypto');
const ISS='https://token.actions.githubusercontent.com',AUD='gruposaude-cron',REPO='miguelaalves84-dotcom/Grupo-Saude',REPO_ID='1400696938';
const WORKFLOWS={'rh-mail-run':'rh-mailbox.yml','docs-mail-run':'rh-mailbox.yml','push-run':'rh-mailbox.yml','ad-publish-run':'rh-mailbox.yml','commercial-run':'commercial.yml'};
const b64=s=>Buffer.from(String(s).replace(/-/g,'+').replace(/_/g,'/'),'base64');
let cache={at:0,keys:null};
async function jwks(fetcher,now){if(cache.keys&&now-cache.at<3600e3)return cache.keys;const r=await fetcher(ISS+'/.well-known/jwks');if(!r.ok)throw Error('JWKS');const j=await r.json();cache={at:now,keys:j.keys||[]};return cache.keys}
/* Devolve true só se o bilhete for válido para este recurso. Nunca lança. */
async function verify(token,resource,{now=Date.now(),fetcher=globalThis.fetch}={}){
 try{const wf=WORKFLOWS[resource];if(!wf||typeof token!=='string'||token.length>8000)return false;
  const parts=token.split('.');if(parts.length!==3)return false;
  const head=JSON.parse(b64(parts[0]).toString('utf8')),claims=JSON.parse(b64(parts[1]).toString('utf8'));
  if(head.alg!=='RS256'||!head.kid)return false;
  let jwk=(await jwks(fetcher,now)).find(k=>k.kid===head.kid);
  if(!jwk){cache.at=0;jwk=(await jwks(fetcher,now)).find(k=>k.kid===head.kid)}
  if(!jwk||jwk.kty!=='RSA')return false;
  const key=crypto.createPublicKey({key:{kty:'RSA',n:jwk.n,e:jwk.e},format:'jwk'});
  if(!crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),key,b64(parts[2])))return false;
  const t=Math.floor(now/1000),aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];
  if(claims.iss!==ISS||!aud.includes(AUD))return false;
  if(!(Number(claims.exp)>t-30)||Number(claims.nbf||0)>t+30||Number(claims.iat||0)>t+30)return false;
  if(String(claims.repository_id)!==REPO_ID||claims.repository!==REPO)return false;
  if(claims.ref!=='refs/heads/main'||!['schedule','workflow_dispatch'].includes(claims.event_name))return false;
  if(claims.workflow_ref!==`${REPO}/.github/workflows/${wf}@refs/heads/main`)return false;
  return true}catch{return false}}
function _reset(){cache={at:0,keys:null}}
module.exports={verify,ISS,AUD,REPO,REPO_ID,WORKFLOWS,_reset};
