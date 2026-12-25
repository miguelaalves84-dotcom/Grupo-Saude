"""Site › backoffice: só CEO/Administração; textos, notícias, equipa só com autorização, vagas; pré-visualização do que o site recebe."""
import json,os
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';cases=[];scope={}
def check(n,v):
 cases.append({**scope,'case':n,'passed':bool(v)});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
  scope={'device':device};ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile');p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:(errors.append('dialog:'+d.message) if d.type=='alert' else None,d.accept()))
  p.goto(URL);p.wait_for_function('window.SiteAdminV4&&window.GSSiteAdmin')
  p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.clinics=[{id:'a',name:'SYN Clínica A',active:true,phones:['289 000 000']}];s.clinicSpecialties={a:['sp-x']};s.masterSpecialties=[{id:'sp-x',name:'Fisioterapia',active:true}];s.professionals={p1:{id:'p1',name:'SYN Fisio',active:true,clinicIds:['a']}};s.agreements={a:[{id:'g',name:'SYN Seguro',active:true}]};s.jobOpenings=[{id:'j1',title:'SYN Vaga',status:'Aberta'}];delete s.siteContent;s.currentUser='u1';s.ceoRealUser='u1';s.ceoViewingAs=null;localStorage.setItem(k,JSON.stringify(s))}""",K);p.reload();p.wait_for_function('window.SiteAdminV4')
  p.evaluate('SiteAdminV4.open()');check('abre com resumo do que vai para o site','Clínicas' in p.locator('#modalBody .tc-kpis').inner_text())
  check('resumo inclui a clínica com especialidades, 1 acordo, 1 vaga, 0 equipa',p.evaluate("(()=>{const c=GSSiteAdmin.publicContent(JSON.parse(localStorage.getItem('%s')));return c.clinics.some(x=>x.id==='a'&&x.specialties.includes('Fisioterapia'))&&c.agreements.length===1&&c.jobs.length===1&&c.staff.length===0})()"%K))
  p.locator('[data-sa-tab=settings]').click();p.locator('[data-sa=settings] [name=about]').fill('SYN Sobre nós');p.locator('[data-sa=settings] button[type=submit]').click()
  check('textos guardados',p.evaluate("JSON.parse(localStorage.getItem('%s')).siteContent.settings.about==='SYN Sobre nós'"%K))
  p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.siteReviews=[{id:'rv1',clinic:'a',name:'SYN',stars:5,text:'SYN comentário a apagar',publish:true,status:'approved',at:new Date().toISOString()}];localStorage.setItem(k,JSON.stringify(s))}",K)
  p.locator('[data-sa-tab=reviews]').click();p.locator('[data-sa-rv-del=rv1]').click();check('comentário apagado de vez',p.evaluate("JSON.parse(localStorage.getItem('%s')).siteReviews.length===0"%K) and p.locator('[data-rv]').count()==0);errors.clear()
  p.locator('[data-sa-tab=staff]').click();p.locator('details:has([data-sa=staff][data-id=p1]) summary').click();p.locator('[data-sa=staff][data-id=p1] [name=public]').check();p.locator('[data-sa=staff][data-id=p1] button[type=submit]').click()
  check('sem autorização não aparece no site (aviso)',any('autorização' in e for e in errors) and p.evaluate("!(JSON.parse(localStorage.getItem('%s')).siteContent?.staff?.p1?.public)"%K));errors.clear()
  p.locator('details:has([data-sa=staff][data-id=p1]) summary').click() if not p.locator('[data-sa=staff][data-id=p1]').is_visible() else None
  p.locator('[data-sa=staff][data-id=p1] [name=consent]').check();p.locator('[data-sa=staff][data-id=p1] [name=public]').check();p.locator('[data-sa=staff][data-id=p1] button[type=submit]').click()
  check('com autorização registada aparece',p.evaluate("GSSiteAdmin.publicContent(JSON.parse(localStorage.getItem('%s'))).staff.some(x=>x.id==='p1')"%K))
  p.locator('[data-sa-tab=news]').click();p.locator('[data-sa=article] [name=title]').fill('SYN Notícia');p.locator('[data-sa=article] [name=published]').check();p.locator('[data-sa=article] button[type=submit]').click()
  check('notícia publicada',p.evaluate("GSSiteAdmin.publicContent(JSON.parse(localStorage.getItem('%s'))).articles.length===1"%K))
  p.locator('[data-sa-tab=jobs]').click();p.locator('[data-sa-job=j1]').click()
  check('vaga escondida do site',p.evaluate("GSSiteAdmin.publicContent(JSON.parse(localStorage.getItem('%s'))).jobs.length===0"%K))
  p.locator('[data-sa-tab=agreements]').click()
  check('pede logotipo às entidades sem logótipo','SYN Seguro' in p.locator('[data-sa-missing]').inner_text())
  png=__import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==')
  f=p.locator('form[data-sa=agreement][data-id="SYN Seguro"]');f.locator('[data-sa-logo-file]').set_input_files({'name':'logo.png','mimeType':'image/png','buffer':png});p.wait_for_function('document.querySelector(\'form[data-sa=agreement][data-id="SYN Seguro"] [name=logo]\').value.startsWith("data:image/")')
  f.locator('[name=logoAuthorized]').check();f.locator('button[type=submit]').click()
  check('logótipo autorizado vai para o site',p.evaluate("GSSiteAdmin.publicContent(JSON.parse(localStorage.getItem('%s'))).agreements[0].logo.startsWith('data:image/')"%K) and p.locator('[data-sa-missing]').count()==0)
  mo=p.evaluate("new Date().toISOString().slice(0,7)");data={'months':[{'month':mo,'d':{mo+'-03':{'v':5,'pv':9},mo+'-04':{'v':7,'pv':12}},'p':{'/portimao':8,'/acordos':4},'r':{'google':9,'whatsapp':3},'dev':{'mobile':10,'desktop':2},'bt':{'pessoa':4,'robo':1}}]}
  p.route('**/api/v4-extensions?resource=site-admin-stats*',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(data)))
  p.locator('[data-sa-tab=stats]').click();p.wait_for_selector('.sa-bars')
  t=p.locator('.sa-body').inner_text()
  check('estatísticas: visitas do mês, páginas mais vistas, origens e aparelho','12' in p.locator('.tc-kpi').first.inner_text() and '/portimao' in t and 'Google' in t and 'WhatsApp' in t and '83%' in t and p.locator('.sa-bar').count()==2)
  check('estatísticas: verificação anti-robôs dos formulários (pessoas e robôs)','verificação anti-robôs' in t and 'Pessoas\n4' in t.replace('\t','\n') and 'Robôs\n1' in t.replace('\t','\n'))
  p.unroute('**/api/v4-extensions?resource=site-admin-stats*');p.route('**/api/v4-extensions?resource=site-admin-stats*',lambda r:r.fulfill(status=403,body='{}'))
  p.locator('[data-sa-stats-reload]').click();p.wait_for_function("document.querySelector('.sa-body').innerText.includes('programa publicado')")
  check('estatísticas: sem acesso ao servidor mostra aviso simples',True)
  for t in ['clinics','agreements','shop','link','summary']:p.locator('[data-sa-tab=%s]'%t).click()
  check('cabe no ecrã',p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
  p.evaluate("document.getElementById('modal').close();CEOReservedAreaV4.select('test_call')");p.evaluate('SiteAdminV4.open()')
  check('call center não entra',any('reservado' in e for e in errors));errors[:]=[e for e in errors if not e.startswith('dialog:')]
  check('sem erros',not errors);ctx.close()
 b.close()
print(json.dumps({'passed':len(cases),'total':len(cases)}))
