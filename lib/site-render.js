'use strict';
/* Site público feito no servidor, para o Google ver uma página por clínica.
   Cada endereço (/, /clinicas, /clinicas/<id>, /especialidades, /acordos, /contactos, /legal, /sobre, /recrutamento, …)
   devolve o mesmo site (site/index.html → lib/site-template.js) com: título e descrição próprios, endereço canónico,
   ficha da clínica para o Google (schema.org MedicalClinic), o conteúdo já escrito na página (para quem não corre
   JavaScript) e os dados já incluídos (o site não precisa de os pedir). Também /sitemap.xml e /robots.txt.
   Os dados vêm de site-public-service.content(state): só informação pública. */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const DAYS=[['mon','Segunda','Monday'],['tue','Terça','Tuesday'],['wed','Quarta','Wednesday'],['thu','Quinta','Thursday'],['fri','Sexta','Friday'],['sat','Sábado','Saturday'],['sun','Domingo','Sunday']];
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const hhmm=(h,m)=>String(h).padStart(2,'0')+':'+String(m||0).padStart(2,'0');
/* «8h às 20h», «9:30 - 13h e 14h-19h» → [["08:00","20:00"]]; «Encerrado» → [] */
function spans(t){const v=String(t||'');if(!v.trim()||/encerrad|fechad/i.test(v))return[];const n=[...v.matchAll(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/g)].map(m=>hhmm(m[1],m[2]));const out=[];for(let i=0;i+1<n.length;i+=2)if(n[i]<n[i+1])out.push([n[i],n[i+1]]);return out}
function hoursText(h){if(!h||typeof h!=='object')return String(h||'');return DAYS.map(([k,l])=>h[k]?`${l}: ${h[k]}`:'').filter(Boolean).join(' · ')}
const specs=c=>[...new Set((c.clinics||[]).flatMap(x=>x.specialties||[]))].sort((a,b)=>a.localeCompare(b,'pt'));
function clinicLd(c,base,org){const ld={'@context':'https://schema.org','@type':'MedicalClinic',name:c.name,url:base?base+'/clinicas/'+encodeURIComponent(c.id):undefined,
 address:{'@type':'PostalAddress',streetAddress:c.address||undefined,addressLocality:c.city||undefined,addressCountry:'PT'},telephone:c.phone||(c.phones||[])[0]||undefined,email:c.email||undefined,
 geo:c.geo&&Number.isFinite(+c.geo.lat)&&Number.isFinite(+c.geo.lng)?{'@type':'GeoCoordinates',latitude:+c.geo.lat,longitude:+c.geo.lng}:undefined,
 openingHoursSpecification:c.hours&&typeof c.hours==='object'?DAYS.flatMap(([k,,en])=>spans(c.hours[k]).map(([o,cl])=>({'@type':'OpeningHoursSpecification',dayOfWeek:'https://schema.org/'+en,opens:o,closes:cl}))):undefined,
 availableService:(c.specialties||[]).map(n=>({'@type':'MedicalProcedure',name:n})),parentOrganization:{'@type':'Organization',name:org},image:c.photo&&/^https:\/\//.test(c.photo)?c.photo:undefined};
 return JSON.parse(JSON.stringify(ld))}
function clinicHtml(c){return `<article><h1>${esc(c.name)}</h1><p>${esc(c.address)}</p>${c.phone?`<p>Telefone: <a href="tel:${esc(String(c.phone).replace(/\s/g,''))}">${esc(c.phone)}</a></p>`:''}${c.email?`<p>E-mail: <a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p>`:''}${c.hours?`<p>Horário: ${esc(hoursText(c.hours))}</p>`:''}${c.description?`<p>${esc(c.description)}</p>`:''}${(c.specialties||[]).length?`<h2>Especialidades</h2><ul>${c.specialties.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}</article>`}
/* Todas as páginas: endereço → {route (rota do site), title, desc, body, ld} */
function pages(c,base=''){const org=c.settings?.name||'Grupo Saúde',cl=(c.clinics||[]),towns=cl.map(x=>x.city).filter(Boolean),sp=specs(c);
 const list=cl.map(x=>`<li><a href="/clinicas/${encodeURIComponent(x.id)}">${esc(x.name)}</a> — ${esc(x.address||x.city||'')}</li>`).join('');
 const P={'/':{route:'',title:`${org} — clínicas em ${towns.join(', ')}`,desc:`${org}: ${cl.length} clínicas (${towns.join(', ')}). ${sp.length} especialidades, acordos e convenções, contactos e pedido de consulta.`,body:`<h1>${esc(org)}</h1><p>Clínicas em ${esc(towns.join(', '))}.</p><h2>Clínicas</h2><ul>${list}</ul>`,ld:{'@context':'https://schema.org','@type':'MedicalOrganization',name:org,url:base||undefined,subOrganization:cl.map(x=>({'@type':'MedicalClinic',name:x.name,url:base?base+'/clinicas/'+encodeURIComponent(x.id):undefined}))}},
 '/clinicas':{route:'clinicas',title:`Clínicas | ${org}`,desc:`Moradas, telefones e horários das clínicas ${org}: ${towns.join(', ')}.`,body:`<h1>Clínicas</h1><ul>${list}</ul>`},
 '/especialidades':{route:'especialidades',title:`Especialidades | ${org}`,desc:`${sp.length} especialidades nas clínicas ${org}: ${sp.slice(0,12).join(', ')}…`,body:`<h1>Especialidades</h1><ul>${sp.map(s=>`<li>${esc(s)}: ${cl.filter(x=>(x.specialties||[]).includes(s)).map(x=>`<a href="/clinicas/${encodeURIComponent(x.id)}">${esc(x.city||x.name)}</a>`).join(', ')}</li>`).join('')}</ul>`},
 '/acordos':{route:'acordos',title:`Acordos e convenções | ${org}`,desc:`Seguros, subsistemas e convenções aceites nas clínicas ${org}.`,body:`<h1>Acordos e convenções</h1><ul>${(c.agreements||[]).map(a=>`<li>${esc(a.name)}</li>`).join('')}</ul>`},
 '/contactos':{route:'contactos',title:`Contactos | ${org}`,desc:`Telefones, e-mails e horários das clínicas ${org}.`,body:`<h1>Contactos</h1>${cl.map(clinicHtml).join('')}`},
 '/legal':{route:'legal',title:`Informação legal e privacidade | ${org}`,desc:`Entidades, licenças, registo na ERS e política de privacidade das clínicas ${org}.`,body:`<h1>Informação legal</h1><ul>${cl.map(x=>`<li>${esc(x.name)}${x.license?` — Licença n.º ${esc(x.license)}`:''}${x.ers?` — ERS n.º ${esc(x.ers)}`:''}</li>`).join('')}</ul>`},
 '/recrutamento':{route:'recrutamento',title:`Trabalhe connosco | ${org}`,desc:`Vagas e candidatura espontânea nas clínicas ${org}.`,body:`<h1>Trabalhe connosco</h1><ul>${(c.jobs||[]).map(j=>`<li>${esc(j.title)}</li>`).join('')}</ul>`},
 '/equipa':{route:'equipa',title:`Equipa | ${org}`,desc:`Os profissionais de saúde das clínicas ${org}.`,body:`<h1>Equipa</h1>`},
 '/noticias':{route:'noticias',title:`Notícias e artigos | ${org}`,desc:`Informação para cuidar da sua saúde, das clínicas ${org}.`,body:`<h1>Notícias e artigos</h1>`},
 '/sobre':{route:'sobre',title:`Sobre nós | ${org}`,desc:String(c.settings?.about||`Quem somos: ${org}.`).slice(0,155),body:`<h1>Sobre nós</h1><p>${esc(c.settings?.about||'')}</p>`}};
 for(const x of cl)P['/clinicas/'+x.id]={route:'clinica-'+x.id,title:`${x.name} — ${(x.specialties||[]).slice(0,3).join(', ')}${x.city?' em '+x.city:''}${String(x.name).includes(org)?'':' | '+org}`,desc:`${x.name}: ${x.address||x.city||''}.${x.phone?' Telefone '+x.phone+'.':''} ${(x.specialties||[]).length} especialidades. Pedido de consulta online.`.slice(0,300),body:clinicHtml(x),ld:clinicLd(x,base,org)};
 return P}
const clip=(s,n)=>String(s).length>n?String(s).slice(0,n-1).trimEnd()+'…':String(s);
function page(template,c,path,base=''){const P=pages(c,base),norm=('/'+String(path||'').replace(/^\/+|\/+$/g,'')).replace(/^\/index(\.html)?$/,'/');const p=P[norm],status=p?200:404,pg=p||{route:'',title:`Página não encontrada | ${c.settings?.name||'Grupo Saúde'}`,desc:'',body:'<h1>Página não encontrada</h1><p><a href="/">Voltar ao início</a></p>'};
 const head=`<script>window.GS_API="/api/v4-extensions";window.GS_ROUTE=${json(pg.route)};window.GS_SITE_DATA=${json(c)}</script>`+(base&&p?`<link rel="canonical" href="${esc(base+(norm==='/'?'/':norm))}"><meta property="og:url" content="${esc(base+norm)}">`:'')+(base?`<meta property="og:image" content="${esc(base)}/og-image-v4.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Logótipo Grupo Saúde"><meta name="twitter:card" content="summary_large_image">`:'')+`<meta property="og:title" content="${esc(pg.title)}">`+(pg.desc?`<meta property="og:description" content="${esc(clip(pg.desc,200))}">`:'')+(p?'':'<meta name="robots" content="noindex">')+(pg.ld?`<script type="application/ld+json">${json(pg.ld)}</script>`:'');
 let h=template.replace(/<title>[^<]*<\/title>/,()=>`<title>${esc(pg.title)}</title>`).replace(/<meta name="description" content="[^"]*">/,()=>pg.desc?`<meta name="description" content="${esc(clip(pg.desc,160))}">`:'').replace(/<meta property="og:(title|description)" content="[^"]*">/g,'');
 h=h.replace('<head>',()=>'<head>'+head);if(!h.includes('window.GS_SITE_DATA'))throw Error('Modelo do site sem <head>.');
 h=h.replace('<div id="app"></div>',()=>`<div id="app"><main class="w">${pg.body}<nav><a href="/">Início</a> · <a href="/clinicas">Clínicas</a> · <a href="/especialidades">Especialidades</a> · <a href="/acordos">Acordos</a> · <a href="/contactos">Contactos</a> · <a href="/legal">Informação legal</a></nav></main></div>`);
 return{status,html:h}}
function sitemap(c,base){const now=new Date().toISOString().slice(0,10);return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(pages(c,base)).map(p=>`<url><loc>${esc(base+(p==='/'?'/':p))}</loc><lastmod>${now}</lastmod></url>`).join('\n')}\n</urlset>\n`}
const robots=base=>`User-agent: *\nAllow: /\nDisallow: /api/\n${base?`Sitemap: ${base}/sitemap.xml\n`:''}`;
/* Endereço público do site: GS_SITE_PUBLIC_URL ou o domínio do pedido. */
function baseUrl(req,env){const e=String(env.GS_SITE_PUBLIC_URL||'').replace(/\/$/,'');if(/^https:\/\/[a-z0-9.-]+$/i.test(e))return e;const h=String(req.headers?.['x-forwarded-host']||req.headers?.host||'').split(',')[0].trim().toLowerCase();return/^[a-z0-9.-]+(:\d+)?$/.test(h)?'https://'+h:''}
module.exports={pages,page,sitemap,robots,baseUrl,clinicLd,spans,slug,hoursText};
