/* Ensaio das consultas online — SÓ na versão de testes (scripts/build-rehearsal.cjs); não vai para o programa real.
   Abre com ?ensaio=consultas-online: cria exemplos inventados, como se as clínicas já tivessem o registo de telemedicina,
   e mostra uma barra para mudar de perfil. Guarda tudo só neste navegador. */
(()=>{'use strict';const K='grupo_saude_v4_demo_2',ON='gs_ensaio_consultas',root=document.documentElement;
 const asked=new URLSearchParams(location.search).get('ensaio')==='consultas-online';
 try{if(!asked&&localStorage.getItem(ON)!=='1')return}catch{return}
 const real=()=>root.dataset.sync==='server'||root.dataset.mode==='authenticated'||root.dataset.v4ext==='server';
 const R=()=>JSON.parse(localStorage.getItem(K)||'{}');
 const ROLES=[['ceo','u1','CEO'],['gestao','test_admin','Administração'],['call','test_call','Call Center'],['medico','test_med','Médico da clínica'],['fora','ensaio_fora','Médico de fora'],['adm','test_adm','Administrativa']];
 const rnd=n=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';return[...crypto.getRandomValues(new Uint8Array(n))].map(x=>A[x%A.length]).join('')};
 function seed(){const s=R(),H=36e5,now=Date.now(),t=h=>new Date(now+h*H).toISOString(),cls=(s.clinics||[]).filter(c=>c&&c.active!==false&&c.operational!==false&&!c.virtual&&!/^administra/i.test(String(c.id))),all=cls.map(c=>String(c.id)),home=all.includes('abranfir')?'abranfir':all[0];
  s.currentUser='u1';s.ceoViewingAs=null;s.attentionRead={};s.employees=s.employees||{};
  for(const [id,name,mode,rate] of [['test_med','Médico/a Exemplo','yes',60],['ensaio_fora','Médico/a de Fora Exemplo','only',50]]){let u=s.users.find(x=>x.id===id);if(!u)s.users.push(u={id,email:id+'@exemplo.invalid',role:'MEDICO/A'});Object.assign(u,{name,active:true,clinics:all});s.employees[id]={...s.employees[id],id,name,role:u.role,clinics:all,active:true,hr:{...s.employees[id]?.hr,percentageRate:rate,onlineCare:mode}}}
  s.onlineSettings={clinics:Object.fromEntries(all.map(id=>[id,{on:true,ers:true,mbway:'900000000',iban:'PT50000201231234567890154',holder:'Exemplo de ensaio',at:t(0),by:'u1'}]))};
  const paid={at:t(-20),by:'test_call',method:'MB WAY',ref:''};let n=0;
  const mk=(patient,doctorId,h,o={})=>({id:'oc-ensaio'+rnd(8),code:rnd(28),clinicId:home,doctorId,doctorName:s.employees[doctorId].name,patient,phone:'9000000'+String(++n).padStart(2,'0'),email:'',startsAt:t(h),minutes:20,priceCents:4500,meet:'',status:'Marcada',paid:null,files:[],at:t(-48),by:'test_call',history:[],updatedAt:t(-2),...o});
  const care={at:t(-10),priceCents:4500,version:'ensaio',channel:'site'},file=(id,name,mime)=>({id:'ensaio-'+id,name,mime,size:820000,at:t(-3)});
  s.onlineConsults=[mk('Maria Exemplo (por pagar)','test_med',26),mk('António Exemplo (paga, falta aceitar)','test_med',3,{paid}),mk('Rita Exemplo (a decorrer agora)','test_med',-.1,{paid,care,files:[file(1,'analises.pdf','application/pdf'),file(2,'radiografia.jpg','image/jpeg')]}),mk('Carlos Exemplo (não apareceu)','test_med',-5,{paid,care}),mk('Helena Exemplo (terminada)','test_med',-50,{paid,care,status:'Terminada',endedAt:t(-49.6),reportDone:true}),mk('Jorge Exemplo (médico de fora)','ensaio_fora',2,{paid,care})];
  localStorage.setItem(K,JSON.stringify(s));localStorage.setItem(ON,'1')}
 function go(role){const r=ROLES.find(x=>x[0]===role);window.CEOReservedAreaV4.select(r[1]);setTimeout(()=>{if(role!=='adm')window.App.showView('onlinecare');paint(role)},150)}
 function paint(role){const d=document.getElementById('gsEnsaio');d.querySelectorAll('[data-ensaio]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ensaio===role)));d.querySelector('b').textContent='Ensaio: '+(ROLES.find(x=>x[0]===role)||ROLES[0])[2]+' · mudar ▾';d.querySelector('details').open=false}
 function bar(){const d=document.createElement('div');d.id='gsEnsaio';d.innerHTML='<details><summary><b>Ensaio</b></summary><p>Dados inventados, só neste navegador. Escolha o perfil:</p><div>'+ROLES.map(([k,,l])=>'<button type="button" data-ensaio="'+k+'">'+l+'</button>').join('')+'</div><p>Para ver como o utente: numa consulta, «Copiar mensagem» e abra a ligação noutro separador.</p><button type="button" data-ensaio-novo>Recomeçar com os exemplos</button></details>';
  const css=document.createElement('style');css.textContent='#gsEnsaio{position:fixed;left:50%;transform:translateX(-50%);top:0;z-index:900;max-width:min(94vw,720px);background:#fff4d6;color:#3b2a00;border:1px solid #c89b2a;border-top:0;border-radius:0 0 12px 12px;padding:4px 14px;font-size:.85rem;box-shadow:0 4px 14px rgba(0,0,0,.18)}#gsEnsaio summary{cursor:pointer;min-height:28px;display:flex;align-items:center;justify-content:center}#gsEnsaio p{margin:4px 0}#gsEnsaio div{display:flex;flex-wrap:wrap;gap:6px}#gsEnsaio button{min-height:40px;border:1px solid #c89b2a;border-radius:8px;background:#fff;color:#3b2a00;padding:0 10px;margin:2px 0 6px}#gsEnsaio [aria-pressed=true]{background:#3b2a00;color:#fff}';document.head.appendChild(css);document.body.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ensaio)return go(b.dataset.ensaio);if(confirm('Apagar o que fez no ensaio e recomeçar?')){seed();location.reload()}})}
 /* O utente aceita ou envia exames noutro separador: o programa mostra logo. */
 addEventListener('storage',e=>{if(e.key===K)document.dispatchEvent(new Event('gs:state-changed'))});
 window.GS_SITE_URL=location.origin+'/ensaio-utente.html?x=';
 const wait=setInterval(()=>{if(real()){clearInterval(wait);return}if(!(window.App&&window.OnlineCareV4&&window.CEOReservedAreaV4&&R().users?.length))return;clearInterval(wait);
  if(localStorage.getItem(ON)!=='1'){seed();return location.reload()}bar();go('ceo')},120)})();
