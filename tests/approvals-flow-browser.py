"""Aprovações de ponta a ponta: para cada tipo de pedido, quem pede faz o pedido com a sua conta → o CEO e a Administração
veem-no no ecrã e no sino → a Administração (ou o CEO) aprova → quem pediu vê o resultado. Computador."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/approvals-flow'));OUT.mkdir(parents=True,exist_ok=True)
cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
ST='JSON.parse(localStorage.getItem("grupo_saude_v4_demo_2"))'
REQ,ADM,CEO='test_adm','test_admin','u1'
def who(p,uid):
 p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
 p.evaluate(f'CEOReservedAreaV4.select("{uid}")');p.wait_for_timeout(350)
def bell(p,kind):
 # o sino: o item existe para esta pessoa e o contador mostra-o
 items=p.evaluate(f'()=>AttentionUIV4.items().filter(x=>x.kind==="{kind}").map(x=>x.title)')
 count=p.evaluate('()=>Number((document.querySelector("#attentionToggle [data-attention-count],#attentionToggle .badge,#attentionCount")?.textContent||"0").replace(/\\D/g,"")||0)')
 return items,count
def sees(p,kind,label):
 for uid,name in [(CEO,'CEO'),(ADM,'Administração')]:
  who(p,uid);items,count=bell(p,kind)
  check(f'{label}: {name} vê o pedido no sino',len(items)>0 and count>0,[items,count])
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  scope={'device':'desktop'};c=b.new_context(viewport={'width':1366,'height':900},service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
  p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
  p.goto(URL);p.wait_for_function('window.AttentionUIV4&&window.CEOReservedAreaV4&&window.GSCredentialsCore&&window.HRLeaveV4&&window.App')
  p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;delete s.credentials;s.leave=[];s.timeOccurrences=[];s.monthlyRosters={};s.attentionRead={};s.agreements={...(s.agreements||{}),abranfir:[{id:'ag-syn',name:'SYN Seguro',active:true,lines:[]}]};const ab=(s.clinics||[]).find(c=>c.id==='abranfir');if(ab)ab.rooms={...(ab.rooms||{}),offices:1,zones:1};delete s.clinicOccupancy;localStorage.setItem(k,JSON.stringify(s))}''',K)
  p.reload();p.wait_for_function('window.AttentionUIV4&&window.CEOReservedAreaV4')

  # ---------- 1. Credencial (administrativa → Administração/CEO) ----------
  L='Credencial'
  who(p,REQ);p.evaluate('App.showView("credentials")');p.wait_for_timeout(300)
  p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k)),a={...(s.users.find(u=>u.id==='test_adm')),...(s.employees?.test_adm||{}),id:'test_adm'};
   GSCredentialsCore.request(s,a,{clinicId:'abranfir',patient:'SYN Utente Aprovação',agreementId:'ag-syn',insurerAsked:false,lines:[{text:'Fisioterapia',sessions:10}]},{id:'syn-cred-flow'});localStorage.setItem(k,JSON.stringify(s))}''',K)
  check(f'{L}: pedido gravado como Pendente',p.evaluate(f'()=>GSCredentialsCore.block({ST}).items.find(x=>x.id==="syn-cred-flow")?.status')=='Pendente')
  sees(p,'credential-request',L)
  p.evaluate('App.showView("credentials")');p.wait_for_timeout(300)
  check(f'{L}: Administração vê-o no ecrã Credenciais',p.locator('#credentialsContent .cred-row',has_text='SYN Utente Aprovação').count()==1)
  p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k)),a={...(s.users.find(u=>u.id==='test_admin')),...(s.employees?.test_admin||{}),id:'test_admin'};GSCredentialsCore.approve(s,a,'syn-cred-flow');localStorage.setItem(k,JSON.stringify(s))}''',K)
  who(p,REQ);items,_=bell(p,'credential-approved')
  check(f'{L}: quem pediu vê «aprovada» no sino',len(items)==1,items)
  who(p,CEO);check(f'{L}: sai do sino do CEO depois de aprovada',not bell(p,'credential-request')[0])

  # ---------- 2. Férias (colaboradora → Administração/CEO) ----------
  L='Férias'
  who(p,REQ)
  lid=p.evaluate('''()=>{HRLeaveV4.createVacation('test_adm',['2027-02-15','2027-02-16','2027-02-17'],'SYN férias');const s=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2'));return (s.leave||[]).at(-1)?.id}''')
  check(f'{L}: pedido gravado como Pendente',p.evaluate(f'()=>({ST}.leave||[]).find(x=>x.id==="{lid}")?.status')=='Pendente',lid)
  sees(p,'leave',L)
  check(f'{L}: Administração vê-o na Central de aprovações',p.evaluate(f'()=>ApprovalsV4.items({ST}).some(x=>String(x.id)==="{lid}")'))
  p.evaluate(f'()=>HRLeaveV4.decide("{lid}","Aprovado","")')
  who(p,REQ);check(f'{L}: quem pediu vê o pedido aprovado',p.evaluate(f'()=>({ST}.leave||[]).find(x=>x.id==="{lid}")?.status')=='Aprovado')
  who(p,CEO);check(f'{L}: sai do sino do CEO depois de aprovado',not bell(p,'leave')[0])

  # ---------- 3. Correção de ponto (colaboradora → Administração/CEO) ----------
  L='Ponto'
  who(p,REQ)
  oid=p.evaluate("""k=>{const C=GSAttendanceCore,s=JSON.parse(localStorage.getItem(k)),a=C.people(s).find(x=>x.id==='test_adm'),d=new Date(Date.now()-864e5).toISOString().slice(0,10);
   const o=C.command(s,a,'manual-request',{clinicId:'abranfir',type:'Entrada',date:d,time:'09:00',reason:'SYN esqueci-me de picar',confirmed:true,requestId:'syn-ponto-pedido-1'});localStorage.setItem(k,JSON.stringify(o.state));return o.result.id}""",K)
  check(f'{L}: pedido gravado como Pendente',p.evaluate(f'()=>({ST}.timeOccurrences||[]).find(x=>x.id==="{oid}")?.status')=='Pendente',oid)
  sees(p,'occurrence',L)
  check(f'{L}: Administração vê-o na Central de aprovações',p.evaluate(f'()=>ApprovalsV4.items({ST}).some(x=>String(x.id)==="{oid}")'))
  p.evaluate("""([k,id])=>{const C=GSAttendanceCore,s=JSON.parse(localStorage.getItem(k)),a=C.people(s).find(x=>x.id==='test_admin'),o=s.timeOccurrences.find(x=>x.id===id);
   const r=C.command(s,a,'decide',{id,revision:o.revision||0,status:'Aprovada',reason:'SYN confirmado',confirmed:true,requestId:'syn-ponto-decisao-1'});localStorage.setItem(k,JSON.stringify(r.state))}""",[K,oid])
  who(p,REQ);check(f'{L}: quem pediu vê o pedido aprovado',p.evaluate(f'()=>({ST}.timeOccurrences||[]).find(x=>x.id==="{oid}")?.status')=='Aprovada')
  who(p,CEO);check(f'{L}: sai do sino do CEO depois de aprovado',oid not in str(p.evaluate('()=>AttentionUIV4.items().filter(x=>x.kind==="occurrence").map(x=>x.entityId)')))

  # ---------- 4. Ocupação da clínica (administrativa → Administração/CEO) ----------
  L='Ocupação'
  who(p,REQ)
  p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k)),a={...s.users.find(u=>u.id==='test_adm'),...(s.employees?.test_adm||{}),id:'test_adm'};
   GSClinicOccupancyCore.change(s,a,{clinicId:'abranfir',scope:'week',weekday:1,cells:{'office:1':{'09:00':'test_med','09:30':'test_med'}},note:'SYN reforço'},{id:'syn-occ-flow'});localStorage.setItem(k,JSON.stringify(s))}""",K)
  check(f'{L}: pedido gravado como Pendente',p.evaluate(f'()=>({ST}.clinicOccupancy?.abranfir?.requests||[]).find(x=>x.id==="syn-occ-flow")?.status')=='Pendente')
  sees(p,'occupancy-request',L)
  p.evaluate('ClinicOccupancyV4.openRequest("syn-occ-flow")');p.wait_for_timeout(700)
  check(f'{L}: Administração vê-o no ecrã Ocupação (aberto pelo sino)',p.locator('#occupancyContent .occ-pending [data-gs-cl-open]').count()>=1,p.evaluate('()=>document.getElementById("occupancyContent")?.innerText.slice(0,400)'))
  check(f'{L}: o sino abre logo a ficha do pedido',p.locator('dialog.gs-cl-dlg[open] [data-occ-decide="syn-occ-flow"]').count()==2)
  p.click('dialog.gs-cl-dlg[open] [data-occ-decide="syn-occ-flow"][data-ok="1"]');p.wait_for_timeout(400)
  who(p,REQ);check(f'{L}: quem pediu vê o pedido aprovado',p.evaluate(f'()=>({ST}.clinicOccupancy?.abranfir?.requests||[]).find(x=>x.id==="syn-occ-flow")?.status') in ('Aprovado','Aplicado'))
  who(p,CEO);check(f'{L}: sai do sino do CEO depois de aprovado',not bell(p,'occupancy-request')[0])

  # ---------- 5. Pedido de material (administrativa → Administração/CEO) ----------
  L='Material'
  who(p,CEO)
  for i,(act,body) in enumerate([('category-save',{'id':'syn-cat','name':'SYN Consumíveis'}),('product-save',{'id':'syn-luvas','name':'SYN Luvas','reference':'SYN-LUV','unit':'un','categoryId':'syn-cat','minimum':0,'maximum':100})]):
   p.evaluate('([a,b])=>GSStockDemo.call(a,b)',[act,{**body,'clinicId':'abranfir','idempotencyKey':f'syn-stock-seed-{i}'}])
  who(p,REQ)
  rid=p.evaluate("()=>GSStockDemo.call('request-create',{clinicId:'abranfir',productId:'syn-luvas',quantity:5,reason:'SYN reposição',idempotencyKey:'syn-stock-pedido-1'})?.id")
  stat=lambda:p.evaluate(f"()=>GSStockDemo.call('stock',{{clinicId:'abranfir'}}).requests.find(r=>r.id==='{rid}')?.status")
  check(f'{L}: pedido gravado como Pendente',stat()=='Pendente',rid)
  # a encomenda da administrativa junta-se durante o mês e só chega à Administração/CEO no dia 10
  rel=p.evaluate(f"()=>GSStockDemo.call('stock',{{clinicId:'abranfir'}}).requests.find(r=>r.id==='{rid}')?.releaseOn")
  check(f'{L}: pedido fica na encomenda do mês (fecha no dia 10)',bool(rel) and rel.endswith('-10'),rel)
  back=p.evaluate('()=>new Date().toISOString()')
  p.clock.set_fixed_time(rel+'T10:30:00')
  sees(p,'stock',L)
  p.evaluate(f"()=>GSStockDemo.call('request-decide',{{clinicId:'abranfir',id:'{rid}',status:'Aprovado',reason:'SYN ok',idempotencyKey:'syn-stock-decisao-1'}})")
  who(p,REQ);check(f'{L}: quem pediu vê o pedido aprovado',stat()=='Aprovado',stat())
  p.clock.set_fixed_time(back)

  # ---------- 6. Escala administrativa (administrativa → Administração/CEO) ----------
  L='Escala'
  who(p,REQ);p.evaluate('App.showView("myhr")');p.wait_for_timeout(300)
  p.locator('#rosterOpen-myhr').click();p.locator('#rosterWeek').fill('2027-01-04');p.locator('#rosterWeek').dispatch_event('change')
  p.locator('[data-roster-day="2027-01-04"] [data-roster-field="startTime"]').fill('10:00')
  p.locator('#rosterReason').fill('SYN troca de horário');p.locator('[data-gs-action="HRRostersV4.request"]').click();p.wait_for_timeout(300)
  rid=p.evaluate(f'()=>({ST}.timeOccurrences||[]).find(x=>x.recordType==="roster-change"&&x.status==="Pendente")?.id')
  check(f'{L}: pedido gravado como Pendente',bool(rid),rid)
  sees(p,'roster',L)
  aid=p.evaluate('()=>AttentionUIV4.items().find(x=>x.kind==="roster")?.id');p.evaluate(f'AttentionUIV4.open("{aid}")');p.wait_for_timeout(500)
  check(f'{L}: o sino abre a decisão (Aprovar/Recusar)',p.locator('[data-gs-action="HRRostersV4.decide"]').count()==2)
  p.locator('[data-gs-action="HRRostersV4.decide"]').first.click();p.wait_for_timeout(400)
  check(f'{L}: aprovada pela Administração',p.evaluate(f'()=>({ST}.timeOccurrences||[]).find(x=>x.id==="{rid}")?.status')=='Aprovada',p.evaluate(f'()=>({ST}.timeOccurrences||[]).find(x=>x.id==="{rid}")?.status'))
  who(p,REQ);items,_=bell(p,'roster-decision')
  check(f'{L}: quem pediu vê a decisão no sino',len(items)==1,items)
  who(p,CEO);check(f'{L}: sai do sino do CEO depois de aprovada',not bell(p,'roster')[0])

  check('sem erros na página',not errs,errs)
  c.close()
 finally:b.close()
print(json.dumps({'passed':sum(x['passed'] for x in cases),'failed':sum(not x['passed'] for x in cases)}))
