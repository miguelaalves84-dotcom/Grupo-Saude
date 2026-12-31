"""Auditoria: cada linha abre o seu detalhe, também nos registos sem identificador. Tabelas: adicionar sem nome avisa. Dados inventados."""
import os
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';n=0;errs=[]
def ok(c,m):
 global n
 assert c,m
 n+=1;print('PASS',m,flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch();p=b.new_page(viewport={'width':1366,'height':860},locale='pt-PT');p.on('pageerror',lambda e:errs.append(str(e)));avisos=[];p.on('dialog',lambda d:(avisos.append(d.message),d.accept()));p.goto(URL);p.wait_for_function('window.App&&window.AuditDetailV4&&window.ContractTypesV4')
 p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k)||'{}');s.currentUser='u1';s.ceoViewingAs=null;s.audit=[{id:'com-id',at:'2027-01-04T10:00:00.000Z',by:'u1',module:'RH',action:'Ficha guardada',detail:'SYN com id'},{at:'2027-01-04T09:00:00.000Z',by:'u1',module:'Segurança',action:'Cópia A',detail:'SYN sem id A'},{at:'2027-01-04T09:00:00.000Z',by:'u1',module:'Segurança',action:'Cópia B',detail:'SYN sem id B'}];localStorage.setItem(k,JSON.stringify(s))}""",K)
 p.reload();p.wait_for_function('window.App&&window.AuditDetailV4');p.wait_for_timeout(900);p.evaluate("App.showView('audit')");p.wait_for_timeout(300)
 for t in ['SYN com id','SYN sem id A','SYN sem id B']:
  p.locator('#audit .audit-line',has_text=t).click();p.wait_for_timeout(120)
  ok(p.evaluate("document.getElementById('modal').open") and t in p.locator('#modalBody').inner_text(),'auditoria: a linha abre o seu detalhe ('+t+')');p.evaluate("document.getElementById('modal').close()")
 p.locator('#audit .audit-line',has_text='SYN sem id B').press('Enter');ok('SYN sem id B' in p.locator('#modalBody').inner_text() and p.evaluate("document.getElementById('modal').open"),'e também com o teclado');p.evaluate("document.getElementById('modal').close()")
 for label,fn in [('funções','App.manageJobRoles()'),('tipos de contrato','ContractTypesV4.open()')]:
  avisos.clear();p.evaluate(fn);p.wait_for_timeout(200)
  p.locator('dialog[open]').get_by_role('button',name='Adicionar',exact=True).click();p.wait_for_timeout(150)
  ok(any('Escreva o nome' in x for x in avisos),label+': adicionar sem nome avisa o que falta');p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
 ok(not errs,'sem erros no programa: '+str(errs[:2]));b.close()
print('tables-audit-browser:',n,'testes certos')
