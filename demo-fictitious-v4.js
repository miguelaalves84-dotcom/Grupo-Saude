/* Dados FICTÍCIOS só para testes (demonstração): registo ERS, NIF, telefone das clínicas; especialidades, cédulas,
   capacidade, salário e função no bónus dos colaboradores de teste. Só preenche o que estiver vazio e marca tudo como
   fictício. Não corre no modo servidor nem em sessão autenticada. Os dados verdadeiros substituem-nos na ficha. */
(()=>{'use strict';const K='grupo_saude_v4_demo_2',FLAG='fictitiousSeedV1';
const local=()=>/^(127\.0\.0\.1|localhost)$/.test(location.hostname)&&!/[?&]fictitious=1\b/.test(location.search);
const demo=()=>document.documentElement.dataset.mode!=='authenticated'&&document.documentElement.dataset.v4ext!=='server'&&document.documentElement.dataset.sync!=='server'&&!local();
const SPECS=[['fic-fisio','Fisioterapia'],['fic-fisiatria','Fisiatria'],['fic-osteo','Osteopatia'],['fic-nutri','Nutrição']];
function patch(){if(!demo())return false;let s;try{s=JSON.parse(localStorage.getItem(K)||'null')}catch{return false}if(!s||s[FLAG])return false;
 const cs=(s.clinics||[]).filter(c=>c&&!/^administra/i.test(String(c.id)));if(!cs.length||!(s.users||[]).length)return false;cs.forEach((c,i)=>{const n=String(i+1).padStart(2,'0');if(!c.phone&&!(c.phones||[]).length){c.phone='210 000 0'+n;c.phones=[c.phone]}c.ers={...(c.ers||{}),license:c.ers?.license||('E9000'+n)};if(!c.legalEntity?.nif)c.legalEntity={name:c.legalEntity?.name||'Grupo Saúde — entidade FICTÍCIA para testes, Lda.',nif:'500000000'};c.fictitiousData=true});
 s.masterSpecialties=s.masterSpecialties||[];for(const [id,name] of SPECS)if(!s.masterSpecialties.some(x=>x.name===name))s.masterSpecialties.push({id,name,active:true,fictitious:true});
 const idOf=n=>s.masterSpecialties.find(x=>x.name===n)?.id;s.clinicSpecialties=s.clinicSpecialties||{};for(const c of cs){const cur=s.clinicSpecialties[c.id]||[];if(!cur.length)s.clinicSpecialties[c.id]=SPECS.map(([,n])=>idOf(n))}
 const cap=Object.fromEntries(Array.from({length:7},(_,d)=>[d,{treatments:d===0?0:32}]));
 const fill=(p)=>{if(!p)return;const r=String(p.role||'').toUpperCase(),hr=p.hr||{};if(!hr.admissionDate)hr.admissionDate='2024-01-15';if(!Number(hr.grossSalary))hr.grossSalary=/ADMINISTRA[CÇ][AÃ]O/.test(r)?1800:/ADMINISTRATIVA|CALL/.test(r)?950:/MEDIC/.test(r)?2200:/TECNIC/.test(r)?1200:hr.grossSalary||0;if(hr.mealAllowance==null)hr.mealAllowance=6;
  if(/MEDIC/.test(r)){if(!(p.specialtyIds||[]).length)p.specialtyIds=[idOf('Fisiatria')];if(!hr.professionalLicense)hr.professionalLicense='OM 99001 (fictícia)'}
  if(/TECNIC/.test(r)){if(!(p.specialtyIds||[]).length)p.specialtyIds=[idOf('Fisioterapia')];if(!hr.professionalLicense)hr.professionalLicense='C-099001 (fictícia)';if(!hr.weeklyCapacity||!Object.keys(hr.weeklyCapacity).length)hr.weeklyCapacity=cap;if(!hr.bonusFunction)hr.bonusFunction='fisio'}
  hr.fictitiousData=true;p.hr=hr};
 for(const u of s.users||[])if(/^test_/.test(String(u.id)))fill(u);for(const [id,e] of Object.entries(s.employees||{}))if(/^test_/.test(String(e.id||id)))fill(e);
 if(window.GSDemoCatalogFix&&!s.demoCatalogFixV1){try{GSDemoCatalogFix.fix(s)}catch{}s.demoCatalogFixV1=new Date().toISOString()}if(window.GSDemoCatalogFix?.pilot&&!s.demoPilotPortimaoV1){try{GSDemoCatalogFix.pilot(s)}catch{}s.demoPilotPortimaoV1=new Date().toISOString()}
 s[FLAG]=new Date().toISOString();localStorage.setItem(K,JSON.stringify(s));return true}
const apply=()=>{if(patch()){try{window.App?.renderAll?.()}catch{}document.dispatchEvent(new CustomEvent('gs:state-changed'));return true}return false};
/* Numa demonstração acabada de limpar, os dados iniciais só são gravados depois de o programa arrancar: tentar de novo. */
patch();document.addEventListener('DOMContentLoaded',()=>{if(apply())return;let n=0;const t=setInterval(()=>{if(patch()){clearInterval(t);location.reload();return}if(++n>=20)clearInterval(t)},250)});
window.GSDemoFictitious={patch,FLAG};
})();
/* — Correção das listas de demonstração (antes em demo-catalog-fix-v4.js) — */
/* Correção única dos dados de demonstração (só no modo demonstração, nunca com dados reais):
   - funções: retira «Psicólogo/a» e acrescenta as funções do grupo (fisioterapia);
   - especialidades fictícias que o grupo não tem (Psicologia, Cardiologia) ficam inativas; acrescenta Fisiatria;
   - registos antigos ligados às clínicas fictícias c1/c2/c3 passam para as clínicas reais (Abranfir, Loures, Lagoa).
   Tudo continua editável em Tabelas / Configuração. */
