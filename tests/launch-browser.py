"""Lançamento: abertura rápida sem recarregar (sessão real simulada), «Ver como» do CEO só de leitura, terminar sessão apaga o aparelho, modo de lançamento sem demonstração."""
import os,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/launch'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
USER={'id':'ceo-real','name':'SYN CEO Real','role':'CEO','clinics':['c-a','c-b']}
STATE={'clinics':[{'id':'c-a','name':'SYN Clínica A','active':True},{'id':'c-b','name':'SYN Clínica B','active':True}],'users':[{**USER,'active':True},{'id':'adm-real','name':'SYN Administrativa','role':'ADMINISTRATIVA','active':True,'clinics':['c-a']}],'requests':[{'id':'rq1','clinic':'c-a','name':'SYN Utente','stage':'Novo pedido','created':'2026-11-30T09:00:00Z'}]}
calls={'session':0,'state':0,'post':0}
# Separador já com sessão aberta (a regra «separador novo pede a entrada» tem teste próprio: session-guard-browser).
def handler(route,req):
 u=req.url
 if 'action=session' in u:calls['session']+=1;return route.fulfill(status=200,content_type='application/json',body=json.dumps({'user':USER}))
 if 'action=signOut' in u:return route.fulfill(status=200,content_type='application/json',body='{}')
 if 'resource=appstate' in u:
  if req.method=='POST':calls['post']+=1;return route.fulfill(status=200,content_type='application/json',body=json.dumps({'revisions':{},'seq':2,'accepted':[]}))
  calls['state']+=1;return route.fulfill(status=200,content_type='application/json',body=json.dumps({'state':STATE,'revisions':{},'seq':1,'writable':['requests','users'],'user':USER}))
 return route.continue_()
ready="document.documentElement.dataset.syncBoot==='done'&&!document.documentElement.classList.contains('gs-booting')"
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for w,h in [(1280,800),(390,844)]:
   scope={'width':w};c=b.new_context(viewport={'width':w,'height':h});c.route('**/api/**',handler);c.add_init_script("try{sessionStorage.setItem('gs-tab-open','1')}catch(e){}");p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
   navs=[];p.on('framenavigated',lambda f:navs.append(f.url) if f==p.main_frame else None)
   p.goto(URL);p.wait_for_function(ready,timeout=40000)
   navs.clear();calls.update(session=0,state=0);p.reload();p.wait_for_function(ready,timeout=40000);p.wait_for_function("!document.documentElement.dataset.syncStale",timeout=20000)
   check('segunda abertura não recarrega e pede sessão e dados uma só vez',len(navs)==1 and calls['session']==1 and calls['state']==1)
   if w<=700 and not p.locator('#gsViewAsOpen').is_visible():p.locator('#topbarMore').click();p.wait_for_timeout(300)  # telemóvel: «Ver como» fica no «⋯»
   check('utilizador real e botões CEO',p.evaluate(f"JSON.parse(localStorage.getItem('{K}')).currentUser")=='ceo-real' and p.locator('#gsViewAsOpen').is_visible() and p.locator('#gsSignOut').count()==1)
   p.locator('#gsViewAsOpen').click();p.locator('[data-va-role="MEDICO/A"]').click();p.wait_for_selector('#gsViewAsBar')
   before=calls['post'];p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.requests.push({id:'x-durante',clinic:'c-a'});localStorage.setItem(k,JSON.stringify(s))}",K);p.wait_for_timeout(1500)
   check('ver como função: só leitura (nada enviado)',calls['post']==before and 'Médico' in p.locator('#gsViewAsBar').inner_text())
   p.locator('[data-va-other]').click();p.locator('[data-va-person="adm-real"]').click();p.wait_for_timeout(300)
   check('ver como pessoa',p.evaluate(f"JSON.parse(localStorage.getItem('{K}')).currentUser")=='adm-real' and not p.locator('#gsViewAsOpen').is_visible())
   p.evaluate('App.showView("credentials")');p.wait_for_selector('#credentialsContent [data-cred-act="new"]');p.wait_for_timeout(300);nb=p.locator('#credentialsContent [data-cred-act="new"]')
   check('ver como: botões que gravam desligados',nb.get_attribute('aria-disabled')=='true' and 'só consulta' in (nb.get_attribute('title') or ''))
   nb.click(force=True);p.wait_for_timeout(300)
   check('ver como: carregar avisa e não abre o pedido',p.locator('#gsViewAsWarn').is_visible() and p.locator('#credDialog[open]').count()==0)
   # separador novo (ou fechado a meio do «Ver como»): abre sempre na conta de quem entrou, sem Agente de Testes
   q=c.new_page();q.goto(URL);q.wait_for_function(ready,timeout=40000);q.wait_for_function("!document.documentElement.dataset.syncStale",timeout=20000);q.wait_for_timeout(2500)
   check('novo separador abre como o CEO (não fica na pessoa vista)',q.evaluate(f"(s=>s.currentUser==='ceo-real'&&!s.ceoViewingAs&&!s.users.some(u=>u.virtualView))(JSON.parse(localStorage.getItem('{K}')))") and 'SYN CEO Real' in q.locator('.nav-profile strong').first.inner_text())
   check('Agente de Testes desligado com login real',q.locator('#gsTestAgentButton').count()==0 and not q.locator('#shortcut_testAgent').is_visible() and not q.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('"+K+"')).employees||{}).includes('TESTE AGENTE')"))
   q.close()
   p.locator('[data-va-leave]').click();p.wait_for_timeout(300)
   check('voltar repõe a área do CEO e descarta o que se mexeu',p.evaluate(f"(s=>s.currentUser==='ceo-real'&&!s.requests.some(r=>r.id==='x-durante')&&!s.users.some(u=>u.virtualView))(JSON.parse(localStorage.getItem('{K}')))"))
   if w==390:p.evaluate("document.querySelector('#gsSignOut').click()")
   else:p.locator('#gsSignOut').click()
   p.wait_for_url('**/account.html**',timeout=10000)
   check('terminar sessão apaga os dados do aparelho',p.evaluate(f"localStorage.getItem('{K}')") is None)
   check('sem erros',not errs);c.close()
  scope={'mode':'launch'};c=b.new_context();p=c.new_page();p.route('**/api/**',lambda r,q:r.fulfill(status=401,content_type='application/json',body='{}'));p.goto(URL+'?modo=lancamento');p.wait_for_url('**/account.html**',timeout=15000)
  check('lançamento sem sessão vai para a entrada',True);c.close()
  c=b.new_context();c.route('**/api/**',handler);c.add_init_script("try{sessionStorage.setItem('gs-tab-open','1')}catch(e){}");p=c.new_page();p.goto(URL+'?modo=lancamento');p.wait_for_function(ready,timeout=40000)
  check('lançamento com sessão sem faixa de demonstração',p.evaluate("document.documentElement.dataset.launch")=='1' and not p.locator('aside.notice').is_visible());c.close()
  c=b.new_context();p=c.new_page();p.route('**/api/**',lambda r,q:r.fulfill(status=401,content_type='application/json',body='{}'));p.goto(URL+'?modo=demo');p.wait_for_timeout(1500)
  check('endereço de testes continua com demonstração',p.locator('aside.notice').is_visible() and 'index' in p.url);c.close()
 finally:
  (OUT/'launch-browser.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));b.close()
