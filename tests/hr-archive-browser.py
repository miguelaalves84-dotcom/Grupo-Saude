"""Arquivar (só o CEO): fichas (sai da lista, perde acesso, desarquivar repõe), candidaturas (sai do quadro) e documentos da ficha."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def state(p):return p.evaluate(f"JSON.parse(localStorage.getItem('{K}'))")
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  p=b.new_page(viewport={'width':1366,'height':1000});errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]));p.on('dialog',lambda d:d.accept())
  p.goto(URL);p.wait_for_function('window.HRMasterV4&&window.CEOReservedAreaV4&&window.EmployeeDocumentsV4');p.evaluate("CEOReservedAreaV4.select('u1')");p.wait_for_timeout(600)
  emp='test_admin'
  p.evaluate("id=>HRMasterV4.open(id)",emp);p.wait_for_timeout(400);check('CEO vê «Arquivar ficha»',p.locator('[data-hr-archive]').count()==1)
  p.locator('[data-hr-archive]').click();p.wait_for_timeout(600)
  check('«Arquivar» pede primeiro a lista de saída (não arquiva logo)',p.locator('#empOnbDialog form[data-eo-exit]').count()==1 and not state(p)['employees'][emp].get('archived'))
  p.locator('#empOnbDialog form[data-eo-exit] button[type=submit]').click();p.wait_for_function("id=>!!JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).hrOffboarding?.[id]",arg=emp);p.wait_for_timeout(300)
  for t in state(p)['hrOffboarding'][emp]['tasks']:
   p.locator(f"#eo_offboarding_{t['id']}").check();p.wait_for_timeout(200)
  p.locator('#empOnbDialog [data-eo-finish]').click();p.wait_for_timeout(800);e=state(p)['employees'][emp]
  check('ficha arquivada fica inativa (perde acesso) e guardada',bool(e.get('archived')) and e.get('active') is False and e.get('status')=='Arquivado')
  p.evaluate("V4ClinicHR.showEmployees()");p.wait_for_timeout(500);row=p.locator(f'[data-rh-employee-id="{emp}"]')
  check('arquivada não aparece na lista por omissão',not row.is_visible())
  p.select_option('#hrEmployeeStatus','archived');p.dispatch_event('#hrEmployeeStatus','change');p.wait_for_timeout(300)
  check('filtro «Arquivados» mostra a ficha com a etiqueta',row.is_visible() and 'Arquivado' in row.inner_text())
  p.evaluate("id=>HRMasterV4.open(id)",emp);p.wait_for_timeout(400);p.locator('[data-hr-unarchive]').click();p.wait_for_timeout(400);e=state(p)['employees'][emp]
  check('desarquivar repõe ativo e estado',not e.get('archived') and e.get('active') is not False and e.get('status')!='Arquivado')
  p.evaluate("""()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.employeeDocuments=s.employeeDocuments||{};s.employeeDocuments.test_tec=[...(s.employeeDocuments.test_tec||[]),{id:'arch-doc-1',name:'Certificado antigo',category:'Outros',status:'Validado',uploadedAt:new Date().toISOString(),fileName:'c.pdf',dataUrl:'data:application/pdf;base64,JVBERi0xLjQK',employeeDocumentV4:true}];localStorage.setItem(k,JSON.stringify(s))}""")
  p.evaluate("EmployeeDocumentsV4.open('test_tec')");p.wait_for_timeout(400)
  p.locator('#modal article',has_text='Certificado antigo').locator('button',has_text='Arquivar').click();p.wait_for_timeout(400)
  check('documento arquivado sai da lista e vai para «Documentos arquivados»',p.locator('#modal article',has_text='Certificado antigo').count()==0 and 'arquivados (1)' in p.locator('[data-doc-archived] summary').inner_text())
  p.locator('[data-doc-archived] summary').click();p.locator('[data-doc-archived] button',has_text='Desarquivar').click();p.wait_for_timeout(300)
  check('documento desarquivado volta',p.locator('#modal article',has_text='Certificado antigo').count()==1)
  p.evaluate("document.getElementById('modal').close()");p.evaluate("V4ClinicHR.showCandidates()");p.wait_for_timeout(600)
  cards=p.locator('.candidate-board [data-candidate-id]')
  if cards.count():
   cid=cards.first.get_attribute('data-candidate-id');p.evaluate("id=>CommunicationsV4.candidate(id)",cid);p.wait_for_timeout(400);p.locator('#candidateArchive').click();p.wait_for_timeout(500)
   check('candidatura arquivada sai do quadro',p.locator(f'.candidate-board [data-candidate-id="{cid}"]').count()==0)
   p.check('#candidateShowArchived');p.wait_for_timeout(400);check('«Ver arquivados» mostra a candidatura',p.locator(f'[data-candidate-archived] [data-candidate-id="{cid}"]').count()==1)
  p.evaluate("CEOReservedAreaV4.select('test_admin')");p.wait_for_timeout(500);p.evaluate("id=>HRMasterV4.open(id)",'test_tec');p.wait_for_timeout(400)
  check('Administração não vê arquivar (só o CEO)',p.locator('[data-hr-archive]').count()==0)
  check('sem erros na página',not errs)
 finally:b.close()
print(json.dumps({'passed':len(results),'scope':'Arquivar só CEO: fichas, candidaturas, documentos'}))
