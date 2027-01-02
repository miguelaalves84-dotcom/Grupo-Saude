"""Carregar recibos do mês: um PDF com 3 páginas (2 pessoas + 1 desconhecida) é lido, separado por NIF, confirmado e publicado."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/payslip-batch'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
MAKE='''async()=>{await new Promise((ok,no)=>{if(window.PDFLib)return ok();const s=document.createElement('script');s.src='vendor/pdf-lib.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});const {PDFDocument,StandardFonts}=PDFLib,d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica);
 for(const t of ['RECIBO DE VENCIMENTO  Empresa NIF 500000000  Colaborador SYN Tecnico  NIF 123456789','RECIBO DE VENCIMENTO  Colaborador SYN Medico  NIF 234567899','RECIBO  NIF 999999990']){const p=d.addPage([595,842]);p.drawText(t,{x:40,y:780,size:11,font:f})}
 const bytes=await d.save();return Array.from(bytes)}'''
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(20000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL);p.wait_for_function('window.PayslipBatchV4&&window.GSPayslipBatch&&window.FinanceUIV4')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));for(const u of s.users){if(u.id==='test_tec')u.hr={...(u.hr||{}),nif:'123456789'};if(u.id==='test_med')u.hr={...(u.hr||{}),nif:'234567899'}}localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("PayslipBatchV4.state.items=[];PayslipBatchV4.state.done=null;PayslipBatchV4.open()")
   pdf=bytes(p.evaluate(MAKE));path=OUT/'syn-todos.pdf';path.write_bytes(pdf)
   p.locator('[data-pb-files]').set_input_files(str(path))
   p.wait_for_function("document.querySelectorAll('tr[data-pb-row]').length===3",timeout=30000)
   rows=p.locator('tr[data-pb-row]')
   check('3 recibos separados do PDF único',rows.count()==3)
   check('página 1 → técnico pelo NIF (não o da empresa)',rows.nth(0).locator('select').input_value()=='test_tec' and 'NIF no recibo' in rows.nth(0).inner_text())
   check('página 2 → médico',rows.nth(1).locator('select').input_value()=='test_med')
   check('página 3 sem colaborador fica de fora',rows.nth(2).locator('select').input_value()=='' and rows.nth(2).locator('[data-pb-inc]').is_disabled())
   p.screenshot(path=str(OUT/f'payslip-batch-{device}.png'))
   p.locator('[data-pb-publish]').click();p.wait_for_function("document.querySelector('#modalBody .vb-result')",timeout=30000)
   check('publicados 2',('Publicados 2' in p.locator('#modalBody .vb-result').inner_text()))
   become(p,'test_tec');mine=p.evaluate("(async()=>{const d=await FinanceUIV4.call('bootstrap',{});return (d.payslips||[]).filter(x=>x.employeeId==='test_tec'&&x.status==='Validada').length})()")
   check('o técnico vê o seu recibo validado',mine>=1)
   become(p,'test_adm');msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;PayslipBatchV4.open();window.alert=o;return m})()")
   check('administrativa sem acesso','reservado' in msg)
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
