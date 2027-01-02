"""Rede fraca: se um ficheiro do programa não chegar, nunca abre incompleto. Repete sozinho e depois mostra um botão."""
import functools,http.server,json,os,re,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/boot-files'));OUT.mkdir(parents=True,exist_ok=True);cases=[]
def check(n,v):cases.append({'case':n,'passed':bool(v)});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(ROOT/'dist')));threading.Thread(target=srv.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{srv.server_port}/index.html'
READY='window.App&&window.CEOReservedAreaV4'
files=re.findall(r'<script src="(gs-bundle-index-\d+\.js)',(ROOT/'dist/index.html').read_text());assert files
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--no-sandbox'])
  def page(pattern,times,status=None):
   c=b.new_context(viewport={'width':390,'height':844},service_workers='block');p=c.new_page();e=[];hits=[];p.on('pageerror',lambda x:e.append(str(x)))
   def h(r):
    if len(hits)<times:
     hits.append(1);return r.fulfill(status=status,body='') if status else r.abort()
    r.continue_()
   p.route(pattern,h);p.goto(U,wait_until='commit');return c,p,e,hits
  for name,pat in [(files[0],'**/'+files[0]+'*'),(files[-1],'**/'+files[-1]+'*'),('styles.css','**/styles.css*')]:
   c,p,e,hits=page(pat,1);p.wait_for_function(READY,timeout=20000);p.wait_for_load_state('load');p.wait_for_function("!document.documentElement.classList.contains('gs-booting')",timeout=15000)
   check(name+' lost once: opens complete on its own, no errors',len(hits)==1 and not e and p.evaluate("sessionStorage.getItem('gs-load-retry')")is None);c.close()
  c,p,e,hits=page(re.compile(r'/gs-bundle-index-'),2);p.wait_for_function(READY,timeout=20000);p.wait_for_load_state('load');check('two files lost at the same time: opens complete',not e);c.close()
  c,p,e,hits=page('**/'+files[0]+'*',1,503);p.wait_for_function(READY,timeout=20000);check('server error on a file: also recovers',not e);c.close()
  c,p,e,hits=page('**/'+files[0]+'*',3);p.wait_for_function("document.getElementById('gsBoot')?.innerText.includes('A tentar de novo')",timeout=8000);p.screenshot(path=str(OUT/'tentar.png'))
  btn=p.locator('#gsBootRetry');btn.wait_for(timeout=15000);p.screenshot(path=str(OUT/'botao.png'));p.wait_for_timeout(9000)
  check('after two retries: message and button, stays there, no loop, no errors',len(hits)==3 and btn.is_visible() and 'A ligação está fraca' in p.locator('#gsBoot').inner_text() and not e)
  check('button is big enough to touch',btn.bounding_box()['height']>=44)
  btn.click();p.wait_for_function(READY,timeout=20000);p.wait_for_load_state('load');check('button opens the program',not e and p.locator('#gsBootRetry').count()==0)
  p.evaluate("()=>{const s=document.createElement('script');s.src='nao-existe.js';document.body.append(s)}");p.wait_for_timeout(600);check('a file missing after opening does not interrupt the work',p.evaluate('!GSBootFiles.failed'));c.close()
  # Livro de ponto pedido no arranque, antes de chegar o ficheiro das marcações: espera, sem erro; depois desenha
  late=next(f for f in files if 'window.AttendanceBookV4={' in (ROOT/'dist'/f).read_text());held=[]
  c=b.new_context(viewport={'width':390,'height':844},service_workers='block');p=c.new_page();e=[];p.on('pageerror',lambda x:e.append(str(x)));p.route('**/'+late+'*',lambda r:held.append(r));p.goto(U,wait_until='commit');p.wait_for_function('window.AttendanceV4&&window.App',timeout=20000)
  early=p.evaluate("()=>{if(window.AttendanceBookV4)return 'já chegou';try{App.showView('clock');return ''}catch(e){return e.message}}")
  held[0].continue_();p.wait_for_function(READY+'&&window.AttendanceBookV4');p.wait_for_load_state('load');p.evaluate("App.showView('clock')");p.wait_for_timeout(500)
  check('time book asked for before its file arrives: waits without an error, then opens',early=='' and not e and 'livro de ponto' in p.inner_text('#clockContent').lower());c.close()
  b.close()
finally:srv.shutdown();(OUT/'results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
