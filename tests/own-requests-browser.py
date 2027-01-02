"""Pedidos entre perfis, pelo ecrã: o que a Administração e o CEO fazem não precisa de autorização (ficam logo marcados),
os pedidos dos outros chegam ao sino de quem decide, a recusa exige motivo e a resposta volta ao sino de quem pediu."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2'
OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/own-requests'));OUT.mkdir(parents=True,exist_ok=True)
cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
ST=f'JSON.parse(localStorage.getItem("{K}"))'
ADM,BOSS,CEO,TEC='test_adm','test_admin','u1','test_tec'
alerts=[]
def who(p,uid):
 p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
 p.evaluate(f'CEOReservedAreaV4.select("{uid}")');p.wait_for_timeout(350)
def bell(p,kind=None):
 return p.evaluate('k=>AttentionUIV4.items().filter(x=>!k||x.kind===k).map(x=>({id:x.id,kind:x.kind,title:x.title,entity:x.entityId}))',kind)
def open_bell(p,item_id):
 p.click('#attentionToggle');p.wait_for_timeout(250)
 p.locator(f'#attentionDialog [data-attention-open="{item_id}"]').first.click();p.wait_for_timeout(600)
def actor(uid):return f'{{...{ST}.users.find(u=>u.id==="{uid}"),...({ST}.employees?.{uid}||{{}}),id:"{uid}"}}'
for device,vp in [('desktop',{'width':1366,'height':900}),('phone',{'width':390,'height':844})]:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--no-sandbox'])
  try:
   scope={'device':device};c=b.new_context(viewport=vp,service_workers='block',is_mobile=device=='phone',has_touch=device=='phone');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:(alerts.append(d.message),d.accept()))
   p.goto(URL);p.wait_for_function('window.AttentionUIV4&&window.CEOReservedAreaV4&&window.HRLeaveV4&&window.GSHourBank&&window.ApprovalsV4')
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;s.leave=[];s.timeOccurrences=[];s.hourBank={uses:[]};s.attentionRead={};delete s.clinicOccupancy;const ab=(s.clinics||[]).find(c=>c.id==='abranfir');if(ab)ab.rooms={...(ab.rooms||{}),offices:1,zones:1};localStorage.setItem(k,JSON.stringify(s))}''',K)
   p.reload();p.wait_for_function('window.AttentionUIV4&&window.CEOReservedAreaV4')

   # ---------- 1. Férias da Administração e do CEO: ficam logo marcadas, sem autorização ----------
   L='Férias da Administração'
   who(p,BOSS)
   lid=p.evaluate(f'''()=>{{HRLeaveV4.createVacation("{BOSS}",["2027-03-15","2027-03-16"],"SYN férias");return {ST}.leave.find(l=>l.employeeId==="{BOSS}")?.id}}''')
   check(f'{L}: ficam logo marcadas (Aprovado), sem pedir autorização',p.evaluate(f'()=>{ST}.leave.find(l=>l.id==="{lid}")?.status')=='Aprovado',lid)
   check(f'{L}: não criam aviso «por decidir» no sino',not [x for x in bell(p,'leave') if x['entity']==lid])
   who(p,CEO);check(f'{L}: o CEO não recebe nada para autorizar',not [x for x in bell(p,'leave') if x['entity']==lid])
   L='Férias do CEO'
   cid=p.evaluate(f'''()=>{{HRLeaveV4.createVacation("{CEO}",["2027-04-12"],"SYN férias CEO");return {ST}.leave.find(l=>l.employeeId==="{CEO}")?.id}}''')
   check(f'{L}: ficam logo marcadas (Aprovado)',p.evaluate(f'()=>{ST}.leave.find(l=>l.id==="{cid}")?.status')=='Aprovado',cid)
   L='Pedido de um técnico'
   who(p,TEC);tid=p.evaluate(f'''()=>{{HRLeaveV4.createVacation("{TEC}",["2027-05-10"],"SYN férias técnico");return {ST}.leave.find(l=>l.employeeId==="{TEC}")?.id}}''')
   check(f'{L}: fica Pendente',p.evaluate(f'()=>{ST}.leave.find(l=>l.id==="{tid}")?.status')=='Pendente',tid)
   who(p,BOSS);item=[x for x in bell(p,'leave') if x['entity']==tid]
   check(f'{L}: chega ao sino da Administração',len(item)==1,bell(p,'leave'))
   p.evaluate(f'()=>HRLeaveV4.decide("{tid}","Aprovado","")')
   who(p,TEC);rep=[x for x in bell(p,'request-decision') if tid in x['entity']]
   check(f'{L}: a resposta volta ao sino de quem pediu',len(rep)==1 and 'aprovado' in rep[0]['title'],rep)
   open_bell(p,rep[0]['id'])
   check(f'{L}: ao abrir o aviso, o aviso sai do sino',not [x for x in bell(p,'request-decision') if tid in x['entity']])
   p.screenshot(path=str(OUT/f'{device}-ferias-admin.png'))

   # ---------- 2. Bolsa de horas: chega ao sino de quem decide; recusa com motivo volta a quem pediu ----------
   L='Bolsa de horas'
   who(p,ADM)
   p.evaluate(f'''()=>{{const s={ST};(s.hourBank||={{uses:[]}}).uses.push({{id:"syn-hb-1",employeeId:"{ADM}",date:"2027-01-08",minutes:60,note:"SYN sair mais cedo",status:"Pendente",createdAt:new Date().toISOString(),history:[]}});localStorage.setItem("{K}",JSON.stringify(s))}}''')
   check(f'{L}: o pedido não aparece como «por decidir» a quem pediu',not bell(p,'hour-bank'))
   who(p,TEC);check(f'{L}: um técnico não vê o pedido da colega',not bell(p,'hour-bank'))
   who(p,BOSS);hb=bell(p,'hour-bank')
   check(f'{L}: chega ao sino da Administração',len(hb)==1 and 'Bolsa de horas' in hb[0]['title'],hb)
   open_bell(p,hb[0]['id'])
   check(f'{L}: o sino abre o Livro de Ponto',p.evaluate('()=>document.getElementById("clock")?.classList.contains("active")'))
   err=p.evaluate(f'()=>{{const s={ST};try{{GSHourBank.decide(s,{actor(BOSS)},"syn-hb-1",false,"");return ""}}catch(e){{return e.message}}}}')
   check(f'{L}: recusar sem motivo não é aceite',"motivo" in err,err)
   p.evaluate(f'()=>{{const s={ST};GSHourBank.decide(s,{actor(BOSS)},"syn-hb-1",false,"SYN equipa curta nesse dia");localStorage.setItem("{K}",JSON.stringify(s))}}')
   who(p,ADM);rep=[x for x in bell(p,'request-decision') if 'syn-hb-1' in x['entity']]
   check(f'{L}: quem pediu vê «recusado — motivo» no sino',len(rep)==1 and 'SYN equipa curta' in rep[0]['title'],rep)

   L='Bolsa de horas da Administração'
   who(p,BOSS)
   p.evaluate(f'''()=>{{const s={ST};s.hourBank.uses.push({{id:"syn-hb-own",employeeId:"{BOSS}",date:"2027-01-09",minutes:30,note:"SYN própria",status:"Pendente",createdAt:new Date().toISOString(),history:[]}});GSHourBank.decide(s,{actor(BOSS)},"syn-hb-own",false,"SYN já não preciso");localStorage.setItem("{K}",JSON.stringify(s))}}''')
   check(f'{L}: a Administração decide o seu próprio pedido',p.evaluate(f'()=>{ST}.hourBank.uses.find(u=>u.id==="syn-hb-own").status')=='Recusado')

   # ---------- 3. Ocupação: recusar pelo ecrã exige motivo; o motivo chega a quem pediu ----------
   L='Ocupação'
   who(p,ADM)
   p.evaluate(f'''()=>{{const s={ST};GSClinicOccupancyCore.change(s,{actor(ADM)},{{clinicId:"abranfir",scope:"week",weekday:1,cells:{{"office:1":{{"09:00":"test_med"}}}},note:"SYN reforço"}},{{id:"syn-occ-own"}});localStorage.setItem("{K}",JSON.stringify(s))}}''')
   who(p,BOSS);p.evaluate('ClinicOccupancyV4.openRequest("syn-occ-own")');p.wait_for_timeout(700)
   D='dialog.gs-cl-dlg[open] '
   check(f'{L}: a ficha do pedido tem campo de motivo',p.locator(D+'[data-occ-reason="syn-occ-own"]').count()==1)
   alerts.clear();p.click(D+'[data-occ-decide="syn-occ-own"][data-ok="0"]');p.wait_for_timeout(400)
   st=p.evaluate(f'()=>{ST}.clinicOccupancy.abranfir.requests.find(r=>r.id==="syn-occ-own").status')
   check(f'{L}: sem motivo, a recusa não é gravada',st=='Pendente' and (any('motivo' in a for a in alerts) or 'motivo' in p.locator('body').inner_text()),[st,alerts])
   if not p.locator(D+'[data-occ-reason="syn-occ-own"]').count():p.evaluate('ClinicOccupancyV4.openRequest("syn-occ-own")');p.wait_for_timeout(600)
   p.fill(D+'[data-occ-reason="syn-occ-own"]','SYN sala em obras');p.click(D+'[data-occ-decide="syn-occ-own"][data-ok="0"]');p.wait_for_timeout(400)
   r=p.evaluate(f'()=>{ST}.clinicOccupancy.abranfir.requests.find(r=>r.id==="syn-occ-own")')
   check(f'{L}: com motivo, fica Recusado e o motivo é guardado',r['status']=='Recusado' and r.get('decisionNote')=='SYN sala em obras',r)
   who(p,ADM);rep=[x for x in bell(p,'request-decision') if 'syn-occ-own' in x['entity']]
   check(f'{L}: quem pediu vê o motivo no sino',len(rep)==1 and 'SYN sala em obras' in rep[0]['title'],rep)
   p.click('#attentionToggle');p.wait_for_timeout(300);p.screenshot(path=str(OUT/f'{device}-sino-resposta.png'))
   check('sem erros na página',not errs,errs)
   c.close()
  finally:b.close()
print(json.dumps({'passed':sum(x['passed'] for x in cases),'failed':sum(not x['passed'] for x in cases)}))
