/* Desenho das peças de publicidade (SVG → PNG no navegador), com a marca Grupo Saúde:
   símbolo de quatro pétalas (azul #527EBF + marinho #313247), letra sem serifa, muito espaço livre.
   Formatos: história 9:16, feed 4:5, quadrado 1:1, perfil Google 4:3 e carrossel (várias imagens 4:5).
   Estilos: claro, marinho, azul, suave e foto (fotografia por baixo, com véu marinho para o texto se ler).
   Todas as peças levam o rodapé legal (aviso, entidade, NIF, registo ERS e morada) — DL 238/2015 e Reg. ERS 1058/2016.
   Este ficheiro só desenha: o texto e as verificações vêm de quem chama (marketing-images, histórias, estúdio). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GSAdDesign=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const NAVY='#313247',BLUE='#527EBF',F='Inter,Segoe UI,Helvetica Neue,Arial,sans-serif';
const FORMATS=Object.freeze({story:{w:1080,h:1920,label:'História 9:16 (Instagram/Facebook)'},feed:{w:1080,h:1350,label:'Feed 4:5 (Instagram/Facebook)'},square:{w:1080,h:1080,label:'Quadrado 1:1'},google:{w:1200,h:900,label:'Perfil Google 4:3'},carousel:{w:1080,h:1350,label:'Carrossel 4:5 (várias imagens)'}});
const THEMES=Object.freeze({
 claro:{label:'Claro',bg:'#FFFFFF',bg2:'#FFFFFF',ink:NAVY,soft:'#5B5C70',accent:BLUE,deco:'#E9EFF8',deco2:'#D6E2F3',ctaBg:NAVY,ctaInk:'#FFFFFF',ctaSub:'#BFD0EC',band:'#F3F6FB',bandInk:'#4A4B60',tile:false,artBg:'#EEF3FB'},
 marinho:{label:'Marinho',bg:NAVY,bg2:'#25263A',ink:'#FFFFFF',soft:'#D5DAE6',accent:'#9DB8E3',deco:'#3A3C55',deco2:BLUE,ctaBg:'#FFFFFF',ctaInk:NAVY,ctaSub:BLUE,band:'#26273B',bandInk:'#C9CEDB',tile:true,artBg:'#3A3C55'},
 azul:{label:'Azul',bg:'#5B87C6',bg2:'#3D63A3',ink:'#FFFFFF',soft:'#EEF3FB',accent:'#DCE7F7',deco:'#6E95CE',deco2:'#FFFFFF',ctaBg:'#FFFFFF',ctaInk:NAVY,ctaSub:BLUE,band:'#33568F',bandInk:'#E3EAF6',tile:true,artBg:'#6E95CE'},
 suave:{label:'Suave',bg:'#EEF3FB',bg2:'#E2EAF6',ink:NAVY,soft:'#55566B',accent:BLUE,deco:'#DCE6F5',deco2:'#C9D8EF',ctaBg:BLUE,ctaInk:'#FFFFFF',ctaSub:'#E6EEFA',band:'#FFFFFF',bandInk:'#4A4B60',tile:false,artBg:'#FFFFFF'},
 foto:{label:'Fotografia',bg:NAVY,bg2:NAVY,ink:'#FFFFFF',soft:'#E7EAF2',accent:'#B9CCEC',deco:'#3A3C55',deco2:BLUE,ctaBg:'#FFFFFF',ctaInk:NAVY,ctaSub:BLUE,band:'rgba(37,38,58,.92)',bandInk:'#D5DAE6',tile:true,artBg:'#3A3C55'}});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
/* quebra de linhas por largura aproximada (Inter: ~0,53 da altura por carácter; negrito ~0,58) */
function wrap(v,px,size,bold){const max=Math.max(6,Math.floor(px/(size*(bold?.58:.52))));const out=[];let line='';for(const w of String(v||'').split(/\s+/).filter(Boolean)){if((line+' '+w).trim().length>max){if(line)out.push(line);line=w}else line=(line+' '+w).trim()}if(line)out.push(line);return out}
const clip=(lines,n)=>lines.length>n?[...lines.slice(0,n-1),lines[n-1].replace(/[,.;:]?$/,'…')]:lines;
/* pétala do símbolo: quadrado de lado s com três cantos redondos e o canto «c» em bico (tl, tr, bl, br) */
function petal(x,y,s,c,fill){const r=s/2,k={tl:[0,r,r,r],tr:[r,0,r,r],br:[r,r,0,r],bl:[r,r,r,0]}[c],[a,b,d,e]=k;
 return `<path d="M${x+a} ${y} H${x+s-b} ${b?`A${b} ${b} 0 0 1 ${x+s} ${y+b}`:''} V${y+s-d} ${d?`A${d} ${d} 0 0 1 ${x+s-d} ${y+s}`:''} H${x+e} ${e?`A${e} ${e} 0 0 1 ${x} ${y+s-e}`:''} V${y+a} ${a?`A${a} ${a} 0 0 1 ${x+a} ${y}`:''} Z" fill="${fill}"/>`}
