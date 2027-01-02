/* Limpeza para o arranque real (lançamento) — regras, sem tocar em nenhuma base de dados.
   Fica: clínicas reais, colaboradores e utilizadores reais, tabelas e modelos (tarefas da operação, acordos, documentos,
   especialidades, funções, tipos de contrato, modelos de declarações/onboarding/contratos, catálogo de formação, regras de bónus,
   permissões, definições de proteção de dados, contabilistas, ligação Meta (sem chaves)).
   Sai: tudo o que é movimento ou registo de teste (pedidos, dias de operação, caixas, faturas, mensagens, ponto, férias, candidatos,
   auditoria, campanhas…) e todas as contas, clínicas e registos fictícios (SYN, Teste, test_…, synthetic…).
   Devolve {state, report}; quem chama decide onde gravar. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSLaunchClean=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const KEEP=['clinics','clinicSpecialties','clinicStructure','clinicCalendars','masterSpecialties','jobRoles','contractTypes','documentCatalog','masterDocuments','roleActionPermissions','tasks','users','professionals','employees','agreements','celebrationSettings','clinicAccounting','contractTemplates','hrOnboardingModels','trainingCatalog','dataProtection','declarationSettings','metaSettings'];
/* Dentro de objetos mistos: só a parte de configuração. */
const PARTIAL={finance:['bonusRules','settings','bonusSettings','categories'],marketing:['settings']};
const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function fictitious(x){if(!x||typeof x!=='object')return false;const id=norm(x.id||x.employeeId||'');const name=norm(x.name||x.fullName||x.title||'');
 return x.synthetic===true||x.fictitious===true||x.demo===true||x.virtualView===true||/^(test_|syn[-_ ]|synthetic|demo[-_]|teste[-_]|__view_)/.test(id)||/^syn\b|\bsyn[- ]|\bteste\b|\btest\b|fict[ií]ci|\bdemonstra/.test(name)}
/* options.removeIds: fichas que o CEO decidiu retirar (repetidas, antigas, de teste sem marca) — saem como as fictícias. */
function clean(input,options={}){const s=JSON.parse(JSON.stringify(input||{})),out={},report={kept:{},removedKeys:[],removed:{},warnings:[]};const chosen=new Set((options.removeIds||[]).map(String));
 const fictIds=new Set();for(const u of [...(s.users||[]),...Object.entries(s.employees||{}).map(([id,e])=>({...e,id:e.id||id}))])if(fictitious(u)||chosen.has(String(u.id)))fictIds.add(String(u.id));
 const isOut=x=>fictitious(x)||(x&&typeof x==='object'&&chosen.has(String(x.id??x.employeeId??'')));
 const fictClinics=new Set((s.clinics||[]).filter(c=>fictitious(c)).map(c=>String(c.id)));
 for(const k of Object.keys(s)){
  if(KEEP.includes(k)){let v=s[k];
   if(Array.isArray(v)){const before=v.length;v=v.filter(x=>!isOut(x)&&!(k==='clinics'&&fictClinics.has(String(x?.id))));if(before!==v.length)report.removed[k]=before-v.length}
   else if(v&&typeof v==='object'&&['employees','professionals','clinicSpecialties','clinicCalendars','clinicStructure','clinicAccounting'].includes(k)){const o={};let n=0;for(const [id,e] of Object.entries(v)){if(fictIds.has(String(id))||fictClinics.has(String(id))||fictitious({...e,id})){n++;continue}o[id]=e}if(n)report.removed[k]=n;v=o}
   out[k]=v;report.kept[k]=Array.isArray(v)?v.length:v&&typeof v==='object'?Object.keys(v).length:1;continue}
  if(PARTIAL[k]&&s[k]&&typeof s[k]==='object'){const o={};for(const sub of PARTIAL[k])if(s[k][sub]!==undefined)o[sub]=s[k][sub];out[k]=o;report.kept[k]=Object.keys(o).join(', ')||'(vazio)';report.removedKeys.push(k+' (movimentos)');continue}
  report.removedKeys.push(k)}
 /* Pessoas que ficam: retirar ligações a clínicas fictícias e marcas de simulação. */
 const strip=p=>{if(!p||typeof p!=='object')return p;for(const f of ['clinics','clinicIds'])if(Array.isArray(p[f]))p[f]=p[f].filter(c=>!fictClinics.has(String(c)));delete p.readOnly;return p};
 (out.users||[]).forEach(strip);Object.values(out.employees||{}).forEach(strip);
 if(!(out.clinics||[]).some(c=>!c.virtual))report.warnings.push('Não ficou nenhuma clínica real — confirme os dados antes do lançamento.');
 if(!(out.users||[]).some(u=>norm(u.role)==='ceo')&&!Object.values(out.employees||{}).some(e=>norm(e.role)==='ceo'))report.warnings.push('Não ficou nenhum utilizador com função CEO — o CEO entra pela conta real (Google/palavra-passe).');
 const missing=[...chosen].filter(id=>!fictIds.has(id));if(missing.length)report.warnings.push('Fichas escolhidas para retirar que não existem nos dados: '+missing.join(', '));
 report.removedPeople=[...fictIds];report.removedClinics=[...fictClinics];return{state:out,report}}
return{KEEP,PARTIAL,fictitious,clean}});
