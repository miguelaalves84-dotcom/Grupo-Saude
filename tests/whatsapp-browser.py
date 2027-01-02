"""Call Center › WhatsApp (IA): rascunhos por aprovar, corrigir e enviar com pedido de consulta, passar ao call center, modo só CEO/Administração."""
import json,os
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');cases=[];scope={}
def check(n,v):
 cases.append({**scope,'case':n,'passed':bool(v)});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
NOW='2026-12-05T10:00:00.000Z'
def data(can=True):return{'configured':True,'aiReady':True,'mode':'supervised','canConfigure':can,'examples':12,'pending':1,'conversations':[
 {'id':'c1','phone':'351912345678','name':'SYN Maria','status':'ia','reason':'','urgent':False,'requestId':'','updatedAt':NOW,'inWindow':True,'messages':[{'id':'m1','dir':'in','text':'Queria marcar fisioterapia','at':NOW}],
  'draft':{'text':'Olá! Em que clínica prefere?','intent':'new_booking','complete':False,'booking':{'name':'SYN Maria','clinic':'','specialty':'Fisioterapia','when':'','period':'','insurance':''}}},
 {'id':'c2','phone':'351911111111','name':'SYN Rui','status':'callcenter','reason':'Outro assunto','urgent':False,'requestId':'','updatedAt':NOW,'inWindow':True,'messages':[{'id':'m2','dir':'in','text':'Resultado das análises?','at':NOW}],'draft':None}]}
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
  scope={'device':device};ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile');p=ctx.new_page();errors=[];sent=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:(errors.append('dialog:'+d.message) if d.type=='alert' else None,d.accept('SYN não é pedido novo') if d.type=='prompt' else d.accept()))
  def route(r):
   body=json.loads(r.request.post_data or '{}');sent.append(body)
   if body.get('action')=='list':return r.fulfill(status=200,content_type='application/json',body=json.dumps(data()))
   if body.get('action')=='settings':return r.fulfill(status=409,content_type='application/json',body=json.dumps({'error':'Aprove pelo menos 10 respostas no modo supervisionado antes de ligar o automático.'}))
   return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'requestId':'r1' if body.get('createRequest') else ''}))
  p.route('**/api/v4-extensions?resource=whatsapp',route)
  p.goto(URL);p.wait_for_function('window.WhatsAppV4')
  p.evaluate("""()=>{const k='grupo_saude_v4_demo_2',s=JSON.parse(localStorage.getItem(k));s.clinics=[{id:'faro',name:'SYN Clínica Faro',active:true}];localStorage.setItem(k,JSON.stringify(s))}""")
  p.evaluate('WhatsAppV4.open()');p.wait_for_selector('[data-wa-approve=c1]')
  check('mostra o rascunho por aprovar com a conversa','Queria marcar fisioterapia' in p.locator('#modalBody').inner_text() and p.locator('[data-wa-id=c2]').count()==0)
  check('explica as regras (só novos pedidos; resto no call center)','só trata' in p.locator('#modalBody details').first.text_content())
  f=p.locator('[data-wa-approve=c1]');f.locator('[name=text]').fill('Olá Maria! Fica na Clínica de Faro; o call center liga hoje.');f.locator('[name=clinic]').select_option('faro');f.locator('[name=createRequest]').check();f.locator('[name=note]').fill('SYN ser breve')
  f.locator('button[type=submit]').click();p.wait_for_function('document.querySelector(".rhm-toast")')
  a=[x for x in sent if x.get('action')=='approve'][0]
  check('aprovar envia o texto corrigido, a clínica e cria o pedido',a['text'].startswith('Olá Maria!') and a['booking']['clinic']=='faro' and a['createRequest'] is True and a['note']=='SYN ser breve')
  p.locator('[data-wa-reject=c1]').click();p.wait_for_timeout(300)
  check('não responder passa ao call center com a razão',any(x.get('action')=='reject' and x.get('note')=='SYN não é pedido novo' for x in sent))
  p.locator('[data-wa-tab=callcenter]').click();check('separador do call center mostra outros assuntos','Resultado das análises' in p.locator('#modalBody').inner_text())
  p.locator('#modalBody details summary').first.click();p.locator('[data-wa-mode=auto]').click();p.wait_for_timeout(300)
  check('erro do servidor no modo é mostrado',any('10 respostas' in e for e in errors));errors[:]=[e for e in errors if not e.startswith('dialog:')]
  check('cabe no ecrã',p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
  check('sem erros',not errors);ctx.close()
 b.close()
print(json.dumps({'passed':len(cases),'total':len(cases)}))
