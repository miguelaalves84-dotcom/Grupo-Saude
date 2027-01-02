/* Marca de um valor: igual no programa e no servidor para o mesmo conteúdo, seja qual for a ordem dos campos.
   Blocos com uma parte por clínica ou por pessoa (MAPS) gravam só a parte mudada; a marca diz se essa parte ainda é a que se estava a ver. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSStateStamp=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const MAPS=['stockLedgers','clinicOccupancy','lastAccess','attentionRead','hrOnboarding','hrOffboarding','currentAccounts','employeeDocuments'];
function text(v){if(Array.isArray(v))return'['+v.map(x=>text(x===undefined?null:x)).join(',')+']';if(v&&typeof v==='object')return'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+text(v[k])).join(',')+'}';return JSON.stringify(v)}
function stamp(v){if(v===undefined||v===null)return'';const s=text(v);let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return s.length.toString(36)+'.'+(4294967296*(2097151&b)+(a>>>0)).toString(36)}
return{MAPS,stamp,text}});
