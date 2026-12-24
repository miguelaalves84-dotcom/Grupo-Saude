"""Exercise the new information architecture through real controls, with synthetic records only."""
import os,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
def choose_clinic(page,source,value):
    """A clínica escolhe-se no cabeçalho quando o cabeçalho a mostra (o filtro igual na página fica escondido)."""
    # O ecrã pode trocar o filtro da página pelo do cabeçalho logo a seguir a desenhar: tentar o visível nesse momento.
    if page.locator(source).is_visible():
        try:return page.locator(source).select_option(value,timeout=3000)
        except Exception:pass
    if not page.locator('#workspaceClinic').is_visible():page.locator('#topbarMore').click()
    page.locator('#workspaceClinic').select_option(value)
    if page.evaluate("document.body.classList.contains('topbar-more-open')"):page.locator('#topbarMore').click()
def header_panel(page):
    """On phones theme, clinic, search and profile sit in the header panel opened by #topbarMore."""
    more=page.locator('#topbarMore')
    if more.count() and more.is_visible() and more.get_attribute('aria-expanded')!='true':more.click()
def section_tab(page,name):
    """On phones the employee sections sit in the collapsed «Secção · …» menu; open it like a user first."""
    closed=page.locator('#employeeWorkspace .employee-section-menu:not([open]) > summary')
    if closed.count() and closed.first.is_visible():closed.first.click()
    return page.get_by_role('button',name=name,exact=True)
ROOT=Path(__file__).resolve().parent.parent
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2'
OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/gs-ux'));OUT.mkdir(parents=True,exist_ok=True)
rows=[];scope={}
def business_snapshot(page):
 data=json.loads(page.evaluate('(k)=>localStorage.getItem(k)',K));data.pop('accessLogs',None);return data
