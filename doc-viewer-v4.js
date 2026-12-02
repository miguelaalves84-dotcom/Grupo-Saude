/* Pré-visualização de documentos dentro do programa (sem descarregar) com «Imprimir».
   - PDF: desenhado página a página com pdf.js (vendor/), por isso funciona também em Android/tablet, onde o navegador
     não mostra PDFs dentro da página. Imagens (JPEG/PNG/WEBP): mostradas diretamente.
   - Imprimir: imprime só as páginas do documento (o resto do ecrã fica escondido na impressão).
   - «Descarregar» continua disponível, mas é opcional.
   Uso: GSDocViewer.open(blob|dataUrl|url,{name}). Ligações <a data-doc-view href="…"> abrem aqui em vez de numa nova aba. */
(()=>{'use strict';if(window.GSDocViewer)return;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MAX_PAGES=40;let pdfjs=null,current=null;
async function lib(){if(!pdfjs){pdfjs=await import(new URL('vendor/pdf.min.mjs',location.href).href);pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href}return pdfjs}
const sniff=b=>b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70?'application/pdf':b[0]===255&&b[1]===216?'image/jpeg':b[0]===137&&b[1]===80?'image/png':b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80?'image/webp':'';
async function toBlob(src){if(src instanceof Blob)return src;const s=String(src||'');if(s.startsWith('data:')){const m=/^data:([^;,]+)?(;base64)?,(.*)$/s.exec(s);if(!m)throw Error('Documento inválido.');const bytes=m[2]?Uint8Array.from(atob(m[3]),c=>c.charCodeAt(0)):new TextEncoder().encode(decodeURIComponent(m[3]));return new Blob([bytes],{type:m[1]||''})}
 const r=await fetch(s,{credentials:'same-origin',cache:'no-store'});if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Documento indisponível.')}const name=decodeURIComponent((/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(r.headers.get('content-disposition')||'')||[])[1]||'');const b=await r.blob();b.gsName=name;return b}
function dialog(){let d=document.getElementById('gsDocViewer');if(d)return d;d=document.createElement('dialog');d.id='gsDocViewer';d.className='gs-docview';d.setAttribute('aria-labelledby','gsDocViewerTitle');
 d.innerHTML='<div class="gs-docview-bar"><strong id="gsDocViewerTitle"></strong><span class="gs-docview-info" role="status" aria-live="polite"></span><div class="gs-docview-actions"><button type="button" data-dv-print>🖨 Imprimir</button><button type="button" class="secondary" data-dv-download>Descarregar</button><button type="button" class="secondary" data-dv-close aria-label="Fechar pré-visualização">✕ Fechar</button></div></div><div class="gs-docview-pages" tabindex="0"></div>';
 document.body.appendChild(d);d.addEventListener('close',cleanup);d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if('dvClose' in b.dataset)d.close();else if('dvPrint' in b.dataset)print().catch(err=>info(err.message));else if('dvDownload' in b.dataset)download()});return d}
const info=t=>{const x=document.querySelector('#gsDocViewer .gs-docview-info');if(x)x.textContent=t||''};
function cleanup(){if(current?.url)URL.revokeObjectURL(current.url);current=null;const p=document.querySelector('#gsDocViewer .gs-docview-pages');if(p)p.replaceChildren();document.getElementById('gsPrintPages')?.remove()}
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
async function print(){const t=current;if(!t)return;let imgs=t.images||[];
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
@media print{html.gs-printing body>*:not(#gsPrintPages){display:none!important}html.gs-printing #gsPrintPages{display:block!important}#gsPrintPages img{display:block;width:100%;height:auto;page-break-after:always;break-after:page}#gsPrintPages img:last-child{page-break-after:auto;break-after:auto}}`;document.head?.appendChild?.(css);
window.GSDocViewer={open,print,previewable,_state:()=>current};
})();
