/* Pré-visualização de documentos dentro do programa (sem descarregar) com «Imprimir».
   - PDF: desenhado página a página com pdf.js (vendor/), por isso funciona também em Android/tablet, onde o navegador
     não mostra PDFs dentro da página. Imagens (JPEG/PNG/WEBP): mostradas diretamente.
   - Imprimir: imprime só as páginas do documento (o resto do ecrã fica escondido na impressão).
   - «Descarregar» continua disponível, mas é opcional.
   Uso: GSDocViewer.open(blob|dataUrl|url,{name}). Ligações <a data-doc-view href="…"> abrem aqui em vez de numa nova aba. */
(()=>{'use strict';if(window.GSDocViewer)return;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MAX_PAGES=40;let pdfjs=null,current=null;
/* O leitor de PDF fica guardado no aparelho (cache de 1 ano): ao trocar os ficheiros em vendor/, mudar PDFV. */
const PDFV='1';async function lib(){if(!pdfjs){pdfjs=await import(new URL('vendor/pdf.min.mjs?v='+PDFV,location.href).href);pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs?v='+PDFV,location.href).href}return pdfjs}
const sniff=b=>b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70?'application/pdf':b[0]===255&&b[1]===216?'image/jpeg':b[0]===137&&b[1]===80?'image/png':b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80?'image/webp':'';
async function toBlob(src){if(src instanceof Blob)return src;const s=String(src||'');if(s.startsWith('data:')){const m=/^data:([^;,]+)?(;base64)?,(.*)$/s.exec(s);if(!m)throw Error('Documento inválido.');const bytes=m[2]?Uint8Array.from(atob(m[3]),c=>c.charCodeAt(0)):new TextEncoder().encode(decodeURIComponent(m[3]));return new Blob([bytes],{type:m[1]||''})}
 const r=await fetch(s,{credentials:'same-origin',cache:'no-store'});if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Documento indisponível.')}const name=decodeURIComponent((/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(r.headers.get('content-disposition')||'')||[])[1]||'');const b=await r.blob();b.gsName=name;return b}
function dialog(){let d=document.getElementById('gsDocViewer');if(d)return d;d=document.createElement('dialog');d.id='gsDocViewer';d.className='gs-docview';d.setAttribute('aria-labelledby','gsDocViewerTitle');
 d.innerHTML='<div class="gs-docview-bar"><strong id="gsDocViewerTitle"></strong><span class="gs-docview-info" role="status" aria-live="polite"></span><div class="gs-docview-actions"><button type="button" data-dv-print>🖨 Imprimir</button><button type="button" class="secondary" data-dv-download>Descarregar</button><button type="button" class="secondary" data-dv-close aria-label="Fechar pré-visualização">✕ Fechar</button></div></div><div class="gs-docview-pages" tabindex="0"></div>';
 document.body.appendChild(d);d.addEventListener('close',()=>{/* fechar e reabrir logo a seguir: o aviso «close» chega depois e não pode apagar o documento novo */if(!d.open)cleanup()});d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if('dvClose' in b.dataset)d.close();else if('dvPrint' in b.dataset)print().catch(err=>info(err.message));else if('dvDownload' in b.dataset)download()});return d}
const info=t=>{const x=document.querySelector('#gsDocViewer .gs-docview-info');if(x)x.textContent=t||''};
function cleanup(){if(current?.url)URL.revokeObjectURL(current.url);if(current?.resize)window.removeEventListener('resize',current.resize);const dl=document.querySelector('#gsDocViewer [data-dv-download]');if(dl)dl.hidden=false;current=null;const p=document.querySelector('#gsDocViewer .gs-docview-pages');if(p)p.replaceChildren();document.getElementById('gsPrintPages')?.remove()}
async function open(src,opts={}){const d=dialog();cleanup();const token={};current=token;const pages=d.querySelector('.gs-docview-pages');
 d.querySelector('#gsDocViewerTitle').textContent=opts.name||'Documento';info('A abrir…');if(!d.open)d.showModal();
 try{let blob=await toBlob(src);if(current!==token)return;const head=new Uint8Array(await blob.slice(0,16).arrayBuffer()),type=sniff(head)||blob.type;const name=opts.name||blob.gsName||'documento';d.querySelector('#gsDocViewerTitle').textContent=name;
  token.blob=blob;token.name=name;token.type=type;token.url=URL.createObjectURL(blob);
  if(type.startsWith('image/')){const img=new Image();img.alt=name;img.className='gs-docview-page';img.src=token.url;pages.replaceChildren(img);token.images=[token.url];info('');return true}
  if(type!=='application/pdf'){pages.innerHTML='<p class="gs-docview-msg">Este tipo de ficheiro não tem pré-visualização. Pode descarregá-lo.</p>';d.querySelector('[data-dv-print]').hidden=true;info('');return false}
  d.querySelector('[data-dv-print]').hidden=false;const pdf=await (await lib()).getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;if(current!==token)return;const n=Math.min(pdf.numPages,MAX_PAGES);token.canvases=[];
  const width=Math.min(pages.clientWidth||900,1100)-24;
  for(let i=1;i<=n;i++){if(current!==token)return;info(`Página ${i} de ${n}…`);const page=await pdf.getPage(i),base=page.getViewport({scale:1}),scale=Math.max(.5,width/base.width),ratio=Math.min(window.devicePixelRatio||1,2),vp=page.getViewport({scale:scale*ratio}),c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width=Math.floor(vp.width/ratio)+'px';c.className='gs-docview-page';c.setAttribute('role','img');c.setAttribute('aria-label',`${name} — página ${i}`);pages.appendChild(c);await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;token.canvases.push({page,base})}
  info(pdf.numPages>n?`Mostradas ${n} de ${pdf.numPages} páginas.`:n>1?`${n} páginas`:'');return true}
 catch(e){if(current!==token)return;pages.innerHTML='<p class="gs-docview-msg">'+E(e.message||'Não foi possível mostrar o documento.')+'</p>';info('');return false}}
/* Folhas para preencher à mão (HTML A4, uma só face): o texto encolhe até caber numa página. */
function fit(sheet){let size=9.5;sheet.style.fontSize=size+'pt';const inner=sheet.firstElementChild?.nextElementSibling||sheet.firstElementChild;if(inner)inner.style.zoom='';const max=sheet.clientHeight;let guard=0;while(sheet.scrollHeight>max+1&&size>6&&guard++<60){size-=.15;sheet.style.fontSize=size.toFixed(2)+'pt'}
 /* muitos profissionais: em vez de cortar, a folha inteira encolhe para caber */
 if(sheet.scrollHeight>max+1&&inner){inner.style.zoom=String(Math.max(.5,(max-2)/sheet.scrollHeight));if(sheet.scrollHeight>max+1)inner.style.zoom=String(Math.max(.4,Number(inner.style.zoom)*(max-2)/sheet.scrollHeight))}return size}
async function openHtml(html,opts={}){const d=dialog();cleanup();const token={html:true,landscape:!!opts.landscape,name:opts.name||'Folha'};current=token;const pages=d.querySelector('.gs-docview-pages');d.querySelector('#gsDocViewerTitle').textContent=token.name;d.querySelector('[data-dv-print]').hidden=false;d.querySelector('[data-dv-download]').hidden=true;if(!d.open)d.showModal();
 const wrap=document.createElement('div');wrap.className='gs-paper-wrap';const sheet=document.createElement('div');sheet.className='gs-paper'+(token.landscape?' gs-paper-land':'');sheet.innerHTML=html;wrap.appendChild(sheet);pages.replaceChildren(wrap);token.size=fit(sheet);
 const scale=()=>{const w=pages.clientWidth-24,natural=sheet.offsetWidth;const k=Math.min(1,w/natural);sheet.style.transform=`scale(${k})`;wrap.style.height=Math.ceil(sheet.offsetHeight*k)+'px';wrap.style.width=Math.ceil(natural*k)+'px'};scale();token.resize=scale;window.addEventListener('resize',scale);token.sheet=sheet;info(token.size<6?'Letra pequena: há muitos profissionais neste dia.':'');return true}
async function print(){const t=current;if(!t)return;
 if(t.html){document.getElementById('gsPrintPages')?.remove();const box=document.createElement('div');box.id='gsPrintPages';const copy=t.sheet.cloneNode(true);copy.style.transform='';box.appendChild(copy);document.body.appendChild(box);const page=document.createElement('style');page.id='gsPageSize';page.textContent=`@page{size:A4 ${t.landscape?'landscape':'portrait'};margin:8mm}`;document.head.appendChild(page);document.documentElement.classList.add('gs-printing');
  const done=()=>{document.documentElement.classList.remove('gs-printing');box.remove();page.remove();window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);window.print();setTimeout(()=>{if(document.documentElement.classList.contains('gs-printing')&&!matchMedia('print').matches)done()},60000);return}
 let imgs=t.images||[];
 if(t.canvases?.length){info('A preparar a impressão…');imgs=[];for(const {page} of t.canvases){const vp=page.getViewport({scale:2}),c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;imgs.push(c.toDataURL('image/png'))}info('')}
 if(!imgs.length)throw Error('Nada para imprimir.');document.getElementById('gsPrintPages')?.remove();const box=document.createElement('div');box.id='gsPrintPages';
 for(const src of imgs){const im=new Image();im.src=src;im.alt='';box.appendChild(im)}document.body.appendChild(box);
 await Promise.all([...box.images||box.querySelectorAll('img')].map(im=>im.decode?.().catch(()=>{})));document.documentElement.classList.add('gs-printing');
 const done=()=>{document.documentElement.classList.remove('gs-printing');box.remove();window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);
 window.print();setTimeout(()=>{if(document.documentElement.classList.contains('gs-printing')&&!matchMedia('print').matches)done()},60000)}
function download(){const t=current;if(!t?.url)return;const a=document.createElement('a');a.href=t.url;a.download=t.name||'documento';document.body.appendChild(a);a.click();a.remove()}
const previewable=type=>/^(application\/pdf|image\/(jpeg|png|webp))$/.test(String(type||''));
document.addEventListener('click',e=>{const a=e.target.closest?.('a[data-doc-view]');if(!a||e.ctrlKey||e.metaKey||e.button)return;e.preventDefault();open(a.getAttribute('href'),{name:a.dataset.docName||''})});
const css=document.createElement('style');css.textContent=`
.gs-docview{width:min(1100px,100vw);max-width:100vw;height:min(96vh,100dvh);max-height:100dvh;padding:0;border:0;border-radius:14px;display:none;flex-direction:column;background:var(--surface,#fff);color:inherit;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.gs-docview[open]{display:flex}.gs-docview::backdrop{background:rgba(15,23,42,.6)}
.gs-docview-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 14px;border-bottom:1px solid var(--line,#ddd);position:sticky;top:0;background:inherit;z-index:1}
.gs-docview-bar strong{flex:1 1 220px;overflow-wrap:anywhere}.gs-docview-info{color:var(--muted,#667);font-size:.9em}
.gs-docview-actions{display:flex;gap:8px;flex-wrap:wrap}.gs-docview-actions button{min-height:44px}
.gs-docview-pages{flex:1;overflow:auto;padding:12px;display:grid;gap:12px;justify-items:center;background:var(--surface-subtle,#eef1f5)}
.gs-docview-page{max-width:100%;height:auto;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)}
.gs-docview-msg{padding:24px;text-align:center}
@media (max-width:640px){.gs-docview{border-radius:0;height:100dvh;width:100vw}}
#gsPrintPages{display:none}
.gs-paper-wrap{position:relative;overflow:hidden;margin:0 auto}
.gs-paper{position:absolute;left:0;top:0;transform-origin:0 0;width:194mm;height:281mm;overflow:hidden;background:#fff;color:#000;padding:2mm 3mm 2mm 2.5mm;text-indent:0;box-shadow:0 2px 10px rgba(0,0,0,.15);font-family:Arial,Helvetica,sans-serif;line-height:1.25}
.gs-paper{width:194mm!important;height:281mm!important;max-width:none!important;max-height:none!important}.gs-paper.gs-paper-land{width:281mm!important;height:194mm!important}
.gs-paper *{box-sizing:border-box}
.gs-paper table{table-layout:fixed;width:100%!important;min-width:0!important;margin:0!important;background:#fff!important}
.gs-paper th,.gs-paper td{font-size:1em!important;padding:.1em .2em!important;min-width:0!important;line-height:1.2!important;letter-spacing:0!important;text-transform:none!important;white-space:normal;overflow:hidden;color:#000!important;background:transparent}
.gs-paper th{background:#f0f0f0!important}
.gs-paper h1,.gs-paper h2,.gs-paper div,.gs-paper span{letter-spacing:0;color:#000}
@media print{html.gs-printing,html.gs-printing body{padding:0!important;margin:0!important;background:#fff!important;height:auto!important;min-height:0!important;overflow:visible!important;display:block!important;zoom:1!important;transform:none!important}html.gs-printing #gsPrintPages{width:auto!important;max-width:none!important;margin:0!important;padding:0!important;position:static!important}html.gs-printing #gsPrintPages .gs-paper{width:194mm!important;height:281mm!important;max-width:none!important;max-height:none!important;min-width:0!important}html.gs-printing #gsPrintPages .gs-paper.gs-paper-land{width:281mm!important;height:194mm!important}html.gs-printing #gsPrintPages .gs-paper{position:static;box-shadow:none;transform:none!important;page-break-inside:avoid;break-inside:avoid;page-break-after:avoid}}
@media print{html.gs-printing body>*:not(#gsPrintPages){display:none!important}html.gs-printing #gsPrintPages{display:block!important}#gsPrintPages img{display:block;width:100%;height:auto;page-break-after:always;break-after:page}#gsPrintPages img:last-child{page-break-after:auto;break-after:auto}}`;document.head?.appendChild?.(css);
window.GSDocViewer={open,openHtml,print,previewable,_state:()=>current};
/* Comprovativos e documentos anexados a registos (férias e ausências, ponto, clínicas).
   Com sessão verdadeira o ficheiro vai para o arquivo privado do servidor («hrdoc-…») e no registo fica só a referência: dentro dos dados
   partilhados, poucos ficheiros chegavam para o programa deixar de gravar e de abrir. Na demonstração fica no próprio registo.
   fit(file): fotografias grandes do telemóvel são reduzidas antes de enviar. */
const REF=/^hrdoc-[A-Za-z0-9-]{8,80}$/,DATA=/^data:(application\/pdf|image\/(png|jpeg|webp));base64,/,realSession=()=>{try{return JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')||'{}').authMode==='real'}catch{return false}};
const refOf=d=>[d?.storageDocumentId,d?.storageKey].find(x=>REF.test(String(x||'')))||'';
window.GSPrivateFiles={
 async fit(file,max=2200,over=1.5*1024*1024){if(!file||!/^image\/(jpeg|png)$/.test(file.type)||file.size<=over)return file;let img;try{img=await createImageBitmap(file);const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.82));return b&&b.size<file.size?new File([b],String(file.name||'fotografia').replace(/\.[a-z0-9]+$/i,'')+'.jpg',{type:'image/jpeg'}):file}catch{return file}finally{img?.close?.()}},
 async store(owner,{dataUrl,...meta}){if(!realSession())return{...meta,dataUrl,synthetic:true};const id='hrdoc-'+crypto.randomUUID(),r=await fetch('/api/v4-extensions?resource=hrdoc-put',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({id,employeeId:String(owner),name:meta.name,dataUrl})}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'O ficheiro não foi guardado no servidor. Tente de novo.');return{...meta,storageDocumentId:id}},
 has:d=>!!refOf(d)||DATA.test(d?.dataUrl||''),
 open(d){const ref=refOf(d);if(!ref&&!DATA.test(d?.dataUrl||''))throw Error('Documento sem ficheiro disponível.');return open(ref?'/api/v4-extensions?resource=hrdoc-get&id='+encodeURIComponent(ref):d.dataUrl,{name:d.name||d.fileName||'Documento'})}};
})();
