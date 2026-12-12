'use strict';
/* Documentos e comunicados: todos os regulamentos e comunicados exigem «Tomei conhecimento», mesmo sem marcar «obrigatório». */
const assert=require('node:assert/strict'),C=require('../hr-portal-core-v4');let n=0;
const ceo={id:'c',name:'SYN CEO',role:'CEO',active:true,clinics:['a'],permissions:{personal:true,hrManage:true}},clerk={id:'k',name:'SYN Administrativa',role:'Administrativa',active:true,clinics:['a'],permissions:{personal:true}};
const run=(s,a,action,b)=>C.command(s,a,action,{revision:s.hrPortalRevision||0,requestId:'docs-test-'+(++n),...b},{id:'doc-'+n,at:'2026-12-05T10:00:00Z'});
let s={users:[ceo,clerk],clinics:[{id:'a',name:'SYN A',active:true}],audit:[]};
for(const [kind,category] of [['notice','Geral'],['notice','Evento'],['regulation',undefined]]){const r=run(s,ceo,'publish',{kind,category,title:'SYN '+kind+' '+category,content:'Texto',clinicIds:['a'],roles:[],employeeIds:[],required:false});s=r.state;const d=C.projection(s,clerk).documents.find(x=>x.id===r.result.id);assert.equal(d.required,true,kind+' tem de ser obrigatório');assert.equal(d.pending,true)}
console.log('PASS documentos e comunicados: regulamentos e comunicados (qualquer categoria) exigem sempre tomar conhecimento');
assert.equal(C.projection(s,clerk).documents.filter(d=>d.pending).length,3);
const id=C.projection(s,clerk).documents[0].id;s=run(s,clerk,'acknowledge',{documentId:id,version:1,confirmed:true}).state;assert.equal(C.projection(s,clerk).documents.filter(d=>d.pending).length,2);
console.log('PASS documentos e comunicados: o visto retira só esse item das pendências');
const r=run(s,ceo,'publish',{kind:'declaration',title:'SYN modelo',content:'{{nome}}',clinicIds:['a'],roles:[],employeeIds:[]});assert.equal(C.projection(r.state,clerk).documents.find(x=>x.id===r.result.id).pending,false);
console.log('PASS documentos e comunicados: modelos de declaração não pedem visto');
console.log(JSON.stringify({passed:3}));
