"""Ocupação da clínica: ficha da clínica (gabinetes/zonas), semana tipo, dia concreto só gabinetes, pedido da Administrativa pendente, aprovação do CEO, aviso no sino, «O meu horário». Computador e telemóvel. Dados sintéticos."""
import os,json,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/clinic-occupancy'));OUT.mkdir(parents=True,exist_ok=True);cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
def st(p):return json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
H='#occupancyContent '
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];msgs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
   p.clock.install(time=datetime.datetime(2026,12,14,10,0,tzinfo=datetime.timezone.utc))
   p.goto(URL);p.wait_for_function('window.ClinicOccupancyV4&&window.ClinicMasterV4&&window.CEOReservedAreaV4')
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;delete s.clinicOccupancy;s.attentionRead={};const cl=s.clinics.find(c=>c.id==='abranfir');cl.hours={mon:'8h às 20h',tue:'8h às 20h',wed:'8h às 20h',thu:'8h às 20h',fri:'8h às 20h',sat:'9h às 13h',sun:'Encerrado'};delete cl.rooms;localStorage.setItem(k,JSON.stringify(s))}''',K)
   p.reload();p.wait_for_function('window.ClinicOccupancyV4&&window.ClinicMasterV4')
   p.evaluate('App.showView("occupancy")');p.wait_for_selector(H+'.card')
   check('sem espaços na ficha: explica onde os definir','ficha da clínica' in p.locator('#occupancyContent').inner_text())
   # ficha da clínica
   p.evaluate('ClinicMasterV4.edit("abranfir")');p.wait_for_selector('#cmOffices')
   p.fill('#cmOffices','2');p.fill('#cmZones','5');p.fill('#cmOfficeNames','Sala do ecógrafo')
   p.locator('#modal [data-cm-action="save"], #modal button:has-text("Guardar")').first.click();p.wait_for_timeout(400)
   rooms=[x for x in st(p)['clinics'] if x['id']=='abranfir'][0].get('rooms');check('ficha da clínica grava gabinetes e zonas',rooms and rooms['offices']==2 and rooms['zones']==5 and rooms['officeNames'][0]=='Sala do ecógrafo',rooms)
   p.evaluate('document.getElementById("modal")?.open&&document.getElementById("modal").close()')
   p.evaluate('App.showView("occupancy")');p.wait_for_selector(H+'[data-occ-cell]')
   check('grelha: 7 espaços (2 gabinetes + 5 zonas) × 24 meias horas (8h–20h)',p.locator(H+'thead th').count()==8 and p.locator(H+'tbody tr').count()==24)
   check('nome opcional aparece','Sala do ecógrafo' in p.locator(H+'thead').inner_text())
   check('zona: só técnicos na lista',p.locator(H+'[data-occ-cell="zone:1"][data-slot="08:00"] option').all_inner_texts()==['—','Técnico Teste'])
   def fill(space,person,frm,to):
    p.select_option(H+'[data-occ-fill="space"]',value=space);p.select_option(H+'[data-occ-fill="person"]',value=person);p.select_option(H+'[data-occ-fill="from"]',value=frm);p.select_option(H+'[data-occ-fill="to"]',value=to);p.click(H+'[data-occ-act="fill"]')
   fill('office:1','test_med','08:00','13:00');fill('zone:1','test_tec','08:00','13:00')
   n_ch=p.locator(H+'td.occ-changed').count();check('rascunho marcado antes de gravar',n_ch==20,n_ch)
   p.click(H+'[data-occ-act="save"]');wk=st(p)['clinicOccupancy']['abranfir']['week']['1']
   check('CEO grava a semana tipo (segunda)',len(wk['office:1'])==10 and len(wk['zone:1'])==10)
   p.click(H+'[data-occ-act="copyWeek"]');check('copiar para os dias com o mesmo horário (ter–sex)',sorted(st(p)['clinicOccupancy']['abranfir']['week'].keys())==['1','2','3','4','5'])
   p.click(H+'[data-occ-mode="day"]');p.wait_for_selector(H+'[data-occ="date"]')
   check('dia concreto: zonas não se alteram (só consulta)',p.locator(H+'[data-occ-cell^="zone"]').count()==0 and p.locator(H+'[data-occ-cell^="office"]').count()==48)
   p.select_option(H+'[data-occ-cell="office:2"][data-slot="08:00"]',value='test_tec');p.wait_for_selector(H+'.occ-warn')
   check('aviso (não bloqueia): técnico em dois espaços às 08:00','Técnico Teste' in p.locator(H+'.occ-warn').inner_text())
   p.click(H+'[data-occ-act="save"]');check('alteração do dia gravada mesmo com aviso','2026-12-14' in st(p)['clinicOccupancy']['abranfir']['days'])
   # Administrativa pede
   p.evaluate('CEOReservedAreaV4.select("test_adm")');p.evaluate('App.showView("occupancy")');p.wait_for_selector(H+'[data-occ-mode]')
   p.click(H+'[data-occ-mode="week"]');p.wait_for_selector(H+'.occ-note')
   check('administrativa vê que fica pendente','pendentes' in p.locator(H+'.occ-note').inner_text())
   fill('zone:2','test_tec','15:00','17:00');p.fill(H+'[data-occ="note"]','Tarde na zona 2');p.click(H+'[data-occ-act="save"]')
   o=st(p)['clinicOccupancy']['abranfir'];check('pedido pendente e ocupação aprovada sem alteração',o['requests'][0]['status']=='Pendente' and 'zone:2' not in o['week']['1'])
   # CEO: sino + aprovar
   p.evaluate('CEOReservedAreaV4.select("u1")');p.wait_for_timeout(300)
   items=p.evaluate('()=>window.AttentionUIV4?.items?.()||[]')
   check('CEO recebe aviso no sino',any(i.get('kind')=='occupancy-request' for i in items),[i.get('title') for i in items if i.get('kind')=='occupancy-request'])
   p.evaluate('App.showView("occupancy")');p.wait_for_selector(H+'.occ-pending')
   check('pedido por aprovar em linha curta',p.locator(H+'.occ-pending .gs-cl-row').count()==1)
   p.click(H+'.occ-pending [data-gs-cl-open]');p.wait_for_selector(H+'.occ-pending dialog[open]')
   check('pedido por aprovar com resumo no painel','Tarde na zona 2' in p.locator(H+'.occ-pending dialog[open]').inner_text())
   p.screenshot(path=str(OUT/f'occupancy-{device}.png'),full_page=True)
   p.click(H+'[data-occ-decide][data-ok="1"]');o=st(p)['clinicOccupancy']['abranfir']
   check('aprovar aplica o pedido',o['requests'][0]['status']=='Aprovado' and len(o['week']['1']['zone:2'])==4)
   # O meu horário
   p.evaluate('CEOReservedAreaV4.select("test_med")');p.evaluate('MyScheduleV4.open()');p.wait_for_selector('#modal[open] .ms-week')
   txt=p.locator('#modal [data-ms-space]').first.inner_text() if p.locator('#modal [data-ms-space]').count() else ''
   check('médico vê onde está no «O meu horário»','Sala do ecógrafo' in txt and '08:00' in txt,txt)
   check('sem erros na página',not errs,errs);c.close()
 finally:b.close()
(OUT/'clinic-occupancy-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
print(json.dumps({'passed':sum(x['passed'] for x in cases),'total':len(cases)}))