(()=>{'use strict';
const K='grupo_saude_v4_demo_2',FLAG='demoCatalogFixV1',PILOT='demoPilotPortimaoV1';
const local=()=>(location.protocol==='file:'||/^(127\.0\.0\.1|localhost)$/.test(location.hostname))&&!/[?&]fictitious=1\b/.test(location.search);
const demo=()=>document.documentElement.dataset.mode!=='authenticated'&&document.documentElement.dataset.v4ext!=='server'&&document.documentElement.dataset.sync!=='server'&&!local();
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();
const ROLES=['Fisioterapeuta','Auxiliar de fisioterapia','Administrativa','Médico/a fisiatra','Osteopata','Nutricionista'];
const WRONG_ROLES=['psicologo/a','psicologo','psicologa'],WRONG_SPECS=['psicologia','cardiologia'];
function fix(s){
 const changes=[];
 s.jobRoles=s.jobRoles||[];for(const r of s.jobRoles)if(WRONG_ROLES.includes(N(r.name))&&r.active!==false){r.active=false;changes.push('Função «'+r.name+'» desativada')}
 for(const name of ROLES)if(!s.jobRoles.some(r=>N(r.name)===N(name))){s.jobRoles.push({id:'jr-'+N(name).replace(/[^a-z]+/g,'-'),name,active:true});changes.push('Função «'+name+'» acrescentada')}
 const repl=s.jobRoles.find(r=>N(r.name)==='fisioterapeuta');for(const c of s.candidates||[]){const r=s.jobRoles.find(x=>String(x.id)===String(c.role));if(r&&WRONG_ROLES.includes(N(r.name))&&repl){c.role=repl.id;changes.push('Candidatura de '+(c.name||c.id)+' passou para Fisioterapeuta')}}
 s.masterSpecialties=s.masterSpecialties||[];const wrongIds=new Set();for(const x of s.masterSpecialties)if(WRONG_SPECS.includes(N(x.name))){wrongIds.add(String(x.id));if(x.active!==false){x.active=false;changes.push('Especialidade «'+x.name+'» desativada')}}
 let fis=s.masterSpecialties.find(x=>N(x.name)==='fisiatria');if(!fis){fis={id:'fic-fisiatria',name:'Fisiatria',active:true,fictitious:true};s.masterSpecialties.push(fis);changes.push('Especialidade «Fisiatria» acrescentada')}
 for(const [cid,ids] of Object.entries(s.clinicSpecialties||{})){if(!Array.isArray(ids))continue;const next=[...new Set(ids.filter(id=>!wrongIds.has(String(id))).concat(ids.some(id=>wrongIds.has(String(id)))?[fis.id]:[]))];if(next.length!==ids.length||next.some((v,i)=>v!==ids[i]))s.clinicSpecialties[cid]=next}
 for(const p of [...(s.users||[]),...Object.values(s.employees||{})]){if(Array.isArray(p.specialtyIds)&&p.specialtyIds.some(id=>wrongIds.has(String(id)))){p.specialtyIds=[...new Set(p.specialtyIds.map(id=>wrongIds.has(String(id))?fis.id:id))];changes.push((p.name||p.id)+' passou para Fisiatria')}if(WRONG_SPECS.includes(N(p.specialty)))p.specialty='Fisiatria'}
 for(const r of s.requests||[])if(WRONG_SPECS.includes(N(r.specialty)))r.specialty='Fisiatria';
 const ids=new Set((s.clinics||[]).map(c=>String(c.id))),map={};[['c1','abranfir'],['c2','loures'],['c3','lagoa']].forEach(([a,b])=>{if(!ids.has(a)&&ids.has(b))map[a]=b});
 if(Object.keys(map).length){const m=v=>map[String(v)]||v,touch=o=>{if(!o||typeof o!=='object')return;for(const k of ['clinic','clinicId'])if(o[k]!=null&&map[String(o[k])]){o[k]=m(o[k])}for(const k of ['clinics','clinicIds'])if(Array.isArray(o[k]))o[k]=[...new Set(o[k].map(m))]};
  for(const k of ['requests','candidates','callBookings','complaints','alerts','cash','agendaEvents','tasks']){const v=s[k];if(Array.isArray(v))v.forEach(touch)}
  for(const [key,d] of Object.entries(s.days||{})){const c=String(d?.clinic||'');if(map[c]){const nk=key.replace(new RegExp('_'+c+'$'),'_'+map[c]);d.clinic=map[c];if(!s.days[nk]){s.days[nk]=d;delete s.days[key]}}}
  if(map[String(s.opClinic)])s.opClinic=map[String(s.opClinic)];changes.push('Registos das clínicas fictícias antigas passaram para Abranfir, Loures e Lagoa')}
 return changes}
function pilot(s){const hit=(s.clinics||[]).find(c=>String(c.id)==='portimao'||[c.name,c.city,c.locality,c.address].some(v=>N(v).includes('portimao')));if(hit){if(hit.pilot)return[];hit.pilot=true;return['Clínica «'+(hit.name||hit.id)+'» (Portimão) marcada como clínica piloto']}s.clinics.push({id:'portimao',name:'Portimão',city:'Portimão',active:true,operational:true,pilot:true,address:'',phone:'',workingDays:[1,2,3,4,5]});s.clinicSpecialties=s.clinicSpecialties||{};s.clinicSpecialties.portimao=s.clinicSpecialties.portimao||[];return['Clínica piloto «Portimão» acrescentada (morada, telefone, especialidades e equipa por preencher em Clínicas)']}
function run(){if(!demo())return false;let s;try{s=JSON.parse(localStorage.getItem(K)||'null')}catch{return false}if(!s||!s.fictitiousSeedV1||s.authMode==='real'||s.authenticatedSubject)return false;if(!(s.clinics||[]).length)return false;if(s[FLAG]&&s[PILOT])return false;const at=new Date().toISOString(),changes=[];if(!s[FLAG]){changes.push(...fix(s));s[FLAG]=at}if(!s[PILOT]){changes.push(...pilot(s));s[PILOT]=at}if(changes.length){s.audit||=[];s.audit.unshift({id:'demo-catalog-fix-'+at,at,by:'system:demo-fixture',module:'Tabelas / Configuração',action:'Listas de demonstração corrigidas',detail:changes.join(' · ')})}localStorage.setItem(K,JSON.stringify(s));return changes.length>0}
window.GSDemoCatalogFix={fix,pilot};
const apply=()=>{if(run()){try{location.reload()}catch{}}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(apply,400));else setTimeout(apply,400);
})();
