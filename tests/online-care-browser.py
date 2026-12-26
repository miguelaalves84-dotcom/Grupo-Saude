"""Consultas online: a gestão ativa a clínica → Call Center marca → confirma o pagamento → o médico vê os exames, entra na videochamada e
termina → apaga os exames. Médico de fora só vê este separador. Página do utente: por pagar, enviar exames e videochamada.
Computador e telemóvel."""
import os,json,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/online-care'));OUT.mkdir(parents=True,exist_ok=True)
ROOT=Path(__file__).resolve().parent.parent
cases=[]
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
def st(p):return json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
H='#onlinecareContent ';D='#ocDialog ';CODE='A'*28
def site_page(visit):
 js="const SR=require('./lib/site-render'),v=JSON.parse(process.argv[1]);const c={clinics:[{id:'a',name:'Clínica A',city:'Faro',phone:'289 000 000',email:'',address:'Rua A',hours:'',specialties:['Fisioterapia'],gallery:[],social:{},geo:{}}],staff:[],specialties:[],agreements:[],jobs:[],articles:[],sellers:[],products:[],reviews:[],settings:{name:'Grupo Saúde'}};process.stdout.write(SR.page(require('./lib/site-template'),c,'/consulta/"+CODE+"','https://site.invalid',{visit:v}).html)"
 return subprocess.run(['node','-e',js,json.dumps(visit)],cwd=ROOT,capture_output=True,text=True,check=True).stdout
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',locale='pt-PT',timezone_id='Europe/Lisbon');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
   p.goto(URL);p.wait_for_function('window.GSOnlineCare&&window.OnlineCareV4&&window.CEOReservedAreaV4&&window.App')
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;s.onlineConsults=[];delete s.onlineSettings;s.attentionRead={};const cl=s.clinics.find(c=>c.id==='abranfir');
    for(const id of ['test_med','med_fora']){const u=s.users.find(x=>x.id===id)||(s.users.push({id,name:'Médico de Fora',email:'fora@exemplo.invalid',role:'MEDICO/A',active:true}),s.users.at(-1));u.clinics=['abranfir'];s.employees=s.employees||{};s.employees[id]={...s.employees[id],id,name:u.name,role:u.role,clinics:['abranfir'],active:true,hr:{...s.employees[id]?.hr,percentageRate:60,onlineCare:id==='med_fora'?'only':''}}}
    localStorage.setItem(k,JSON.stringify(s))}''',K)
   p.reload();p.wait_for_function('window.OnlineCareV4&&window.App')
   def as_user(uid):p.evaluate('id=>CEOReservedAreaV4.select(id)',uid);p.wait_for_timeout(250)
   def nav(v='onlinecare'):return p.evaluate('v=>{const b=document.querySelector(`#nav [data-view="${v}"]`);return !!b&&b.dataset.permissionVisible==="1"}',v)
   def view():p.evaluate('App.showView("onlinecare")');p.wait_for_selector(H+'[data-oc-sec="next"]')
   def shot(n):p.wait_for_timeout(350);p.screenshot(path=str(OUT/f'{n}-{device}.png'))
   def row(sec):p.locator(H+f'[data-oc-sec="{sec}"] .gs-cl-row').first.click();p.wait_for_selector('#ocDialog[open] .oc-view')
   def close():p.click(D+'[data-oc-act="close"]');p.wait_for_timeout(150)
   # quem vê
   as_user('test_med');check('médico sem «Dá consultas online» não vê o separador',not nav())
   as_user('test_adm');check('administrativa não vê o separador',not nav())
   as_user('test_call');check('Call Center vê o separador',nav())
   # ficha do médico
   as_user('u1');p.evaluate("HRMasterV4.open('test_med')");p.wait_for_selector('#hrOnlineCare',state='attached')
   check('ficha do médico tem «Dá consultas online?»',p.evaluate("()=>{const e=document.getElementById('hrOnlineCare');return !document.getElementById('hrOnlineCareBlock').hidden&&e.options.length===3}"))
   p.evaluate('''k=>{document.getElementById('modal')?.close();const s=JSON.parse(localStorage.getItem(k));s.employees.test_med.hr.onlineCare='yes';localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new Event('gs:state-changed'))}''',K)
   # ativar a clínica
   view();p.click(H+'[data-oc-act="setup"]');f=D+'[data-oc-setup="abranfir"] ';p.wait_for_selector(f)
   p.check(f+'[name=on]');p.click(f+'button');check('não ativa sem o registo na ERS','ERS' in p.locator(f+'.oc-err').inner_text())
   p.check(f+'[name=ers]');p.fill(f+'[name=mbway]','912000000');p.fill(f+'[name=iban]','PT50000201231234567890154');p.fill(f+'[name=holder]','Grupo Saúde');p.click(f+'button');p.wait_for_function("document.querySelector('[data-oc-setup=\"abranfir\"] button').textContent.includes('Guardado')")
   check('clínica ativa',st(p)['onlineSettings']['clinics']['abranfir']['on'] is True);shot('1-clinica');close()
   # marcar
   as_user('test_call');view();check('Call Center não vê «Clínicas e pagamento»',p.locator(H+'[data-oc-act="setup"]').count()==0)
   p.click(H+'[data-oc-act="new"]');p.wait_for_selector('#ocForm');check('só os médicos com consultas online',p.locator('#ocForm [name=doctorId] option').count()==3)
   day=p.evaluate("()=>{const d=new Date(Date.now()+864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}")
   for k,v in {'patient':'Maria Exemplo','phone':'912345678','date':day,'time':'10:30','price':'40,00','meet':'https://mau.example/x'}.items():p.fill(f'#ocForm [name={k}]',v)
   p.select_option('#ocForm [name=doctorId]','test_med');p.click('#ocForm [type=submit]');check('recusa ligações que não são do Google Meet','Google Meet' in p.locator('#ocErr').inner_text())
   p.fill('#ocForm [name=meet]','https://meet.google.com/abc-defg-hij');shot('2-marcar');p.click('#ocForm [type=submit]');p.wait_for_selector('#ocDialog .oc-view')
   x=st(p)['onlineConsults'][0];check('consulta marcada e por pagar',x['paid'] is None and x['priceCents']==4000 and len(x['code'])==28)
   p.evaluate("()=>{window.__wa='';window.open=u=>{window.__wa=decodeURIComponent(u);return null}}");p.click(D+'[data-oc-act="whats"]');wa=p.evaluate('window.__wa')
   check('mensagem com MB WAY, transferência e ligação do utente',all(t in wa for t in ['wa.me/351912345678','MB WAY: 912000000','PT50000201231234567890154','/consulta/'+x['code'],'40,00 €']) and 'Exemplo' not in wa,wa);shot('3-por-pagar')
   p.click(D+'[data-oc-act="remind"]');wa=p.evaluate('window.__wa');check('lembrete por WhatsApp na véspera, com a ligação e os dados para pagar','Lembramos que a sua consulta online' in wa and '/consulta/'+x['code'] in wa and 'MB WAY: 912000000' in wa and 'Exemplo' not in wa,wa);check('sem email, a ficha pede o lembrete por WhatsApp','Sem email' in p.locator(D).inner_text());close()
   as_user('test_med');view();row('unpaid');check('médico não vê o telemóvel nem confirma pagamentos','912345678' not in p.locator(D).inner_text() and p.locator(D+'[data-oc-act="pay"],'+D+'[data-oc-act="finish"]').count()==0);close()
   as_user('test_call');view();row('unpaid');p.click(D+'[data-oc-act="pay"]');check('pagamento pede a forma','MB WAY' in p.locator('#ocErr').inner_text());p.select_option('#ocMethod','MB WAY');p.click(D+'[data-oc-act="pay"]');p.wait_for_selector(D+'.oc-tag.ok')
   close();check('passa para «Próximas»',p.locator(H+'[data-oc-sec="next"] .gs-cl-row').count()==1)
   row('next');check('ficha avisa que o utente ainda não aceitou','ainda não aceitou' in p.locator(D).inner_text());close()
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k)),x=s.onlineConsults[0];x.care={at:'2026-12-20T10:32:00.000Z',priceCents:x.priceCents,version:'t'};x.updatedAt=new Date().toISOString();localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new Event('gs:state-changed'))}''',K)
   # exames recebidos e hora da consulta
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k)),x=s.onlineConsults[0];x.files=[{id:'f1',name:'analises-dezembro.pdf',mime:'application/pdf',size:820000},{id:'f2',name:'radiografia.jpg',mime:'image/jpeg',size:1900000}];x.updatedAt=new Date().toISOString();localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new Event('gs:state-changed'))}''',K)
   row('next');t=p.locator(D).inner_text();check('quem marca vê quantos exames há, sem os abrir','2 exames recebidos' in t and p.locator(D+'[data-oc-file]').count()==0);shot('4-paga');close()
   as_user('test_med');items=p.evaluate('()=>(window.AttentionUIV4?.items?.()||[]).map(x=>x.kind)');check('sino do médico: consulta nova e exames','online-new' in items and 'online-exams' in items,items)
   view();row('next');check('médico vê os exames e a videochamada',p.locator(D+'[data-oc-file]').count()==2 and p.locator(D+'.oc-link').get_attribute('href')=='https://meet.google.com/abc-defg-hij');shot('5-medico')
   if device=='desktop':
    p.evaluate("()=>{window.__op=[];window.__real=window.open;window.open=(u,n,f)=>{const w={closed:false,n:0,focus(){this.n++}};window.__op.push([u,n,f,w]);return w}}")
    go_btn=p.locator(D+'[data-oc-meet]');check('botão «Iniciar consulta»',go_btn.inner_text()=='Iniciar consulta');go_btn.click();r=p.evaluate("()=>({u:__op[0][0],f:__op[0][2],o:__op[0][3].opener,left:document.getElementById('ocDialog').getBoundingClientRect().left+screenX})")
    w=int(r['f'].split('width=')[1].split(',')[0]);check('o Meet abre ao lado, sem tapar a ficha',r['u']=='https://meet.google.com/abc-defg-hij' and 'popup' in r['f'] and w<=max(560,r['left']+1) and r['o'] is None,r)
    go_btn.click();check('carregar outra vez volta à mesma janela',p.evaluate('()=>__op.length===1&&__op[0][3].n===1'))
    p.evaluate("()=>{__op[0][3].closed=true;window.open=()=>null}");x=p.evaluate("()=>{const a=document.querySelector('[data-oc-meet]');let d;const h=e=>{d=e.defaultPrevented;e.preventDefault()};addEventListener('click',h,{once:true});a.click();return d}");check('janela bloqueada: abre num separador',x is False);p.evaluate('()=>{window.open=__real}')
   else:
    x=p.evaluate("()=>{const a=document.querySelector('[data-oc-meet]');let d;addEventListener('click',e=>{d=e.defaultPrevented;e.preventDefault()},{once:true});a.click();return d}");check('telemóvel: segue a ligação normal',x is False)
   check('médico vê a data e a hora em que o utente aceitou','20/12/2026 às 10:32' in p.locator(D).inner_text() and 'ainda não aceitou' not in p.locator(D).inner_text())
   p.click(D+'[data-oc-act="finish"]');check('não termina antes da hora','ainda não começou' in p.locator('#ocErr').inner_text())
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k)),x=s.onlineConsults[0];x.startsAt=new Date(Date.now()-6e5).toISOString();x.updatedAt='z';localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new Event('gs:state-changed'))}''',K)
   p.click(D+'[data-oc-act="finish"]');check('terminar exige o relatório','relatório' in p.locator('#ocErr').inner_text());p.check('#ocReport');p.click(D+'[data-oc-act="finish"]');p.wait_for_selector(D+'[data-oc-act="erase"]')
   check('terminada: diz quando os exames são apagados','São apagados em' in p.locator(D).inner_text());shot('6-terminada')
   p.click(D+'[data-oc-act="erase"]');p.wait_for_function("document.querySelector('#ocDialog').innerText.includes('Exames apagados em')");check('o médico apaga antes do prazo',st(p)['onlineConsults'][0]['files']==[]);close()
   check('mês: parte do médico pela percentagem da ficha','24,00 €' in p.locator('.oc-totals').inner_text());shot('7-lista-medico')
   # médico de fora
   as_user('med_fora');vis=p.evaluate('()=>[...document.querySelectorAll("#nav [data-view]")].filter(b=>b.dataset.permissionVisible==="1").map(b=>b.dataset.view)');check('médico de fora só vê «Consultas online»',vis==['onlinecare'],vis);check('e não abre outros ecrãs',p.evaluate('App.showView("clock")') is False);check('abre logo nesse ecrã',p.evaluate('document.querySelector(".view.active")?.id')=='onlinecare')
   view();check('não vê consultas de outros médicos',p.locator(H+'.gs-cl-row').count()==0);shot('8-medico-fora')
   check('sem sobreposição lateral',p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'));check('sem erros no programa',not errs,errs);c.close()
   # página do utente
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',locale='pt-PT',service_workers='block');p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));sent=[];care=[];AT='2026-12-20T10:32:00.000Z';cur={'html':''}
   V={'code':CODE,'ok':True,'clinic':'a','doctor':'Dra. Ana Exemplo','startsAt':'2027-01-15T10:30:00.000Z','minutes':20,'priceCents':4000,'accepted':'','paid':False,'meet':'','files':0,'max':10}
   def route(r):
    u=r.request.url
    if '/consulta/' in u and 'api' not in u:return r.fulfill(status=200,content_type='text/html; charset=utf-8',body=cur['html'])
    if 'resource=site-care' in u:care.append(r.request.post_data_json);cur['html']=site_page({**V,'accepted':AT});return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'accepted':AT}))
    if 'resource=site-exam' in u:sent.append(r.request.post_data_json);return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'files':len(sent)}))
    return r.abort()
   c.route('**/*',route)
   def go(**x):cur['html']=site_page({**V,**x});p.goto('https://site.invalid/consulta/'+CODE);p.wait_for_selector('h1');p.wait_for_timeout(300)
   go(ok=False,reason='missing');check('utente: ligação errada',"não é válida" in p.locator('body').inner_text())
   go();t=p.locator('body').inner_text();check('utente lê antes de aceitar: preço, presencial, acompanhante, gravação',all(x in t for x in ['40,00 €','consulta presencial','acompanhante','não é gravada']) and p.locator('#gsExams').count()==0)
   shot('9a-utente-aceitar');p.click('#gsCare [type=submit]');check('sem a caixa marcada não aceita',care==[]);p.check('#gsCare [name=consent]');p.click('#gsCare [type=submit]');p.wait_for_selector('text=Aceitou a consulta online em');check('aceita com o preço que leu',care[0]['consent'] is True and care[0]['priceCents']==4000 and '20/12/2026' in p.locator('body').inner_text())
   go(paid=True);check('paga mas não aceite: sem exames nem videochamada',p.locator('#gsCare').count()==1 and p.locator('#gsExams').count()==0)
   go(accepted=AT);check('utente por pagar: sem envio nem videochamada',"Falta confirmar o pagamento" in p.locator('body').inner_text() and p.locator('#gsExams').count()==0);shot('9-utente-por-pagar')
   go(paid=True,accepted=AT,meet='https://meet.google.com/abc-defg-hij');p.set_input_files('#gsExams [name=files]',[{'name':'analises.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4 x'},{'name':'rx.png','mimeType':'image/png','buffer':b'\x89PNG\r\n\x1a\nx'}]);p.check('#gsExams [name=consent]');p.click('#gsExams [type=submit]');p.wait_for_function("document.getElementById('gsExamsMsg').textContent.includes('Já recebemos 2')")
   check('utente envia os exames com autorização',len(sent)==2 and all(s['consent'] is True and s['code']==CODE for s in sent) and sent[0]['dataUrl'].startswith('data:application/pdf;base64,'))
   check('utente entra na videochamada',p.locator('a[href="https://meet.google.com/abc-defg-hij"]').is_visible());shot('10-utente');check('página do utente sem erros e sem sobreposição',not errs and p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),errs);c.close()
 finally:b.close()
(OUT/'online-care-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
print(json.dumps({'passed':sum(x['passed'] for x in cases),'total':len(cases)}))
