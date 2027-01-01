/* «Complete a sua ficha» — em cada entrada, enquanto faltarem dados, o colaborador vê esta janela com os campos em falta
   (pessoais, contactos e morada, IBAN e, para médicos/técnicos, a cédula). Pode preencher já ou carregar «Mais tarde»
   (volta a aparecer na próxima entrada). Só preenche campos vazios; mudar um dado já preenchido é um pedido em
   «O meu perfil», aprovado pelo CEO/Administração. O que ficar em falta aparece no «Hoje» do CEO/Administração. */
(()=>{'use strict';if(window.FirstFillV4)return;
const K='grupo_saude_v4_demo_2',F=()=>window.GSFirstFill,E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}};
const later=id=>{try{return sessionStorage.getItem('gs-firstfill-later:'+id)==='1'}catch{return false}};
let shown=false;
function me(s){const id=String(s.currentUser||'');if(!id||s.ceoViewingAs||s.authMode!=='real')return null;const e=s.employees?.[id];if(!e||e.archived||e.active===false)return null;const u=(s.users||[]).find(x=>String(x.id)===id)||{};return{id,p:{...u,...e,hr:{...(u.hr||{}),...(e.hr||{})}}}}
function inputType(t){return t==='date'?'date':t==='tel'?'tel':'text'}
function open(force=false){const s=R(),m=me(s);if(!m||!F())return false;const miss=F().missing(m.p);if(!miss.length||(!force&&later(m.id)))return false;
 let dlg=document.getElementById('firstFillDialog');if(!dlg){dlg=document.createElement('dialog');dlg.id='firstFillDialog';dlg.className='first-fill';dlg.setAttribute('aria-labelledby','firstFillTitle');document.body.appendChild(dlg)}
 const groups=[...new Map(miss.map(f=>[f.group,f.groupLabel])).entries()];
 dlg.innerHTML=`<form method="dialog" data-ff-form novalidate><h2 id="firstFillTitle">Complete a sua ficha</h2><p class="meta">Olá ${E(String(m.p.name||'').split(' ')[0])}. Faltam alguns dados na sua ficha de colaborador. Preencha o que puder agora; o que deixar em branco volta a ser pedido na próxima entrada. Depois de gravados, só se alteram com aprovação do RH.</p>
 ${groups.map(([g,gl])=>`<fieldset><legend>${E(gl)}</legend>${miss.filter(f=>f.group===g).map(f=>`<label>${E(f.label)}<input name="${E(f.key)}" type="${inputType(f.type)}" ${f.type==='postal'?'placeholder="0000-000" inputmode="numeric" data-postal-code':f.type==='iban'?'placeholder="PT50 …" autocomplete="off"':f.type==='nif'||f.type==='niss'?'inputmode="numeric" autocomplete="off"':f.key==='city'?'data-postal-city':''}></label>`).join('')}</fieldset>`).join('')}
 <p class="error" role="alert" data-ff-error></p><div class="actions"><button type="button" class="secondary" data-ff-later>Mais tarde</button><button type="button" class="primary" data-ff-save>Guardar</button></div></form>`;
 dlg.querySelector('[data-ff-later]').onclick=()=>{try{sessionStorage.setItem('gs-firstfill-later:'+m.id,'1')}catch{}dlg.close()};
 dlg.querySelector('[data-ff-save]').onclick=()=>save(dlg,m.id);
 dlg.addEventListener('cancel',()=>{try{sessionStorage.setItem('gs-firstfill-later:'+m.id,'1')}catch{}},{once:true});
 if(!dlg.open)dlg.showModal();shown=true;return true}
function save(dlg,id){const err=dlg.querySelector('[data-ff-error]');err.textContent='';const s=R(),e=s.employees?.[id];if(!e)return;e.hr=e.hr||{};let n=0;
 try{for(const i of dlg.querySelectorAll('input[name]')){const k=i.name,v=F().check(F().typeOf(k),i.value);if(!v)continue;if(String(e.hr[k]??'').trim())continue;e.hr[k]=v;n++}}catch(x){err.textContent=x.message;return}
 if(!n){err.textContent='Preencha pelo menos um dado, ou carregue em «Mais tarde».';return}
 localStorage.setItem(K,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:state-changed'));
 const left=F().missing({...e,hr:e.hr}).length;try{sessionStorage.setItem('gs-firstfill-later:'+id,'1')}catch{}dlg.close();
 const t=document.createElement('div');t.className='rhm-toast';t.setAttribute('role','status');t.textContent=left?'Dados gravados. Ainda faltam '+left+' — serão pedidos na próxima entrada.':'Ficha completa. Obrigado!';document.body.appendChild(t);setTimeout(()=>t.remove(),4000)}
/* espera o programa abrir (sem ecrã de carregamento) */
function check(){if(shown)return;if(document.documentElement.classList.contains('gs-booting')||document.documentElement.dataset.syncBoot==='pending')return setTimeout(check,800);open()}
document.addEventListener('DOMContentLoaded',()=>setTimeout(check,1500));document.addEventListener('gs:user-changed',()=>{shown=false;setTimeout(check,1000)});
window.FirstFillV4={open,check};
})();
