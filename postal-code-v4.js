/* Código postal → localidade.
   Num campo [data-postal-code], ao completar 0000-000, escreve a localidade no campo [data-postal-city] do mesmo formulário.
   A lista dos códigos (CTT, domínio público) está no próprio programa: nenhum dado da pessoa é enviado para fora. */
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else{root.GSPostalCode=api;api.install(root.document)}})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const SMALL=new Set(['de','da','do','das','dos','e']);
const nice=x=>String(x).split(' ').map((w,i)=>{const l=w.toLowerCase();return i&&SMALL.has(l)?l:i&&/^[A-Z]{3}$/.test(w)&&!/[AEIOU]/.test(w)?w:l.replace(/(^|[-(.'])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase())}).join(' ');
/* só arruma números: letras (código de outro país) ficam como foram escritas */
function format(v){if(/[^\d\s-]/.test(String(v??'')))return String(v);const d=String(v??'').replace(/\D/g,'').slice(0,7);return d.length>4?d.slice(0,4)+'-'+d.slice(4):d}
function find(data,code){const m=/^(\d{4})-(\d{3})$/.exec(String(code??'').trim()),zone=m&&data?.[m[1]];if(!zone)return'';if(typeof zone==='string')return nice(zone);for(const [name,codes] of Object.entries(zone[1]))for(let i=0;i<codes.length;i+=3)if(codes.slice(i,i+3)===m[2])return nice(name);return nice(zone[0])}
/* «Rua X 43, 2740-105 Porto Salvo» → morada, código e localidade em separado */
function split(text){const m=/^(.*?)[\s,;]*(?<!\d)(\d{4})-(\d{3})(?!\d)[\s,;]*(.*)$/.exec(String(text??'').trim());return m?{address:m[1].trim(),postalCode:m[2]+'-'+m[3],city:m[4].trim()}:null}
let list=null;
function load(){return list||=fetch('vendor/codigos-postais.txt').then(r=>{if(!r.ok)throw Error('lista');return r.json()}).catch(e=>{list=null;throw e})}
const cityOf=el=>el.closest('form,dialog,[data-employee-id]')?.querySelector('[data-postal-city]');
function note(el,text){let n=el.parentElement.querySelector('[data-postal-note]');if(!n){if(!text)return;n=document.createElement('small');n.className='meta';n.dataset.postalNote='';n.setAttribute('role','status');el.after(n)}n.textContent=text}
async function fill(el){const code=el.value,city=cityOf(el);note(el,'');if(!city||!/^\d{4}-\d{3}$/.test(code))return;let name='';try{name=find(await load(),code)}catch{note(el,'Não foi possível procurar a localidade. Escreva-a.');return}if(el.value!==code)return;if(!name){note(el,'Código não encontrado. Confirme-o ou escreva a localidade.');return}city.value=name;city.dispatchEvent(new Event('input',{bubbles:true}))}
function install(doc){doc?.addEventListener?.('input',e=>{const el=e.target;if(!el?.matches?.('[data-postal-code]'))return;const end=el.selectionStart===el.value.length,v=format(el.value);if(end&&v!==el.value)el.value=v;fill(el)});
 /* morada escrita toda seguida: o código e a localidade passam para os seus campos */
 doc?.addEventListener?.('change',e=>{const el=e.target;if(!el?.matches?.('[data-postal-address]'))return;const box=el.closest('form,dialog,[data-employee-id]'),code=box?.querySelector('[data-postal-code]'),x=split(el.value);if(!x||!code||code.value&&code.value!==x.postalCode)return;el.value=x.address;code.value=x.postalCode;const city=cityOf(code);if(city&&x.city)city.value=x.city;fill(code)})}
return{format,find,split,install};
});
