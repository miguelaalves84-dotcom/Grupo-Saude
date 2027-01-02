'use strict';
/* Fotografias de fundo geradas por IA (Google Gemini, modelo de imagem) para as publicações.
   Regras (publicidade em saúde e boa-fé): sem pessoas nem rostos (nada de doentes fictícios), sem antes/depois,
   sem procedimentos clínicos, sem texto, marcas ou logótipos. A imagem final leva «Imagem criada com IA».
   O pedido é montado no servidor a partir de opções fixas (não há texto livre do utilizador).
   Chave só no servidor: GEMINI_API_KEY. Modelo: GS_AD_IMAGE_MODEL (por defeito gemini-2.5-flash-image).
   Custo estimado por imagem: GS_AD_IMAGE_EUR (por defeito 0,05 €), descontado do limite mensal partilhado. */
const SCENES=Object.freeze({
 clinica:{label:'Sala da clínica (sem pessoas)',prompt:'a bright, calm, modern physiotherapy and health clinic room, empty, natural daylight, clean wooden and white surfaces, plants'},
 natureza:{label:'Natureza calma',prompt:'a calm natural landscape in Portugal at soft morning light, open sky, gentle green hills, serene and hopeful mood'},
 objetos:{label:'Objetos de bem-estar',prompt:'a tidy still life of wellbeing objects on a light table: water bottle, sneakers, towel, fresh fruit, soft daylight, minimal composition'},
 abstrato:{label:'Abstrato com as cores da marca',prompt:'soft abstract shapes and gentle gradients in navy blue (#313247) and calm blue (#527EBF) with white light, minimal and elegant'}});
const RULES='Photorealistic but natural. Absolutely no people, no faces, no hands, no bodies, no patients, no doctors. No text, no letters, no numbers, no logos, no brands, no watermarks. No medical procedures, no needles, no blood, no injuries, no before/after. Leave calm empty space for text overlay.';
const RATIO={feed:'4:5',carousel:'4:5',square:'1:1',story:'9:16',google:'3:4'};
const model=env=>/^[a-z0-9.\-]{3,60}$/.test(String(env.GS_AD_IMAGE_MODEL||''))?env.GS_AD_IMAGE_MODEL:'gemini-2.5-flash-image';
const cost=env=>{const n=Number(env.GS_AD_IMAGE_EUR);return Number.isFinite(n)&&n>0&&n<2?n:0.05};
const fail=m=>Object.assign(Error(m),{status:400});
function prompt(b){const sc=SCENES[b.scene]||SCENES.clinica;const area=String(b.specialty||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z ]/g,'').slice(0,40);return `Background photograph for a health clinic social media post${area?' about '+area:''}: ${sc.prompt}. ${RULES}`}
async function generate(s,a,b,env,deps,H){if(!H.imageReady(env))throw fail('As fotografias por IA ainda não estão ligadas neste ambiente (falta a chave da Google no servidor).');
 if(!SCENES[b.scene])throw fail('Escolha uma cena.');await H.entity(s,b.clinicId);
 const u=await H.usage(s),c=cost(env);if(H.left(u,env)<c)throw fail('Limite mensal da IA atingido ('+H.budget(env)+' €). Volte a tentar no próximo mês.');
 const f=deps.fetch||fetch,m=model(env);
 const r=await f('https://generativelanguage.googleapis.com/v1/models/'+encodeURIComponent(m)+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt(b)}]}],generationConfig:{imageConfig:{aspectRatio:RATIO[b.format]||'4:5'}}})});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw fail(r.status===429?'A Google pediu para esperar um pouco. Tente daqui a um minuto.':r.status===400||r.status===403?'A chave da Google foi recusada. Confirme a chave no servidor.':'A Google não respondeu. Tente de novo.');
 const part=(j.candidates?.[0]?.content?.parts||[]).find(p=>p.inlineData?.data||p.inline_data?.data),d=part&&(part.inlineData||part.inline_data);
 if(!d)throw fail('A Google não devolveu imagem (pode ter recusado o pedido). Tente outra cena.');
 const mime=/^image\/(png|jpeg|webp)$/.test(d.mimeType||d.mime_type)?(d.mimeType||d.mime_type):'image/png';if(String(d.data).length>3400000)throw fail('Imagem demasiado grande. Tente de novo.');
 u.eur+=c;u.images++;u.log.push({at:new Date().toISOString(),by:a.id,kind:'image',scene:b.scene,eur:c});await H.saveUsage(s,a,u);
 return{photo:'data:'+mime+';base64,'+d.data,note:'Imagem criada com IA',scene:b.scene,status:H.status(env,u)}}
module.exports={generate,prompt,SCENES,RATIO,model,cost};
