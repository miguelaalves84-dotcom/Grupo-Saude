"""Cliques que não podem perder trabalho nem gravar a dobrar: Ocupação (mudar clínica/data, aprovar pedido, copiar semana), Operação (mudar data com valores por guardar) e Pedidos (duplo clique). Computador e telemóvel."""
import os,json,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/click-guards'));OUT.mkdir(parents=True,exist_ok=True)
cases=[]
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
def st(p):return json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
H='#occupancyContent '
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];msgs=[];answer=[True];p.on('pageerror',lambda e:errs.append(str(e)))
   p.on('dialog',lambda d:(msgs.append(d.message),d.accept() if answer[0] else d.dismiss()))
   p.clock.install(time=datetime.datetime(2026,12,14,10,0,tzinfo=datetime.timezone.utc))
   p.goto(URL);p.wait_for_function('window.ClinicOccupancyV4&&window.CEOReservedAreaV4&&window.App')
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;delete s.clinicOccupancy;const cl=s.clinics.find(c=>c.id==='abranfir');cl.hours={mon:'8h às 20h',tue:'8h às 20h',wed:'8h às 20h',thu:'8h às 20h',fri:'8h às 20h',sat:'9h às 13h',sun:'Encerrado'};cl.rooms={offices:2,zones:1};localStorage.setItem(k,JSON.stringify(s))}''',K)
   p.reload();p.wait_for_function('window.ClinicOccupancyV4&&window.App')
   def occ():p.evaluate('App.showView("occupancy")');p.wait_for_selector(H+'[data-occ-cell]')
   def pick(space,slot,who):p.select_option(H+f'[data-occ-cell="{space}"][data-slot="{slot}"]',value=who);p.wait_for_timeout(150)
   def val(space,slot):return p.locator(H+f'[data-occ-cell="{space}"][data-slot="{slot}"]').input_value()
   occ();p.select_option(H+'[data-occ="clinic"]',value='abranfir');p.wait_for_selector(H+'[data-occ-cell]')
   # 1 — Ocupação: mudar a data com alterações por gravar
   p.click(H+'[data-occ-mode="day"]');p.wait_for_selector(H+'[data-occ="date"]')
   pick('office:1','08:00','test_med');msgs.clear();answer[0]=False
   p.fill(H+'[data-occ="date"]','2026-12-15');p.wait_for_timeout(300)
   check('ocupação: mudar a data pergunta antes de perder alterações',msgs==['Tem alterações por gravar. Mudar sem gravar?'],msgs)
   check('ocupação: «Cancelar» mantém a data e o que estava escrito',p.locator(H+'[data-occ="date"]').input_value()=='2026-12-14' and val('office:1','08:00')=='test_med')
   answer[0]=True;p.fill(H+'[data-occ="date"]','2026-12-15');p.wait_for_timeout(300)
   check('ocupação: «OK» muda de data sem gravar',p.locator(H+'[data-occ="date"]').input_value()=='2026-12-15' and val('office:1','08:00')=='' and '2026-12-14' not in ((st(p).get('clinicOccupancy') or {}).get('abranfir',{}).get('days') or {}))
   msgs.clear();p.fill(H+'[data-occ="date"]','2026-12-14');p.wait_for_timeout(300)
   check('ocupação: sem alterações não pergunta nada',not msgs,msgs)
   # 3 — Copiar para os outros dias grava também o próprio dia
   p.click(H+'[data-occ-mode="week"]');p.wait_for_selector(H+'[data-occ-act="copyWeek"]')
   pick('office:1','08:00','test_med');p.click(H+'[data-occ-act="copyWeek"]');p.wait_for_timeout(300)
   wk=st(p)['clinicOccupancy']['abranfir']['week']
   check('copiar: grava a segunda-feira e copia para terça a sexta',sorted(wk.keys())==['1','2','3','4','5'] and all(wk[d]['office:1'].get('08:00')=='test_med' for d in '12345'),{d:wk[d].get('office:1') for d in wk})
   check('copiar: não fica nada por gravar',p.locator(H+'td.occ-changed').count()==0)
   # 2 — Aprovar um pedido não apaga o que o CEO estava a fazer
   p.evaluate('CEOReservedAreaV4.select("test_adm")');occ();p.click(H+'[data-occ-mode="week"]');p.wait_for_timeout(200)
   pick('zone:1','15:00','test_tec');p.click(H+'[data-occ-act="save"]');p.wait_for_timeout(200)
   p.evaluate('CEOReservedAreaV4.select("u1")');occ();p.click(H+'[data-occ-mode="week"]');p.wait_for_selector(H+'.occ-pending')
   pick('office:2','10:00','test_med')
   p.click(H+'.occ-pending [data-gs-cl-open]');p.click(H+'[data-occ-decide][data-ok="1"]');p.wait_for_timeout(300)
   o=st(p)['clinicOccupancy']['abranfir']
   check('aprovar: o pedido fica aplicado',o['requests'][0]['status']=='Aprovado' and o['week']['1']['zone:1'].get('15:00')=='test_tec')
   check('aprovar: a alteração do CEO continua no ecrã, por gravar',val('office:2','10:00')=='test_med' and val('zone:1','15:00')=='test_tec' and p.locator(H+'td.occ-changed').count()==1,p.locator(H+'td.occ-changed').count())
   p.click(H+'[data-occ-act="save"]');p.wait_for_timeout(200)
   check('aprovar: depois grava normalmente',st(p)['clinicOccupancy']['abranfir']['week']['1']['office:2'].get('10:00')=='test_med')
   # 1 — Operação: mudar a data com valores escritos
   p.evaluate('App.showView("operation")');p.wait_for_selector('#opDate')
   inp=p.locator('#operationContent input[type="number"]:not([disabled]), #operationContent textarea:not([disabled])').first
   check('operação: há campos para escrever',inp.count()==1)
   msgs.clear();check('operação: sem valores escritos não está nada por guardar',not p.evaluate('()=>{const r=document.getElementById("operationContent");return [...r.querySelectorAll("input,textarea,select")].filter(e=>e.id!=="opClinic"&&e.id!=="opDate"&&!e.disabled).some(el=>el.tagName==="SELECT"?(el.multiple?[...el.options].some(o=>o.selected!==o.defaultSelected):el.options.length>0&&el.selectedIndex!==Math.max(0,[...el.options].findIndex(o=>o.defaultSelected))):(el.type==="checkbox"||el.type==="radio")?el.checked!==el.defaultChecked:["file","button","submit","hidden","search"].includes(el.type)?false:el.value!==el.defaultValue)}'))
   d0=p.locator('#opDate').input_value();p.fill('#opDate','2026-12-11');p.wait_for_timeout(400)
   check('operação: sem valores escritos muda de data sem perguntar',not msgs and p.locator('#opDate').input_value()=='2026-12-11',msgs)
   p.fill('#opDate',d0);p.wait_for_timeout(400)
   inp=p.locator('#operationContent input[type="number"]:not([disabled]), #operationContent textarea:not([disabled])').first
   inp.fill('7');msgs.clear();answer[0]=False
   p.fill('#opDate','2026-12-11');p.wait_for_timeout(400)
   check('operação: mudar a data pergunta antes de perder valores',len(msgs)==1 and 'não foram guardados' in msgs[0],msgs)
   check('operação: «Cancelar» mantém a data e o valor',p.locator('#opDate').input_value()==d0 and inp.input_value()=='7')
   answer[0]=True;p.fill('#opDate','2026-12-11');p.wait_for_timeout(400)
   check('operação: «OK» muda de data',p.locator('#opDate').input_value()=='2026-12-11')
   # 4 — Pedidos: duplo clique regista só uma marcação
   p.evaluate("App.showView('wait')");p.wait_for_selector('#waitContent');p.wait_for_timeout(250)
   p.locator('[data-req-tab=bookings]').click();p.wait_for_timeout(250)
   p.wait_for_selector('[data-req-book]')
   opts=[o.get_attribute('value') for o in p.locator('#bkClinic option').all() if o.get_attribute('value')]
   p.select_option('#bkClinic',opts[0]);p.wait_for_timeout(200)
   if p.evaluate("document.getElementById('bkSpecialty').tagName")=='INPUT':p.fill('#bkSpecialty','Fisioterapia')
   src=[o.get_attribute('value') for o in p.locator('#bkSource option').all() if o.get_attribute('value')];p.select_option('#bkSource',src[0])
   n0=len(st(p).get('callBookings') or [])
   p.locator('[data-req-book]').click();p.wait_for_timeout(300)
   check('pedidos: um clique regista uma marcação',len(st(p).get('callBookings') or [])==n0+1)
   y0=p.locator('[data-req-book]').bounding_box()['y'];p.locator('[data-req-book]').dblclick();p.wait_for_timeout(400)
   check('pedidos: o botão não muda de sítio entre cliques (o duplo clique acerta no botão)',abs(p.locator('[data-req-book]').bounding_box()['y']-y0)<2)
   check('pedidos: duplo clique regista só uma marcação',len(st(p).get('callBookings') or [])==n0+2,len(st(p).get('callBookings') or [])-n0-1)
   p.screenshot(path=str(OUT/f'click-guards-{device}.png'))
   check('sem erros na página',not errs,errs);c.close()
 finally:b.close()
(OUT/'click-guards-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
print(json.dumps({'passed':sum(x['passed'] for x in cases),'total':len(cases)}))