function mark(x,y,size,dark){const s=size*.47,g=size*.06,n=dark?'#FFFFFF':NAVY;return petal(x,y,s,'tl',BLUE)+petal(x+s+g,y,s,'tr',n)+petal(x,y+s+g,s,'bl',n)+petal(x+s+g,y+s+g,s,'br',n)}
/* ilustrações planas (centro 0,0; ~ 400 px), cores da marca + um acento */
const ART={
 heart:(p)=>`<path d="M0 150 C -45 112 -170 34 -170 -54 C -170 -116 -122 -156 -74 -156 C -34 -156 -10 -136 0 -112 C 10 -136 34 -156 74 -156 C 122 -156 170 -116 170 -54 C 170 34 45 112 0 150 Z" fill="${p.a}"/><path d="M-230 10 H-90 L-60 -50 L-20 80 L20 -90 L55 40 L80 10 H230" fill="none" stroke="${p.line}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`,
 spine:(p)=>`<path d="M0 -190 C 40 -120 -40 -50 0 20 C 40 90 -40 150 0 200" fill="none" stroke="${p.b}" stroke-width="10" opacity=".5"/>${[-170,-115,-60,-5,50,105,160].map((y,i)=>`<rect x="${-34-i*3+(i%2?8:-8)}" y="${y}" width="${68+i*6}" height="40" rx="14" fill="${i===3?p.a:p.b}"/>`).join('')}`,
 leaf:(p)=>`<circle cx="-40" cy="20" r="120" fill="${p.a}"/><path d="M-40 -100 C -30 -150 0 -170 40 -175" stroke="${p.b}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M40 -175 C 120 -190 170 -130 150 -60 C 80 -60 30 -100 40 -175 Z" fill="${p.b}"/><circle cx="110" cy="110" r="70" fill="${p.b}" opacity=".9"/>`,
 mind:(p)=>`<path d="M-120 60 C -190 20 -170 -110 -80 -130 C -60 -190 40 -190 70 -140 C 160 -140 190 -40 130 20 C 150 90 80 130 30 110 L 30 180 L -60 180 L -60 120 C -90 110 -110 90 -120 60 Z" fill="${p.b}"/><path d="M-70 -60 C -30 -100 30 -100 70 -50 M-60 10 C -20 -20 30 -10 60 20" stroke="${p.a}" stroke-width="14" fill="none" stroke-linecap="round"/><circle cx="150" cy="-150" r="22" fill="${p.a}"/><circle cx="190" cy="-200" r="12" fill="${p.a}"/>`,
 sun:(p)=>`<circle r="95" fill="${p.a}"/>${[0,30,60,90,120,150,180,210,240,270,300,330].map(a=>`<rect x="-10" y="-190" width="20" height="60" rx="10" fill="${p.b}" transform="rotate(${a})"/>`).join('')}`,
 speech:(p)=>`<path d="M-170 -120 h220 a30 30 0 0 1 30 30 v110 a30 30 0 0 1 -30 30 h-130 l-60 50 v-50 h-30 a30 30 0 0 1 -30 -30 v-110 a30 30 0 0 1 30 -30 Z" fill="${p.b}"/><path d="M-10 0 h150 a26 26 0 0 1 26 26 v90 a26 26 0 0 1 -26 26 h-20 v44 l-50 -44 h-80 a26 26 0 0 1 -26 -26 v-90 a26 26 0 0 1 26 -26 Z" fill="${p.a}"/>${[-120,-80,-40].map(x=>`<circle cx="${x}" cy="-40" r="14" fill="${p.a}"/>`).join('')}`,
 bone:(p)=>`<g transform="rotate(-35)"><rect x="-150" y="-30" width="300" height="60" rx="30" fill="${p.b}"/>${[[-150,-35],[-150,35],[150,-35],[150,35]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="48" fill="${p.b}"/>`).join('')}</g><circle cx="120" cy="120" r="44" fill="${p.a}"/>`,
 plus:(p)=>`<path d="M-50 -170 h100 v120 h120 v100 h-120 v120 h-100 v-120 h-120 v-100 h120 Z" fill="${p.b}"/><circle cx="140" cy="-140" r="36" fill="${p.a}"/>`,
 calendar:(p)=>`<rect x="-170" y="-140" width="340" height="300" rx="36" fill="${p.b}"/><rect x="-170" y="-140" width="340" height="80" rx="36" fill="${p.a}"/><rect x="-170" y="-90" width="340" height="30" fill="${p.a}"/>${[-110,0,110].map(x=>`<rect x="${x-14}" y="-175" width="28" height="70" rx="14" fill="${p.line}"/>`).join('')}${[[-100,0],[0,0],[100,0],[-100,85],[0,85]].map(([x,y])=>`<rect x="${x-32}" y="${y-28}" width="64" height="56" rx="12" fill="${p.a}" opacity="${x===0&&y===85?1:.35}"/>`).join('')}`,
 team:(p)=>`${[[-120,30,.8],[120,30,.8],[0,0,1]].map(([x,y,s])=>`<g transform="translate(${x},${y}) scale(${s})"><circle cy="-90" r="62" fill="${x?p.b:p.a}"/><path d="M-110 120 C -110 10 -60 -10 0 -10 C 60 -10 110 10 110 120 Z" fill="${x?p.b:p.a}"/></g>`).join('')}`,
 star:(p)=>`<path d="M0 -180 L48 -62 L176 -56 L76 22 L110 148 L0 78 L-110 148 L-76 22 L-176 -56 L-48 -62 Z" fill="${p.a}"/><circle r="40" fill="${p.b}"/>`};
const ACCENT={heart:'#E5484D',spine:'#12A37A',leaf:'#6AAE2B',mind:'#8B5CF6',sun:'#F59E0B',speech:'#0EA5B7',bone:'#F59E0B',plus:'#14B8A6',calendar:BLUE,team:BLUE,star:'#F5B301'};
function art(icon,t){const k=ART[icon]?icon:'plus',dark=t.tile;return{svg:ART[k]({a:ACCENT[k],b:dark?'#FFFFFF':NAVY,line:dark?NAVY:'#FFFFFF'}),bg:t.artBg}}
/* elementos */
const T=(x,y,s,w,fill,txt,o={})=>`<text x="${x}" y="${y}" font-family="${F}" font-size="${s}" font-weight="${w}" fill="${fill}"${o.anchor?` text-anchor="${o.anchor}"`:''}${o.ls?` letter-spacing="${o.ls}"`:''}${o.op?` opacity="${o.op}"`:''}>${esc(txt)}</text>`;
function background(w,h,t,ad){if(ad.photo&&ad.format==='google'){const x=Math.round(w*.6);return `<rect width="${w}" height="${h}" fill="url(#bg)"/><image href="${esc(ad.photo)}" x="${x}" y="0" width="${w-x}" height="${h}" preserveAspectRatio="xMidYMid slice"/><rect x="${x}" width="${w-x}" height="${h}" fill="${NAVY}" opacity=".12"/>`}if(ad.photo){return `<image href="${esc(ad.photo)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/><rect width="${w}" height="${h}" fill="url(#veil)"/>`}
 const big=Math.max(w,h)*.42;return `<rect width="${w}" height="${h}" fill="url(#bg)"/><g opacity=".9">${petal(w-big*.62,-big*.38,big,'bl',t.deco)}${petal(-big*.55,h-big*.52,big*.9,'tr',t.deco)}</g><circle cx="${w-big*.1}" cy="${big*.62}" r="${big*.09}" fill="${t.deco2}" opacity=".55"/>`}
