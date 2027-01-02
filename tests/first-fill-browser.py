"""1.º preenchimento: com login real o colaborador vê «Complete a sua ficha» com os campos em falta; «Mais tarde» só
volta na próxima entrada; gravar preenche só campos vazios; o CEO vê «Ficha incompleta» no Hoje."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  c=b.new_context(viewport={'width':1280,'height':900});p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
  p.goto(URL);p.wait_for_function('window.FirstFillV4&&window.GSFirstFill&&window.CEOReservedAreaV4');p.evaluate("CEOReservedAreaV4.select('test_tec')");p.wait_for_timeout(500)
  check('sem login real não aparece (demonstração)',not p.evaluate("FirstFillV4.open()"))
  p.evaluate(f"""()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.authMode='real';s.currentUser='test_tec';delete s.ceoViewingAs;const e=s.employees.test_tec;e.hr={{...(e.hr||{{}}),phone:'912345678'}};for(const k of ['nif','iban','niss','birthDate','professionalLicense'])delete e.hr[k];localStorage.setItem('{K}',JSON.stringify(s))}}""")
  p.evaluate("FirstFillV4.open()");p.wait_for_timeout(300);d=p.locator('#firstFillDialog')
  check('com login real abre «Complete a sua ficha»',d.is_visible() and 'Complete a sua ficha' in d.inner_text())
  check('mostra só os campos em falta (telemóvel já preenchido não aparece)',d.locator('input[name="nif"]').count()==1 and d.locator('input[name="phone"]').count()==0)
  check('técnico vê a cédula profissional',d.locator('input[name="professionalLicense"]').count()==1)
  d.locator('input[name="nif"]').fill('12');d.locator('[data-ff-save]').click();check('valor inválido mostra o erro',('9 algarismos' in d.locator('[data-ff-error]').inner_text()) and d.is_visible())
  d.locator('input[name="nif"]').fill('123456789');d.locator('input[name="iban"]').fill('PT50 0002 0123 1234 5678 9015 4');d.locator('[data-ff-save]').click();p.wait_for_timeout(300)
  hr=p.evaluate(f"JSON.parse(localStorage.getItem('{K}')).employees.test_tec.hr")
  check('grava NIF e IBAN, mantém o telemóvel',hr.get('nif')=='123456789' and hr.get('iban')=='PT50000201231234567890154' and hr.get('phone')=='912345678')
  check('depois de gravar não volta a abrir nesta entrada',not p.evaluate("FirstFillV4.open()"))
  check('na próxima entrada volta a pedir o que falta',p.evaluate("FirstFillV4.open(true)") and p.locator('#firstFillDialog input[name="nif"]').count()==0)
  p.locator('[data-ff-later]').click()
  p.evaluate(f"()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.currentUser='u1';localStorage.setItem('{K}',JSON.stringify(s))}}")
  p.evaluate("document.dispatchEvent(new CustomEvent('gs:user-changed'))");p.wait_for_timeout(400);items=p.evaluate("(AttentionUIV4.items()||[]).filter(x=>x.kind==='incomplete-profile').map(x=>x.title)")
  check('CEO tem «Ficha incompleta» com os campos em falta',any('Ficha incompleta' in t and 'falta' in t for t in items))
  p.evaluate("App.showView('today')");p.wait_for_timeout(400);need=p.locator('.today-need').inner_text()
  check('no Hoje as fichas incompletas ficam numa só linha',('fichas de colaboradores incompletas' in need) and need.count('Ficha incompleta:')==0)
  check('sem erros na página',not errs)
 finally:b.close()
print(json.dumps({'passed':len(results),'scope':'Primeiro preenchimento da ficha'}))
