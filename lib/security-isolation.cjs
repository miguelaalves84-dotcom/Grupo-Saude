'use strict';
function validate(env){
 const Launch=require('./launch-environment.cjs'),production=Launch.approved(env);
 /* Produção só com o interruptor de lançamento ligado (GS_PRODUCTION_APPROVED + GS_V4_ENVIRONMENT) e GS_SECURITY_ENVIRONMENT=production. */
 if(Launch.blocked(env)||(production?env.GS_SECURITY_ENVIRONMENT!=='production':env.GS_SECURITY_ENVIRONMENT!=='synthetic-test')||env.GS_IDENTITY_ENGINE!=='better-auth'||!env.GS_IDENTITY_DATABASE_URL||!env.GS_IDENTITY_SECRET||env.GS_IDENTITY_SECRET.length<32)throw Error('ISOLATED_IDENTITY_NOT_CONFIGURED');
 if([env.DATABASE_URL].some(v=>v&&v===env.GS_IDENTITY_DATABASE_URL))throw Error('IDENTITY_DATABASE_MUST_BE_SEPARATE');
 const u=new URL(env.GS_IDENTITY_DATABASE_URL),base=new URL(env.GS_IDENTITY_BASE_URL||''),loopback=['127.0.0.1','localhost'].includes(u.hostname),disposable=env.CI==='true'&&env.GS_SECURITY_SYNTHETIC==='true'&&loopback&&u.pathname==='/gs_v4_security_synthetic';
 // Única exceção ao CI descartável: a base de identidade da Fase 2 no projeto Neon de TESTES (UE), só com contas sintéticas.
 // Produção: a mesma exigência de anfitrião Neon (UE, sem pooler, anfitrião autorizado, TLS verify-full), mas só a base gs_v4_producao.
 const neonHost=/^ep-[a-z0-9-]+(?:\.c-\d+)?\.eu-[a-z]+-\d\.aws\.neon\.tech$/.test(u.hostname)&&!u.hostname.includes('-pooler')&&u.hostname===env.GS_IDENTITY_ALLOWED_HOST&&(u.port===''||u.port==='5432')&&u.searchParams.get('sslmode')==='verify-full'&&env.CI!=='true';
 const productionDb=production&&neonHost&&u.pathname==='/'+Launch.PRODUCTION_DATABASE&&['gs_prod_runtime','gs_identity_migrator'].includes(decodeURIComponent(u.username));
 const remote=!disposable&&!production&&env.GS_SECURITY_REMOTE_TEST==='approved-synthetic'&&/^ep-[a-z0-9-]+(?:\.c-\d+)?\.eu-[a-z]+-\d\.aws\.neon\.tech$/.test(u.hostname)&&!u.hostname.includes('-pooler')&&u.hostname===env.GS_IDENTITY_ALLOWED_HOST&&(u.port===''||u.port==='5432')&&u.pathname==='/gs_v4_identity_test'&&['gs_identity_runtime','gs_identity_migrator'].includes(decodeURIComponent(u.username))&&u.searchParams.get('sslmode')==='verify-full'&&env.CI!=='true';
 if(!['postgres:','postgresql:'].includes(u.protocol)||!disposable&&!remote&&!productionDb)throw Error('ONLY_DISPOSABLE_IDENTITY_DATABASE_AUTHORIZED');
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||base.pathname!=='/')throw Error('IDENTITY_ORIGIN_INVALID');
 return{connectionString:u.href,origin:base.origin,disposable,remote,production:productionDb};
}
/* A própria base diz o que é: «synthetic-only» (testes) ou «production». O programa recusa usar uma base de testes em produção e vice-versa. */
async function marker(pool,env=process.env){const want=require('./launch-environment.cjs').approved(env)?'production':'synthetic-only';const result=await pool.query("select environment from gs_security_environment where id='isolation'");if(result.rows?.[0]?.environment!==want)throw Error(want==='production'?'PRODUCTION_DATABASE_MARKER_REQUIRED':'SYNTHETIC_DATABASE_MARKER_REQUIRED')}
module.exports={validate,marker};
