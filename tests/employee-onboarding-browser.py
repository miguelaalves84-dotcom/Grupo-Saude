"""Ficha do colaborador → «Onboarding» (CEO/Administração): lista da Admissão criada ao abrir, picar com data real,
nota e documento, tarefa extra; aviso no «Hoje» até as obrigatórias estarem feitas; «Arquivar» pede a lista de saída
(Rescisão) e só arquiva com tudo feito. Dados sintéticos."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
VIDEO=os.environ.get('GS_TEST_VIDEO')
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
ST="(k)=>JSON.parse(localStorage.getItem(k))"
with sync_playwright() as pw:
 br=pw.chromium.launch(args=['--no-sandbox'])
 try:
  opts={'viewport':{'width':1280,'height':860}}
  if VIDEO:opts.update(record_video_dir=VIDEO,record_video_size={'width':1280,'height':860})
  ctx=br.new_context(**opts);p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]));msgs=[];p.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
  p.goto(URL);p.wait_for_load_state('networkidle');p.wait_for_function('window.EmployeeOnboardingV4&&window.HRMasterV4&&window.GSHRLifecycle');p.wait_for_timeout(500)
  emp=p.evaluate("""(k)=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoRealUser='u1';delete s.ceoViewingAs;delete s.hrOnboarding;delete s.hrOffboarding;
   const e=Object.values(s.employees||{}).find(e=>e&&e.id!=='u1'&&e.active!==false&&!e.archived&&!/s[oó]cio/i.test(e.role||''));e.hr={...(e.hr||{}),admissionDate:'2025-02-03'};
   s.employeeDocuments||={};s.employeeDocuments[e.id]=[...(s.employeeDocuments[e.id]||[]),{id:'syn-doc-contrato',name:'Contrato assinado SYN.pdf',type:'Contrato'}];
   localStorage.setItem(k,JSON.stringify(s));return {id:e.id,name:e.name}}""",K)
  p.reload();p.wait_for_load_state('networkidle');p.wait_for_function('window.EmployeeOnboardingV4&&window.HRMasterV4');p.wait_for_timeout(500)
  p.evaluate("App.showView('hr')");p.wait_for_timeout(400);p.evaluate(f"HRMasterV4.workspace('{emp['id']}','resumo')");p.wait_for_timeout(600)
  check('ficha: separador «Onboarding» ao lado de Documentos',p.locator('#employeeWorkspace nav button',has_text='Onboarding').count()==1)
  p.locator('#employeeWorkspace nav button',has_text='Onboarding').first.click();p.wait_for_timeout(700)
  d=p.locator('#empOnbDialog')
  s=p.evaluate(ST,K);plan=(s.get('hrOnboarding') or {}).get(emp['id'])
  check('ao abrir, a lista da Admissão é criada a partir do modelo (tudo por fazer)',d.is_visible() and plan and len(plan['tasks'])>=10 and not any(t.get('done') for t in plan['tasks']))
  n=len(plan['tasks']);check('mostra «0 de N tarefas obrigatórias feitas»','0 de' in d.locator('.eo-prog').first.inner_text())
  first=d.locator('[data-eo-kind=onboarding] [data-eo-done]').first;first.check();p.wait_for_timeout(500)
  s=p.evaluate(ST,K);t0=s['hrOnboarding'][emp['id']]['tasks'][0]
  check('picar: fica feito com a data de hoje e quem picou',t0['done'] and t0['done']['by']=='u1' and len(t0['done']['date'])==10)
  box=d.locator('[data-eo-kind=onboarding]').nth(1);box.locator('details.eo-more summary').click()
  box.locator('[data-eo-date]').fill('2025-02-03');box.locator('[data-eo-note]').fill('Original no dossier');box.locator('[data-eo-doc]').select_option('syn-doc-contrato');box.locator('[data-eo-save]').click();p.wait_for_timeout(500)
  s=p.evaluate(ST,K);t1=s['hrOnboarding'][emp['id']]['tasks'][1]
  check('data real, nota e documento da ficha guardados',t1['done']['date']=='2025-02-03' and t1['note']=='Original no dossier' and t1['doc']['id']=='syn-doc-contrato')
  check('a linha mostra «Feito a 03/02/2025» e o documento','Feito a 03/02/2025' in d.inner_text() and 'Contrato assinado SYN.pdf' in d.inner_text())
  box=d.locator('[data-eo-kind=onboarding]').nth(2);box.locator('details.eo-more summary').click();box.locator('[data-eo-note]').fill('Nota escrita antes')
  with p.expect_file_chooser() as fc:box.locator('[data-eo-upload]').click()
  fc.value.set_files({'name':'SYN-acolhimento.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4\nSYN ACOLHIMENTO\n%%EOF'});p.wait_for_function("()=>document.querySelectorAll('[data-eo-kind=onboarding]')[2].querySelector('[data-eo-doc]').value")
  check('procurar e anexar: a janela fica aberta e a nota não se perde',d.is_visible() and box.locator('[data-eo-note]').input_value()=='Nota escrita antes' and 'SYN-acolhimento.pdf' in box.locator('[data-eo-note-file]').inner_text())
  box.locator('[data-eo-save]').click();p.wait_for_timeout(500);s=p.evaluate(ST,K);t2=s['hrOnboarding'][emp['id']]['tasks'][2];check('o ficheiro anexado fica ligado à tarefa',any(x['id']==(t2.get('doc') or {}).get('id') and x['fileName']=='SYN-acolhimento.pdf' for x in s['employeeDocuments'][emp['id']]))
  f=d.locator('form[data-eo-add=onboarding]');f.locator('[name=title]').fill('Cacifo n.º 4 entregue SYN');f.locator('button[type=submit]').click();p.wait_for_timeout(500)
  check('tarefa extra só desta pessoa',d.locator('.eo-task',has_text='Cacifo n.º 4 entregue SYN').locator('.eo-tag',has_text='Extra').count()==1)
  items=p.evaluate("(id)=>{const s=JSON.parse(localStorage.getItem('%s'));return GSHRLifecycle.todayItems(s,AttendanceBookV4.actor(s)).filter(x=>x.employeeId===id).map(x=>x.title)}"%K,emp['id'])
  check('«Hoje»: aviso «Onboarding de … X de Y feitas» enquanto faltarem obrigatórias',any(x.startswith('Onboarding de ') and ' de ' in x for x in items))
  d.locator('[data-eo-close]').click()
  # Arquivar → pede a saída
  p.evaluate(f"HRMasterV4.archive('{emp['id']}')");p.wait_for_timeout(600)
  check('«Arquivar» não arquiva logo: abre a saída e pede o último dia',d.is_visible() and d.locator('form[data-eo-exit]').count()==1 and not p.evaluate(ST,K)['employees'][emp['id']].get('archived'))
  d.locator('form[data-eo-exit] button[type=submit]').click();p.wait_for_function("(id)=>!!JSON.parse(localStorage.getItem('%s')).hrOffboarding?.[id]"%K,arg=emp['id']);p.wait_for_timeout(400)
  print('MSGS',msgs);off=(p.evaluate(ST,K).get('hrOffboarding') or {}).get(emp['id'])
  check('lista da Rescisão criada; «Concluir saída e arquivar» bloqueado enquanto faltar alguma',off and len(off['tasks'])>=4 and d.locator('[data-eo-finish]').is_disabled())
  p.evaluate(f"HRMasterV4.archive('{emp['id']}')");p.wait_for_timeout(400)
  check('voltar a carregar «Arquivar» com tarefas por fazer continua sem arquivar',not p.evaluate(ST,K)['employees'][emp['id']].get('archived'))
  for t in off['tasks']:
   d.locator(f"#eo_offboarding_{t['id']}").check();p.wait_for_timeout(250)
  check('tudo picado: botão ativo',not d.locator('[data-eo-finish]').is_disabled())
  d.locator('[data-eo-finish]').click();p.wait_for_timeout(900)
  s=p.evaluate(ST,K);e=s['employees'][emp['id']]
  check('concluir: saída fechada e ficha arquivada',bool(e.get('archived')) and s['hrOffboarding'][emp['id']].get('closedAt'))
  check('arquivada deixa de aparecer no aviso do «Hoje»',not p.evaluate("(id)=>{const s=JSON.parse(localStorage.getItem('%s'));return GSHRLifecycle.todayItems(s,AttendanceBookV4.actor(s)).some(x=>x.employeeId===id)}"%K,emp['id']))
  # telemóvel
  other=p.evaluate("(k)=>{const s=JSON.parse(localStorage.getItem(k));return Object.values(s.employees).find(e=>e.id!=='u1'&&e.active!==false&&!e.archived&&!/s[oó]cio/i.test(e.role||'')).id}",K)
  p.set_viewport_size({'width':390,'height':844});p.evaluate(f"EmployeeOnboardingV4.open('{other}')");p.wait_for_timeout(700)
  check('telemóvel: sem deslocação horizontal na janela',p.evaluate("(()=>{const d=document.getElementById('empOnbDialog');return d.scrollWidth<=d.clientWidth+1})()"))
  check('telemóvel: botões e caixas com 44 px',p.evaluate("[...document.querySelectorAll('#empOnbDialog button,#empOnbDialog input[type=date],#empOnbDialog select')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().height>=43.5)"))
  # outro perfil: sem acesso
  p.evaluate("(k)=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='test_adm';localStorage.setItem(k,JSON.stringify(s));document.getElementById('empOnbDialog')?.close()}",K)
  p.evaluate(f"EmployeeOnboardingV4.open('{other}')");p.wait_for_timeout(300)
  check('administrativa (não é gestão): não abre',not p.locator('#empOnbDialog').evaluate("d=>d.open"))
  print('ERRS',errs);check('sem erros na página',not errs)
 finally:
  br.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
