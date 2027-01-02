"""Documentos por classificar (sessão real): a fila chega do servidor; o CEO vê no Hoje, abre, confirma a sugestão e
o recibo fica colocado (PDF continua no servidor, passa a ser da pessoa); recusar pede motivo e chama o servidor;
com sessão real os PDFs carregados no Financeiro vão para o servidor e abrem a partir dele."""
import os,json,base64
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
VIDEO=os.environ.get('GS_TEST_VIDEO')
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
PDF=b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'
srv={'files':{},'calls':[]}
def queue_item(i,kind,emp,name,certain=True,fields=None):
 return {'id':i,'kind':kind,'owner':None,'name':name,'mime':'application/pdf','size':len(PDF),'at':'2026-12-01T10:00:00Z','queue':True,'source':'email','from':'Contabilidade <conta@exemplo.pt>','subject':'Documentos','suggestion':{'kind':kind,'employeeId':emp,'employeeName':'Técnico de teste' if emp else None,'fields':fields or {},'reasons':[] if certain else ['Nenhum NIF de colaborador ativo encontrado.'],'certain':certain}}
srv['files']['findoc-mail-aaaa1111']=queue_item('findoc-mail-aaaa1111','payslip','test_tec','recibo-janeiro.pdf',True,{'month':1,'year':2026,'value':'1000.5'})
srv['files']['findoc-mail-bbbb2222']=queue_item('findoc-mail-bbbb2222','invoice',None,'publicidade.pdf',False)
def handle(route):
 req=route.request;u=req.url;res=u.split('resource=')[1].split('&')[0];body=json.loads(req.post_data or '{}') if req.method=='POST' else {}
 srv['calls'].append((res,body.get('id') if body else u.split('id=')[-1],body))
 if res=='findoc-queue':return route.fulfill(status=200,content_type='application/json',body=json.dumps({'items':[f for f in srv['files'].values() if f.get('queue')]}))
 if res=='findoc-get':
  i=u.split('id=')[1];f=srv['files'].get(i)
  if not f:return route.fulfill(status=404,content_type='application/json',body=json.dumps({'error':'Documento não encontrado.'}))
  return route.fulfill(status=200,headers={'content-type':'application/pdf','content-disposition':'inline; filename="'+f['name']+'"'},body=PDF)
 if res=='findoc-put':
  srv['files'][body['id']]={'id':body['id'],'kind':body['kind'],'owner':body.get('owner'),'name':body['name'],'queue':False};return route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'id':body['id']}))
 if res=='findoc-assign':
  f=srv['files'][body['id']];f.update(owner=body['owner'],kind=body.get('kind') or f['kind'],queue=False);return route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True}))
 if res=='findoc-delete':
  srv['files'].pop(body['id'],None);return route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'removed':1}))
 return route.continue_()
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  opts={'viewport':{'width':1280,'height':860}}
  if VIDEO:opts.update(record_video_dir=VIDEO,record_video_size={'width':1280,'height':860})
  c=b.new_context(**opts);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
  p.route('**/api/v4-extensions?resource=findoc-*',handle)
  p.goto(URL);p.wait_for_load_state('networkidle');p.wait_for_timeout(800)  # a página pode recarregar uma vez ao arrancar
  p.wait_for_function('window.FinanceInboxV4&&window.FinanceDemoV4&&window.CEOReservedAreaV4');p.wait_for_timeout(400)
  p.evaluate(f"""()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.authMode='real';s.currentUser='u1';delete s.ceoViewingAs;localStorage.setItem('{K}',JSON.stringify(s))}}""")
  p.evaluate("FinanceInboxV4.refresh()");p.wait_for_timeout(500);p.evaluate("App.showView('today')");p.wait_for_timeout(500)
  check('no Hoje aparece «2 documentos por classificar»','2 documentos por classificar' in p.locator('body').inner_text())
  p.locator('[data-today-docs]').first.click();p.wait_for_timeout(600);m=p.locator('#modal')
  check('abre «Documentos por classificar» com os 2 documentos',m.is_visible() and m.locator('.fi-item').count()==2)
  check('lista compacta: cada documento é uma linha com o nome e a data',m.locator('.gs-cl-row').count()==2 and 'Sugestão' not in m.locator('.gs-cl-row').first.inner_text())
  check('mostra a sugestão sem dúvidas e a com dúvidas (dentro da ficha)','Sugestão sem dúvidas' in m.text_content() and 'Com dúvidas' in m.text_content())
  p.wait_for_timeout(800)
  m.locator('[data-gs-cl-key="fi-findoc-mail-aaaa1111"] [data-gs-cl-open]').click();p.wait_for_timeout(150)
  m.locator('[data-fi-toggle="findoc-mail-aaaa1111"]').click();p.wait_for_timeout(400);f=m.locator('[data-fi-form="findoc-mail-aaaa1111"]')
  check('formulário vem preenchido com a sugestão (recibo, pessoa, janeiro 2026)',f.locator('[name=kind][value=payslip]').is_checked() and f.locator('[name=employeeId]').input_value()=='test_tec' and f.locator('[name=month]').input_value()=='1' and f.locator('[name=year]').input_value()=='2026')
  p.wait_for_timeout(1200)
  p.once('dialog',lambda d:d.accept());f.locator('button[type=submit]').click();p.wait_for_timeout(1200)
  pay=p.evaluate(f"(JSON.parse(localStorage.getItem('{K}')).financeV2?.payslips||[]).find(x=>x.documentId==='findoc-mail-aaaa1111')")
  check('recibo colocado e validado na conta da pessoa, com o PDF do servidor',bool(pay) and pay['employeeId']=='test_tec' and pay['status']=='Validada' and pay['month']==1 and pay['year']==2026)
  check('o servidor passou o documento para a pessoa e tirou-o da fila',srv['files']['findoc-mail-aaaa1111']['owner']=='test_tec' and not srv['files']['findoc-mail-aaaa1111']['queue'])
  check('não houve novo carregamento do PDF (usa o que já estava guardado)',not any(c[0]=='findoc-put' for c in srv['calls']))
  check('a lista fica só com o documento com dúvidas',m.locator('.fi-item').count()==1 and 'colocado na conta' in m.inner_text())
  p.wait_for_timeout(1200)
  p.once('dialog',lambda d:d.accept('Publicidade, não é do Grupo'));m.locator('[data-gs-cl-key="fi-findoc-mail-bbbb2222"] [data-gs-cl-open]').click();p.wait_for_timeout(150);m.locator('[data-fi-reject="findoc-mail-bbbb2222"]').click();p.wait_for_timeout(900)
  rej=[c for c in srv['calls'] if c[0]=='findoc-delete']
  check('recusar pede motivo e pede ao servidor (que faz o backup antes)',len(rej)==1 and rej[0][2].get('reason')=='Publicidade, não é do Grupo')
  check('fila vazia',m.locator('.fi-item').count()==0 and 'Não há documentos por classificar' in m.inner_text())
  p.wait_for_timeout(1200)
  p.evaluate("document.getElementById('modal').close()")
  b64=base64.b64encode(PDF.replace(b'%%EOF',b'% fev\n%%EOF')).decode()
  # Falhou duas vezes na bateria neste passo com «Execution context was destroyed» sem se saber porquê: o Playwright 1.56 usa essa
  # mensagem para vários erros. Se voltar a falhar, diz se a página navegou mesmo (a marca desaparece) e se o recibo ficou gravado.
  navs=[];p.on('framenavigated',lambda f:navs.append(f.url));p.evaluate("window.__marca=1")
  try:
   up=p.evaluate(f"FinanceDemoV4.call('receipt-upload',{{employeeId:'test_tec',month:2,year:2026,documentDate:'2026-02-28',document:{{name:'fev.pdf',dataUrl:'data:application/pdf;base64,{b64}'}}}})")
  except Exception:
   p.wait_for_timeout(1500)
   print('DIAGNOSTICO',json.dumps({'navegacoes':navs,'marca':p.evaluate("window.__marca||0"),'puts':sum(c[0]=='findoc-put' for c in srv['calls']),'recibos':p.evaluate(f"(JSON.parse(localStorage.getItem('{K}')).financeV2?.payslips||[]).length"),'erros':errs}),flush=True);raise
  puts=[c for c in srv['calls'] if c[0]=='findoc-put']
  check('com sessão real, carregar um recibo guarda o PDF no servidor (dono = a pessoa)',len(puts)==1 and puts[0][2]['kind']=='payslip' and puts[0][2]['owner']=='test_tec' and up['documentId'].startswith('findoc-'))
  doc=p.evaluate(f"FinanceDemoV4.call('document',{{id:'findoc-mail-aaaa1111'}})")
  check('abrir o documento vem do servidor (funciona em qualquer aparelho)',doc['dataUrl'].startswith('data:application/pdf') and doc['name']=='recibo-janeiro.pdf')
  check('sem erros na página',not errs)
 finally:
  c.close();b.close()
print(json.dumps({'passed':len(results),'scope':'Documentos por classificar e PDFs no servidor'}))
