"""Ensaio das consultas online (só na versão de testes): exemplos prontos, mudar de perfil, página do utente ligada aos mesmos dados.
Confirma também que a construção normal do programa não leva nada do ensaio."""
import os,json,re,shutil,subprocess,tempfile,threading,functools,http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/online-rehearsal'));OUT.mkdir(parents=True,exist_ok=True)
cases=[]
def check(n,v,d=None):cases.append({'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
class Q(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with tempfile.TemporaryDirectory() as tmp:
 d=Path(tmp)/'dist';shutil.copytree(ROOT/'dist',d)
 check('a construção normal não leva o ensaio','ensaio-consultas' not in (d/'index.html').read_text() and not list(d.glob('ensaio-*')))
 subprocess.run(['node','scripts/build-rehearsal.cjs',str(d)],cwd=ROOT,check=True)
 srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(d)));threading.Thread(target=srv.serve_forever,daemon=True).start();B=f'http://127.0.0.1:{srv.server_address[1]}/'
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--no-sandbox'])
  try:
   for dev,w,h in [('desktop',1366,900),('mobile',390,844)]:
    c=b.new_context(viewport={'width':w,'height':h},is_mobile=dev=='mobile',has_touch=dev=='mobile',service_workers='block',locale='pt-PT',timezone_id='Europe/Lisbon');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(B) else r.abort())
    p=c.new_page();p.set_default_timeout(15000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
    p.goto(B+'index.html');p.wait_for_function('window.App&&window.OnlineCareV4');p.wait_for_timeout(300);check(dev+': sem pedir, o programa de testes fica igual',p.locator('#gsEnsaio').count()==0)
    p.goto(B+'index.html?ensaio=consultas-online');p.wait_for_selector('#gsEnsaio');p.wait_for_selector('#onlinecareContent [data-oc-sec="next"] .gs-cl-row')
    st=lambda:json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
    check(dev+': clínicas ativas como se já houvesse registo',all(v['on'] and v['ers'] for v in st()['onlineSettings']['clinics'].values()) and len(st()['onlineSettings']['clinics'])>=4)
    check(dev+': telemóveis que não pertencem a ninguém',all(re.match(r'^9000000\d\d$',x['phone']) for x in st()['onlineConsults']))
    def who(r):
     if p.locator('#gsEnsaio details:not([open])').count():p.click('#gsEnsaio summary')
     p.click(f'#gsEnsaio [data-ensaio="{r}"]');p.wait_for_timeout(500)
    rows=lambda:p.locator('#onlinecareContent .gs-cl-row').count()
    who('call');check(dev+': Call Center marca',p.locator('#onlinecareContent [data-oc-act="new"]').is_visible())
    who('medico');check(dev+': médico só as suas',p.locator('#onlinecareContent [data-oc-act="new"]').count()==0 and rows()>0)
    who('adm');t=p.locator('#onlinecareContent').inner_text();check(dev+': administrativa vê só a sua clínica, sem marcar',rows()>0 and 'Jorge' not in t and 'exame' not in t and p.locator('#onlinecareContent [data-oc-act="new"],#onlinecareContent [data-oc-act="setup"]').count()==0,t[:300])
    p.locator('#onlinecareContent .gs-cl-row',has_text='Rita').click();p.wait_for_selector('#ocDialog .oc-view');a=p.locator('#ocDialog [data-oc-act]').evaluate_all('l=>[...new Set(l.map(x=>x.dataset.ocAct))].sort()');check(dev+': administrativa só reenvia a ligação',a==['close','copy','remind','whats'] or a==['close','copy','whats'],a);check(dev+': administrativa sem exames nem videochamada','Exames' not in p.locator('#ocDialog').inner_text() and p.locator('#ocDialog [data-oc-meet]').count()==0);p.wait_for_timeout(300);p.screenshot(path=str(OUT/f'administrativa-{dev}.png'));p.click('#ocDialog [data-oc-act="close"]')
    who('fora');check(dev+': médico de fora',rows()>0);p.screenshot(path=str(OUT/f'programa-{dev}.png'))
    # próxima consulta: o médico marca, o Call Center cobra
    who('medico');p.locator('#onlinecareContent .gs-cl-row',has_text='Rita').click();p.wait_for_selector('#ocNextDate');day=p.evaluate("()=>{const d=new Date(Date.now()+20*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}")
    p.click('#ocDialog [data-oc-act="next"]');check(dev+': próxima consulta pede o dia','dia e a hora' in p.locator('#ocErr').inner_text());p.fill('#ocNextDate',day);p.fill('#ocNextTime','10:15');p.locator('#ocNextDate').scroll_into_view_if_needed();p.screenshot(path=str(OUT/f'proxima-{dev}.png'));p.click('#ocDialog [data-oc-act="next"]');p.wait_for_selector('#ocDialog >> text=Marcada para')
    check(dev+': não repete a marcação',p.locator('#ocNextDate').count()==0);p.click('#ocDialog [data-oc-act="close"]')
    bell=lambda:p.evaluate("()=>(window.AttentionUIV4?.items?.()||[]).filter(x=>x.kind==='online-collect').length")
    who('call');t=p.locator('#onlinecareContent').inner_text();check(dev+': Call Center vê quando cobrar','Cobrar a ' in t and 'Cobrar hoje' in t and bell()==1,bell());p.locator('#onlinecareContent .gs-cl-row',has_text='Cobrar hoje').click();p.wait_for_selector('#ocMethod');check(dev+': ficha diz para cobrar hoje','Cobre hoje' in p.locator('#ocDialog').inner_text());p.screenshot(path=str(OUT/f'cobrar-{dev}.png'))
    p.select_option('#ocMethod','MB WAY');p.click('#ocDialog [data-oc-act="pay"]');p.wait_for_selector('#ocDialog .oc-tag.ok');check(dev+': depois de paga, o aviso desaparece',bell()==0);p.click('#ocDialog [data-oc-act="close"]')
    # o utente faltou: o médico marca a falta, o Call Center remarca sem nova cobrança
    who('medico');p.locator('#onlinecareContent .gs-cl-row',has_text='Carlos').click();p.once('dialog',lambda d:d.accept());p.click('#ocDialog [data-oc-act="miss"]');ok=p.locator('dialog[open] button',has_text='Utente faltou')
    if ok.count():ok.first.click()
    p.wait_for_selector('#ocDialog >> text=não conta para a sua parte');p.screenshot(path=str(OUT/f'faltou-{dev}.png'));p.click('#ocDialog [data-oc-act="close"]')
    who('call');p.locator('#onlinecareContent [data-oc-sec="missed"] .gs-cl-row',has_text='Carlos').click();p.wait_for_selector('#ocRebookDate');p.wait_for_timeout(300);p.screenshot(path=str(OUT/f'remarcar-{dev}.png'));p.fill('#ocRebookDate',day);p.fill('#ocRebookTime','15:00');p.click('#ocDialog [data-oc-act="rebook"]');p.wait_for_selector('#ocDialog .oc-tag.ok')
    z=next(y for y in st()['onlineConsults'] if y['patient'].startswith('Carlos'));check(dev+': remarcada sem nova cobrança',z['status']=='Marcada' and z['paid'] and len(z['missed'])==1 and p.locator('#ocMethod').count()==0);p.click('#ocDialog [data-oc-act="close"]')
    who('ceo');check(dev+': CEO ativa clínicas',p.locator('#onlinecareContent [data-oc-act="setup"]').is_visible())
    # página do utente, com os mesmos dados
    x=next(x for x in st()['onlineConsults'] if x['paid'] and not x.get('care') and x['status']=='Marcada');msg=p.evaluate("id=>{let u='';const o=window.open;window.open=v=>{u=decodeURIComponent(v)};OnlineCareV4.open(id);document.querySelector('#ocDialog [data-oc-act=\"whats\"]').click();window.open=o;return u}",x['id'])
    link=re.search(r'http://\S+/consulta/\w+',msg).group(0);check(dev+': a mensagem leva à página de ensaio',link.startswith(B+'ensaio-utente'),link)
    u=c.new_page();u.on('pageerror',lambda e:errs.append(str(e)));u.goto(link);u.wait_for_selector('#gsCare');u.screenshot(path=str(OUT/f'utente-{dev}.png'));u.check('#gsCare [name=consent]');u.click('#gsCare [type=submit]');u.wait_for_selector('#gsExams')
    check(dev+': aceitar fica no programa',next(y for y in st()['onlineConsults'] if y['id']==x['id'])['care']['priceCents']==x['priceCents'])
    u.set_input_files('#gsExams [name=files]',[{'name':'analises.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4 segredo'}]);u.check('#gsExams [name=consent]');u.click('#gsExams [type=submit]');u.wait_for_function("document.getElementById('gsExamsMsg').textContent.includes('1 ficheiro')")
    y=next(y for y in st()['onlineConsults'] if y['id']==x['id']);check(dev+': exame aparece, sem guardar o conteúdo',y['files'][0]['name']=='analises.pdf' and 'segredo' not in json.dumps(st()) and 'data:application' not in json.dumps(y))
    u.goto(B+'ensaio-utente.html?x=/consulta/'+'Z'*28);check(dev+': código errado',"não é válida" in u.locator('body').inner_text());u.close()
    p.reload();p.wait_for_selector('#gsEnsaio');check(dev+': abrir de novo mantém o que se fez',next(y for y in st()['onlineConsults'] if y['id']==x['id']).get('files'))
    check(dev+': sem erros nem sobreposição',not errs and p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),errs);c.close()
  finally:b.close();srv.shutdown()
print(json.dumps({'passed':len(cases),'total':len(cases)}))
