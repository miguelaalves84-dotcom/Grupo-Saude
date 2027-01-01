"""Botões de consulta: NIF do fornecedor no registo europeu (sugestão de nome/morada) e coordenadas pela morada da clínica (confirmar antes de usar). Respostas do servidor simuladas."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/lookup-browser'));OUT.mkdir(parents=True,exist_ok=True);cases=[]
def check(n,v,d=None):cases.append({'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
calls=[]
def api(route):
 u=route.request.url;calls.append(u)
 if 'resource=vat-check' in u:
  if '999999990' in u:return route.fulfill(status=200,content_type='application/json',body=json.dumps({'valid':False,'vat':'PT999999990','reason':'Número não ativo no registo europeu de IVA.'}))
  return route.fulfill(status=200,content_type='application/json',body=json.dumps({'valid':True,'vat':'PT500100144','name':'EMPRESA EXEMPLO, LDA','address':'RUA A 1, 1000-001 LISBOA'}))
 if 'resource=geocode' in u:return route.fulfill(status=200,content_type='application/json',body=json.dumps({'results':[{'lat':38.708371,'lng':-9.136746,'label':'Rua Augusta, Lisboa'},{'lat':38.7,'lng':-9.1,'label':'Outro sítio'}],'source':'© OpenStreetMap'}))
 return route.continue_()
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for dev,w,h in [('desktop',1280,860),('mobile',390,844)]:
   calls.clear();c=b.new_context(viewport={'width':w,'height':h},is_mobile=dev=='mobile',has_touch=dev=='mobile',service_workers='block')
   c.route('**/*',lambda r:api(r) if '/api/v4-extensions' in r.request.url else (r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort()))
   p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.dismiss())
   p.goto(URL);p.wait_for_function('window.App&&window.CEOReservedAreaV4&&window.LookupUIV4&&window.SupplierCompaniesUIV4');p.wait_for_timeout(600);p.evaluate("CEOReservedAreaV4.select('u1')")
   p.evaluate("SupplierCompaniesUIV4.form('company-save')");p.wait_for_selector('[data-vat-check]')
   p.click('[data-vat-check]');p.wait_for_selector('[data-vat-result] p');check(f'{dev}: NIF vazio pede o número sem perguntar fora',not any('vat-check' in x for x in calls) and 'Escreva primeiro' in p.inner_text('[data-vat-result]'))
   p.fill('[name=taxId]','999999990');p.click('[data-vat-check]');p.wait_for_selector('.lookup-bad');check(f'{dev}: número inativo mostrado como inválido',('não ativo' in p.inner_text('[data-vat-result]')))
   p.fill('[name=name]','Nome antigo');p.fill('[name=taxId]','500100144');p.click('[data-vat-check]');p.wait_for_selector('[data-vat-use]')
   check(f'{dev}: NIF válido mostra nome e morada oficiais, mas não troca nada sozinho',p.input_value('[name=name]')=='Nome antigo' and 'EMPRESA EXEMPLO' in p.inner_text('[data-vat-result]'))
   p.screenshot(path=str(OUT/f'{dev}-nif.png'))
   p.click('[data-vat-use]');check(f'{dev}: «Usar» preenche nome e morada',p.input_value('[name=name]')=='EMPRESA EXEMPLO, LDA' and p.input_value('[name=address]')=='RUA A 1, 1000-001 LISBOA' and [p.locator('dialog[open] [data-postal-'+k+']').input_value() for k in ('address','code','city')]==['RUA A 1','1000-001','LISBOA'])
   p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
   cid=p.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2'));return (s.clinics||[]).find(c=>!c.virtual)?.id})()")
   p.evaluate("App.showView('clinics')");p.evaluate('id=>ClinicMasterV4.edit(id)',cid);p.wait_for_selector('[data-geo-check]')
   box=p.locator('[data-postal-box]:has(#cmAddress)');[box.locator('[data-postal-'+k+']').fill('') for k in ('address','code','city')];p.click('[data-geo-check]');check(f'{dev}: sem morada pede a morada',not any('geocode' in x for x in calls) and 'morada completa' in p.inner_text('[data-geo-result]'))
   box.locator('[data-postal-address]').fill('Rua Augusta 1');box.locator('[data-postal-code]').fill('1100048');p.wait_for_function("document.querySelector('[data-postal-box]:has(#cmAddress) [data-postal-city]').value==='Lisboa'");check(f'{dev}: código postal escreve a localidade e a morada fica completa',p.input_value('#cmAddress')=='Rua Augusta 1, 1100-048 Lisboa');p.fill('#cmLat','1');p.click('[data-geo-check]');p.wait_for_selector('[data-geo-use]')
   check(f'{dev}: mostra os locais encontrados com ligação ao mapa, sem mudar as coordenadas',p.input_value('#cmLat')=='1' and p.locator('[data-geo-use]').count()==2 and p.locator('[data-geo-result] a[href*=openstreetmap]').count()==2)
   p.locator('[data-geo-result]').scroll_into_view_if_needed();p.screenshot(path=str(OUT/f'{dev}-gps.png'))
   p.locator('[data-geo-use]').first.click();check(f'{dev}: «Usar» coloca as coordenadas confirmadas',p.input_value('#cmLat')=='38.708371' and p.input_value('#cmLng')=='-9.136746')
   ov=p.evaluate('document.documentElement.scrollWidth-innerWidth');check(f'{dev}: sem erros e sem sair do ecrã',not errs and ov<=2,{'errors':errs,'overflow':ov})
   c.close()
 finally:b.close();(OUT/'lookup-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