function header(w,t,ad,pad,sc){const m=Math.round(78*sc),y=pad;const dark=t.tile;
 return `<g>${dark?`<rect x="${pad-12}" y="${y-12}" width="${m+24}" height="${m+24}" rx="${(m+24)/3.2}" fill="#FFFFFF"/>`:''}${mark(pad,y,m,false)}</g>`+T(pad+m+(dark?34:24),y+m*.46,Math.round(40*sc),800,t.ink,'Grupo Saúde')+(ad.clinic?T(pad+m+(dark?34:24),y+m*.46+Math.round(40*sc),Math.round(30*sc),500,t.accent,ad.clinic):'')+(ad.badge?(()=>{const s=Math.round(28*sc),bw=Math.round(ad.badge.length*s*.6+56);return `<rect x="${w-pad-bw}" y="${y+m/2-s*1.05}" width="${bw}" height="${s*2.1}" rx="${s*1.05}" fill="${t.ctaBg}"/>`+T(w-pad-bw/2,y+m/2+s*.36,s,800,t.ctaInk,ad.badge,{anchor:'middle',ls:1})})():'')}
function legal(w,h,t,ad,pad,sc){const s=Math.round(22*sc),lh=Math.round(s*1.32),lines=[...clip(wrap(ad.disclaimer,w-pad*2,s),2),...clip(wrap(ad.ident,w-pad*2,s),2),...(ad.address?clip(wrap(ad.address,w-pad*2,s),1):[])];const bh=lines.length*lh+Math.round(36*sc),top=h-bh-(ad.safeBottom||0);
 return{top,svg:`<rect x="0" y="${top}" width="${w}" height="${bh+(ad.safeBottom||0)}" fill="${t.band}"/>`+lines.map((l,i)=>T(w/2,top+Math.round(18*sc)+s+i*lh,s,i<2?500:400,t.bandInk,l,{anchor:'middle'})).join('')}}
