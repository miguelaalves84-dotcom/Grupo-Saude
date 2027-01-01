"""Campos em falta/inválidos ficam a vermelho, a secção abre-se e o ecrã leva ao campo — em computador, tablet e telemóvel."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/field-errors'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(label,value):
 results.append({**scope,'case':label,'passed':bool(value)});print(json.dumps(results[-1]),flush=True);assert value,label
def flagged(p):return p.evaluate('[...document.querySelectorAll(".gs-field-error")].map(e=>e.id||e.name||e.className)')
def in_view(p,sel):return p.evaluate('s=>{const r=document.querySelector(s).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}',sel)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('tablet',1280,800),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},has_touch=device!='desktop',is_mobile=device!='desktop',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort());p=c.new_page();p.set_default_timeout(8000);msgs=[];p.on('dialog',lambda d:(msgs.append(d.message),d.accept()));p.goto(URL);p.wait_for_function('window.HRMasterV4&&window.GSFieldErrors');p.wait_for_timeout(300)
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;localStorage.setItem(k,JSON.stringify(s))}''',K);p.reload();p.wait_for_function('window.HRMasterV4&&window.GSFieldErrors');p.wait_for_timeout(300)
   # 0. Primeiras percentagens sem data: guarda com a data de admissão; o subsídio pode ir para outro IBAN
   hr=lambda:p.evaluate('JSON.parse(localStorage.getItem("grupo_saude_v4_demo_2")).employees.test_med?.hr||{}')
   setv=lambda sel,v:p.locator(sel).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}',v)
   save=lambda:(p.locator('[data-gs-action="HRMasterV4.save"]').first.click(),p.wait_for_timeout(1000))
   p.evaluate('HRMasterV4.open("test_med")');setv('#hrTechniquePercentage','30');setv('#hrTreatmentPercentage','20');setv('#hrPercentageFrom','');setv('#hrAdmission','2026-11-02');setv('#hrMealMethod','recibo');setv('#hrMealIban','PT50 0000');save()
   check('wrong meal IBAN is refused and red',any('IBAN do subsídio' in m for m in msgs) and flagged(p)==['hrMealIban']);msgs.clear()
   setv('#hrMealIban','PT50 0002 0123 1234 5678 9015 4');save();print('M0',msgs)
   check('first percentages start on the admission date',not msgs and [(x['from'],x['technique'],x['treatment']) for x in hr().get('percentageHistory',[])]==[('2026-11-02',30,20)])
   check('meal allowance keeps its own IBAN',hr().get('mealIban')=='PT50000201231234567890154')
   p.evaluate('HRMasterV4.open("test_med")');setv('#hrMealMethod','cartao');check('meal IBAN hidden when paid by card',p.locator('#hrMealIbanWrap').evaluate('e=>e.style.display')=='none');p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())');msgs.clear()
   # 0b. Código postal por baixo da morada: a localidade aparece sozinha; morada escrita toda seguida separa-se
   p.evaluate('HRMasterV4.open("test_med")');p.locator('#hrPostalCode').evaluate('e=>{e.closest("details")?.setAttribute("open","")}');setv('#hrAddress','Rua SYN 1');p.locator('#hrPostalCode').fill('2740105');p.wait_for_function('document.getElementById("hrCity").value==="Porto Salvo"');check('postal code fills the town',p.locator('#hrPostalCode').input_value()=='2740-105')
   check('postal code sits below the address',p.evaluate('hrPostalCode.getBoundingClientRect().top>=hrAddress.getBoundingClientRect().bottom&&hrPostalCode.getBoundingClientRect().top<hrNif.getBoundingClientRect().top'))
   if device!='desktop':p.locator('#hrAddress').scroll_into_view_if_needed();p.screenshot(path=str(OUT/('postal-'+device+'.png')))
   p.locator('#hrPostalCode').fill('0000-000');p.wait_for_selector('[data-postal-note]:not(:empty)');check('unknown code never blocks',p.locator('#hrCity').input_value()=='Porto Salvo')
   p.locator('#hrPostalCode').fill('');setv('#hrAddress','Rua SYN 2, 1º, 2200-001 Abrantes');check('address typed in one line is separated',[p.locator(x).input_value() for x in ('#hrAddress','#hrPostalCode','#hrCity')]==['Rua SYN 2, 1º','2200-001','Abrantes'])
   save();check('postal code and town saved',not msgs and [hr().get(k) for k in ('address','postalCode','city')]==['Rua SYN 2, 1º','2200-001','Abrantes']);msgs.clear()
   # 1. Mudar percentagens que já existem exige dizer a partir de quando
   p.evaluate('HRMasterV4.open("test_med")');p.locator('#hrTechniquePercentage').evaluate('e=>{e.value="35"}');p.locator('#hrTreatmentPercentage').evaluate('e=>{e.value="20"}');p.locator('#hrPercentageFrom').evaluate('e=>{e.value=""}')
   p.locator('[data-gs-action="HRMasterV4.save"]').first.click();p.wait_for_timeout(1300)
   check('clear message names the missing date',any('Início da vigência' in m for m in msgs))
   print('FLAGGED',flagged(p),msgs);check('only the missing date is red',flagged(p)==['hrPercentageFrom'])
   check('closed section opened and field brought into view',p.locator('#hrPercentageFrom').is_visible() and in_view(p,'#hrPercentageFrom'))
   check('note under the field',p.locator('.gs-field-error-note').first.inner_text().strip().startswith('Percentagens'))
   check('field is focused',p.evaluate('document.activeElement?.id')=='hrPercentageFrom')
   p.locator('#hrPercentageFrom').fill('2026-11-01');check('red disappears when corrected',flagged(p)==[] and p.locator('.gs-field-error-note').count()==0)
   p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())');msgs.clear()
   # 2. ERS «Sim» sem data/referência/comprovativo: guarda e fica como tarefa (a inscrição não se faz na hora)
   p.evaluate('HRMasterV4.open("test_med")');p.locator('#hrERS').evaluate('e=>{e.value="yes";e.dispatchEvent(new Event("change",{bubbles:true}))}');p.locator('[data-gs-action="HRMasterV4.save"]').first.click();p.wait_for_timeout(1300)
   check('ERS yes without data is saved',not msgs and p.evaluate('JSON.parse(localStorage.getItem("grupo_saude_v4_demo_2")).employees.test_med.hr.ers.required')=='yes')
   p.evaluate('App.showView("today")');t=p.locator('[data-today-ers="test_med"]');check('ERS appears as a task in Hoje',t.count()==1)
   t.click();p.wait_for_timeout(500);check('task opens the record at the ERS date',p.locator('#hrERSDate').is_visible() and in_view(p,'#hrERSDate'))
   if device=='tablet':p.screenshot(path=str(OUT/'ers-task.png'))
   p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())');msgs.clear()
   # 2b. Contrato com dados em falta: guarda, não perde o que foi escrito e fica como tarefa até estar completo
   p.evaluate('HRMasterV4.open("test_med")');p.locator('#hrContract').evaluate('e=>{e.value="Prestação de serviços";e.dispatchEvent(new Event("change",{bubbles:true}))}');check('service contract chosen',p.locator('#hrPayrollRegime').input_value()=='independent')
   setv('#hrPayrollFrom','');setv('#hrPayrollEmployerName','SYN Entidade');setv('#hrPayrollEmployerNif','987654321');setv('#hrPayrollLegalReference','');setv('#hrGross','');setv('#hrMeal','');save();print('C0',msgs)
   check('contract without reference is saved',not msgs and hr().get('contractType')=='Prestação de serviços' and not hr().get('payrollContracts'));check('draft keeps what was typed',hr().get('payrollDraft',{}).get('employerName')=='SYN Entidade' and hr()['payrollDraft']['missing']==['Referência do contrato confirmado'])
   p.evaluate('App.showView("today")');t=p.locator('[data-today-contract="test_med"]');check('contract appears as a task in Hoje',t.count()==1)
   if device=='tablet':t.scroll_into_view_if_needed();p.screenshot(path=str(OUT/'contract-task.png'))
   t.click();p.wait_for_timeout(500);check('task opens the record at the contract reference',p.locator('#hrPayrollLegalReference').is_visible() and in_view(p,'#hrPayrollLegalReference'));check('typed data is still there',p.locator('#hrPayrollEmployerNif').input_value()=='987654321')
   if device=='tablet':p.screenshot(path=str(OUT/'contract-form.png'))
   setv('#hrPayrollLegalReference','SYN Contrato de 02/11/2026');save();print('C1',msgs);x=(hr().get('payrollContracts') or [{}])[-1]
   check('complete contract is confirmed and task leaves',not msgs and x.get('legalReference')=='SYN Contrato de 02/11/2026' and x.get('from')=='2026-11-02' and not hr().get('payrollDraft'))
   p.evaluate('App.showView("today")');check('no contract task left',p.locator('[data-today-contract]').count()==0)
   p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())');msgs.clear()
   # 3. Nome/email em falta numa ficha nova
   p.evaluate('HRMasterV4.open("test_med")');p.locator('#hrName').evaluate('e=>{e.value=""}');p.locator('[data-gs-action="HRMasterV4.save"]').first.click();p.wait_for_timeout(1300)
   check('missing name red',flagged(p)[:1]==['hrName'])
   p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())');msgs.clear()
   # 4. Avisos de permissão não pintam nada
   p.evaluate('()=>{GSFieldErrors.clearAll();document.body.click();alert("Apenas CEO e Administração podem editar colaboradores.")}');check('permission notices never flag fields',flagged(p)==[])
   check('no horizontal overflow',p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
   c.close()
 finally:
  (OUT/'field-errors-results.json').write_text(json.dumps(results,indent=2));b.close()
