"""Sessão segura (modo de lançamento): fechar o separador e abrir um novo pede a entrada; recarregar não pede;
outro separador aberto mantém a sessão; 30 minutos sem uso terminam a sessão; mexer renova a contagem.
O pedido de saída ao servidor é intercetado (dados sintéticos, servidor local)."""
import os,json,time,re
from playwright.sync_api import sync_playwright
BASE=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html').rsplit('/',1)[0];results=[]
def to_account(pg):
 for _ in range(60):
  if 'account.html' in pg.url:return
  pg.wait_for_timeout(200)
 print('URL',pg.url,pg.evaluate('JSON.stringify(window.GSSessionGuard)'),pg.evaluate('sessionStorage.getItem("gs-tab-open")'),flush=True)
def settle(pg):
 """espera que a página pare de mudar (o programa recarrega uma vez na primeira leitura do servidor)"""
 prev=None
 for _ in range(30):
  try:
   pg.wait_for_timeout(700);pg.wait_for_load_state('load');cur=(pg.url,pg.evaluate('window.GSSessionGuard&&GSSessionGuard.decided'),pg.evaluate('performance.timeOrigin'))
  except Exception:prev=None;continue
  if cur==prev and cur[1]:return cur[1]
  prev=cur
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
with sync_playwright() as pw:
 br=pw.chromium.launch(args=['--no-sandbox'])
 try:
  ctx=br.new_context(viewport={'width':1280,'height':860});outs=[]
  USER={'id':'ceo-real','name':'SYN CEO Real','role':'CEO','clinics':['c-a']}
  STATE={'clinics':[{'id':'c-a','name':'SYN Clínica A','active':True}],'users':[{**USER,'active':True}]}
  def api(r):
   u=r.request.url
   if 'signOut' in u:outs.append(u);return r.fulfill(status=200,content_type='application/json',body='{}')
   if 'action=session' in u:return r.fulfill(status=200,content_type='application/json',body=json.dumps({'user':USER}))
   if 'resource=appstate' in u:
    if r.request.method=='POST':return r.fulfill(status=200,content_type='application/json',body=json.dumps({'revisions':{},'seq':2,'accepted':[]}))
    return r.fulfill(status=200,content_type='application/json',body=json.dumps({'state':STATE,'revisions':{},'seq':1,'writable':['users'],'user':USER}))
   return r.continue_()
  ctx.route('**/api/**',api)
  p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
  p.goto(BASE+'/index.html?modo=lancamento');to_account(p);p.wait_for_load_state('domcontentloaded')
  check('separador novo sem outro aberto: termina a sessão e vai para a entrada',len(outs)>=1 and 'motivo=separador' in p.url)
  p.wait_for_selector('#sessionEndedNotice');check('a entrada explica porquê','separador novo' in p.inner_text('#sessionEndedNotice'))
  check('texto da entrada: termina ao fechar o separador ou depois de 30 minutos','depois de 30 minutos sem uso' in p.content())
  p.wait_for_function('window.GSSessionGuard&&GSSessionGuard.decided');n=len(outs)
  # depois de entrar, o mesmo separador abre o programa sem pedir de novo
  p.goto(BASE+'/index.html');settle(p)
  check('mesmo separador (depois de entrar): não pede a entrada',p.evaluate('GSSessionGuard.decided')=='open' and len(outs)==n)
  settle(p);p.reload();settle(p)
  check('recarregar (↻) não pede a entrada',p.evaluate('GSSessionGuard.decided')=='open' and len(outs)==n and p.evaluate("getComputedStyle(document.documentElement).visibility")!='hidden')
  q=ctx.new_page();q.goto(BASE+'/index.html?modo=lancamento');settle(q)
  check('segundo separador com o programa já aberto noutro: mantém a sessão',q.evaluate('GSSessionGuard.decided')=='open' and len(outs)==n)
  q.close()
  before=p.evaluate("+localStorage.getItem('gs-last-activity')");time.sleep(0.1);p.evaluate("localStorage.setItem('gs-last-activity',String(Date.now()-20*60000))");p.mouse.click(600,400);time.sleep(0.3)
  check('mexer no programa renova a contagem dos 30 minutos',p.evaluate("Date.now()-(+localStorage.getItem('gs-last-activity'))")<5000)
  p.evaluate("localStorage.setItem('gs-last-activity',String(Date.now()-31*60000))");p.evaluate('GSSessionGuard.check()');to_account(p)
  check('30 minutos sem uso: termina a sessão',len(outs)==n+1 and 'motivo=inatividade' in p.url)
  p.wait_for_selector('#sessionEndedNotice');check('a entrada diz «30 minutos sem uso»','30 minutos sem uso' in p.inner_text('#sessionEndedNotice'))
  # fechar todos os separadores e abrir um novo
  p.goto(BASE+'/index.html');settle(p);n=len(outs);p.close()
  r=ctx.new_page();r.goto(BASE+'/index.html?modo=lancamento');to_account(r)
  check('fechar o separador e abrir outro: pede a entrada',len(outs)>n and 'motivo=separador' in r.url)
  # no endereço real o ecrã de entrada é /account (sem .html): tem de aparecer e não ficar escondido
  acc=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','account.html'),encoding='utf-8').read().replace('<head>','<head><base href="'+BASE+'/">',1)
  ctx.route(re.compile(r'.*/account\?.*'),lambda r:r.fulfill(status=200,content_type='text/html',body=acc))
  a2=ctx.new_page();a2.goto(BASE+'/account?modo=lancamento&next=%2F&motivo=separador');a2.wait_for_selector('#sessionEndedNotice');time.sleep(1)
  check('ecrã de entrada em /account (sem .html) aparece',a2.evaluate("getComputedStyle(document.documentElement).visibility")!='hidden' and '/account?' in a2.url and a2.locator('#sessionEndedNotice').is_visible());a2.close()
  # sem modo de lançamento (servidor local de testes): não faz nada
  c2=br.new_context();d=c2.new_page();d.goto(BASE+'/index.html?modo=demo');d.wait_for_function('window.GSSessionGuard');time.sleep(0.5)
  check('ambiente de testes sem login: não interfere',d.evaluate('GSSessionGuard.on')==False and 'index.html' in d.url);c2.close()
  print('ERRS',errs);check('sem erros na página',not errs)
 finally:
  br.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
