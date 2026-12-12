"""Contratos: criar, a expirar, renovar, anexar e descarregar documento, gerar de modelo; só CEO/Administração."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/contracts'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
PDF=OUT/'syn-contrato.pdf';PDF.write_bytes(b'%PDF-1.4\n%SYN\n')
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL);p.wait_for_function('window.ContractsV4&&window.GSContracts')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.contracts=[];s.contractTemplates=[];s.contractTypes=[...(s.contractTypes||[]).filter(t=>t.name!=='SYN termo'),{name:'SYN termo',regime:'fixed'}];localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("ContractsV4.open()")
   end=p.evaluate("new Date(Date.now()+20*864e5).toISOString().slice(0,10)")
   p.locator('[data-ct-new]').click();f=p.locator('form[data-ct-form]');f.locator('[name=employeeId]').select_option('test_tec');f.locator('[name=type]').select_option('SYN termo');f.locator('[name=start]').fill('2026-01-05');f.locator('[name=end]').fill(end);f.locator('button[type=submit]').click()
   row=p.locator('tr[data-ct-row]').first;check('contrato criado e «A expirar»','A expirar' in row.inner_text() and 'Técnico Teste' in row.inner_text())
   check('ficha recebe a data de fim (avisos da Agenda)',p.evaluate("(k=>JSON.parse(localStorage.getItem(k)).users.find(u=>u.id==='test_tec').hr.contractEnd)('grupo_saude_v4_demo_2')")==end)
   row.locator('[data-ct-renewbtn]').click();p.locator('form[data-ct-renew] button[type=submit]').click()
   row=p.locator('tr[data-ct-row]').first;check('renovado por 12 meses: 1 renovação e já não expira','Ativo' in row.inner_text() and row.locator('td').nth(4).inner_text().strip()=='1')
   row.locator('[data-ct-file]').set_input_files(str(PDF))
   try:p.locator('tr[data-ct-row]').first.filter(has_text='syn-contrato.pdf').wait_for(timeout=5000)
   except Exception:pass
   row=p.locator('tr[data-ct-row]').first
   check('documento assinado anexado','syn-contrato.pdf' in row.inner_text())
   if device=='desktop':
    with p.expect_download() as d:row.locator('[data-ct-dl]').click()
    check('descarregar contrato',d.value.suggested_filename=='syn-contrato.pdf')
   row.locator('[data-ct-gen]').click();p.wait_for_timeout(300)
   check('gerar de modelo fica no histórico',p.evaluate("JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).contracts[0].generated?.templateId==='tpl-base'"))
   p.screenshot(path=str(OUT/f'contracts-{device}.png'))
   become(p,'test_adm');msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;ContractsV4.open();window.alert=o;return m})()")
   check('administrativa sem acesso','reservado' in msg)
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