function cta(x,y,wd,t,ad,sc){if(!ad.cta)return{h:0,svg:''};const big=Math.round(46*sc),sub=Math.round(36*sc),h=Math.round((ad.cta.line?150:100)*sc);
 return{h,svg:`<rect x="${x}" y="${y}" width="${wd}" height="${h}" rx="${h/2}" fill="${t.ctaBg}"/>`+T(x+wd/2,y+(ad.cta.line?h*.45:h*.62),big,900,t.ctaInk,ad.cta.title,{anchor:'middle'})+(ad.cta.line?T(x+wd/2,y+h*.8,sub,700,t.ctaSub,ad.cta.line,{anchor:'middle'}):'')}}
/* bloco de texto: devolve linhas posicionadas a partir de y */
function textBlock(x,y,wd,t,ad,sc,big){const out=[];const ks=Math.round((big?36:28)*sc),hs=Math.round((big?104:68)*sc),bs=Math.round((big?44:36)*sc),ns=Math.round((big?40:34)*sc);
 if(ad.dateLine){const ds=Math.round(34*sc);out.push(T(x,y+ds,ds,600,t.soft,ad.dateLine));y+=ds+Math.round(22*sc)}
 if(ad.kicker){out.push(T(x,y+ks,ks,800,t.accent,String(ad.kicker).toUpperCase(),{ls:2}));y+=ks+Math.round(26*sc)}
 for(const l of clip(wrap(ad.headline,wd,hs,true),ad.headlineLines||3)){y+=hs*1.06;out.push(T(x-3,y,hs,900,t.ink,l))}
 if(ad.named){y+=Math.round(14*sc);for(const l of clip(wrap(ad.named,wd,ns),2)){y+=ns*1.3;out.push(T(x,y,ns,600,t.ink,l))}}
 if(ad.bodyKicker){y+=Math.round(30*sc);for(const l of clip(wrap(String(ad.bodyKicker).toUpperCase(),wd,ks,true),2)){y+=ks*1.3;out.push(T(x,y,ks,800,t.accent,l,{ls:1}))}}
 if(ad.body){y+=Math.round(22*sc);for(const l of clip(wrap(ad.body,wd,bs),ad.bodyLines||5)){y+=bs*1.36;out.push(T(x,y,bs,400,t.soft,l))}}
 if(ad.source){y+=Math.round(16*sc);const ss=Math.round(25*sc);y+=ss*1.3;out.push(T(x,y,ss,500,t.accent,'Fonte: '+ad.source))}
 return{y,svg:out.join('')}}