def check(case,passed):
 row={**scope,'case':case,'passed':bool(passed)};rows.append(row);print(json.dumps(row),flush=True);assert passed,row
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  baseline=ROOT/'tests/fixtures/ux-before-d2e962c8';manifest=json.loads((baseline/'manifest.json').read_text())
  for name,item in manifest['files'].items():assert hashlib.sha256((baseline/name).read_bytes()).hexdigest()==item['sha256']
  for theme in ['light','dark']:
   before=b.new_context(viewport={'width':1280,'height':800},has_touch=True,is_mobile=True,locale='pt-PT',service_workers='block')
   def oldroute(r):
    if not r.request.url.startswith(ORIGIN+'/'):return r.abort()
    name=r.request.url.split('?')[0].rsplit('/',1)[-1]
    if name in manifest['files']:return r.fulfill(status=200,content_type='text/css' if name.endswith('.css') else 'application/javascript',body=(baseline/name).read_text())
    return r.continue_()
   before.route('**/*',oldroute);old=before.new_page();old.goto(URL);old.wait_for_function('window.HRMasterV4&&window.GSDemoClinicAssociations');old.wait_for_timeout(300);old.evaluate((ROOT/'tests/fixtures/synthetic-executive-state.js').read_text(),[K,'u1',theme]);old.reload();old.wait_for_timeout(500);old.evaluate('App.showView("hr");V4ClinicHR.showEmployees()');old.screenshot(path=str(OUT/f'ux-hr-list-before-d2e962c8-{theme}.png'));old.evaluate('(k)=>{const s=JSON.parse(localStorage.getItem(k));HRMasterV4.open(s.users[0].id,"dados")}',K);old.wait_for_selector('#modal[open]');old.screenshot(path=str(OUT/f'ux-employee-before-d2e962c8-{theme}.png'));before.close()
  for actor in ['test_call','test_med','test_tec','test_adm','test_admin','u1']:
   for device,w,h in [('tablet',1280,800),('desktop',1440,1000),('mobile',390,844)]:
    for theme in ['light','dark']:
     scope=dict(actor=actor,device=device,theme=theme);c=b.new_context(viewport={'width':w,'height':h},has_touch=device!='desktop',is_mobile=device!='desktop',locale='pt-PT',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort());p=c.new_page();p.set_default_timeout(9000);errors=[];p.on('pageerror',lambda e:(errors.append(str(e)),print('UX page error: '+str(e),flush=True)));p.on('dialog',lambda d:(print('UX dialog: '+d.message,flush=True),d.dismiss()));p.goto(URL);p.wait_for_function('window.WorkspaceShellV4&&window.HRMasterV4&&window.GSDemoClinicAssociations');p.wait_for_timeout(350);p.evaluate((ROOT/'tests/fixtures/synthetic-executive-state.js').read_text(),[K,actor,theme]);p.reload();p.wait_for_timeout(500)
     p.wait_for_function('(k)=>{const s=JSON.parse(localStorage.getItem(k));return window.GSTestAgentV4?.ready===true&&Array.isArray(s.chatMessages)&&!!s.notificationPrefs}',arg=K)
     manager=actor in ['u1','test_admin'];check('Dashboard respects effective role',p.evaluate('RoleAccessAdminV4.guard("dashboard")')==manager)
     if manager:
      # O início passou a ser «Hoje» (aprovado); o Dashboard abre-se explicitamente.
      p.evaluate('App.showView("dashboard")');p.locator('#dashPeriodToggle').click();p.locator('#dashStart').fill('2026-10-19');p.locator('#dashEnd').fill('2026-10-25');p.locator('#dashApply').click()
      check('dashboard action hint does not overlap the metric note',p.locator('.executive-kpi').evaluate_all('(cards)=>cards.every(c=>{const a=c.querySelector(".smart-card-action").getBoundingClientRect(),n=c.querySelector("span:not(.smart-card-action)").getBoundingClientRect();return a.right<=n.left+1||a.top>=n.bottom-1||a.bottom<=n.top+1})'));before=business_snapshot(p);start=p.locator('#dashStart').input_value();end=p.locator('#dashEnd').input_value()
      for key in ['consultations','treatments','newRequests','pending']:
       card=p.locator('[data-dash-kpi="'+key+'"]');card.tap() if device!='desktop' else card.click();check('dashboard '+key+' opens detail in applied period',p.locator('#modal').evaluate('(e)=>e.open') and start in p.locator('#modalBody').inner_text() and end in p.locator('#modalBody').inner_text())
       if key=='newRequests':
        p.get_by_role('button',name='Consultar pedido',exact=True).first.click();check('dashboard opens the existing request rather than its creation form',p.locator('#editPatientRef').input_value()=='SYN-0' and p.locator('#modalTitle').inner_text()=='SYN contacto 0' and p.locator('#miName').count()==0);p.locator('#modal .modal-head button').click()
       else:p.get_by_role('button',name='← Voltar ao Dashboard',exact=True).click()
      after=business_snapshot(p);print('Dashboard state changed keys:',[k for k in set(before)|set(after) if before.get(k)!=after.get(k)],flush=True);check('dashboard drilldown never changes business records or opens task settings',after==before and p.locator('#dashboard').get_attribute('class').find('active')>=0)
     if p.evaluate('RoleAccessAdminV4.guard("hr")'):
      p.evaluate('App.showView("hr");V4ClinicHR.showEmployees()');p.wait_for_selector('#hrEmployeeSearch');p.wait_for_function('document.querySelectorAll("#hr .gs-search-input").length===1');check('single employee search',p.locator('#hr .gs-search-input').count()==1)
      
      if actor=='u1' and device=='tablet':p.screenshot(path=str(OUT/f'ux-hr-list-{theme}.png'))
      p.evaluate("PayrollExportV4.refresh();HRManagementV4.select('attendance');HRManagementV4.reconcile()");p.wait_for_function('document.getElementById("payrollEntry")?.closest(".ux-action-group")?.dataset.uxSubject==="Financeiro e salários"');check('payroll remains inside the HR financial topic',p.locator('[data-ux-subject="Financeiro e salários"] #payrollEntry').count()==1);p.locator('[data-ux-subject="Financeiro e salários"] summary').click();p.locator('#payrollEntry').click();check('grouped payroll action opens the existing editor','Processamento salarial' in p.locator('#modalTitle').inner_text());p.locator('#modal .modal-head button').click()
      p.evaluate("HRManagementV4.select('list')");total=p.locator('[data-search-item=employee]').count();check('employee list immediately available',total>0 and p.locator('#hrEmployeeSearch').is_visible())
      p.locator('#hrEmployeeSearch').fill('zz-inexistente');check('useful no-result state',p.locator('#hrEmployeeEmpty').is_visible() and p.locator('[data-search-item=employee]:visible').count()==0)
      p.locator('#hrEmployeeSearch').fill('SYN');check('typing and clearing search restores rows',p.locator('[data-search-item=employee]:visible').count()==total)
      p.locator('#hrEmployeeSearch').fill('');p.locator('#hrEmployeeStatus').select_option('active');check('active filter matches records',p.locator('[data-search-item=employee]:visible').evaluate_all('(rs)=>rs.every(r=>r.dataset.employeeStatus==="active")'))
      clinic=p.locator('#hrEmployeeClinic option').nth(1).get_attribute('value');header_panel(p);p.locator('#workspaceClinic').select_option(clinic);check('header clinic filter composes with employee status',p.locator('[data-search-item=employee]:visible').evaluate_all('(rs)=>rs.every(r=>JSON.parse(r.dataset.employeeClinics).includes(document.getElementById("hrEmployeeClinic").value))'))
      choose_clinic(p,'#hrEmployeeClinic','');p.locator('#hrEmployeeStatus').select_option('');person=p.locator('[data-search-item=employee]:visible').first;name=person.locator('strong').inner_text();person.tap() if device!='desktop' else person.click();p.wait_for_selector('#employeeWorkspace');check('real employee action opens full workspace',p.locator('#employeeWorkspace h1').inner_text()==name and not p.locator('#modal').evaluate('(e)=>e.open'))
      
      if actor=='u1' and device=='tablet':p.screenshot(path=str(OUT/f'ux-employee-summary-{theme}.png'))
      check('employee workspace has no horizontal overflow',p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'));check('workspace starts without hiding its first content',p.evaluate('()=>{const page=document.getElementById("employeeWorkspace"),chrome=page.querySelector(".employee-chrome").getBoundingClientRect(),body=page.querySelector(".employee-body").getBoundingClientRect();return body.top>=chrome.bottom-1}'));check('employee header cannot reassign clinics via list filter',p.locator('#workspaceClinic').is_disabled());check('no duplicate employee tabs',p.locator('.employee-tabs button').count()==len(set(p.locator('.employee-tabs button').all_text_contents())))
      section_tab(p,'Dados pessoais e contrato').click();p.wait_for_selector('#employeeWorkspace #hrName');check('canonical form retained on page',p.locator('#hrName').input_value()==name and p.locator('#employeeWorkspace').evaluate('(e)=>e.getBoundingClientRect().width>innerWidth*.65' if device=='mobile' else '(e)=>e.getBoundingClientRect().width>(innerWidth-264)*.8'))
      
      if actor=='u1' and device=='tablet':p.screenshot(path=str(OUT/f'ux-employee-contract-{theme}.png'))
      check('visible employee label names the canonical input',p.get_by_label('Nome *',exact=True).input_value()==name);old=p.locator('#hrName').input_value();p.locator('#hrName').fill(old+' Edição');section_tab(p,'Resumo').click();check('cancelled navigation preserves unsaved values',p.locator('#hrName').input_value()==old+' Edição')
      # Accept discarding only after the negative case has demonstrated recovery.
      p.evaluate('window.confirm=()=>true');section_tab(p,'Resumo').click();check('summary remains source-based',p.locator('#employeeWorkspace').inner_text().find('Ficha central do colaborador')>=0)
      before=p.evaluate('(k)=>localStorage.getItem(k)',K);person_id=p.locator('#employeeWorkspace').get_attribute('data-employee-id');p.locator('[data-hr-summary=contrato]').tap() if device!='desktop' else p.locator('[data-hr-summary=contrato]').click();p.wait_for_function('document.activeElement?.id==="hrContract"');check('whole contract card focuses original contract section for same employee',p.locator('#employeeWorkspace').get_attribute('data-employee-id')==person_id and p.locator('#hrContract').evaluate('(e)=>e.closest("details").open'));check('consulting a summary card creates no business record',p.evaluate('(k)=>localStorage.getItem(k)',K)==before);p.locator('.smart-summary-return').click();check('return to summary preserves employee',p.locator('[data-hr-summary=contrato]').is_visible() and p.locator('#employeeWorkspace').get_attribute('data-employee-id')==person_id)
      p.locator('[data-hr-summary=documentos]').click();check('whole document card reuses existing protected editor',p.locator('#modal').evaluate('(e)=>e.open'));p.locator('#modal .modal-head button').click()
      section_tab(p,'Documentos').click();check('existing protected document editor reused',p.locator('#modal').evaluate('(e)=>e.open'))
      p.locator('#modal .modal-head button').click();p.get_by_role('button',name='← Voltar à lista',exact=True).click();check('back restores original list',p.locator('#hrEmployeeSearch').is_visible() and p.locator('#employeeWorkspace').count()==0)
      target=p.locator('[data-search-item=employee]').filter(has=p.get_by_text('SYN test_adm',exact=True));target.tap() if device!='desktop' else target.click();section_tab(p,'Dados pessoais e contrato').click()
      for key,value in {'hrPhone':'+351210000001','hrGross':'1000','hrMeal':'6','hrPayrollFrom':'2026-01-01','hrPayrollEmployerName':'SYN Entidade','hrPayrollEmployerNif':'987654321','hrPayrollLegalReference':'SYN contrato confirmado'}.items():
       p.locator('#'+key).evaluate('(e)=>{for(let d=e.closest("details");d;d=d.parentElement.closest("details"))d.open=true}');p.locator('#'+key).fill(value)
      p.locator('#hrPayrollRegime').evaluate('(e)=>e.closest("details").open=true');p.locator('#hrContract').select_option('Contrato sem termo');p.locator('#employeeWorkspace [data-gs-action="HRMasterV4.save"]').click();p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)).employees.test_adm.hr.phone==="+351210000001"',arg=K)
      check('full-page save persists canonical fields and editor audit',p.evaluate('([k,a])=>{const s=JSON.parse(localStorage.getItem(k));return s.audit.some(x=>x.action==="Ficha do colaborador guardada"&&x.employeeId==="test_adm"&&x.by===a)}',[K,actor]))
      p.reload();p.wait_for_function('window.V4ClinicHR&&window.HRMasterV4');p.evaluate('App.showView("hr");V4ClinicHR.showEmployees()');p.locator('[data-search-item=employee]').filter(has=p.get_by_text('SYN test_adm',exact=True)).click();section_tab(p,'Dados pessoais e contrato').click();check('saved values survive reload in the actual workspace',p.locator('#hrPhone').input_value()=='+351210000001');p.get_by_role('button',name='← Voltar à lista',exact=True).click()
     else:check('management HR remains prohibited',not p.evaluate('App.showView("hr")') and p.locator('#employeeWorkspace').count()==0)
     for view in ['operation','agenda','stock','marketing','chat','complaints','finance','tables']:
      if not p.evaluate('(v)=>RoleAccessAdminV4.guard(v)',view):continue
      p.evaluate('(v)=>App.showView(v)',view);p.wait_for_timeout(180)
      if view=='operation':
       check('operation stepper uses original authorised phases',p.locator('.operation-steps button').count()>0)
       if p.evaluate('RoleAccessAdminV4.can("openClinic")'):
        p.evaluate('App.setPhase("open")');p.wait_for_timeout(100);check('touch team selection exists',p.locator('[data-team-picker]').count()>0)
        before=p.evaluate('(k)=>localStorage.getItem(k)',K);box=p.locator('[data-team-picker]').first;checked=box.is_checked();box.tap() if device!='desktop' else box.click();check('team control reflects touch selection',box.is_checked()!=checked);check('touch preview creates no permanent opening',p.evaluate('(k)=>JSON.stringify(JSON.parse(localStorage.getItem(k)).days)',K)==json.dumps(json.loads(before)['days'],separators=(',',':'),ensure_ascii=False))
      if view=='agenda':
       # Desde 2026-12 a lista aparece primeiro: clínica e colega ficam atrás do botão «Filtros» (um toque).
       tog=p.locator('#agendaFilters .gs-filter-toggle');check('agenda shows the list first with a single «Filtros» button',tog.is_visible() and not p.locator('#agendaFilters [type=submit]').filter(has_text='Aplicar').count())
       if tog.get_attribute('aria-expanded')=='false':tog.tap() if device!='desktop' else tog.click()
       check('clinic and colleague filters one tap away',(p.locator('#agendaFilters select[name=clinicId]').is_visible() or p.locator('#workspaceClinic').is_visible()) and p.locator('#agendaFilters select[name=ownerId]').is_visible())
       cid=p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k)),a=AttendanceBookV4.actor(s),p=GSAgenda.list(s,a,{start:'2026-01-01',end:'2026-01-02'}).people.find(p=>p.id==='test_adm'),cid=p.clinics[0];s.masterSpecialties||=[];s.masterSpecialties.push({id:'SYN-UX-SP',name:'SYN Especialidade UX',active:true});s.clinicSpecialties||={};s.clinicSpecialties[cid]||=[];s.clinicSpecialties[cid].push('SYN-UX-SP');localStorage.setItem(k,JSON.stringify(s));return cid}''',K)
       p.evaluate('AgendaUIV4.render()');p.locator('[data-agenda-action=new]').click();p.locator('#agendaForm [name=ownerId]').select_option('test_adm');p.locator('#agendaForm [name=clinicId]').select_option(cid);check('specialty options come from selected clinic',p.locator('#agendaForm [name=specialty] option').evaluate_all('(os)=>os.filter(o=>o.value).map(o=>o.value)')==p.evaluate('([k,cid])=>GSAgenda.specialties(JSON.parse(localStorage.getItem(k)),AttendanceBookV4.actor(JSON.parse(localStorage.getItem(k))),cid)',[K,cid]));p.locator('#agendaForm [name=specialty]').select_option('SYN Especialidade UX');p.locator('#agendaForm [name=title]').fill('SYN Agenda classificada');p.locator('#agendaForm [type=submit]').click();p.wait_for_timeout(150);(p.locator('#agendaForm [name=allowPast]').check(),p.locator('#agendaForm [type=submit]').click()) if p.locator('[data-agenda-past]').is_visible() else None;p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)).agendaEvents.some(x=>x.title==="SYN Agenda classificada"&&x.specialty==="SYN Especialidade UX")',arg=K)
       p.locator('[data-agenda-action=new]').click();p.locator('#agendaForm [name=ownerId]').select_option('test_adm');p.locator('#agendaForm [name=clinicId]').select_option(cid);p.locator('#agendaForm [name=title]').fill('SYN Agenda sem classificação');p.locator('#agendaForm [name=time]').fill('10:00');p.locator('#agendaForm [type=submit]').click();p.wait_for_timeout(150);(p.locator('#agendaForm [name=allowPast]').check() if p.locator('[data-agenda-past]').is_visible() else None,p.locator('#agendaForm [name=allowConflict]').check() if p.locator('[data-agenda-conflict]').is_visible() else None,p.locator('#agendaForm [type=submit]').click()) if p.locator('[data-agenda-past]').is_visible() or p.locator('[data-agenda-conflict]').is_visible() else None;p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)).agendaEvents.some(x=>x.title==="SYN Agenda sem classificação"&&!x.specialty)',arg=K)
       choose_clinic(p,'#agendaFilters [name=clinicId]',cid);(p.locator('#agendaFilters .gs-filter-toggle').click() if p.locator('#agendaFilters .gs-filter-toggle[aria-expanded=false]').count() else None);p.locator('#agendaFilters [name=specialty]').select_option('SYN Especialidade UX');p.locator('#agendaFilters [type=submit]').click();check('specialty filter excludes the second differently classified event',p.locator('#agendaFilters [name=specialty]').input_value()=='SYN Especialidade UX' and p.locator('[data-agenda-action=detail]').count()==1 and p.locator('[data-agenda-action=detail]').filter(has_text='SYN Agenda classificada').count()==1);p.locator('#agendaFilters [name=specialty]').select_option('');p.locator('#agendaFilters [type=submit]').click();check('clearing specialty restores both authorised events',p.locator('[data-agenda-action=detail]').count()==2);(p.locator('#agendaFilters .gs-filter-toggle').click() if p.locator('#agendaFilters .gs-filter-toggle[aria-expanded=false]').count() else None);p.locator('#agendaFilters [name=specialty]').select_option('SYN Especialidade UX');p.locator('#agendaFilters [type=submit]').click()

      if view=='stock' and actor=='test_adm':
       p.wait_for_selector('#stockContent [data-simple-section]');check('administrativa sees only the three Stock buttons',p.locator('#stockContent [data-simple-section]').count()==3 and p.locator('.module-tabs [data-stock-action=tab]').count()==0)
      elif view=='stock':
       p.wait_for_selector('.stock-metrics [data-smart-metric]');cid=p.locator('#stockClinic').input_value();p.locator('.stock-metrics [data-smart-metric]').last.tap() if device!='desktop' else p.locator('.stock-metrics [data-smart-metric]').last.click();check('stock metric opens existing movements without changing clinic',p.locator('[data-stock-id=movements]').get_attribute('aria-selected')=='true' and p.locator('#stockClinic').input_value()==cid);p.locator('#smartContextReturn').click();check('stock contextual back restores inventory',p.locator('[data-stock-id=inventory]').get_attribute('aria-selected')=='true')
      if view=='marketing':
       p.wait_for_selector('.marketing-kpis [data-smart-metric]');filters=p.locator('#mkFilters').evaluate('(e)=>[...e.querySelectorAll("input,select")].map(x=>[x.id,x.value])');p.locator('.marketing-kpis [data-smart-metric]').first.click();check('marketing metric opens source with same filters',p.locator('[data-mk-tab=campaigns]').get_attribute('class')=='on' and p.locator('#mkFilters').evaluate('(e)=>[...e.querySelectorAll("input,select")].map(x=>[x.id,x.value])')==filters);p.locator('#smartContextReturn').click();check('marketing contextual back restores dashboard',p.locator('[data-mk-tab=dashboard]').get_attribute('class')=='on')
      if view=='stock' and actor!='test_adm':
       p.wait_for_selector('.module-tabs .ux-navigation-group');check('stock navigation grouped without duplicated controllers',p.locator('.module-tabs .ux-navigation-group').count()>0 and p.locator('.module-tabs [data-stock-action=tab]').count()==len(set(p.locator('.module-tabs [data-stock-action=tab]').evaluate_all('(bs)=>bs.map(b=>b.dataset.stockId)'))))
      if view=='marketing':
       p.wait_for_selector('.marketing-tabs .ux-navigation-group');check('marketing topics grouped',p.locator('.marketing-tabs .ux-navigation-group').count()==4)
      if view=='tables':
       p.evaluate('()=>{window.__smartCatalogueCalls=0;window.__smartOriginalCatalogue=DocumentCatalogV4.open;DocumentCatalogV4.open=(...args)=>{window.__smartCatalogueCalls++;return window.__smartOriginalCatalogue(...args)}}');config=p.locator('#tablesContent .card').filter(has=p.get_by_role('button',name='Gerir documentos e checklists',exact=True)).last;p.wait_for_function('()=>[...document.querySelectorAll("#tablesContent .card")].some(c=>c.dataset.smartCard&&c.textContent.includes("Gerir documentos e checklists"))');config.tap(position={'x':12,'y':12}) if device!='desktop' else config.click(position={'x':12,'y':12});check('whole configuration card opens canonical document catalogue',p.locator('#modalTitle').inner_text()=='Catálogo Mestre de Documentos' and p.locator('#documentCatalogList').is_visible() and p.evaluate('window.__smartCatalogueCalls')==1);p.locator('#modal .modal-head button').click();p.evaluate('()=>{DocumentCatalogV4.open=window.__smartOriginalCatalogue}')
      check(view+' no horizontal overflow',p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
      if actor=='u1' and device=='tablet':p.screenshot(path=str(OUT/f'ux-{view}-{theme}.png'))
     if manager and device=='tablet':
      p.evaluate('App.showView("dashboard")');p.locator('#dashPeriodToggle').click();p.locator('#dashStart').fill('2026-10-19');p.locator('#dashEnd').fill('2026-10-25');cid=p.evaluate('(k)=>AccessScopeV4.dashboard(JSON.parse(localStorage.getItem(k)),{start:"2026-10-19",end:"2026-10-25"}).compare.find(c=>c.pending>0&&c.opened>0&&c.closed>0)?.clinicId',K);check('scenario uses the clinic containing synthetic operational records',bool(cid));p.locator('#dashClinic').select_option(cid);p.locator('#dashApply').click()
      for key,label,phase in [('pending','Consultar tarefas','Durante o dia'),('opened','Consultar abertura','Abertura'),('closed','Consultar fecho','Fecho')]:
       p.locator('.dashboard-detail>summary').click();p.locator('[data-dash-detail="'+key+'"]').click();p.get_by_role('button',name=label,exact=True).first.click();check('dashboard '+key+' opens the corresponding original phase and clinic',p.locator('#opClinic').input_value()==cid and p.locator('.operation-steps [aria-current=step]').get_attribute('aria-label')==phase);p.locator('#smartContextReturn').click();check('dashboard return preserves applied period and clinic',p.locator('#dashStart').input_value()=='2026-10-19' and p.locator('#dashEnd').input_value()=='2026-10-25' and p.locator('#dashClinic').input_value()==cid)
     if manager and device=='tablet':
      p.evaluate('HRMasterV4.open("test_adm","resumo")');p.locator('#modal [data-hr-summary=contrato]').tap();p.wait_for_function('document.activeElement?.id==="hrContract"');check('legacy employee summary card reuses its existing protected modal form',p.locator('#modal #hrContract').is_visible() and p.locator('#employeeWorkspace').count()==0);p.get_by_role('button',name='Ficha central',exact=True).click();check('legacy summary keeps its original return action',p.locator('#modal [data-hr-summary=contrato]').is_visible());p.locator('#modal .modal-head button').click()
     if manager and device=='tablet':
      p.evaluate('k=>{const s=JSON.parse(localStorage.getItem(k));window.__smartPreviousPermissions=s.userActionPermissions?structuredClone(s.userActionPermissions):null;s.userActionPermissions||={};s.userActionPermissions[s.currentUser]={...(s.userActionPermissions[s.currentUser]||{}),bookings:false};localStorage.setItem(k,JSON.stringify(s));App.openRequest("SYN-wait-0")}',K);check('request reader cannot edit fields or see save action',p.locator('#editPatientRef').is_disabled() and p.locator('[data-gs-action="App.updateRequest"]').count()==0);before_denied=business_snapshot(p);p.evaluate('App.updateRequest("SYN-wait-0")');check('direct request write is denied without edit permission',business_snapshot(p)==before_denied);p.locator('#modal .modal-head button').click();p.evaluate('k=>{const s=JSON.parse(localStorage.getItem(k));if(window.__smartPreviousPermissions)s.userActionPermissions=window.__smartPreviousPermissions;else delete s.userActionPermissions;localStorage.setItem(k,JSON.stringify(s));App.renderAll()}',K)
     check('no JavaScript exceptions',not errors);c.close()
 except Exception:
  try:p.screenshot(path=str(OUT/'ux-failure.png'))
  except Exception:pass
  raise
 finally:
  b.close();(OUT/'ux-workspaces-results.json').write_text(json.dumps({'checks':len(rows),'failures':sum(not r['passed'] for r in rows),'results':rows,'scope':'Synthetic Chromium touch emulation, not a physical Android certification'},ensure_ascii=False,indent=2))
