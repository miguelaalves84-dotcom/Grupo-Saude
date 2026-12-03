/* Recibos em lote — regras (sem ecrã). Encontra a pessoa de cada recibo pelo NIF lido no PDF ou pelo nome do ficheiro
   (NIF, n.º de colaborador ou nome). O que não tiver correspondência certa fica de fora; a última palavra é do CEO/Administração. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GSPayslipBatch=api})(typeof globalThis==='undefined'?this:globalThis,()=>{'use strict';
const N=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
/* NIF português: 9 dígitos, dígito de controlo módulo 11 */
function nifValid(n){n=String(n||'');if(!/^\d{9}$/.test(n)||!/^[1235689]|^45|^7[0-9]|^9[0-9]/.test(n))return false;let s=0;for(let i=0;i<8;i++)s+=Number(n[i])*(9-i);const c=11-s%11;return Number(n[8])===(c>=10?0:c)}
function findNifs(text){const out=new Set(),t=String(text||'');for(const m of t.matchAll(/(?<!\d)(\d{3})[ .]?(\d{3})[ .]?(\d{3})(?!\d)/g)){const n=m[1]+m[2]+m[3];if(nifValid(n))out.add(n)}return[...out]}
function person(s,id){id=String(id);const u=(s.users||[]).find(p=>String(p.id)===id)||{},e=(s.employees||{})[id]||{};return{...u,...e,id,hr:{...(u.hr||{}),...(e.hr||{})}}}
const __notPartner=p=>String(p?.role||p?.kind||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase()!=='SOCIO'; /* perfil Sócio não é colaborador */function people(s){return __people0(s).filter(__notPartner)}
function __people0(s){return[...new Set([...(s.users||[]).map(p=>String(p.id)),...Object.keys(s.employees||{})])].map(id=>person(s,id)).filter(p=>!p._new&&String(p.id)!=='u1').map(p=>({id:p.id,name:p.name||'',nif:String(p.hr?.nif||p.nif||'').replace(/\D/g,''),number:String(p.hr?.employeeNumber||p.employeeNumber||''),active:p.active!==false}))}
/* NIF das empresas (para não confundir com o do colaborador) */
function companyNifs(s){const out=new Set();for(const c of s.clinics||[])for(const v of[c.nif,c.company?.nif,c.employer?.nif])if(v)out.add(String(v).replace(/\D/g,''));for(const p of people(s))void p;for(const u of[...(s.users||[]),...Object.values(s.employees||{})])for(const v of[u.hr?.payrollEmployerNif])if(v)out.add(String(v).replace(/\D/g,''));return out}
function byFileName(list,fileName){const base=String(fileName||'').replace(/\.[a-z0-9]+$/i,''),n=N(base),digits=base.match(/\d{9}/g)||[];
 for(const d of digits){const p=list.filter(x=>x.nif===d);if(p.length===1)return{employeeId:p[0].id,method:'NIF no nome do ficheiro'}}
 const nums=list.filter(x=>x.number&&new RegExp('(^| )'+N(x.number).replace(/ /g,' ?')+'( |$)').test(n));if(nums.length===1)return{employeeId:nums[0].id,method:'N.º de colaborador no nome do ficheiro'}
 const words=new Set(n.split(' ').filter(w=>w.length>1)),names=list.filter(x=>{const w=N(x.name).split(' ').filter(w=>w.length>2);return w.length>=2&&w.every(t=>words.has(t))});if(names.length===1)return{employeeId:names[0].id,method:'Nome no ficheiro'}
 return null}
/* uma página ou ficheiro → pessoa */
function match(s,{fileName='',text=''}){const list=people(s),company=companyNifs(s),found=findNifs(text).filter(n=>!company.has(n)),hits=list.filter(p=>p.nif&&found.includes(p.nif));
 if(hits.length===1)return{employeeId:hits[0].id,name:hits[0].name,method:'NIF no recibo',nif:hits[0].nif,sure:true};
 if(hits.length>1)return{employeeId:'',method:'Vários NIF de colaboradores no mesmo recibo',nifs:hits.map(h=>h.nif),sure:false};
 const f=byFileName(list,fileName);if(f){const p=list.find(x=>x.id===f.employeeId);return{...f,name:p.name,nif:p.nif,sure:true}}
 return{employeeId:'',method:found.length?'NIF '+found.join(', ')+' sem colaborador na plataforma':'Sem NIF nem nome reconhecível',sure:false}}
/* PDF com várias páginas: agrupa páginas seguidas da mesma pessoa; páginas sem NIF juntam-se à anterior (2.ª folha do recibo) */
function group(s,fileName,pages){const out=[];for(const pg of pages){const m=match(s,{fileName:'',text:pg.text});const last=out.at(-1);
  if(m.sure&&last&&last.employeeId===m.employeeId){last.pages.push(pg.index);continue}
  if(!m.sure&&last&&!findNifs(pg.text).length){last.pages.push(pg.index);continue}
  out.push({...m,pages:[pg.index]})}
 if(out.length===1&&!out[0].sure){const f=match(s,{fileName,text:''});if(f.sure)Object.assign(out[0],f)}
 return out}
function guard(s){const me=person(s,s.currentUser),r=N(me.role||me.kind);if(!(String(s.currentUser)==='u1'||me.active!==false&&['CEO','ADMINISTRACAO'].includes(r)))throw Error('Carregar recibos: reservado ao CEO e à Administração.')}
return{nifValid,findNifs,match,group,people,companyNifs,guard}});
