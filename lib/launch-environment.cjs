'use strict';
/* Interruptor de produção (lançamento de gruposaude.online).
   Até ao lançamento, o servidor recusava tudo em produção (VERCEL_ENV=production). Agora produção só funciona quando o
   projeto de produção tem, ao mesmo tempo:
     - GS_PRODUCTION_APPROVED=gruposaude-v4   (autorização explícita do CEO, posta só no projeto de produção)
     - GS_V4_ENVIRONMENT=production
   Sem as duas, produção continua bloqueada como antes. Os ambientes de testes não mudam.
   A base de dados de produção também tem de ser a aprovada (ver security-isolation.cjs): gs_v4_producao, com a marca
   «production» dentro da própria base. */
const APPROVAL='gruposaude-v4';
const PRODUCTION_DATABASE='gs_v4_producao';
function approved(env){return !!env&&env.VERCEL_ENV==='production'&&env.GS_PRODUCTION_APPROVED===APPROVAL&&env.GS_V4_ENVIRONMENT==='production'}
/* true quando é produção sem autorização: aí tudo continua recusado. */
function blocked(env){return !!env&&env.VERCEL_ENV==='production'&&!approved(env)}
/* Variáveis do tipo GS_*_ENVIRONMENT: em testes têm de ser «preview»; em produção aprovada podem ser «production». */
function stageOk(value,env){return value==='preview'&&!approved(env)||value==='production'&&approved(env)}
module.exports={APPROVAL,PRODUCTION_DATABASE,approved,blocked,stageOk};
