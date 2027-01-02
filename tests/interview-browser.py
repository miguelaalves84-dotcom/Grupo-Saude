"""Canonical interview UI with synthetic data, six profiles, three devices and themes."""
import json,os
import text_editing_helpers as H
from pathlib import Path
from playwright.sync_api import sync_playwright
def stage_select(page):
    """Show the card's stage on phones and open «Mudar etapa» like a user before using the stage selector."""
    picker=page.locator('#candidateMobileStage')
    if picker.count() and picker.is_visible():
        current=page.evaluate("()=>document.querySelector('.candidate-card')?.closest('.candidate-column')?.dataset.stage||''")
        if current and picker.input_value()!=current:picker.select_option(current)
    closed=page.locator('.candidate-card-actions:not([open]) > summary')
    if closed.count():closed.first.click()
    return page.locator('[data-candidate-target]')
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2'
OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/interview-artifacts'));OUT.mkdir(parents=True,exist_ok=True);rows=[];scope={}
def check(name,value):
 rows.append({**scope,'case':name,'state':'Aprovada' if value else 'Falhou'});print(name,bool(value),flush=True);assert value,name
def candidate(page):return page.evaluate('(k)=>JSON.parse(localStorage.getItem(k)).candidates[0]',K)
def center(page):
 page.evaluate('V4ClinicHR.showCandidates()');stage_select(page);page.locator('[data-interview-open]').click();page.wait_for_selector('#interviewCenter')
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(args=['--no-sandbox'])
  for actor in ['u1','test_admin','test_adm','test_med','test_tec','test_call']:
   for device,w,h in [('desktop',1440,1000),('tablet',820,1180),('mobile',390,844)]:
    for theme in ['light','dark']:
     scope={'profile':actor,'device':device,'theme':theme};context=browser.new_context(viewport={'width':w,'height':h},has_touch=device!='desktop',service_workers='block');context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort());page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.goto(URL);page.wait_for_function('() => Boolean(window.RecruitmentV4 && typeof window.GSInterviewQuestionUI === "function")')
     page.evaluate('''([k,a])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=a;s.ceoRealUser='u1';s.ceoViewingAs=a==='u1'?null:a;s.candidates=[];s.clinics.find(c=>c.active!==false&&!c.virtual&&c.operational!==false).address='Rua Sintética 1';localStorage.setItem(k,JSON.stringify(s))}''',[K,actor]);page.reload();page.wait_for_function('window.RecruitmentV4');page.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
     if actor not in ['u1','test_admin']:
      check('unauthorized profile cannot open recruitment or interview',page.evaluate('!RoleAccessAdminV4.can("hrManage")') and page.locator('[data-interview-open]').count()==0);context.close();continue
     page.evaluate('''()=>{const s=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2'));CommunicationsV4.importCV({sourceId:'interview-test',name:'SYNTHETIC INTERVIEW',email:'interview@example.invalid',phone:'910000000',role:s.jobRoles[0].id,clinic:s.clinics.find(c=>c.active!==false&&!c.virtual&&c.operational!==false).id});V4ClinicHR.showCandidates()}''')
     stage_select(page).select_option('Entrevista marcada');page.locator('[data-candidate-move]').click();check('exact interview types',page.locator('#candidateMode option').all_text_contents()==['Presencial','Tele-entrevista']);check('address defaults from canonical clinic',page.locator('#candidateInterviewAddress').input_value()=='Rua Sintética 1');page.locator('#candidateMode').select_option('tele');check('tele hides physical address but keeps the agenda clinic',not page.locator('[data-postal-box]:has(#candidateInterviewAddress)').is_visible() and page.locator('#candidateInterviewClinic').is_visible() and page.locator('#candidateInterviewerPhone').is_visible());check('candidate phone prefilled',page.locator('#candidateContactPhone').input_value()=='910000000');page.locator('#candidateInterviewer').select_option('test_admin');page.locator('#candidateInterviewerPhone').fill('210000000');page.locator('#candidateInterview').fill('2026-10-25T14:30');page.locator('#candidateConfirmMove').click();center(page)
     H.scope={**scope,'scene':'Notas de entrevista'};context.grant_permissions(['clipboard-read','clipboard-write'],origin=ORIGIN);cdp=context.new_cdp_session(page);note=page.locator('[data-interview-note="experience"]');note.focus();cdp.send('Input.imeSetComposition',{'text':'Joã','selectionStart':3,'selectionEnd':3});page.wait_for_timeout(850);check('autosave does not persist unfinished IME composition',candidate(page)['interviews'][0].get('notes',{}).get('experience')!='Joã');cdp.send('Input.insertText',{'text':'João'});page.wait_for_function('k=>JSON.parse(localStorage.getItem(k)).candidates[0].interviews[0].notes.experience==="João"',arg=K);H.exercise(page,'[data-interview-note="experience"]',cdp);H.exercise(page,'#interviewTranscript',cdp)
     check('canonical center exposes nine note fields',page.locator('[data-interview-note]').count()==9);page.locator('[data-interview-note="experience"]').fill('SYNTHETIC evidence');page.locator('#interviewSave').click();page.wait_for_function('document.querySelector("#interviewSaveStatus").textContent.startsWith("Última")');check('notes actually saved in candidate record',candidate(page)['interviews'][0]['notes']['experience']=='SYNTHETIC evidence')
     page.locator('#interviewGuide').click();check('professional guide is editable and labelled local',page.locator('[data-question]').count()>=4 and 'não é conteúdo gerado por IA' in page.locator('#interviewQuestionsArea').inner_text());page.locator('[data-answer]').first.fill('SYNTHETIC answer evidence');page.locator('#interviewSave').click();page.wait_for_function('document.querySelector("#interviewSaveStatus").textContent.startsWith("Última")');check('questions and answers persist',candidate(page)['interviews'][0]['questions'][0]['answer']=='SYNTHETIC answer evidence')
     page.locator('#interviewTranscript').fill('SYNTHETIC manual original');page.locator('#interviewSave').click();page.wait_for_function('document.querySelector("#interviewSaveStatus").textContent.startsWith("Última")');page.locator('#interviewTranscript').fill('SYNTHETIC manual corrected');page.locator('#interviewSave').click();page.wait_for_function('document.querySelector("#interviewSaveStatus").textContent.startsWith("Última")');record=candidate(page)['interviews'][0];check('original transcript retained with corrections history',record['transcript']['original']=='SYNTHETIC manual original' and record['transcript']['text']=='SYNTHETIC manual corrected');check('recording and external voice processing are disabled',page.locator('#interviewRecord').is_disabled() and page.locator('#liveStart').is_disabled());check('truthful pending transcription message','Transcrição indisponível — configuração pendente' in page.locator('#interviewServices').inner_text())
     page.locator('[data-interview-note="additional"]').fill('SYNTHETIC recovered draft');page.reload();page.wait_for_function('window.RecruitmentV4');center(page);page.locator('#interviewRecover').click();page.locator('#interviewSave').click();page.wait_for_function('document.querySelector("#interviewSaveStatus").textContent.startsWith("Última")');check('draft recovers after interruption',candidate(page)['interviews'][0]['notes']['additional']=='SYNTHETIC recovered draft');page.locator('#interviewComplete').click();page.wait_for_function('document.querySelector("#interviewSaveStatus").textContent.startsWith("Última")');check('complete does not auto move or hire',candidate(page)['interviews'][0]['status']=='Concluída' and candidate(page)['stage']=='Entrevista marcada');check('no JS errors',not errors)
     if actor=='u1' and theme=='light':page.screenshot(path=str(OUT/('interview-'+device+'.png')),full_page=True)
     context.close()
  browser.close()
finally:
 (OUT/'interview-writing-results.json').write_text(json.dumps({'checks':H.results,'fields':H.fields,'physicalAndroid':'Pendente'},ensure_ascii=False,indent=2))
(OUT/'interview-results.json').write_text(json.dumps({'cases':rows,'passed':sum(x['state']=='Aprovada' for x in rows),'scope':'Synthetic browser data only; no real audio, AI provider or authentication'},indent=2))
