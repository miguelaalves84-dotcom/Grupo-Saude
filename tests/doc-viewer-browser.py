"""Pré-visualização de documentos: PDF desenhado no ecrã (também em telemóvel/tablet, sem descarregar), imagens,
«Imprimir» imprime só o documento, «Descarregar» opcional, e ligações [data-doc-view] abrem aqui."""
import os,json,base64
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');results=[]
VIDEO=os.environ.get('GS_TEST_VIDEO')
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def pdf(pages):
 objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+' '.join(f'{3+2*i} 0 R' for i in range(len(pages)))+f'] /Count {len(pages)} >>']
 for i,t in enumerate(pages):
  stream=f'BT /F1 28 Tf 60 700 Td ({t}) Tj ET'
  objs.append(f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 {3+2*len(pages)} 0 R >> >> /Contents {4+2*i} 0 R >>')
  objs.append(f'<< /Length {len(stream)} >>\nstream\n{stream}\nendstream')
 objs.append('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
 out='%PDF-1.4\n';offs=[]
 for n,o in enumerate(objs,1):offs.append(len(out));out+=f'{n} 0 obj\n{o}\nendobj\n'
 x=len(out);out+=f'xref\n0 {len(objs)+1}\n0000000000 65535 f \n'+''.join(f'{o:010d} 00000 n \n' for o in offs)+f'trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF'
 return out.encode('latin1')
PDF=pdf(['Recibo de vencimento - pagina 1','Pagina 2 do documento'])
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,vp in [('computador',{'width':1280,'height':860}),('telemóvel',{'width':390,'height':844})]:
   opts={'viewport':vp,'has_touch':device!='computador','is_mobile':device!='computador','service_workers':'block'}
   if VIDEO and device=='computador':opts.update(record_video_dir=VIDEO,record_video_size=vp)
   c=b.new_context(**opts);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
   p.goto(URL);p.wait_for_function('window.GSDocViewer');p.wait_for_timeout(300)
   p.evaluate("([b64])=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));window.__pdf=new Blob([bytes],{type:'application/pdf'})}",[base64.b64encode(PDF).decode()])
   p.evaluate("GSDocViewer.open(window.__pdf,{name:'Recibo novembro.pdf'})");p.wait_for_function("document.querySelectorAll('#gsDocViewer canvas').length===2",timeout=15000,polling=200);p.wait_for_timeout(600)
   d=p.locator('#gsDocViewer')
   check(device+': PDF abre dentro do programa, com as 2 páginas desenhadas',d.is_visible() and p.locator('#gsDocViewer canvas').count()==2 and 'Recibo novembro.pdf' in d.inner_text())
   check(device+': botões Imprimir, Descarregar e Fechar',d.locator('[data-dv-print]').is_visible() and d.locator('[data-dv-download]').is_visible() and d.locator('[data-dv-close]').is_visible())
   w=p.evaluate("document.querySelector('#gsDocViewer canvas').getBoundingClientRect().width")
   check(device+': página cabe na largura do ecrã',w<=vp['width'])
   p.evaluate("()=>{window.__printed=0;window.print=()=>{window.__printed++;window.__printImgs=document.querySelectorAll('#gsPrintPages img').length;window.__cls=document.documentElement.classList.contains('gs-printing')}}")
   d.locator('[data-dv-print]').click();p.wait_for_function('window.__printed===1',timeout=15000)
   check(device+': Imprimir manda só as 2 páginas do documento para a impressora',p.evaluate('window.__printImgs')==2 and p.evaluate('window.__cls'))
   if device=='computador':
    p.emulate_media(media='print');vis=p.evaluate("[...document.body.children].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id)");p.emulate_media(media='screen')
    check('na impressão só aparece o documento (resto do ecrã escondido)',vis==['gsPrintPages'])
   p.evaluate("window.dispatchEvent(new Event('afterprint'))");p.wait_for_timeout(200)
   check(device+': depois de imprimir limpa tudo',p.locator('#gsPrintPages').count()==0 and not p.evaluate("document.documentElement.classList.contains('gs-printing')"))
   with p.expect_download() as dl:d.locator('[data-dv-download]').click()
   check(device+': Descarregar (opcional) entrega o mesmo ficheiro',dl.value.suggested_filename=='Recibo novembro.pdf' and open(dl.value.path(),'rb').read()==PDF)
   p.wait_for_timeout(800);d.locator('[data-dv-close]').click();check(device+': Fechar',not d.is_visible())
   p.evaluate("([b64])=>GSDocViewer.open('data:image/png;base64,'+b64,{name:'comprovativo.png'})",[base64.b64encode(PNG).decode()]);p.wait_for_function("document.querySelector('#gsDocViewer img')?.naturalWidth>0")
   check(device+': imagem abre na pré-visualização',p.locator('#gsDocViewer img').count()==1)
   p.evaluate("document.getElementById('gsDocViewer').close()")
   p.evaluate("()=>{const a=document.createElement('a');a.href=URL.createObjectURL(window.__pdf);a.dataset.docView='';a.dataset.docName='cv-candidato.pdf';a.target='_blank';a.textContent='Abrir CV';a.id='lnk';document.body.appendChild(a)}")
   pages_before=len(c.pages);p.evaluate("document.getElementById('lnk').click()")
   try:p.wait_for_function("document.querySelector('#gsDocViewer')?.open&&/cv-candidato/.test(document.getElementById('gsDocViewerTitle')?.textContent||'')",timeout=30000,polling=250)
   except Exception:print('DEBUG viewer',p.evaluate("[document.getElementById('gsDocViewer')?.open,document.getElementById('gsDocViewer')?.innerText.slice(0,400)]"),flush=True);raise
   check(device+': ligações de documentos abrem na pré-visualização (sem nova aba)',len(c.pages)==pages_before and 'cv-candidato.pdf' in p.locator('#gsDocViewer').inner_text())
   p.wait_for_timeout(800)
   check(device+': sem erros na página',not errs)
   c.close()
 finally:b.close()
print(json.dumps({'passed':len(results),'scope':'Pré-visualização e impressão de documentos'}))
