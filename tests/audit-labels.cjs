/* Auditoria em português: nenhum código interno («cancel», «data-request», «supplier-save») chega ao ecrã. */
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),L=require('../audit-labels-v4.js');
const codes=(file,re)=>[...new Set([...fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8').matchAll(re)].map(m=>m[1]))];
const raw=x=>/^[a-z][a-z0-9-]*$/.test(x);
const SOURCES=[
 ['Stock',codes('stock-core-v4.js',/action==='([a-z-]+)'/g)],
 ['Marketing',[...codes('marketing-core-v4.js',/action==='([a-z-]+)'/g),'creative']],
 ['Agenda',['create','edit','cancel','complete','reopen','split','birthday-shared','birthday-unshared']],
 ['Operação',codes('operation-core-v4.js',/action==='([a-z]+)'/g)],
 ['Operação',codes('operation-core-v4.js',/b\.kind==='([a-z]+)'/g)],
 ['RH',[...codes('hr-growth-core-v4.js',/audit\(s,a,(?:ok\?)?'([a-z-]+)'/g),'data-request-approved','data-request-refused',...codes('hr-lifecycle-core-v4.js',/audit\(s,a,'([a-z-]+)'/g),'onboarding-task','offboarding-task','onboarding-task-add','offboarding-task-add']],
 ['Desenvolvimento RH',codes('hr-development-core-v4.js',/kind==='([a-z]+)'/g)],
 ['Meu RH institucional',codes('hr-portal-core-v4.js',/action==='([a-z-]+)'/g)],
 ['Empresas fornecedoras',codes('supplier-companies-ui-v4.js',/'(company-[a-z-]+)'/g)],
 ['Livro de ponto',['decide','revert','clock','temporary','temporary-proof','manager-entry','correction-request','manual-request','exception-request']],
 ['Documentos RH',codes('employee-documents-core-v4.js',/action==='([a-z]+)'/g)],['Financeiro / Caixa',codes('finance-cash-core-v4.js',/action==='([a-z]+)'/g)],
];
for(const [module,list] of SOURCES)test(module+': todos os códigos têm texto próprio em português',()=>{assert(list.length>1,'sem códigos encontrados');const missing=list.filter(c=>{const t=L.action({module,action:c});return raw(t)||t===L.FALLBACK});assert.deepEqual(missing,[])});
test('código desconhecido nunca aparece tal como está',()=>{assert.equal(L.action({module:'Novo',action:'some-code'}),L.FALLBACK)});
test('textos já em português ficam como estão',()=>{for(const a of ['Abertura da clínica','Aprovado','Recusado','Backup Automático diário'])assert.equal(L.action({module:'RH',action:a}),a);assert.equal(L.action({module:'RH'}),L.FALLBACK)});
test('pedido de dados: os campos aparecem com o nome em português',()=>{assert.equal(L.detail({module:'RH',action:'data-request',detail:'phone,address,postalCode,city,iban,emergencyContact,dependents'}),'telefone, morada, código postal, localidade, IBAN, contacto de emergência, dependentes');const all=Object.keys(require('../hr-growth-core-v4.js').DATA_FIELDS);assert.deepEqual(all.filter(k=>L.detail({action:'data-request',detail:k})===k),[]);assert.equal(L.detail({module:'Chat',action:'Mensagem enviada',detail:'phone,address'}),'phone,address');assert.equal(L.detail({}),'')});
