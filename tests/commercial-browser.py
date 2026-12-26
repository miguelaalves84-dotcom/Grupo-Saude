"""Comercial (IA): só o CEO; apresentação (4 secções) → validar/pedir mais/rejeitar → email aprovado → contactadas com resultado."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/cm'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def state(p,expr):return p.evaluate("(k=>{const s=JSON.parse(localStorage.getItem(k));return "+expr+"})('"+K+"')")
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid])
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for w,h in [(1280,800),(390,844)]:
   scope={'width':w};c=b.new_context(viewport={'width':w,'height':h});p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));answers=iter(['SYN falta n.º de trabalhadores','SYN longe demais']);p.on('dialog',lambda d:d.accept(next(answers,'')) if d.type=='prompt' else d.accept())
   p.goto(URL);p.wait_for_function('window.CommercialV4&&window.GSCommercial');p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));delete s.commercial;localStorage.setItem(k,JSON.stringify(s))}",K);p.reload();p.wait_for_function('window.CommercialV4')
   check('menu só para o CEO',p.evaluate("!document.getElementById('shortcut_commercial').hidden"))
   p.evaluate('CommercialV4.open("settings")');p.locator('[data-cm-example]').click();p.wait_for_timeout(200)
   check('lista compacta: só o nome da empresa e o estado',p.locator('.gs-cl-row').count()>=1 and 'Quem são' not in p.locator('.gs-cl-row').first.inner_text())
   p.locator('.gs-cl-row').first.click();p.wait_for_timeout(150)
   check('apresentação com quem são, porque interessa, proposta e fontes',all(t in p.locator('.cm-card').first.inner_text() for t in ['Quem são','Porque interessa','Proposta sugerida','Fontes e contactos']))
   p.locator('[data-cm-decide="Mais informação"]').click();p.wait_for_timeout(200)
   check('pedir mais informação guarda o pedido',state(p,"s.commercial.prospects[0].status")=='Mais informação')
   p.locator('.gs-cl-row').first.click();p.wait_for_timeout(150)
   p.locator('[data-cm-decide="Validada"]').click();p.locator('[data-cm-tab=validated]').click();p.wait_for_timeout(200);p.locator('.gs-cl-row').first.click();p.wait_for_selector('form[data-cm-email]')
   check('validar prepara o email para o contacto público',p.locator('form[data-cm-email] [name=to]').input_value()=='rh@exemplo.pt')
   p.locator('form[data-cm-email] [type=submit]').click();p.wait_for_timeout(300)
   check('aprovar deixa o email «A enviar» (sai só pela caixa comercial)',state(p,"s.commercial.prospects[0].outreach.status")=='A enviar')
   p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));GSCommercial.markSent(s,s.commercial.prospects[0].id,{messageId:'<m1>'});GSCommercial.addReply(s,{fromAddress:'rh@exemplo.pt',from:'RH',subject:'Re',text:'SYN interessados',inReplyTo:'<m1>',messageId:'<r1>'});localStorage.setItem(k,JSON.stringify(s))}",K)
   p.locator('[data-cm-tab=contacted]').click();p.wait_for_selector('.cm-table')
   check('lista de contactadas com resposta',p.locator('.cm-table tbody tr').count()==1 and '1 resposta' in p.locator('.cm-table').inner_text())
   p.locator('[data-cm-outcome]').select_option('Reunião marcada');p.wait_for_timeout(200)
   check('resultado guardado',state(p,"s.commercial.prospects[0].outreach.status")=='Reunião marcada')
   check('sem deslocação horizontal',not p.evaluate('document.documentElement.scrollWidth>innerWidth'))
   p.locator('.cm-panel').screenshot(path=str(OUT/f'cm-{w}.png'))
   p.evaluate("document.getElementById('modal').close()");become(p,'test_admin');p.wait_for_timeout(300)
   check('Administração não vê o módulo',p.evaluate("document.getElementById('shortcut_commercial').hidden"))
   check('sem erros',not errs);c.close()
 finally:
  (OUT/'commercial-browser.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));b.close()
