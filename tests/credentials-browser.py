"""Credenciais (menu Operação): administrativa pede → CEO recusa campo a campo → administrativa corrige só o que ficou errado →
CEO aprova (número ABR-2026-0001) → folha A4 em PDF com os dados → anular. Quem vê o menu, avisos no sino e prazos. Computador e telemóvel."""
import os,json,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/credentials'));OUT.mkdir(parents=True,exist_ok=True)
cases=[]
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
def st(p):return json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
H='#credentialsContent '
PDF_TEXT='''async()=>{const s=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')),x=s.credentials.items.find(i=>i.number);const bytes=await CredentialsV4.pdfBytes(s,x);
 const pdfjs=await import(new URL('vendor/pdf.min.mjs',location.href).href);pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href;
 const doc=await pdfjs.getDocument({data:bytes}).promise,pg=await doc.getPage(1),tc=await pg.getTextContent(),vp=pg.getViewport({scale:1});return{pages:doc.numPages,w:Math.round(vp.width),h:Math.round(vp.height),text:tc.items.map(i=>i.str).join(' ')}}'''
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];msgs=[];reply=['Erro no nome do utente'];p.on('pageerror',lambda e:errs.append(str(e)))
   p.on('dialog',lambda d:(msgs.append(d.message),d.accept(reply[0]) if d.type=='prompt' else d.accept()))
   p.clock.install(time=datetime.datetime(2026,12,14,10,0,tzinfo=datetime.timezone.utc))
   p.goto(URL);p.wait_for_function('window.GSCredentialsCore&&window.CredentialsV4&&window.CEOReservedAreaV4&&window.App')
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;delete s.credentials;s.attentionRead={};
    s.agreements={abranfir:[{id:'ag-adse',name:'ADSE',active:true,lines:[]},{id:'ag-medis',name:'Médis',active:true,lines:[]},{id:'ag-old',name:'Acordo antigo',active:false,lines:[]}],loures:[{id:'ag-mult',name:'Multicare',active:true,lines:[]}]};
    const cl=s.clinics.find(c=>c.id==='abranfir');cl.address='Praceta do Chafariz 99B, 2200-235 Abrantes';cl.phones=['241 371 715'];cl.email='abranfir@exemplo.invalid';localStorage.setItem(k,JSON.stringify(s))}''',K)
   p.reload();p.wait_for_function('window.CredentialsV4&&window.App')
   def as_user(uid):p.evaluate(f'CEOReservedAreaV4.select("{uid}")');p.wait_for_timeout(250)
   def open_view():p.evaluate('App.showView("credentials")');p.wait_for_selector(H+'[data-cred-sec="pending"]')
   def nav_visible():return p.evaluate('()=>{const b=document.querySelector(\'#nav [data-view="credentials"]\');return !!b&&b.dataset.permissionVisible==="1"}')
   # quem vê
   as_user('test_med');check('médico não vê «Credenciais» no menu',not nav_visible())
   as_user('test_call');check('Call Center não vê «Credenciais» no menu',not nav_visible())
   as_user('test_adm');check('administrativa vê «Credenciais» no menu da Operação',nav_visible())
   D='#credDialog '
   def open_row(sec,name=None):
    loc=p.locator(H+f'[data-cred-sec="{sec}"] .cred-row')
    if name:loc=loc.filter(has_text=name)
    loc.first.click();p.wait_for_selector('#credDialog[open] .cred-view')
   def close_dlg():
    if p.locator('#credDialog[open]').count():p.click(D+'[data-cred-act="close"]');p.wait_for_timeout(150)
   # pedir (janela)
   open_view();p.click(H+'[data-cred-act="new"]');p.wait_for_selector('#credDialog[open] #credForm')
   check('«Pedir credencial» abre numa janela',p.locator('#credDialog[open] #credDlgTitle').inner_text()=='Pedir credencial')
   check('subsistema: só os acordos ativos da clínica',p.locator('#credAgreement option').all_inner_texts()==['Escolher…','ADSE','Médis'],p.locator('#credAgreement option').all_inner_texts())
   check('5 linhas de tratamento com nº de sessões',p.locator(D+'[data-cred-f="text"]').count()==5 and p.locator(D+'[data-cred-f="sessions"]').count()==5)
   p.click(D+'[data-cred-act="send"]');p.wait_for_timeout(200)
   check('sem dados: explica o que falta e não envia','nome do utente' in p.locator('#credErr').inner_text() and not (st(p).get('credentials') or {}).get('items'))
   p.fill('#credPatient','Maria Teste Sintética');p.select_option('#credAgreement','ag-adse')
   p.fill(D+'[data-cred-f="text"][data-i="0"]','Fisioterapia — coluna lombar');p.fill(D+'[data-cred-f="sessions"][data-i="0"]','10')
   p.fill(D+'[data-cred-f="text"][data-i="1"]','Ondas de choque');p.fill(D+'[data-cred-f="sessions"][data-i="1"]','3')
   p.click(D+'[data-cred-act="send"]');p.wait_for_timeout(200)
   check('obriga a dizer se já foi pedido à seguradora','seguradora' in p.locator('#credErr').inner_text())
   p.check(D+'[data-cred-f="ins"][value="0"]');p.click(D+'[data-cred-act="send"]');p.wait_for_selector(H+'[data-cred-sec="pending"] .cred-row')
   check('ao enviar a janela fecha',p.locator('#credDialog[open]').count()==0)
   it=st(p)['credentials']['items'][0]
   check('pedido gravado à espera de aprovação',it['status']=='Pendente' and it['agreementName']=='ADSE' and it['insurerAsked'] is False and it['lines'][1]=={'text':'Ondas de choque','sessions':3})
   rowtxt=' '.join(p.locator(H+'[data-cred-sec="pending"] .cred-row').first.inner_text().split())
   check('no ecrã principal a linha só tem o nome e o subsistema',rowtxt=='Maria Teste Sintética ADSE',rowtxt)
   check('ecrã dividido por estado (recusadas, por aprovar, aprovadas)',[x for x in p.locator(H+'[data-cred-sec]').evaluate_all('e=>e.map(x=>x.dataset.credSec)')]==['fix','pending','approved'])
   # administrativa edita enquanto espera
   open_row('pending');check('carregar no nome abre a ficha completa na janela','Fisioterapia — coluna lombar' in p.locator('#credDialog').inner_text() and 'Pedido à seguradora' in p.locator('#credDialog').inner_text())
   check('administrativa não tem botões de aprovar',p.locator(D+'[data-cred-act="approve"]').count()==0)
   p.click(D+'[data-cred-act="edit"]');p.wait_for_selector('#credDialog #credForm');p.fill(D+'[data-cred-f="sessions"][data-i="0"]','12');p.click(D+'[data-cred-act="send"]');p.wait_for_timeout(300)
   it=st(p)['credentials']['items'][0];check('administrativa edita enquanto está à espera (continua à espera)',it['status']=='Pendente' and it['lines'][0]['sessions']==12 and it['history'][-1]['action']=='Editada')
   # CEO: sino + recusar
   as_user('u1');items=p.evaluate('()=>window.AttentionUIV4?.items?.()||[]')
   check('CEO recebe aviso no sino',any(i.get('kind')=='credential-request' for i in items),[i.get('title') for i in items if 'credential' in str(i.get('kind'))])
   check('o aviso não mostra o nome do utente',not any('Maria' in i.get('title','') for i in items if 'credential' in str(i.get('kind'))))
   open_view();open_row('pending')
   p.click(D+'[data-cred-act="refuse"]');p.wait_for_timeout(200)
   check('recusar sem motivo não deixa',any('motivo' in m for m in msgs) and st(p)['credentials']['items'][0]['status']=='Pendente',msgs[-1:])
   p.locator(D+'[data-cred-ok="line1"]').uncheck();p.locator(D+'[data-cred-why]').fill('Ondas de choque: falta a zona a tratar')
   p.click(D+'[data-cred-act="refuse"]');p.wait_for_timeout(300)
   it=st(p)['credentials']['items'][0]
   check('recusada com motivo, só o tratamento 2 por corrigir',it['status']=='Recusada' and it['review']['wrong']==['line1'] and 'patient' in it['locked'])
   # administrativa corrige
   as_user('test_adm');items=p.evaluate('()=>window.AttentionUIV4?.items?.()||[]')
   check('administrativa recebe aviso «recusada — corrigir»',any(i.get('kind')=='credential-refused' for i in items))
   open_view();check('recusadas aparecem em cima',p.locator(H+'[data-cred-sec]').first.get_attribute('data-cred-sec')=='fix' and p.locator(H+'[data-cred-sec="fix"] .cred-row').count()==1)
   open_row('fix');fx=p.locator('#credDialog').inner_text()
   check('vê o motivo e o que tem de corrigir','falta a zona' in fx and 'Tratamento 2' in fx)
   p.click(D+'[data-cred-act="fix"]');p.wait_for_selector('#credDialog #credForm')
   check('campos validados ficam bloqueados; o errado fica editável',p.locator('#credPatient').is_disabled() and p.locator('#credAgreement').is_disabled() and p.locator(D+'[data-cred-f="text"][data-i="0"]').is_disabled() and p.locator(D+'[data-cred-f="text"][data-i="1"]').is_enabled())
   p.fill(D+'[data-cred-f="text"][data-i="1"]','Ondas de choque — ombro direito');p.click(D+'[data-cred-act="send"]');p.wait_for_selector(H+'[data-cred-sec="pending"] .cred-row')
   it=st(p)['credentials']['items'][0];check('correção volta à aprovação',it['status']=='Pendente' and it['round']==2 and it['patient']=='Maria Teste Sintética')
   # CEO edita e aprova
   as_user('u1');open_view();open_row('pending');p.click(D+'[data-cred-act="edit"]');p.wait_for_selector('#credDialog #credForm')
   check('CEO pode editar tudo antes de aprovar',p.locator('#credPatient').is_enabled());p.fill('#credPatient','Maria Teste Sintética Silva');p.click(D+'[data-cred-act="send"]');p.wait_for_timeout(300)
   it=st(p)['credentials']['items'][0];check('edição do CEO gravada sem mudar o estado',it['patient']=='Maria Teste Sintética Silva' and it['status']=='Pendente')
   open_row('pending');p.click(D+'[data-cred-act="approve"]');p.wait_for_selector(D+'.cred-num')
   it=st(p)['credentials']['items'][0];check('aprovada com número ABR-2026-0001',it['status']=='Aprovada' and it['number']=='ABR-2026-0001',it.get('number'))
   check('aprovada: já não tem «Editar»',p.locator(D+'[data-cred-act="edit"]').count()==0)
   pdf=p.evaluate(PDF_TEXT);t=' '.join(pdf['text'].split())
   check('folha A4 numa página',pdf['pages']==1 and (pdf['w'],pdf['h'])==(595,842),pdf)
   check('PDF tem número, utente, subsistema, tratamentos aprovados e seguradora',all(x in t for x in ['ABR-2026-0001','Maria Teste Sintética Silva','ADSE','Fisioterapia — coluna lombar','Ondas de choque — ombro direito','Pedido à seguradora','Não']),t[:400])
   check('PDF tem dados da clínica, datas e quem pediu/aprovou',all(x in t for x in ['Abranfir','Praceta do Chafariz','241 371 715','Pedido em 14/12/2026','Aprovado em 14/12/2026']),t[:400])
   p.click(D+'[data-cred-act="pdf"]');p.wait_for_selector('#gsDocViewer[open]',timeout=15000);p.wait_for_timeout(500)
   check('abre no visualizador com «Imprimir» e «Descarregar»',p.locator('#gsDocViewer [data-dv-print]').is_visible() and p.locator('#gsDocViewer [data-dv-download]').is_visible())
   p.screenshot(path=str(OUT/f'credentials-pdf-{device}.png'))
   p.evaluate('document.querySelector("#gsDocViewer [data-dv-close]")?.click()');p.wait_for_timeout(200);close_dlg()
   p.screenshot(path=str(OUT/f'credentials-list-{device}.png'))
   # segunda credencial e numeração seguida
   as_user('test_adm');open_view();p.click(H+'[data-cred-act="new"]');p.wait_for_selector('#credDialog #credForm');p.fill('#credPatient','João Teste');p.select_option('#credAgreement','ag-medis');p.fill(D+'[data-cred-f="text"][data-i="0"]','Hidroterapia');p.fill(D+'[data-cred-f="sessions"][data-i="0"]','5');p.check(D+'[data-cred-f="ins"][value="1"]');p.click(D+'[data-cred-act="send"]');p.wait_for_timeout(300)
   as_user('u1');open_view();open_row('pending','João Teste');p.click(D+'[data-cred-act="approve"]');p.wait_for_selector(D+'.cred-num')
   nums=sorted(x.get('number') for x in st(p)['credentials']['items']);check('números seguidos e sem repetir',nums==['ABR-2026-0001','ABR-2026-0002'],nums)
   # anular
   reply[0]='Erro no nome do utente';p.click(D+'[data-cred-act="void"]');p.wait_for_timeout(300)
   x=[i for i in st(p)['credentials']['items'] if i.get('number')=='ABR-2026-0002'][0];check('anular: fica «Anulada» com motivo',x['status']=='Anulada' and x['cancelReason']=='Erro no nome do utente')
   close_dlg();as_user('test_adm');open_view();open_row('approved','João Teste');check('administrativa não pode anular',p.locator(D+'[data-cred-act="void"]').count()==0);close_dlg()
   items=p.evaluate('()=>window.AttentionUIV4?.items?.()||[]');check('administrativa recebe aviso «aprovada — pronta a imprimir»',any(i.get('kind')=='credential-approved' for i in items))
   # prazos
   p.clock.set_fixed_time(datetime.datetime(2027,1,16,10,0,tzinfo=datetime.timezone.utc));open_view();p.evaluate('CredentialsV4.render()')
   check('administrativa: depois de 1 mês já não vê a aprovada',p.locator(H+'[data-cred-sec="approved"] .cred-row').count()==0)
   as_user('u1');open_view();p.evaluate('CredentialsV4.render()');check('CEO: ainda vê (2 meses)',p.locator(H+'[data-cred-sec="approved"] .cred-row').count()==2)
   p.clock.set_fixed_time(datetime.datetime(2027,2,14,10,0,tzinfo=datetime.timezone.utc));p.evaluate('CredentialsV4.render()');p.wait_for_timeout(200)
   x=[i for i in st(p)['credentials']['items'] if i.get('number')=='ABR-2026-0001'][0]
   check('ao fim de 2 meses: apaga nome e tratamentos, fica o número',x['patient']=='' and x['lines']==[] and x['number']=='ABR-2026-0001' and p.locator(H+'[data-cred-sec="approved"] .cred-row').count()==0)
   check('sem erros na página',not errs,errs);c.close()
 finally:b.close()
(OUT/'credentials-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
print(json.dumps({'passed':sum(x['passed'] for x in cases),'total':len(cases)}))