/* ad: {format, theme, clinic, badge, kicker, headline, named, body, source, icon, photo, cta:{title,line}, disclaimer, ident, address, slide:{i,n}} */
function svg(ad){const f=FORMATS[ad.format]||FORMATS.feed,{w,h}=f,t=THEMES[ad.photo?'foto':ad.theme]||THEMES.claro,sc=w/1080,pad=Math.round(80*sc),story=ad.format==='story',wide=ad.format==='google';
 const safeBottom=story?Math.round(150):0;const L=legal(w,h,t,{...ad,safeBottom},pad,sc*(wide?.95:1));const parts=[background(w,h,t,ad),header(w,t,ad,story?pad+60:pad,sc*(wide?.9:1))];
 const ctaR=cta(pad,0,w-pad*2,t,ad,sc*(wide?.85:1));
 if(wide){/* texto à esquerda, ilustração ou fotografia à direita */
  const colW=Math.round(w*.6)-pad,top=pad+Math.round(120*sc),ch=cta(0,0,colW,t,ad,sc*.78).h;let tb;for(const bl of [3,2,1,0]){tb=textBlock(pad,top,colW,t,{...ad,headlineLines:3,bodyLines:bl,body:bl?ad.body:''},sc*.72,false);if(tb.y+Math.round(34*sc)+ch<=L.top-Math.round(24*sc))break}parts.push(tb.svg);
  const c2=cta(pad,tb.y+Math.round(34*sc),colW,t,ad,sc*.78);parts.push(c2.svg);
  if(!ad.photo){const a=art(ad.icon,t),cx=Math.round(w*.79),cY=Math.round((top+L.top)/2),r=Math.round(Math.min(w*.19,(L.top-top)/2-10));parts.push(`<circle cx="${cx}" cy="${cY}" r="${r}" fill="${a.bg}"/><g transform="translate(${cx},${cY}) scale(${(r/250).toFixed(3)})">${a.svg}</g>`)}}
 else{const tb0=textBlock(0,0,w-pad*2,t,ad,sc,story);/* medir */const textH=tb0.y,gap=Math.round(40*sc);
  const ctaY=L.top-gap-ctaR.h-(story?Math.round(40):0),headerBottom=(story?pad+60:pad)+Math.round(110*sc),textTop=ad.noArt?Math.round(headerBottom+(ctaY-headerBottom-textH)/2):ctaY-gap-textH;
  if(!ad.photo&&!ad.noArt){const avail=textTop-headerBottom-gap;if(avail>Math.round(220*sc)){const a=art(ad.icon,t),r=Math.round(Math.min(avail/2,w*.3)),cx=w/2,cy=headerBottom+avail/2+gap/2;parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${a.bg}"/><g transform="translate(${cx},${cy}) scale(${(r/250).toFixed(3)})">${a.svg}</g>`)}}
  if(ad.slide){const s=Math.round(30*sc);parts.push(T(w-pad,headerBottom+s,s,800,t.accent,ad.slide.i+' / '+ad.slide.n,{anchor:'end'}));if(ad.slide.i<ad.slide.n)parts.push(T(w-pad,L.top-Math.round(28*sc),s,700,t.accent,'Deslize →',{anchor:'end'}));if(ad.bigNumber)parts.push(T(pad-8,Math.max(headerBottom,textTop)-Math.round(10*sc),Math.round(260*sc),900,t.deco2,ad.bigNumber,{op:.9}))}
  parts.push(textBlock(pad,Math.max(headerBottom,textTop),w-pad*2,t,ad,sc,story).svg);const c=cta(pad,ctaY,w-pad*2,t,ad,sc);parts.push(c.svg)}
 if(ad.photo&&ad.photoNote){const s=Math.round(20*sc);parts.push(wide?T(w-pad,L.top-Math.round(14*sc),s,600,'#ffffff',ad.photoNote,{anchor:'end',op:.9}):T(pad,L.top-Math.round(14*sc),s,600,'#ffffff',ad.photoNote,{op:.85}))}
 parts.push(L.svg);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient><linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}" stop-opacity=".55"/><stop offset=".35" stop-color="${NAVY}" stop-opacity=".15"/><stop offset=".55" stop-color="${NAVY}" stop-opacity=".55"/><stop offset="1" stop-color="${NAVY}" stop-opacity=".96"/></linearGradient></defs>${parts.join('\n')}</svg>`}
/* carrossel: capa + uma imagem por ponto + fecho com marcação; devolve lista de SVG */
function carousel(c){const n=c.items.length+2,base={format:c.format||'carousel',theme:c.theme,clinic:c.clinic,disclaimer:c.disclaimer,ident:c.ident,address:c.address,photo:c.photo,photoNote:c.photoNote};
 const out=[svg({...base,kicker:c.kicker,headline:c.title,body:c.subtitle,icon:c.icon,slide:{i:1,n}})];
 c.items.forEach((it,k)=>out.push(svg({...base,photo:null,bigNumber:String(k+1),kicker:c.kicker,headline:it.title,body:it.text,source:it.source,icon:it.icon||c.icon,noArt:true,headlineLines:3,bodyLines:7,slide:{i:k+2,n}})));
 out.push(svg({...base,photo:null,kicker:c.closingKicker||'Cuide de si',headline:c.closing||'Fale connosco',icon:'calendar',cta:c.cta,slide:{i:n,n}}));return out}
function themes(){return Object.entries(THEMES).filter(([k])=>k!=='foto').map(([k,v])=>({id:k,label:v.label}))}
return{FORMATS,THEMES,svg,carousel,themes,mark,wrap}});
