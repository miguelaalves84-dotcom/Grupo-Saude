"""Proteção de dados (gestão e colaborador), registo de acessos à ficha, repetir inquéritos todos os anos e modelos de declarações."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/rgpd'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid]);p.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
def state(p,expr):return p.evaluate("(k=>{const s=JSON.parse(localStorage.getItem(k));return "+expr+"})('"+K+"')")
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,1000),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(8000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL);p.wait_for_function('window.RGPDV4&&window.GSRGPD&&window.DeclarationTemplatesV4&&window.HRMasterV4?.__rgpd')
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.dataProtection={};s.dataRequests=[];s.consents=[];s.dataExports=[];s.dataAccessLog=[];s.declarationSettings={};localStorage.setItem(k,JSON.stringify(s))}""",K)
   become(p,'u1');p.evaluate("RGPDV4.open('officer')");p.locator('[data-rg-edit-officers]').click();p.locator('form[data-rg-officers] [name=o][value="test_adm"]').check();p.locator('form[data-rg-officers] button[type=submit]').click()
   check('encarregado designado','Administrativa Teste' in p.locator('#modalBody').inner_text())
   p.locator('[data-rg-tab="retention"]').click();check('prazos de partida com 1 a confirmar',p.locator('.rg-ret').count()==9 and p.locator('.tc-kpi').nth(3).locator('b').inner_text()=='1')
   # dados do site: contagem, só o CEO liga, desligado não apaga
   p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k)),d=n=>new Date(Date.now()-n*864e5).toISOString();delete s.siteRetention;s.requests=[...(s.requests||[]).filter(r=>!String(r.id).startsWith('r_site_syn')),{id:'r_site_syn1',created:d(100),clinic:s.clinics[0].id,name:'SYN Antigo',phone:'912345678',stage:'Novo pedido',source:'Website',createdBy:'site',history:[]},{id:'r_site_syn2',created:d(80),clinic:s.clinics[0].id,name:'SYN Quase',phone:'912345679',stage:'Sem vaga',source:'Website',createdBy:'site',history:[]}];localStorage.setItem(k,JSON.stringify(s))}""",K)
   p.locator('[data-rg-tab="site"]').click();cells=p.locator('#modalBody tbody td b').all_inner_texts()
   check('dados do site: 1 pedido fora de prazo e 1 a chegar ao prazo',cells[:2]==['1','1'] and 'Desligada' in p.locator('.rg-auto').inner_text())
   p.screenshot(path=str(OUT/f'dados-do-site-{device}.png'))
   p.locator('[data-rg-auto="1"]').click();check('CEO liga e os dados não saem do ecrã sem o servidor',state(p,"s.siteRetention.auto===true&&s.requests.some(r=>r.name==='SYN Antigo')") and 'Ligada' in p.locator('.rg-auto').inner_text())
   p.locator('[data-rg-auto="0"]').click();check('CEO desliga',state(p,"s.siteRetention.auto===false"))
   become(p,'test_admin');p.evaluate("RGPDV4.open('site')");check('Administração vê os números mas não liga',p.locator('[data-rg-auto]').count()==0 and 'Só o CEO' in p.locator('.rg-auto').inner_text())
   # colaborador
   become(p,'test_tec');p.evaluate("RGPDV4.privacy()");txt=p.locator('#modalBody').inner_text()
   check('colaborador vê o encarregado','Administrativa Teste' in txt)
   p.locator('[data-rg-consent]').first.check();check('consentimento registado',state(p,"s.consents.length")==1)
   f=p.locator('form[data-rg-request]');f.locator('[name=type]').select_option('Apagamento');f.locator('[name=text]').fill('SYN apagar a minha fotografia');f.locator('button[type=submit]').click()
   check('pedido enviado',state(p,"s.dataRequests.length")==1)
   if device=='desktop':
    with p.expect_download() as d:p.locator('[data-rg-export]').click()
    check('exportar os meus dados',d.value.suggested_filename=='os-meus-dados.json')
   # registo de acessos: CEO abre a ficha do técnico
   become(p,'u1');p.evaluate("try{HRMasterV4.open('test_tec')}catch(e){}");p.wait_for_timeout(300)
   check('consulta da ficha registada',state(p,"s.dataAccessLog.some(x=>x.subjectId==='test_tec'&&x.by==='u1'&&x.action==='consultou')"))
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close());App.showView?.('dashboard');RGPDV4.open('requests')");f=p.locator('form[data-rg-decide]').first;f.locator('[name=answer]').fill('SYN Fotografia retirada da ficha.');f.locator('button[value=Respondido]').click()
   check('pedido respondido',state(p,"s.dataRequests[0].status")=='Respondido')
   p.locator('[data-rg-tab="access"]').click();check('registo de acessos mostra a consulta','consultou ficha de colaborador' in p.locator('#modalBody').inner_text())
   p.screenshot(path=str(OUT/f'rgpd-{device}.png'))
   # modelos de declarações
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close());DeclarationTemplatesV4.open()");p.locator('.om-list details summary').first.click();fm=p.locator('form[data-dt-form]').first;fm.locator('[name=active]').uncheck();fm.locator('button[type=submit]').click()
   key=p.evaluate("Object.keys(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')).declarationSettings)[0]")
   check('modelo desativado sai do catálogo',not any(m['key']==key for m in p.evaluate("GSHRDeclarations.catalogue(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')))")))
   # inquéritos: repetir todos os anos
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
   has=p.evaluate("!!window.GSSurveysV4?.open");
   if has:
    p.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));s.surveys=[...(s.surveys||[]).filter(x=>x.id!=='syn-sst'),{...GSSurveysCore.sstTemplate(),id:'syn-sst',title:'SYN Consulta SST 2025',status:'Publicado',year:2025,repeatMonth:new Date().getMonth()+1}];localStorage.setItem(k,JSON.stringify(s))}""",K)
    p.evaluate("GSSurveysV4.open()");p.wait_for_timeout(800)
    check('repetir todos os anos abre a edição deste ano',state(p,"s.surveys.some(x=>x.editionOf==='syn-sst'&&x.status==='Publicado')") and state(p,"s.surveys.find(x=>x.id==='syn-sst').status")=='Fechado')
   check('sem erros',not errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
