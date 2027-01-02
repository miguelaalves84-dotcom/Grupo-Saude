"""Arranque leve: cada função descarrega só os módulos que pode abrir, também na primeira entrada, e todos os ecrãs abrem sem erros."""
import os,json,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;PORT=8794;U=f'http://127.0.0.1:{PORT}';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/role-load'));OUT.mkdir(parents=True,exist_ok=True);cases=[]
def check(n,v):cases.append({'case':n,'passed':bool(v)});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
srv=subprocess.Popen(['node',str(ROOT/'tests/appstate-server.cjs')],env={**os.environ,'PORT':str(PORT)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(50):
  try:urllib.request.urlopen(U+'/__state');break
  except Exception:time.sleep(0.2)
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--no-sandbox'])
  # arranque leve: o técnico não descarrega os módulos de gestão; o CEO sim. Na primeira entrada (sem dados neste aparelho) também.
  def first(uid):
   c=b.new_context(viewport={'width':390,'height':844});c.add_init_script("try{sessionStorage.setItem('gs-launch-preview','1');sessionStorage.setItem('gs-tab-open','1');localStorage.setItem('gs-last-activity',String(Date.now()))}catch{}");c.add_cookies([{'name':'gs_test_user','value':uid,'url':U}]);p=c.new_page();er=[];p.on('pageerror',lambda e:er.append(str(e)+' @ '+(e.stack or '')[:500]));loads=[];p.on('framenavigated',lambda f:loads.append(1));p.goto(U+'/index.html');p.wait_for_function("document.documentElement.dataset.syncBoot==='done'&&window.App&&window.GSServerSync?.active",timeout=30000);p.wait_for_load_state('load');p.wait_for_timeout(1200);return c,p,er,loads
  for uid,mg in [('u-ceo',True),('u-tec',False),('u-adm',False),('u-med',False)]:
   c,p,er,loads=first(uid);got=p.evaluate("()=>({r:GSRoleLoad.loaded,ceo:!!window.CeoPanelV4,site:!!window.SiteAdminV4,miss:GSRoleLoad.missing()})")
   check(f'first opening as {uid}: management modules '+('loaded' if mg else 'not downloaded'),got=={'r':mg,'ceo':mg,'site':mg,'miss':False} and len(loads)<=3)
   views=p.evaluate("()=>[...document.querySelectorAll('section.view')].map(v=>v.id).filter(v=>!window.RoleAccessAdminV4||(()=>{try{return true}catch{return false}})())")
   for v in views:p.evaluate("v=>{try{App.showView(v)}catch(e){setTimeout(()=>{throw e})}}",v);p.wait_for_timeout(40)
   p.wait_for_timeout(300)
   if er:print(uid,er[:3],flush=True)
   check(f'{uid}: every screen opens without errors',not er);c.close()
  b.close()
finally:
 srv.terminate();(OUT/'role-load-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
