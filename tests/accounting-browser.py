"""Contabilidade: resumo do mês (26→25), Excel, pacote ZIP com comprovativos, contabilidade por clínica; só CEO/Administração."""
import os,json,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/accounting'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(URL);p.wait_for_function('window.AccountingV4&&window.GSAccounting&&window.GSPayrollFormats')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));for(const u of s.users)if(u.id==='test_tec')u.hr={...(u.hr||{}),startTime:'09:00',endTime:'17:00',lunchStart:'13:00',lunchEnd:'14:00',nif:'123456789'};s.leave=[{id:'ab',employeeId:'test_tec',type:'Baixa',status:'Aprovado',start:'2026-11-09',end:'2026-11-12',document:{name:'cit.pdf',dataUrl:'data:application/pdf;base64,JVBERi0xLjQK'}}];s.clinicAccounting={};localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("AccountingV4.state.month='2026-11';AccountingV4.open()")
   txt=p.locator('#modalBody').inner_text()
   check('período de 26/10 a 25/11 e técnico com baixa de 4 dias','26/10/2026' in txt and '25/11/2026' in txt and p.locator('tr[data-acc-row="test_tec"]').count()==1 and '09/11 a 12/11' in p.locator('tr[data-acc-row="test_tec"]').inner_text())
   p.locator('[data-acc-settings-toggle]').first.click();fs=p.locator('[data-acc-clinic]').first;fs.locator('[name=name]').fill('SYN Contas Sul');fs.locator('[name=email]').fill('contas@sul.invalid');p.locator('form[data-acc-settings] button[type=submit]').click()
   check('contabilidade da clínica aparece no filtro',p.locator('[data-acc-accountant] option',has_text='SYN Contas Sul').count()==1)
   if device=='desktop':
    with p.expect_download() as d:p.locator('[data-acc-excel]').click()
    z=zipfile.ZipFile(d.value.path());sheet=z.read('xl/worksheets/sheet1.xml').decode()
    check('Excel válido com colunas e o técnico',('Baixa (dias seguidos)' in sheet) and ('Técnico Teste' in sheet))
    with p.expect_download() as d:p.locator('[data-acc-pack]').click()
    z=zipfile.ZipFile(d.value.path());names=z.namelist()
    check('pacote ZIP com resumo por contabilidade e comprovativo',any(n.endswith('.xlsx') for n in names) and any('comprovativos/' in n and n.endswith('cit.pdf') for n in names) and any(n.endswith('LEIA-ME.txt') for n in names))
    check('pacote fica no registo de auditoria',p.evaluate("JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).audit.some(a=>a.module==='Contabilidade')"))
   check('enviar por email desativado até haver email de saída',p.locator('[data-acc-email]').is_disabled())
   p.screenshot(path=str(OUT/f'accounting-{device}.png'))
   become(p,'test_adm');msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;AccountingV4.open();window.alert=o;return m})()")
   check('administrativa sem acesso','reservada' in msg)
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
