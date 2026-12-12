"""Pessoas: filtros (cédula, ficha incompleta), «Reporta a» em massa, datas comemorativas com texto editável, utilizadores; só CEO/Administração."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/people'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL);p.wait_for_function('window.PeopleV4&&window.GSPeople&&window.HRPortalV4')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));const t=new Date(),md=x=>{const d=new Date(t.getTime()+x*864e5);return d.toISOString().slice(5,10)};for(const u of s.users){if(u.id==='test_med')u.hr={...(u.hr||{}),professionalLicense:'',birthDate:'1985-'+md(3)};if(u.id==='test_tec')u.hr={...(u.hr||{}),professionalLicense:'SYN-1',professionalLicenseExpiry:'2099-01-01',admissionDate:'2020-'+md(5)}}s.celebrationSettings=null;localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("PeopleV4.open('list','')")
   check('lista com cédula em falta do médico',p.locator('tr[data-pp-row="test_med"] .pill.red').count()==1 and p.locator('tr[data-pp-row="test_tec"] .pill.green').count()>=1)
   p.locator('[data-pp-filter="license"]').click();check('filtro de cédula mostra o médico e não o técnico',p.locator('tr[data-pp-row="test_med"]').count()==1 and p.locator('tr[data-pp-row="test_tec"]').count()==0)
   p.locator('[data-pp-filter=""]').click()
   p.locator('[data-pp-sel="test_tec"]').check();p.locator('[data-pp-sel="test_bas"]').check() if p.locator('[data-pp-sel="test_bas"]').count() else None
   p.locator('[data-pp-manager]').select_option('test_admin');p.locator('[data-pp-mass="manager"]').click()
   p.wait_for_function("document.querySelector('tr[data-pp-row=\"test_tec\"]')?.innerText.includes('Administração Teste')")
   check('«Reporta a» em massa aplicado',"Administração Teste" in p.locator('tr[data-pp-row="test_tec"]').inner_text())
   p.locator('[data-pp-tab="dates"]').click();txt=p.locator('#modalBody').inner_text()
   check('datas comemorativas: aniversário do médico e anos de casa do técnico','Médico Teste' in txt and 'aniversário' in txt and 'anos de casa' in txt and 'Email de saída ainda por definir' in txt)
   p.locator('form[data-pp-settings] [name=birthday]').fill('SYN Muitos parabéns, {nome}!');p.locator('form[data-pp-settings] button[type=submit]').click()
   check('texto editado aparece na lista','SYN Muitos parabéns, Médico!' in p.locator('#modalBody').inner_text())
   p.locator('[data-pp-tab="users"]').click();check('utilizadores com último acesso e botão de nova palavra-passe',p.locator('[data-pp-reset]').count()>=1 and 'Último acesso' in p.locator('#modalBody').inner_text())
   p.screenshot(path=str(OUT/f'people-{device}.png'))
   check('sino com lembrete das cédulas',p.evaluate("(window.AttentionUIV4?.items()||[]).some(x=>x.kind==='licenses')"))
   become(p,'test_adm');msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;PeopleV4.open();window.alert=o;return m})()")
   check('administrativa sem acesso',('reservada' in msg))
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
