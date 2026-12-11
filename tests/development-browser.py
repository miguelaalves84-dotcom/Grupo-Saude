"""Desenvolvimento: modelos de onboarding, quadro de recrutamento, avaliador de entrevistas e formação (gestão e submissão)."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/development'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
PDF=OUT/'syn-certificado.pdf';PDF.write_bytes(b'%PDF-1.4\n%SYN\n')
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
def state(p,expr):return p.evaluate("(k=>{const s=JSON.parse(localStorage.getItem(k));return "+expr+"})('"+K+"')")
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL);p.wait_for_function('window.OnboardingModelsV4&&window.RecruitmentBoardV4&&window.InterviewEvalV4&&window.TrainingV4')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.hrOnboardingModels=[];s.jobOpenings=[];s.interviewEvaluations=[];s.trainingCatalog=[];s.trainingPlans={};s.trainingAssignments=[];s.trainingSubmissions=[];s.candidates=[{id:'syn-c1',name:'SYN Ana Candidata',email:'ana.candidata@example.invalid',phone:'910000001',stage:'Candidatos',clinic:s.clinics[1]?.id,profession:'Fisioterapeuta',revision:0},{id:'syn-c2',name:'SYN Bruno Candidato',email:'bruno.candidato@example.invalid',phone:'910000002',stage:'Entrevista marcada',clinic:s.clinics[1]?.id,revision:0}];localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1')
   # onboarding
   p.evaluate("OnboardingModelsV4.open()");adm=p.locator('[data-om-model-row="mdl-admissao"]')
   check('modelo Admissão com 15 tarefas',adm.locator('.om-tasks li').count()==15 and 'Só Fisioterapeuta' in adm.inner_text())
   adm.locator('[data-om-add]').click();f=p.locator('form[data-om-task]');f.locator('[name=title]').fill('SYN Entregar farda');f.locator('[name=days]').fill('2');f.locator('button[type=submit]').click()
   check('tarefa adicionada ao modelo',p.locator('[data-om-model-row="mdl-admissao"] .om-tasks li').count()==16)
   # recrutamento
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close());RecruitmentBoardV4.state.tab='board';RecruitmentBoardV4.open()")
   check('quadro: Ana em Novas, Bruno em Entrevista',p.locator('[data-rb-drop="Candidatos"] [data-rb-card="syn-c1"]').count()==1 and p.locator('[data-rb-drop="Entrevista marcada"] [data-rb-card="syn-c2"]').count()==1)
   p.locator('[data-rb-tab="openings"]').click();of=p.locator('form[data-rb-opening-form]');of.locator('[name=title]').fill('SYN Fisioterapeuta');of.locator('button[type=submit]').click()
   check('vaga criada e painel com 1 vaga aberta',p.locator('.tc-kpi').first.locator('b').inner_text()=='1')
   p.locator('[data-rb-tab="board"]').click();p.locator('[data-rb-card="syn-c1"] details').evaluate('d=>d.open=true');p.locator('[data-rb-move="syn-c1"]').select_option('Em análise')
   p.wait_for_timeout(400);check('mover para Proposta usa o fluxo existente',state(p,"s.candidates.find(c=>c.id==='syn-c1').stage")=='Em análise')
   # avaliador
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close());InterviewEvalV4.open()");p.locator('[data-ie-new]').click();cf=p.locator('form[data-ie-create]');cf.locator('[name=candidateId]').select_option('syn-c1');cf.locator('button[type=submit]').click()
   form=p.locator('form[data-ie-score]')
   for fs in form.locator('.ie-crit').all():fs.locator('.ie-dot span').nth(3).click()
   form.locator('button[type=submit]').click()
   check('avaliação concluída com nota A',state(p,"s.interviewEvaluations[0].grade")=='A' and state(p,"s.interviewEvaluations[0].status")=='Concluída')
   check('sugestão IA desligada até configurar',p.locator('[data-ie-ai]').is_disabled())
   # formação: gestão
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close());TrainingV4.state.tab='catalog';TrainingV4.open()")
   cf=p.locator('form[data-tr-course]');cf.locator('[name=name]').fill('SYN Suporte básico de vida');cf.locator('[name=hours]').fill('8');cf.locator('button[type=submit]').click()
   p.locator('.om-list details summary').first.click();af=p.locator('form[data-tr-assign]');af.locator('[name=emp][value="test_tec"]').check();af.locator('button[type=submit]').click()
   check('formação atribuída',state(p,"s.trainingAssignments.length")==1)
   p.locator('[data-tr-tab="plan"]').click();p.locator('[data-tr-createplan]').click();pf=p.locator('form[data-tr-action]');pf.locator('[name=title]').fill('SYN RGPD');pf.locator('[name=hours]').fill('2');pf.locator('button[type=submit]').click()
   check('plano anual em rascunho com 1 ação','Rascunho' in p.locator('#modalBody').inner_text() and 'SYN RGPD' in p.locator('#modalBody').inner_text())
   p.screenshot(path=str(OUT/f'development-{device}.png'))
   # colaborador submete
   become(p,'test_tec');p.evaluate("TrainingV4.submitForm()");sf=p.locator('form[data-tr-submit]');sf.locator('[name=title]').fill('SYN Pilates clínico');sf.locator('[name=hours]').fill('12');sf.locator('[name=date]').fill('2026-05-01');sf.locator('[name=file]').set_input_files(str(PDF));sf.locator('button[type=submit]').click()
   p.wait_for_function("document.querySelector('#modalBody')?.innerText.includes('Enviado')")
   msg=p.evaluate("(()=>{let m='';const o=window.alert;window.alert=x=>m=x;TrainingV4.open();window.alert=o;return m})()")
   check('colaborador submete mas não vê a gestão de formação','reservada' in msg)
   become(p,'u1');p.evaluate("TrainingV4.state.tab='validate';TrainingV4.open()");p.locator('form[data-tr-decide] button[value=Validada]').click()
   check('gestão valida e as horas contam',state(p,"s.trainingSubmissions[0].status")=='Validada' and p.evaluate("GSTraining.extraHours(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')),'test_tec',2026)")==12)
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
