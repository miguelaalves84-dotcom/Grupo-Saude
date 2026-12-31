/* Primeiro preenchimento da ficha pelo próprio colaborador — regras partilhadas (programa e servidor).
   - FIELDS: os dados que o colaborador preenche no 1.º acesso (pessoais, contactos e morada, IBAN e, para médicos e
     técnicos, a cédula profissional).
   - missing(p): o que ainda falta na ficha da pessoa.
   - onlyFills(cur,next): true se a gravação só PREENCHE campos desta lista que estavam vazios (não muda mais nada).
     É a única gravação que o colaborador pode fazer na própria ficha; mudar um valor já existente continua a ser
     um pedido aprovado pelo CEO/Administração (Meu perfil). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSFirstFill=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const FIELDS=[
 ['personal','Dados pessoais',[['birthDate','Data de nascimento','date'],['nif','NIF','nif'],['niss','N.º de Segurança Social','niss'],['cc','N.º do Cartão de Cidadão / documento de identificação','text'],['ccValidUntil','Validade do documento de identificação','date'],['nationality','Nacionalidade','text']]],
 ['contact','Contactos e morada',[['phone','Telemóvel','tel'],['address','Morada','text'],['postalCode','Código postal','postal'],['city','Localidade','text'],['emergencyName','Contacto de emergência (nome)','text'],['emergencyPhone','Contacto de emergência (telefone)','tel']]],
 ['bank','Dados bancários',[['iban','IBAN','iban']]],
 ['professional','Profissionais',[['professionalLicense','N.º da cédula profissional','text'],['professionalLicenseExpiry','Validade da cédula profissional','date']]]];
const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
const clinical=p=>/MEDIC|TECNIC|FISIOTERAP|TERAPEUT|ENFERM|PSICOLOG/.test(norm(p?.role||p?.kind||p?.profession));
const keys=()=>FIELDS.flatMap(g=>g[2].map(f=>f[0]));
function groups(p){return FIELDS.filter(g=>g[0]!=='professional'||clinical(p))}
const val=(p,k)=>String((p?.hr||{})[k]??p?.[k]??'').trim();
function missing(p){return groups(p).flatMap(([g,gl,fs])=>fs.filter(([k])=>!val(p,k)).map(([k,l,t])=>({group:g,groupLabel:gl,key:k,label:l,type:t})))}
/* validação simples de cada campo (o RH confirma depois) */
function check(type,v){v=String(v||'').trim();if(!v)return'';if(v.length>200)throw Error('Texto demasiado longo.');
 if(type==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('Data inválida.');
 if(type==='nif'&&!/^\d{9}$/.test(v.replace(/\s/g,'')))throw Error('O NIF tem 9 algarismos.');
 if(type==='niss'&&!/^\d{11}$/.test(v.replace(/\s/g,'')))throw Error('O n.º de Segurança Social tem 11 algarismos.');
 if(type==='iban'&&!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v.replace(/\s/g,'').toUpperCase()))throw Error('IBAN inválido.');
 if(type==='postal'&&!/^\d{4}-\d{3}$/.test(v))throw Error('Código postal no formato 0000-000.');
 if(type==='tel'&&!/^[+\d][\d\s]{8,18}$/.test(v))throw Error('Telefone inválido.');
 return['nif','niss','iban'].includes(type)?v.replace(/\s/g,'').toUpperCase():v}
const typeOf=k=>FIELDS.flatMap(g=>g[2]).find(f=>f[0]===k)?.[2]||'text';
/* Escolhas de sim ou não que são da própria pessoa: pode mudá-las sempre. */
const CHOICES=['birthdayVisible'];
/* Servidor: a gravação do colaborador na própria ficha só pode acrescentar valores a campos vazios desta lista, ou mudar uma dessas escolhas. */
function onlyFills(cur,next){if(!cur||typeof cur!=='object'||!next||typeof next!=='object')return false;
 const strip=o=>{const c=JSON.parse(JSON.stringify(o||{}));c.hr=c.hr||{};for(const k of [...keys(),...CHOICES])delete c.hr[k];return JSON.stringify(sortKeys(c))};
 if(strip(cur)!==strip(next))return false;let added=0;
 for(const k of keys()){const a=String((cur.hr||{})[k]??'').trim(),b=String((next.hr||{})[k]??'').trim();if(a===b)continue;if(a)return false;try{if(check(typeOf(k),b)!==b)return false}catch{return false}added++}
 for(const k of CHOICES){const a=(cur.hr||{})[k],b=(next.hr||{})[k];if(a===b)continue;if(typeof b!=='boolean')return false;added++}
 return added>0}
function sortKeys(o){if(Array.isArray(o))return o.map(sortKeys);if(o&&typeof o==='object')return Object.fromEntries(Object.keys(o).sort().map(k=>[k,sortKeys(o[k])]));return o}
return{FIELDS,groups,missing,check,typeOf,onlyFills,keys,CHOICES,clinical}});
