"""Regra das clínicas das administrativas: em todo o programa só veem e marcam nas clínicas a que estão associadas.
Exceção: dentro da área Call Center (Tarefas, Pedidos de consulta do Call Center, Tabela de acordos, Indicadores), que só
abre a quem tem a permissão do Call Center, veem e marcam em todas. «Pedidos de consulta» do menu Operação fica restrito.
Computador e telemóvel."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/clinic-scope'));OUT.mkdir(parents=True,exist_ok=True)
cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
SEED='''([k,cc])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;
 s.roleActionPermissions=s.roleActionPermissions||{};const r=s.roleActionPermissions['ADMINISTRATIVA']={...(s.roleActionPermissions['ADMINISTRATIVA']||{})};
 r.bookings=cc;r.waiting=true;delete s.userActionPermissions?.test_adm;localStorage.setItem(k,JSON.stringify(s))}'''
ST='JSON.parse(localStorage.getItem("grupo_saude_v4_demo_2"))'
CLIN=f'()=>AccessScopeV4.clinics({ST}).sort()'
def bk(p):
 # separador «Marcações hora a hora»: a lista de clínicas onde se pode marcar
 p.locator('main .view.active [role=tab]',has_text='Marcações hora a hora').first.click();p.wait_for_selector('#bkClinic')
 return sorted(o for o in p.evaluate('()=>[...document.querySelectorAll("#bkClinic option")].map(o=>o.value)') if o)
def click(p,view,copy):
 # carrega no botão do menu (o do menu Operação tem data-nav-copy); usa o clique real do documento
 p.evaluate('([v,c])=>{const b=[...document.querySelectorAll(`#nav [data-view="${v}"]`)].find(x=>!!x.dataset.navCopy===c);b.click()}',[view,copy]);p.wait_for_timeout(300)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
   p.goto(URL);p.wait_for_function('window.AccessScopeV4&&window.CEOReservedAreaV4&&window.App&&window.AgreementsV4')
   p.evaluate(SEED,[K,True]);p.reload();p.wait_for_function('window.AccessScopeV4&&window.CEOReservedAreaV4&&window.AgreementsV4')
   allc=p.evaluate(f'()=>AccessScopeV4.activeClinics({ST}).map(c=>String(c.id)).sort()')
   check('há várias clínicas ativas para testar',len(allc)>=3,allc)
   p.evaluate('CEOReservedAreaV4.select("test_adm")');p.wait_for_timeout(300)
   check('administrativa: fora do Call Center só a sua clínica',p.evaluate(CLIN)==['abranfir'])
   click(p,'wait',True)
   check('Operação › Pedidos de consulta: só a sua clínica',p.evaluate(CLIN)==['abranfir'])
   v=bk(p);check('Operação › Pedidos de consulta: marcar só na sua clínica',v==['abranfir'],v)
   click(p,'wait',False)
   check('Call Center › Pedidos de consulta: todas as clínicas',p.evaluate(CLIN)==allc,p.evaluate(CLIN))
   check('Call Center › Pedidos de consulta: pode marcar noutra clínica',p.evaluate(f'()=>AccessScopeV4.canClinic("loures","bookings",{ST})'))
   v=bk(p);check('Call Center › Pedidos de consulta: marcar em todas as clínicas',v==allc,v)
   click(p,'cctasks',False)
   check('Call Center › Tarefas: todas as clínicas',p.evaluate(CLIN)==allc)
   click(p,'agreements',False)
   check('Call Center › Tabela de acordos: acordos de todas as clínicas',len(p.evaluate(f'()=>AgreementsV4.clinicsFor({ST})'))>=len(allc)-1)
   p.screenshot(path=str(OUT/f'callcenter-{device}.png'))
   p.evaluate('App.showView("today")');p.wait_for_timeout(250)
   check('ao sair do Call Center volta à regra das suas clínicas',p.evaluate(CLIN)==['abranfir'])
   check('fora do Call Center não marca noutra clínica',not p.evaluate(f'()=>AccessScopeV4.canClinic("loures","bookings",{ST})'))
   check('Tabela de acordos da Operação: só a sua clínica',[str(x.get('id')) for x in p.evaluate(f'()=>{{App.showView("agreements-op");return AgreementsV4.clinicsFor({ST})}}')]==['abranfir'])
   p.evaluate('App.showView("wait")');p.wait_for_timeout(250)
   check('Pedidos de consulta aberto por ligação (sem menu): regra mais restrita',p.evaluate(CLIN)==['abranfir'])
   # sem a permissão do Call Center: a área não abre e nunca vê outras clínicas
   p.evaluate('CEOReservedAreaV4.select("u1")');p.wait_for_timeout(200);p.evaluate(SEED,[K,False]);p.reload();p.wait_for_function('window.AccessScopeV4&&window.CEOReservedAreaV4')
   p.evaluate('CEOReservedAreaV4.select("test_adm")');p.wait_for_timeout(300)
   hidden=p.evaluate('()=>{const b=[...document.querySelectorAll("#nav [data-view=cctasks]")][0];return !b||b.hidden||getComputedStyle(b).display==="none"}')
   check('sem permissão do Call Center: menu Call Center não aparece',hidden)
   check('sem permissão do Call Center: só a sua clínica',p.evaluate(CLIN)==['abranfir'])
   # o Call Center (função própria) continua a ver todas as clínicas em todo o lado
   p.evaluate('CEOReservedAreaV4.select("u1")');p.wait_for_timeout(200);p.evaluate('CEOReservedAreaV4.select("test_call")');p.wait_for_timeout(300);p.evaluate('App.showView("today")')
   check('função Call Center: continua a ver todas',p.evaluate(CLIN)==allc)
   check('sem erros na página',not errs,errs)
   c.close()
 finally:b.close()
print(json.dumps({'passed':sum(x['passed'] for x in cases),'failed':sum(not x['passed'] for x in cases)}))
