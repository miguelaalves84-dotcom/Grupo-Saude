'use strict';
/* Avaliador de entrevistas: sugestão pelo Claude (simulado). Sem chave → recusa; só CEO/Administração; sem nome do candidato no pedido. */
const assert=require('node:assert/strict'),S=require('../lib/interview-ai-service');let n=0;const T=async(name,fn)=>{await fn();n++;console.log('PASS interview-ai: '+name)};
const store={};const s={query:async(q,p)=>{if(q.startsWith('select'))return store[p[0]]?[{value:store[p[0]]}]:[];store[p[0]]=p[1];return[]}};
const ceo={id:'c',role:'CEO',active:true},adm={id:'a',role:'Administração',active:true},med={id:'m',role:'Médico/a',active:true};
const body={action:'suggest',name:'SYN Nome Secreto',email:'x@example.invalid',role:'Fisioterapeuta',criteria:[{id:'tech',name:'Competência técnica',weight:3},{id:'comm',name:'Comunicação',weight:2}],scores:{tech:4,comm:5},notes:'Boa comunicação.'};
let sent=null;const fake={beta:{messages:{create:async r=>{sent=r;return{stop_reason:'end_turn',usage:{input_tokens:1000,output_tokens:500},content:[{type:'text',text:JSON.stringify({summary:'Candidato sólido.',strengths:['Comunicação'],concerns:[],followUpQuestions:['Disponibilidade aos sábados?'],alerts:[],suggestedGrade:'A'})}]}}}}};
const env={ANTHROPIC_API_KEY:'test-key'};
(async()=>{
await T('sem chave no servidor: recusa e não chama a IA',async()=>{await assert.rejects(S.handle(s,ceo,body,{},{anthropic:fake}),/chave/);assert.equal(sent,null);assert.equal((await S.handle(s,ceo,{action:'status'},{})).ready,false)});
await T('só CEO e Administração',async()=>{await assert.rejects(S.handle(s,med,body,env,{anthropic:fake}),/reservado/);await S.handle(s,adm,{action:'status'},env)});
await T('pedido sem nome, email ou CV; modelo e formato estruturado',async()=>{const out=await S.handle(s,ceo,body,env,{anthropic:fake});assert.equal(out.suggestedGrade,'A');const txt=JSON.stringify(sent.messages);assert(!txt.includes('Secreto')&&!txt.includes('example.invalid'));assert.equal(sent.model,'claude-opus-5-5');assert.equal(sent.output_config.format.type,'json_schema');assert(JSON.parse(store.ad_ai_usage).eur>0)});
await T('sem pontuações nem notas: pede primeiro a avaliação humana',async()=>{await assert.rejects(S.handle(s,ceo,{...body,scores:{},notes:''},env,{anthropic:fake}),/Pontue/)});
console.log(JSON.stringify({passed:n}))})().catch(e=>{console.error(e);process.exit(1)});
