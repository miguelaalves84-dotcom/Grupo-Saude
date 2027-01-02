"""Regra de segurança CSP sem 'unsafe-inline' (como no gruposaude.online): o programa abre, os botões antigos funcionam
através do intérprete seguro (inline-handlers-v4.js) e o navegador não regista nenhuma violação da regra."""
import os,json,threading,functools,http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;DIST=ROOT/'dist';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/csp-strict'));OUT.mkdir(parents=True,exist_ok=True);cases=[]
def check(n,v):cases.append({'case':n,'passed':bool(v)});print(json.dumps(cases[-1]),flush=True);assert v,n
V=json.loads((ROOT/'vercel.json').read_text());MAIN=[h for h in V['headers'] if h['source']=='/(.*)' and any(x.get('value')=='gruposaude.website' for x in h.get('missing',[]))][0]
CSP=[x['value'] for x in MAIN['headers'] if x['key']=='Content-Security-Policy'][0]
check('a regra do programa não tem unsafe-inline nos scripts',"script-src 'self';" in CSP and 'unsafe-inline' not in CSP.split('script-src')[1].split(';')[0])
class H(http.server.SimpleHTTPRequestHandler):
 def end_headers(self):self.send_header('Content-Security-Policy',CSP);super().end_headers()
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(DIST)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_address[1]}'
WATCH="window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+(e.sourceFile||'')+':'+e.lineNumber))"
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  ctx=b.new_context(viewport={'width':1366,'height':900});ctx.add_init_script(WATCH);p=ctx.new_page();errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)[:200]))
  p.goto(BASE+'/index.html');p.wait_for_selector('#nav');p.wait_for_timeout(1500)
  check('o programa abre com a regra estrita',p.evaluate('!!window.App&&!!window.GSInlineHandlersV4'))
  check('não ficam atributos on… no ecrã',p.evaluate("document.querySelectorAll('[onclick],[onchange],[oninput],[onkeydown]').length")==0)
  check('os botões antigos ficaram ligados',p.evaluate("document.querySelectorAll('[data-gs-onclick]').length")>=10)
  views=p.evaluate("[...new Set([...document.querySelectorAll('[data-view]')].map(e=>e.dataset.view).filter(Boolean))]")
  for v in views:p.evaluate('v=>App.showView(v)',v);p.wait_for_timeout(150)
  p.evaluate("App.showView('chat')");p.wait_for_timeout(300)
  btn=p.locator('[data-gs-onclick="App.newConversation()"]:visible').first
  check('há o botão «Nova conversa»',btn.count()==1);btn.click();p.wait_for_timeout(500)
  check('o botão abre a janela (o intérprete correu a chamada)',p.evaluate("!!document.querySelector('dialog[open]')"))
  p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
  check('nenhuma violação da regra ao percorrer '+str(len(views))+' ecrãs',p.evaluate('window.__csp')==[])
  check('sem erros de página',errors==[])
  p.screenshot(path=str(OUT/'csp-strict.png'))
  for pg in ['complaints.html','recruitment.html','finance.html']:
   p.goto(BASE+'/'+pg);p.wait_for_timeout(1200);check(pg+': nenhuma violação da regra',p.evaluate('window.__csp')==[])
 finally:
  b.close();srv.shutdown()
(OUT/'csp-strict-results.json').write_text(json.dumps(cases,ensure_ascii=False,indent=1))
print('PASS csp strict browser: '+str(len(cases))+' verificações')
