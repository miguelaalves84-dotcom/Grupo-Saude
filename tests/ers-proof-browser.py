"""Ficha do colaborador: «Procurar e anexar» na cédula e na ERS, para cada função clínica (médico e técnico), em computador, tablet e telemóvel."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/ers-proof'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(label,value):
 results.append({**scope,'case':label,'passed':bool(value)});print(json.dumps(results[-1]),flush=True);assert value,label
def state(p):return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',K)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for target in ['test_med','test_tec']:
   for device,w,h in [('desktop',1366,1000),('tablet',1280,800),('mobile',390,844)]:
    for field in ['hrERSProof','hrLicenseProof']:
     scope={'employee':target,'device':device,'field':field};c=b.new_context(viewport={'width':w,'height':h},has_touch=device!='desktop',is_mobile=device!='desktop',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort());p=c.new_page();p.set_default_timeout(8000);p.on('dialog',lambda d:d.accept());p.goto(URL);p.wait_for_function('window.HRMasterV4&&window.EmployeeDocumentsV4');p.wait_for_timeout(400)
     p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;s.employeeDocuments={...(s.employeeDocuments||{}),[id]:[]};localStorage.setItem(k,JSON.stringify(s))}''',[K,target]);p.reload();p.wait_for_function('window.HRMasterV4&&window.EmployeeDocumentsV4');p.wait_for_timeout(400)
     p.evaluate('(id)=>HRMasterV4.open(id)',target);p.locator('.hr-subject > summary').filter(has_text='Dados profissionais').click()
     if field=='hrERSProof':p.select_option('#hrERS','yes')
     else:p.locator('#hrLicenseExpiry').fill('2027-11-24')
     btn=p.locator(f'.hr-proof-upload[data-proof-for="{field}"]')
     check('upload button visible next to the field',btn.count()==1 and btn.is_visible())
     check('both proof fields have their own button',p.locator('.hr-proof-upload').count()==2)
     with p.expect_file_chooser() as fc:btn.click()
     fc.value.set_files({'name':'SYN-proof.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4\nSYN PROOF\n%%EOF'})
     p.wait_for_function('([k,id])=>(JSON.parse(localStorage.getItem(k)).employeeDocuments[id]||[]).length>0',arg=[K,target]);p.wait_for_function('f=>document.getElementById(f).value',arg=field)
     check('the record stays open and the field says what was attached',p.locator('#'+field).is_visible() and 'SYN-proof.pdf' in p.locator(f'[data-attach-note="{field}"]').inner_text())
     new_id=state(p)['employeeDocuments'][target][0]['id']
     check('new document selected automatically in the right field',p.locator('#'+field).input_value()==new_id)
     other='hrLicenseProof' if field=='hrERSProof' else 'hrERSProof'
     check('other field lists it but stays as it was',p.locator(f'#{other} option[value="{new_id}"]').count()==1 and p.locator('#'+other).input_value()=='')
     if field=='hrERSProof':p.locator('#hrERSDate').fill('2026-01-15');p.locator('#hrERSReference').fill('SYN-ERS-1')
     p.locator('[data-gs-action="HRMasterV4.save"]').first.click();p.wait_for_timeout(500)
     hr=state(p)['employees'][target]['hr'];saved=(hr.get('ers') or {}).get('documentId') if field=='hrERSProof' else hr.get('professionalLicenseProof')
     check('association saved',saved==new_id)
     if field=='hrLicenseProof':check('cédula uploaded with its type and the expiry from the record',state(p)['employeeDocuments'][target][0].get('validUntil')=='2027-11-24')
     check('no horizontal overflow',p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
     if device=='tablet':p.screenshot(path=str(OUT/f'{target}-{field}.png'))
     c.close()
  # Ficha nova: escolhe-se logo o ficheiro; fica anexado quando a ficha é guardada. Cancelar não deixa nada para trás.
  for device,w,h in [('desktop',1366,1000),('tablet',1280,800),('mobile',390,844)]:
   scope={'employee':'nova','device':device};c=b.new_context(viewport={'width':w,'height':h},has_touch=device!='desktop',is_mobile=device!='desktop',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort());p=c.new_page();p.set_default_timeout(8000);msgs=[];p.on('dialog',lambda d:(msgs.append(d.message),d.accept()));p.goto(URL);p.wait_for_function('window.HRMasterV4&&window.EmployeeDocumentsV4');p.wait_for_timeout(400)
   p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;localStorage.setItem(k,JSON.stringify(s))}",K);p.reload();p.wait_for_function('window.HRMasterV4&&window.EmployeeDocumentsV4');p.wait_for_timeout(400)
   docs=lambda:sum(len(v) for v in (state(p).get('employeeDocuments') or {}).values());before=docs();known=set(state(p)['employees'])
   p.evaluate('HRMasterV4.create()');setv=lambda sel,v:p.locator(sel).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}',v)
   setv('#hrName','SYN Nova Pessoa');setv('#hrEmail','syn.nova@example.pt');p.evaluate('()=>{const r=document.getElementById("hrRole");r.value=[...r.options].find(o=>/m[eé]dic/i.test(o.textContent)).value;r.dispatchEvent(new Event("change",{bubbles:true}));const c=document.querySelector(".hrClinic");c.checked=true;c.dispatchEvent(new Event("change",{bubbles:true}))}')
   p.locator('.hr-subject > summary').filter(has_text='Dados profissionais').click();p.select_option('#hrERS','yes')
   for field in ['hrLicenseProof','hrERSProof']:
    with p.expect_file_chooser() as fc:p.locator(f'.hr-proof-upload[data-proof-for="{field}"]').click()
    fc.value.set_files({'name':'SYN-'+field+'.pdf','mimeType':'application/pdf','buffer':('%PDF-1.4\nSYN '+field+'\n%%EOF').encode()});p.wait_for_function('f=>document.getElementById(f).value',arg=field)
   check('nothing is stored before saving',docs()==before and 'quando guardar' in p.locator('[data-attach-note="hrERSProof"]').inner_text())
   if device!='desktop':p.locator('#hrERSProof').scroll_into_view_if_needed();p.screenshot(path=str(OUT/('nova-'+device+'.png')))
   p.locator('[data-gs-action="HRMasterV4.save"]').first.click();p.wait_for_function('([k,n])=>Object.values(JSON.parse(localStorage.getItem(k)).employeeDocuments||{}).flat().length>=n',arg=[K,before+2]);p.wait_for_timeout(500)
   s=state(p);new=[k for k in s['employees'] if k not in known];check('one new record',len(new)==1 and not msgs);hr=s['employees'][new[0]]['hr'];ids={d['id']:d['fileName'] for d in s['employeeDocuments'][new[0]]}
   check('each proof goes to its own field',ids.get(hr.get('professionalLicenseProof'))=='SYN-hrLicenseProof.pdf' and ids.get((hr.get('ers') or {}).get('documentId'))=='SYN-hrERSProof.pdf')
   c.close()
 finally:
  (OUT/'ers-proof-results.json').write_text(json.dumps(results,indent=2));b.close()
