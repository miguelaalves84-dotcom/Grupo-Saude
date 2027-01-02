"""SST: painel de Medicina do Trabalho (estados, filtro, Excel), documentos «X de Y» e «Lembrar quem falta»; só CEO/Administração."""
import os,json,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/sst'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(URL);p.wait_for_function('window.SSTV4&&window.GSSST&&window.HRPortalV4')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));for(const u of s.users){if(['test_tec','test_med','test_bas'].includes(u.id))u.hr={...(u.hr||{}),contractType:'Contrato sem termo',birthDate:'1990-01-01'}}const cl=s.users.find(u=>u.id==='test_tec').clinics[0];s.hrOccupational=[{id:'occ1',employeeId:'test_tec',clinicId:cl,type:'Periódico',status:'Válido',lastDate:'2025-12-01',aptitude:'Apto',history:[],revision:1}];s.hrCompanyDocuments=[{id:'synreg',kind:'regulation',title:'SYN Regulamento interno',clinicIds:[cl],roles:[],employeeIds:[],required:true,versions:[{version:1,responseVersion:1,at:'2026-10-19T10:00:00Z'}],history:[]}];s.hrCompanyResponses=[{documentId:'synreg',version:1,employeeId:'test_tec'}];s.hrDocReminders=[];localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("SSTV4.open('health')")
   check('painel com estados e técnico válido',p.locator('.sst-kpi').count()==5 and 'Válido' in p.locator('tr[data-sst-row="test_tec"]').inner_text())
   p.locator('.sst-kpi',has_text='Sem ficha').click();check('filtro «Sem ficha» esconde o técnico',p.locator('tr[data-sst-row="test_tec"]').count()==0 and p.locator('tr[data-sst-row]').count()>=1)
   if device=='desktop':
    with p.expect_download() as d:p.locator('[data-sst-export]').click()
    check('Excel com Medicina do Trabalho','Sem ficha' in zipfile.ZipFile(d.value.path()).read('xl/worksheets/sheet1.xml').decode())
   p.locator('[data-sst-tab="docs"]').click();doc=p.locator('[data-sst-doc="synreg"]')
   cnt=doc.locator('[data-sst-count]').inner_text();check('documento com «1 de N»',cnt.strip().startswith('👥 1 de'))
   doc.locator('summary').click();doc.locator('[data-sst-remind]').click()
   check('lembrete registado para quem falta',p.evaluate("JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).hrDocReminders.length===1"))
   p.screenshot(path=str(OUT/f'sst-{device}.png'))
   become(p,'test_med');check('quem falta vê o aviso no sino',p.evaluate("(window.AttentionUIV4?.items()||[]).some(x=>x.kind==='hr-portal-document'&&/SYN Regulamento/.test(x.title))"))
   become(p,'test_adm');msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;SSTV4.open();window.alert=o;return m})()")
   check('administrativa sem acesso','reservado' in msg)
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
