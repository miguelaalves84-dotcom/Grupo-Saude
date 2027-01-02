"""Todos os módulos ligados ao servidor: duas pessoas com sessão real (simulada), dados do servidor, alterações partilhadas, permissões e nenhum dado fictício enviado."""
import os,json,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;PORT=8790;U=f'http://127.0.0.1:{PORT}';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/server-sync'));OUT.mkdir(parents=True,exist_ok=True);cases=[]
def check(n,v):cases.append({'case':n,'passed':bool(v)});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
srv=subprocess.Popen(['node',str(ROOT/'tests/appstate-server.cjs')],env={**os.environ,'PORT':str(PORT)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(50):
  try:urllib.request.urlopen(U+'/__state');break
  except Exception:time.sleep(0.2)
 server=lambda:json.loads(urllib.request.urlopen(U+'/__state').read())
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--no-sandbox'])
  def open_as(uid):
   c=b.new_context(viewport={'width':1366,'height':860});c.add_cookies([{'name':'gs_test_user','value':uid,'url':U}]);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(U+'/index.html');p.wait_for_function('window.GSServerSync&&window.GSServerSync.active',timeout=20000);p.wait_for_function('window.App',timeout=20000)
   # espera o fim do arranque (a 1.ª sincronização pode recarregar a página com os dados do servidor)
   p.wait_for_function("document.documentElement.dataset.syncBoot==='done'&&window.App&&window.GSServerSync?.active",timeout=30000);p.wait_for_load_state('load');p.wait_for_timeout(800);return c,p,errs
  ca,pa,ea=open_as('u-adm')
  st=pa.evaluate("()=>JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2'))")
  check('signed-in user is the session user, not a demo profile',st['currentUser']=='u-adm')
  check('clinics come from the server (no demo clinics)',[c['id'] for c in st['clinics']]==['algarfisio'])
  check('server mode flag set and demo banner replaced',pa.evaluate("document.documentElement.dataset.sync")=='server' and 'Ligado ao servidor' in pa.locator('aside.notice').inner_text())
  pa.wait_for_timeout(1500);srvs=server()
  check('no demo data uploaded to the server',not any(k.startswith('appstate:candidates') and json.loads(json.dumps(v)).get('v') for k,v in srvs.items()) and srvs.get('appstate:requests',{}).get('v',[])==[])
  # A cria um pedido de consulta pela aplicação
  pa.evaluate("""()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.requests=(s.requests||[]).concat([{id:'req-syn-1',name:'SYN Pedido',clinic:'algarfisio',stage:'Novo pedido',created:new Date().toISOString()}]);localStorage.setItem(k,JSON.stringify(s))}""")
  pa.wait_for_function("()=>window.GSServerSync&&window.GSServerSync.diff().length===0",timeout=10000)
  check('change saved on the server',any(r.get('id')=='req-syn-1' for r in server().get('appstate:requests',{}).get('v',[])))
  cb,pb,eb=open_as('u-ceo')
  check('another person sees the change after signing in',pb.evaluate("()=>JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).requests.some(r=>r.id==='req-syn-1')"))
  # B acrescenta outro pedido; A recebe na sincronização seguinte
  pb.evaluate("""()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.requests.push({id:'req-syn-2',name:'SYN Pedido 2',clinic:'algarfisio',stage:'Novo pedido'});localStorage.setItem(k,JSON.stringify(s))}""")
  pb.wait_for_function("()=>window.GSServerSync.diff().length===0",timeout=10000);pa.evaluate("GSServerSync.pull()");pa.wait_for_timeout(600)
  check('updates from others arrive without losing local data',pa.evaluate("()=>{const r=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).requests.map(x=>x.id);return r.includes('req-syn-1')&&r.includes('req-syn-2')}"))
  # permissão: a administrativa não pode alterar clínicas — o navegador não envia e o servidor recusa um pedido direto
  pa.evaluate("""()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.clinics[0].name='HACK';localStorage.setItem(k,JSON.stringify(s))}""")
  pa.wait_for_timeout(2500)
  direct=pa.evaluate("""async()=>{const r=await fetch('/api/v4-extensions?resource=appstate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({changes:[{key:'clinics',value:[{id:'algarfisio',name:'HACK'}],rev:1}]})});return r.json()}""")
  check('unauthorized change never reaches the server and a direct request is refused',server()['appstate:clinics']['v'][0]['name']=='AlgarFisio' and direct['denied']==['clinics'])
  # o envio é agrupado (≈0,7 s) e pode estar a meio num computador lento: espera até 8 s; um ciclo de permissões real nunca fica vazio
  try:pa.wait_for_function("GSServerSync.diff().length===0",timeout=8000)
  except Exception:pass
  pending=pa.evaluate("GSServerSync.diff().map(c=>c.key)")
  if pending:print(json.dumps({'pending_keys':pending}),flush=True)
  check('no permission loop: nothing left to send after automatic module updates',not pending)
  # a interface funciona em modo servidor (Operação e Pedidos)
  for v in ['operation','wait','dashboard','clinics','hr','clock']:pb.evaluate('v=>App.showView(v)',v);pb.wait_for_timeout(250)
  check('pages open in server mode without errors',not ea and not eb)
  pb.screenshot(path=str(OUT/'server-sync-ceo.png'))
  # duas pessoas gravam quase ao mesmo tempo: quem grava em segundo também recebe o que a outra gravou antes
  ADD="i=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.requests=(s.requests||[]).concat([{id:i,name:'SYN',clinic:'algarfisio',stage:'Novo pedido'}]);localStorage.setItem(k,JSON.stringify(s))}"
  pa.evaluate(ADD,'quase-1');pa.wait_for_function("GSServerSync.diff().length===0",timeout=10000,polling=100);pb.evaluate(ADD,'quase-2');pb.wait_for_function("GSServerSync.diff().length===0",timeout=10000,polling=100)
  pb.evaluate('GSServerSync.pull()');pb.wait_for_timeout(800)
  check('saving right after someone else does not hide their change',pb.evaluate("()=>{const r=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).requests.map(x=>x.id);return r.includes('quase-1')&&r.includes('quase-2')}"))
  posts=[];[p.on('request',lambda r:posts.append(r.url) if r.method=='POST' and 'appstate' in r.url else None) for p in (pa,pb)]
  for _ in range(3):
   for p in (pa,pb):p.evaluate('GSServerSync.pull()')
   pa.wait_for_timeout(1100)
  check('receiving updates does not make the program send again (no loop)',len(posts)==0)
  # colaborador novo: a conta é criada e a pessoa recebe logo o email a informar (uma vez; alterar a ficha não repete)
  mails=[];pb.route('**/api/v4-extensions?resource=access-email',lambda r:(mails.append(json.loads(r.request.post_data)),r.fulfill(status=200,content_type='application/json',body='{"sent":true,"to":"syn…@example.pt"}')))
  NEW='77777777-7777-4777-8777-777777777777'
  def reply(route):
   if route.request.method!='POST':return route.continue_()
   r=route.fetch();d=r.json()
   for x in d.get('done',[]):
    if x['key']=='employees/'+NEW:x['access']={'status':'unchanged' if mails else 'created'}
   route.fulfill(response=r,json=d)
  pb.route('**/api/v4-extensions?resource=appstate',reply);SAVE="([i,n])=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.employees={...(s.employees||{}),[i]:{id:i,name:n,email:'syn.nova@example.pt',role:'Técnico/a',active:true,clinics:['algarfisio'],hr:{}}};localStorage.setItem(k,JSON.stringify(s))}"
  for n in ['SYN Nova','SYN Nova Silva']:pb.evaluate(SAVE,[NEW,n]);pb.wait_for_function("GSServerSync.diff().length===0",timeout=10000,polling=100);pb.wait_for_timeout(500)
  check('new employee is told by email, once',mails==[{'employeeId':NEW,'welcome':True}]);pb.unroute_all()
  # muita gente na mesma lista: se o servidor disser que ficou por gravar, o programa volta a enviar sozinho
  lost=[]
  def crowded(route):
   if route.request.method!='POST' or lost:return route.continue_()
   lost.append(1);route.fulfill(status=200,content_type='application/json',body=json.dumps({'done':[],'conflicts':[],'denied':[],'busy':['requests']}))
  pa.route('**/api/v4-extensions?resource=appstate',crowded);pa.evaluate(ADD,'disputado');pa.wait_for_function("GSServerSync.diff().length===0",timeout=10000,polling=100);pa.unroute_all()
  check('a save the server could not finish is sent again on its own',lost==[1] and any(r['id']=='disputado' for r in server()['appstate:requests']['v']))
  # poupança: sem ninguém mexer, deixa de perguntar ao servidor (mostra aviso); ao tocar, atualiza logo
  ci=b.new_context(viewport={'width':1366,'height':860});ci.add_init_script('window.GS_SYNC_IDLE_MS=2500');ci.add_cookies([{'name':'gs_test_user','value':'u-adm','url':U}]);pi=ci.new_page();pulls=[]
  pi.on('request',lambda r:pulls.append(r.url) if 'resource=appstate' in r.url and '&since=' in r.url else None)
  pi.goto(U+'/index.html');pi.wait_for_function("document.documentElement.dataset.syncBoot==='done'&&window.GSServerSync?.active",timeout=30000);pi.wait_for_load_state('load')
  pi.wait_for_timeout(3000);pi.evaluate('GSServerSync.tick()');n0=len(pulls)
  check('idle: sync pauses and shows a notice',pi.evaluate('GSServerSync.paused') and pi.locator('#gsSyncPaused').is_visible())
  pi.evaluate('GSServerSync.tick()');pi.wait_for_timeout(300)
  check('idle: no requests to the server while paused',len(pulls)==n0)
  pi.mouse.click(400,300);pi.wait_for_timeout(800)
  check('touching the screen updates at once and removes the notice',not pi.evaluate('GSServerSync.paused') and pi.locator('#gsSyncPaused').count()==0 and len(pulls)>n0)
  ci.close()
  # dois separadores da mesma pessoa: o que o primeiro grava enquanto o segundo abre (com resposta lenta) não se perde nem leva dados de partida
  WR="([i,n])=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.requests=(s.requests||[]).filter(x=>x.id!==i).concat([{id:i,name:'SYN',clinic:'algarfisio',stage:'Novo pedido',notes:n}]);localStorage.setItem(k,JSON.stringify(s))}"
  RD="()=>Object.fromEntries((JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).requests||[]).map(x=>[x.id,x.notes]))"
  notes=lambda:{x['id']:x.get('notes') for x in server().get('appstate:requests',{}).get('v',[])}
  ct,t1,et=open_as('u-ceo');SAVED="()=>GSServerSync.diff().length===0"
  t1.evaluate(WR,['tab-a','v1']);t1.wait_for_function(SAVED,timeout=10000,polling=100);t2=ct.new_page();held=[];during=[]
  def late(route):
   if held:return route.continue_()
   held.append(1);old=route.fetch();t1.evaluate(WR,['tab-b','novo']);t1.evaluate(WR,['tab-a','v2']);t1.wait_for_timeout(1800);during.append(notes());during.append([k for k in server() if '/test_' in k]);route.fulfill(response=old)
  t2.route('**/api/v4-extensions?resource=appstate&since=0',late);t2.goto(U+'/index.html');t2.wait_for_function("document.documentElement.dataset.syncBoot==='done'&&window.App&&window.GSServerSync?.active",timeout=30000)
  check('two tabs: what the first saves while the second opens reaches the server',during[0].get('tab-a')=='v2' and during[0].get('tab-b')=='novo')
  check('two tabs: no demo data is sent while the second opens',during[1]==[])
  t1.evaluate(WR,['tab-c','do 1']);t2.evaluate(WR,['tab-d','do 2'])
  for t in (t1,t2):t.wait_for_function(SAVED,timeout=10000,polling=100)
  for t in (t1,t2):t.evaluate('GSServerSync.pull()');t.wait_for_timeout(700)
  want={'tab-a':'v2','tab-b':'novo','tab-c':'do 1','tab-d':'do 2'};has=lambda d:all(d.get(k)==v for k,v in want.items())
  check('two tabs: changes from both are kept, on the server and in each tab',has(notes()) and has(t1.evaluate(RD)) and has(t2.evaluate(RD)))
  t2.evaluate("()=>{localStorage.removeItem('grupo_saude_v4_demo_2')}");t1.wait_for_timeout(500);t1.evaluate(WR,['tab-e','depois']);t1.wait_for_function(SAVED,timeout=10000,polling=100)
  check('two tabs: clearing the device copy in one never deletes data on the server',has(notes()) and notes().get('tab-e')=='depois' and not et);ct.close()
  # limite do navegador: com mais dados do que ele guarda, o programa continua a trabalhar, grava no servidor e nunca apaga dias
  K='grupo_saude_v4_demo_2';ck,pk,ek=open_as('u-ceo');p2=ck.new_page();e2=[];p2.on('pageerror',lambda e:e2.append(str(e)));p2.goto(U+'/index.html');p2.wait_for_function("document.documentElement.dataset.syncBoot==='done'&&window.App&&window.GSServerSync?.active",timeout=30000)
  days0=len([k for k in server() if k.startswith('appstate:days/')])
  pk.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.days||={};for(let i=0;i<30;i++){const d=new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10);s.days[d+'_algarfisio']={date:d,clinic:'algarfisio',closed:true,taskStatus:{},open:{professionals:[],saved:true},close:{professionals:[],saved:true},indicators:{},pendingRows:[],revision:1,notes:'x'.repeat(i===29?100000:60000),history:[{id:d+'_algarfisio:0',at:d,by:'u-ceo',action:'SYN antigo',before:null,after:{booked:4}}]}}localStorage.setItem(k,JSON.stringify(s))}""",K)
  pk.wait_for_function("()=>GSServerSync.diff().length===0",timeout=20000);p2.evaluate('GSServerSync.pull()');p2.wait_for_timeout(800)
  live=lambda:len([k for k,v in server().items() if k.startswith('appstate:days/') and not v.get('deleted')])
  check('30 days saved on the server and seen in the other tab',live()==days0+30 and p2.evaluate('k=>Object.keys(JSON.parse(localStorage.getItem(k)).days).length',K)>=30)
  pk.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.gsTestBatches=['z'.repeat(5200000)];localStorage.setItem(k,JSON.stringify(s))}""",K)
  check('too much data for the browser: works in memory, no error',pk.evaluate("k=>GSBigStore.inMemory&&Object.keys(JSON.parse(localStorage.getItem(k)).days).length>=30",K) and not ek)
  # o outro separador encontra a cópia reduzida: mantém os dados completos e não apaga nada
  p2.wait_for_timeout(300);n2=p2.evaluate("k=>({days:Object.keys(JSON.parse(localStorage.getItem(k)).days).length,del:GSServerSync.diff().filter(c=>c.deleted).length})",K)
  p2.evaluate("()=>GSServerSync.push?.()");pk.evaluate("()=>GSServerSync.push?.()");p2.wait_for_timeout(1500)
  check('the other tab never sends deletions because of the reduced copy',n2['days']>=30 and n2['del']==0 and live()==days0+30)
  # «Ver como» também cabe
  pk.evaluate("()=>window.CEOViewAsV4?.enter?.('role','Técnico/a')");pk.wait_for_timeout(500);check('no errors with more data than the browser holds',not ek and not e2)
  ck.close()
  # dias antigos chegam sem histórico; abre-se a pedido
  co,po,eo=open_as('u-ceo');old=po.evaluate("k=>{const d=JSON.parse(localStorage.getItem(k)).days['2025-01-05_algarfisio'];return[d.history.length,d.historyOmitted]}",K)
  check('old days arrive without history, only its count',old==[0,1])
  po.evaluate("()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.opClinic='algarfisio';s.opDate='2025-01-05';localStorage.setItem(k,JSON.stringify(s))}");po.reload();po.wait_for_function("document.documentElement.dataset.syncBoot==='done'&&window.GSServerSync?.active",timeout=30000)
  po.evaluate("App.showView('operation')");po.wait_for_timeout(500)
  if po.locator('#opDate').count():po.evaluate("()=>{const d=document.getElementById('opDate');if(d.value!=='2025-01-05'){d.value='2025-01-05';d.dispatchEvent(new Event('change',{bubbles:true}))}}");po.wait_for_timeout(500)
  po.evaluate("()=>document.querySelector('#operationAuditTrail').open=true");po.evaluate("()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())");po.locator('[data-op-history-load]').click();po.locator('[data-history-event]').first.wait_for(timeout=8000)
  check('history of an old day opens on request',po.locator('#operationAuditTrail').inner_text().count('SYN antigo')>=1 and not eo);po.screenshot(path=str(OUT/'historico-dia-antigo.png'),full_page=True)
  co.close()
  # gravação recusada pelo servidor: diz o motivo, regista o erro e volta a tentar sozinha
  cf,pf,ef=open_as('u-ceo');fails=[];pf.evaluate('window.GS_SYNC_RETRY_MS=1500')
  def once(r):
   if r.request.method=='POST' and not fails:fails.append(1);return r.fulfill(status=500,content_type='application/json',body='{"error":"SYN avaria"}')
   r.continue_()
  pf.route('**/api/v4-extensions?resource=appstate',once)
  pf.evaluate("()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.requests=(s.requests||[]).concat([{id:'req-retry',name:'SYN',clinic:'algarfisio',stage:'Novo pedido'}]);localStorage.setItem(k,JSON.stringify(s))}")
  pf.wait_for_function("()=>/SYN avaria/.test(document.getElementById('gsSyncNotice')?.textContent||'')",timeout=8000)
  check('failed save shows the real reason, not a network error','Sem ligação' not in pf.locator('#gsSyncNotice').inner_text() and pf.evaluate("GSClientErrorsV4.captured.some(x=>x.msg.includes('SYN avaria'))"))
  pf.wait_for_function("()=>GSServerSync.diff().length===0",timeout=10000)
  check('and is retried on its own until saved',any(r.get('id')=='req-retry' for r in server()['appstate:requests']['v']) and not ef);cf.close()
  # primeiro dia: ficha sem os campos que os módulos arrumam sozinhos -> nada é recusado e «Complete a sua ficha» grava
  cs=b.new_context();cs.add_cookies([{'name':'gs_test_user','value':'u-ceo','url':U}]);made=cs.request.post(U+'/api/v4-extensions?resource=appstate',data={'changes':[{'key':'employees','sub':'u-tec','rev':server().get('appstate:employees/u-tec',{}).get('rev',0),'value':{'id':'u-tec','name':'SYN Técnico','role':'TECNICO/A','active':True,'clinics':['algarfisio'],'hr':{}}}]}).json();assert made['done'],made;cs.close()
  cg,pg,eg=open_as('u-tec');MINE='appstate:employees/u-tec';deny=[];pg.on('response',lambda r:deny.extend((r.json().get('denied') or []) if r.request.method=='POST' and 'appstate' in r.url and r.ok else []))
  pg.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k)),e=s.employees['u-tec'];e.specialties=['SYN Fisioterapia'];e.specialtyIds=['syn'];localStorage.setItem(k,JSON.stringify(s))}",K);pg.wait_for_timeout(1500)
  check('fields the modules tidy on their own are not sent from the own file',not deny and pg.evaluate("GSServerSync.diff().length")==0)
  pg.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k)),e=s.employees['u-tec'];e.hr={...e.hr,nationality:'Portuguesa'};localStorage.setItem(k,JSON.stringify(s))}",K);pg.wait_for_function("()=>GSServerSync.diff().length===0",timeout=8000)
  check('the first fill of the own file is saved',not deny and server()[MINE]['v']['hr'].get('nationality')=='Portuguesa' and 'specialties' not in server()[MINE]['v'])
  pg.evaluate("App.showView('clock')");pg.wait_for_timeout(500);check('no demonstration wording with a real session','sintétic' not in pg.locator('#clock').inner_text() and not eg);cg.close()
  # duas clínicas (partes do mesmo bloco) ao mesmo tempo: ficam as duas; e novidades que chegam antes de gravar não são tapadas
  api=lambda c,ch:c.request.post(U+'/api/v4-extensions?resource=appstate',data={'changes':ch}).json();ck2=b.new_context();ck2.add_cookies([{'name':'gs_test_user','value':'u-ceo','url':U}]);rev=lambda k:server().get('appstate:'+k,{}).get('rev',0)
  LED=lambda *r:{'revision':0,'categories':[],'products':[],'suppliers':[],'balances':[],'movements':[],'requests':list(r),'orders':[],'priceHistory':[],'receipts':{},'minSnooze':{}}
  assert api(ck2,[{'key':'stockLedgers','rev':rev('stockLedgers'),'value':{'algarfisio':LED(),'outra':LED()}},{'key':'vacationAdmin','rev':rev('vacationAdmin'),'value':{'a':1}}])['done']
  # os dois passos seguem antes dos 0,7 s em que o programa junta alterações: o colega grava sempre primeiro
  cm,pm,em=open_as('u-ceo')
  PEER="async ch=>{await fetch('/api/v4-extensions?resource=appstate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({changes:[ch]})})}"
  pm.evaluate("async([k,ch])=>{const s=JSON.parse(localStorage.getItem(k));s.stockLedgers.algarfisio.requests.push({id:'r-aqui'});localStorage.setItem(k,JSON.stringify(s));await("+PEER+")(ch)}",[K,{'key':'stockLedgers','rev':rev('stockLedgers'),'value':{'algarfisio':LED(),'outra':LED({'id':'r-outra'})}}])
  pm.wait_for_function("()=>GSServerSync.diff().length===0",timeout=8000);led=server()['appstate:stockLedgers']['v'];check('two clinics saving stock at the same moment keep both',[r['id'] for r in led['algarfisio']['requests']]==['r-aqui'] and [r['id'] for r in led['outra']['requests']]==['r-outra'])
  pm.evaluate("async([k,ch])=>{const s=JSON.parse(localStorage.getItem(k));s.vacationAdmin={...s.vacationAdmin,aqui:2};localStorage.setItem(k,JSON.stringify(s));await("+PEER+")(ch);await GSServerSync.pull()}",[K,{'key':'vacationAdmin','rev':rev('vacationAdmin'),'value':{'a':1,'colega':3}}]);pm.wait_for_timeout(2500)
  check('news arriving before a save are never written over',server()['appstate:vacationAdmin']['v'].get('colega')==3 and not em);cm.close();ck2.close()
  # comprovativo de uma baixa: o ficheiro vai para o arquivo privado e nos dados partilhados fica só a referência
  ct,pt,et=open_as('u-tec');msgs=[];pt.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
  pt.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.leave=(s.leave||[]).concat([{id:'baixa-1',employeeId:'u-tec',userId:'u-tec',createdBy:'u-tec',clinicId:'algarfisio',type:'Baixa',start:'2026-12-21',end:'2026-12-22',days:['2026-12-21','2026-12-22'],status:'Pendente'}]);localStorage.setItem(k,JSON.stringify(s))}",K);pt.wait_for_function("()=>GSServerSync.diff().length===0",timeout=8000)
  size=pt.evaluate('''async()=>{HRLeaveUIV4.open('baixa-1');const c=document.createElement('canvas');c.width=c.height=1300;const g=c.getContext('2d'),d=g.createImageData(1300,1300);for(let i=0;i<d.data.length;i+=65536)crypto.getRandomValues(d.data.subarray(i,i+65536));for(let i=3;i<d.data.length;i+=4)d.data[i]=255;g.putImageData(d,0,0);const f=new File([await new Promise(ok=>c.toBlob(ok,'image/png'))],'baixa.png',{type:'image/png'}),t=new DataTransfer();t.items.add(f);document.getElementById('leaveProofFile').files=t.files;document.querySelector('[data-leave-action=proof]').click();return f.size}''')
  pt.wait_for_function("k=>JSON.parse(localStorage.getItem(k)).leave.find(x=>x.id==='baixa-1')?.document&&GSServerSync.diff().length===0",arg=K,timeout=15000);d=next(x for x in server()['appstate:leave']['v'] if x['id']=='baixa-1')['document']
  check('a big phone photo is accepted as proof and kept out of the shared data',size>3*1024*1024 and str(d.get('storageDocumentId','')).startswith('hrdoc-') and 'dataUrl' not in d and not msgs)
  pt.locator('[data-leave-action=proof-open]').click();pt.locator('#gsDocViewer img.gs-docview-page').wait_for(timeout=8000);check('the proof opens again inside the program',not et);ct.close()
  # muita coisa por enviar segue por partes; um registo enorme é retirado com aviso e não trava o resto
  cz,pz,ez=open_as('u-ceo');sent=[];pz.on('request',lambda r:sent.append(len(r.post_data or '')) if r.method=='POST' and 'appstate' in r.url else None)
  pz.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k)),r=(id,n)=>({id,name:'SYN',clinic:'algarfisio',stage:'Novo pedido',created:new Date().toISOString(),note:'x'.repeat(n)});s.requests=s.requests.concat([r('p1',1.5e6),r('p2',1.5e6),r('p3',1.5e6),r('enorme',4e6)]);s.vacationAdmin={...s.vacationAdmin,depois:1};localStorage.setItem(k,JSON.stringify(s))}",K)
  pz.wait_for_function("()=>GSServerSync.diff().length===0",timeout=20000);ids={x['id'] for x in server()['appstate:requests']['v']}
  check('big sends go in parts and an oversized record does not block the others',{'p1','p2','p3'}<=ids and 'enorme' not in ids and server()['appstate:vacationAdmin']['v'].get('depois')==1 and max(sent)<3.5e6 and not ez)
  check('the person is told about the oversized record','grande demais' in pz.locator('#gsSyncNotice').inner_text());cz.close()
  # sem sessão: continua demonstração
  cd=b.new_context();pd=cd.new_page();pd.goto(U+'/index.html');pd.wait_for_function('window.App');pd.wait_for_timeout(1500)
  check('without a session the app stays in demonstration',pd.evaluate("document.documentElement.dataset.sync")!='server')
  b.close()
finally:
 srv.terminate();(OUT/'server-sync-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
