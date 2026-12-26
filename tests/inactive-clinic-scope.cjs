/* Clínica inativa: continua na gestão de clínicas (para reativar), mas fora da operação, marcações e site. */
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','access-scope-v4.js'),'utf8');
function load(state){const store={grupo_saude_v4_demo_2:JSON.stringify(state)};const window={RoleAccessAdminV4:{permission:()=>true}};const ctx={window,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}},console};vm.createContext(ctx);vm.runInContext(src,ctx);return window.AccessScopeV4}
const clinics=[{id:'lagoa',name:'Lagoa',active:false},{id:'loures',name:'Loures',active:true}];
let A=load({currentUser:'ceo',users:[{id:'ceo',role:'CEO'}],clinics});
assert.equal(A.canClinic('lagoa','clinics'),true,'CEO gere a ficha da clínica inativa');
assert.equal(A.canClinic('lagoa','operation'),false,'clínica inativa fora da operação');
assert.equal(A.canClinic('lagoa','bookings'),false,'clínica inativa fora das marcações');
assert.ok(!A.clinics().includes('lagoa'));
A=load({currentUser:'adm',users:[{id:'adm',role:'ADMINISTRAÇÃO',clinics:['loures']}],clinics});
assert.equal(A.canClinic('lagoa','clinics'),false,'Administração só gere as suas clínicas');
A=load({currentUser:'adm',users:[{id:'adm',role:'ADMINISTRAÇÃO',clinics:['lagoa']}],clinics});
assert.equal(A.canClinic('lagoa','clinics'),true,'Administração da clínica inativa continua a vê-la');
A=load({currentUser:'x',users:[{id:'x',role:'CEO',active:false}],clinics});
assert.equal(A.canClinic('lagoa','clinics'),false,'utilizador inativo não gere nada');
console.log('PASS inactive-clinic-scope: clínica inativa fica na lista para reativar, fora da operação');
