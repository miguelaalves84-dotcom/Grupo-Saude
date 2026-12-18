'use strict';
/* Quadro de recrutamento: colunas sobre as etapas existentes, etapas antigas, filtros, painel e vagas. */
const assert=require('node:assert/strict'),C=require('../recruitment-board-core-v4');let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS recruitment-board: '+name)};
const base=()=>({currentUser:'u1',users:[{id:'u1',role:'CEO'},{id:'adm',role:'ADMINISTRATIVA'}],clinics:[{id:'a',name:'Lagoa'},{id:'b',name:'Portimão'}],candidates:[
 {id:'1',name:'Ana Costa',stage:'Candidatos',clinic:'a',profession:'Fisioterapeuta'},{id:'2',name:'Bruno Dias',stage:'Entrevista marcada',clinic:'a',interview:{at:'2099-01-01T10:00'}},{id:'3',name:'Carla Reis',stage:'Proposta',clinic:'b'},
 {id:'4',name:'Duarte Sá',stage:'Contratado',clinic:'b'},{id:'5',name:'Eva Lopes',stage:'Recusado',clinic:'a'},{id:'6',name:'Fábio',stage:'Ativo',clinic:'a'},{id:'7',name:'Arquivado',stage:'Candidatos',archived:true}]});
test('colunas Novas/Entrevista/Proposta/Admitido e Recusado; etapas antigas mapeadas',()=>{const b=C.board(base()),col=k=>b.columns.find(c=>c.key===k).items.map(c=>c.id);assert.deepEqual(col('new'),['1']);assert.deepEqual(col('interview'),['2']);assert.deepEqual(col('offer'),['3'],'«Proposta» antiga → Em análise');assert.deepEqual(col('hired'),['4','6']);assert.deepEqual(col('closed'),['5'])});
test('painel: vagas abertas, candidatos, ativas, entrevistas agendadas',()=>{const s=base();C.saveOpening(s,{title:'Fisioterapeuta — Lagoa',clinicId:'a'});C.saveOpening(s,{title:'Rececionista',status:'Fechada'});const k=C.board(s,{now:'2026-11-29T10:00:00Z'}).kpis;assert.deepEqual(k,{openings:1,candidates:6,active:3,interviews:1})});
test('filtros por vaga, unidade e pesquisa',()=>{const s=base(),o=C.saveOpening(s,{title:'Fisio',clinicId:'a'});C.assign(s,'1',o.id);C.assign(s,'2',o.id);let b=C.board(s,{openingId:o.id});assert.equal(b.columns.flatMap(c=>c.items).length,2);
 C.assign(s,'2','');assert.equal(C.board(s,{openingId:o.id}).columns.flatMap(c=>c.items).length,1);assert.equal(C.board(s,{clinicId:'b'}).columns.flatMap(c=>c.items).length,2);assert.equal(C.board(s,{q:'fisioterap'}).columns.flatMap(c=>c.items)[0].id,'1')});
test('só CEO e Administração gerem vagas',()=>{const s=base();s.currentUser='adm';assert.throws(()=>C.saveOpening(s,{title:'Nova'}),/CEO e à Administração/)});
console.log(JSON.stringify({passed:n}));
