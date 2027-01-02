/* Nome profissional do médico (Operação, consultas online e site).
   O título segue o género escolhido na ficha — nunca é adivinhado pelo nome: «Dra.» (Feminino) ou «Dr.» (Masculino).
   Sem nome escrito, propõe título + primeiro e último nome; pode sempre ser mudado. Outros títulos (Prof., Doutor…) ficam como estão. */
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else{root.GSDoctorName=api;api.install(root.document)}})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const TITLE={Feminino:'Dra.',Masculino:'Dr.'},OTHER=/^(prof|doutor|eng)[a-zª]*\.?\s/i;
const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
function professional(full,written,gender){const t=TITLE[gender],w=clean(written);if(!t||w&&OTHER.test(w))return w;
 const words=clean(full).split(' ').filter(Boolean),base=w?w.replace(/^dr(\.?ª|a)?(\.\s*|\s+)/i,''):words.length>1?words[0]+' '+words.at(-1):words[0]||'';return base?t+' '+base:''}
function install(doc){doc?.addEventListener?.('change',e=>{if(!['hrGender','hrName','hrRole'].includes(e.target?.id))return;const q=id=>doc.getElementById(id),c=q('hrClinicalName');if(!c||!/m[eé]dic/i.test(q('hrRole')?.value||''))return;
 /* o que foi proposto acompanha o nome; o que a pessoa escreveu só muda de título */
 const auto=!clean(c.value)||c.value===c.dataset.auto,v=professional(q('hrName')?.value,auto?'':c.value,q('hrGender')?.value);if(auto&&v)c.dataset.auto=v;if(v)c.value=v})}
return{professional,install};
});
