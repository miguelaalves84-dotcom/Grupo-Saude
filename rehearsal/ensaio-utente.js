/* Ensaio: página do utente (a mesma do site) ligada aos exemplos guardados neste navegador. Só na versão de testes. Não envia nada. */
(()=>{'use strict';const K='grupo_saude_v4_demo_2',C=window.GSOnlineCare,code=(/\/consulta\/([A-Za-z0-9]{8,60})/.exec(new URLSearchParams(location.search).get('x')||'')||[])[1]||'';
 const R=()=>{try{return JSON.parse(localStorage.getItem(K)||'{}')}catch{return{}}},now=()=>new Date().toISOString(),s=R();
 window.GS_SITE_DATA.clinics=(s.clinics||[]).filter(c=>c&&!/^administra/i.test(String(c.id))).map(c=>({id:String(c.id),name:c.name||'Clínica',city:c.city||'',phone:'',email:'',address:'',hours:'',specialties:[],gallery:[],social:{},geo:{}}));
 window.GS_VISIT=C.patientView(s,code,now());window.GS_ROUTE='visita~'+code;
 const real=window.fetch,reply=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json'}});
 window.fetch=async(u,o)=>{const m=/resource=(site-[a-z]+)/.exec(String(u));if(!m)return real(u,o);const b=JSON.parse(o?.body||'{}'),st=R();
  try{if(m[1]==='site-care')C.accept(st,b.code,{consent:b.consent===true,priceCents:b.priceCents},now());
   else if(m[1]==='site-exam'){const c=C.byCode(st,b.code);c.files=[...(c.files||[]),{id:'ensaio-'+Date.now()+c.files.length,name:String(b.name||'exame').slice(0,120),mime:'application/pdf',size:Math.round(String(b.dataUrl||'').length*.75),at:now()}];c.updatedAt=now();localStorage.setItem(K,JSON.stringify(st));return reply({ok:true,files:c.files.length})}
   else return reply({error:'No ensaio, este pedido não é enviado.'},400);
   localStorage.setItem(K,JSON.stringify(st));return reply({ok:true})}catch(e){return reply({error:e.message},400)}}})();
