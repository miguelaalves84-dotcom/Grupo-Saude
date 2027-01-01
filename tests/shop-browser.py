"""Loja do site: a Administração abre a loja, edita produtos e cria códigos → o cliente compra no site com o código do técnico →
a administrativa confirma o pagamento, regista a fatura e entrega → a venda conta no bónus do técnico. Computador e telemóvel."""
import base64,json,os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/shop'));OUT.mkdir(parents=True,exist_ok=True)
ROOT=Path(__file__).resolve().parent.parent;cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,(n,d)
def node(js,arg):return subprocess.run(['node','-e',js],input=json.dumps(arg),cwd=ROOT,capture_output=True,text=True,check=True).stdout
IN="const fs=require('fs'),x=JSON.parse(fs.readFileSync(0,'utf8'));"
def site(state,path):return node(IN+"const P=require('./lib/site-public-service'),SR=require('./lib/site-render');process.stdout.write(SR.page(require('./lib/site-template'),P.content(x.state),x.path).html)",{'state':state,'path':path})
def order(state,body):return json.loads(node(IN+"const G=require('./shop-core-v4');const s=x.state;try{const o=G.create(s,x.body,{id:'so_teste',at:new Date().toISOString()});process.stdout.write(JSON.stringify({orders:s.siteOrders,r:{ok:true,number:o.number,totalCents:o.totalCents,shippingCents:o.shippingCents,method:o.method,payment:o.payment,pay:G.payLines(s,o),email:o.customer.email,emailed:true}}))}catch(e){process.stdout.write(JSON.stringify({error:e.message}))}",{'state':state,'body':body}))
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==')
H='#siteordersContent ';D='#soDialog '
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',locale='pt-PT',timezone_id='Europe/Lisbon');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];msgs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
   st=lambda:json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
   shot=lambda n,q=None:((q or p).wait_for_timeout(350),(q or p).screenshot(path=str(OUT/f'{n}-{device}.png')))
   p.goto(URL);p.wait_for_function('window.GSShop&&window.ShopOrdersV4&&window.SiteAdminV4&&window.CEOReservedAreaV4&&window.App')
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;s.siteOrders=[];s.siteContent={};s.attentionRead={};s.marketplaceSales=[];
    s.employees=s.employees||{};for(const [id,name,role] of [['syn_tec','Ana Exemplo','TÉCNICO/A'],['syn_adm','Administrativa Exemplo','ADMINISTRATIVA'],['syn_adm2','Administrativa Outra','ADMINISTRATIVA']]){const cl=[id==='syn_adm2'?'portifir':'abranfir'];if(!s.users.some(u=>u.id===id))s.users.push({id,name,role,active:true,clinics:cl});s.employees[id]={id,name,role,active:true,clinics:cl,hr:{}}}
    localStorage.setItem(k,JSON.stringify(s))}''',K);p.reload();p.wait_for_function('window.ShopOrdersV4&&window.App')
   def as_user(u):p.evaluate('id=>CEOReservedAreaV4.select(id)',u);p.wait_for_timeout(250)
   nav=lambda v='siteorders':p.evaluate('v=>document.querySelector(`#nav [data-view="${v}"]`)?.dataset.permissionVisible==="1"',v)
   as_user('syn_adm');check('sem encomendas, a administrativa não tem mais um separador',not nav());as_user('u1');check('a gestão vê «Encomendas do site»',nav())
   # loja
   p.evaluate('SiteAdminV4.open()');p.click('[data-sa-tab=shop]');f='form[data-sa=shopset] ';p.wait_for_selector(f)
   p.locator('details:has(form[data-sa=shopset])').evaluate('e=>e.open=true');p.check(f+'[name=open]');p.click(f+'button[type=submit]');check('a loja não abre sem os dados da empresa',any('falta' in m for m in msgs),msgs)
   for k,v in {'entity':'Empresa Exemplo Lda','nif':'500000000','email':'loja@exemplo.invalid','deliveryPrice':'4,90','freeAbove':'60','deliveryDays':'2 a 4 dias úteis','mbway':'912000000','iban':'PT50000201231234567890154','ibanHolder':'Empresa Exemplo Lda'}.items():p.fill(f+f'[name={k}]',v)
   p.fill(f+'[data-postal-address]','Rua Exemplo 1');p.fill(f+'[data-postal-code]','2200-001');p.fill(f+'[data-postal-city]','Abrantes')
   for k in ['open','pickup','delivery','payClinic']:p.check(f+f'[name={k}]')
   p.select_option(f+'[name=dispatchClinic]','abranfir');p.click(f+'button[type=submit]');check('loja aberta',p.evaluate("k=>GSShop.isOpen(JSON.parse(localStorage.getItem(k)))",K));shot('1-loja')
   p.locator('details:has(form[data-sa=seller])').evaluate('e=>e.open=true');p.fill('form[data-sa=seller] [name=name]','Fornecedor Exemplo');p.check('form[data-sa=seller] [name=approved]');p.click('form[data-sa=seller] button[type=submit]')
   f='form[data-sa=product] ';p.wait_for_selector(f);check('categoria escolhe-se numa lista',p.locator(f+'select[name=cat] option').count()==4)
   p.fill(f+'[name=name]','Banda elástica');p.select_option(f+'[name=cat]','fit');p.fill(f+'[name=price]','9,90');p.fill(f+'[name=stock]','5');p.locator(f+'[data-sa-logo-file]').set_input_files({'name':'f.png','mimeType':'image/png','buffer':PNG});p.wait_for_function("document.querySelector('form[data-sa=product] [name=photo]').value.startsWith('data:image')");p.click(f+'button[type=submit]')
   pid=st()['siteContent']['products'][0]['id'];p.click(f'[data-sa-prod="{pid}"]');check('editar abre o produto preenchido',p.input_value(f+'[name=name]')=='Banda elástica');p.fill(f+'[name=price]','10,50');p.click(f+'button[type=submit]');x=st()['siteContent']['products'];check('guardar muda o mesmo produto',len(x)==1 and x[0]['price']==10.5 and x[0]['photo'].startswith('data:image'));shot('2-produto')
   p.click('[data-sa-codes]');code=st()['employees']['syn_tec']['hr']['promoCode'];check('cria os códigos dos técnicos que faltam',code.startswith('ANAE'),code);p.evaluate("document.getElementById('modal').close()")
   # cliente
   q=c.new_page();q.set_default_timeout(10000);q.on('pageerror',lambda e:errs.append('site: '+str(e)));state=st();html=site(state,'/marketplace');sent=[]
   q.route('**/marketplace*',lambda r:r.fulfill(status=200,content_type='text/html; charset=utf-8',body=html));q.route('**/produtos/*',lambda r:r.fulfill(status=200,content_type='image/png',body=PNG))
   def post(r):
    body=json.loads(r.request.post_data);sent.append(body);out=order(st(),body)
    if out.get('error'):return r.fulfill(status=400,content_type='application/json',body=json.dumps({'error':out['error']}))
    p.evaluate('([k,o])=>{const s=JSON.parse(localStorage.getItem(k));s.siteOrders=o;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new Event("gs:state-changed"))}',[K,out['orders']]);r.fulfill(status=200,content_type='application/json',body=json.dumps(out['r']))
   q.route('**/api/v4-extensions?resource=site-order',post)
   q.goto(ORIGIN+'/marketplace?codigo='+code);t=q.locator('#app').inner_text();check('o site vende em nome do Grupo Saúde, não do fornecedor','Vendido por Grupo Saúde' in t and 'Fornecedor Exemplo' not in html and 'PT50' not in html,t[:900])
   check('já não há página para vendedores de fora',q.locator('a[href="#vender"]').count()==0);shot('3-site',q)
   q.locator('[data-a=add]').first.click();q.evaluate('location.hash="carrinho"');F='#gsOrder ';q.wait_for_selector(F);check('código da ligação já vem preenchido',q.input_value(F+'[name=promo]')==code)
   q.check(F+'[name=method][value=delivery]');check('envio pede a morada e soma os portes',q.locator(F+'[name=address]').is_visible() and '15,40' in q.locator('#gsTot').inner_text().replace('\xa0',' ') and q.locator(F+'[name=payment][value=clinic]').is_disabled(),q.locator('#gsTot').inner_text())
   q.check(F+'[name=method][value=pickup]');q.select_option(F+'[name=clinic]','abranfir');q.check(F+'[name=payment][value=clinic]')
   for k,v in {'name':'Maria Exemplo','phone':'912345678','email':'maria@exemplo.invalid','promo':'ERRADO'}.items():q.fill(F+f'[name={k}]',v)
   q.check(F+'[name=terms]');q.check(F+'[name=consent]');check('o botão diz que se vai pagar','pagar' in q.locator(F+'button[type=submit]').inner_text().lower());shot('4-checkout',q);q.evaluate("document.querySelector('#gsOrder button[type=submit]').scrollIntoView({block:'center'})");shot('4b-checkout',q)
   q.click(F+'button[type=submit]');q.wait_for_function("document.querySelector('#gsOrderMsg').textContent.includes('código')");check('código errado: mensagem clara e nada se perde',q.input_value(F+'[name=name]')=='Maria Exemplo')
   q.fill(F+'[name=promo]',code);q.click(F+'button[type=submit]');q.wait_for_selector('[data-gs-done]');t=q.locator('#app').inner_text();check('encomenda feita, com número e o que fazer a seguir','E-20' in t and 'maria@exemplo.invalid' in t and 'levantar' in t);check('não envia preços',all('price' not in i for i in sent[-1]['items']));shot('5-feita',q)
   q.evaluate('location.hash="marketplace"');q.wait_for_timeout(200);q.evaluate('location.hash="carrinho"');q.wait_for_timeout(200);check('carrinho fica vazio','vazio' in q.locator('#app').inner_text())
   q.evaluate('location.hash="condicoes-de-venda"');q.wait_for_timeout(200);t=q.locator('#app').inner_text();check('condições de venda: empresa, 14 dias, 3 anos',all(z in t for z in ['Empresa Exemplo Lda','500000000','14 dias','3 anos']));shot('6-condicoes',q);q.close()
   # equipa
   as_user('syn_adm2');check('administrativa de outra clínica não vê nada',not nav());as_user('syn_adm');check('administrativa da clínica já vê o separador',nav())
   p.evaluate('App.showView("siteorders")');p.wait_for_selector(H+'.gs-cl-row');shot('7-lista');p.locator(H+'.gs-cl-row').first.click();p.wait_for_selector('#soDialog[open]');check('ficha com cliente, produtos e total',all(z in p.locator(D).inner_text() for z in ['Maria Exemplo','912345678','Banda elástica','10,50 €','Ana Exemplo']));check('administrativa não cancela',p.locator(D+'[data-so-act=cancel]').count()==0);shot('8-ficha')
   p.click(D+'[data-so-act=ready]');p.wait_for_function("document.querySelector('#soDialog').innerText.includes('Pronta a levantar')")
   p.click(D+'[data-so-act=pay]');check('pede a forma de pagamento','como foi paga' in p.locator('#soErr').inner_text());p.select_option('#soMethod','Dinheiro');p.click(D+'[data-so-act=pay]');p.wait_for_selector('#soInvoice');p.fill('#soInvoice','FT 2027/1');p.click(D+'[data-so-act=invoice]');p.wait_for_function("document.querySelector('#soDialog').innerText.includes('FT 2027/1')");p.click(D+'[data-so-act=deliver]');p.wait_for_function("document.querySelector('#soDialog').innerText.includes('Concluída')");shot('9-concluida')
   o=st()['siteOrders'][0];check('encomenda paga, faturada e entregue',o['paid']['method']=='Dinheiro' and o['invoice']['number']=='FT 2027/1' and o['delivered']);p.click(D+'[data-so-act=close]')
   p.evaluate('App.showView("siteorders")');p.locator(H+'[data-gs-q],'+H+'input').first.fill('FT 2027/1');p.wait_for_timeout(300);check('procura pelo número da fatura',p.locator(H+'.gs-cl-row').count()==1)
   # bónus
   check('a venda conta no bónus do técnico',p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k)),B=GSBonus,t=new Date().toISOString().slice(0,10);return B.sales(s,B.quarterOf(t)).rows.filter(r=>r.employeeId==='syn_tec').length===1}",K))
   as_user('syn_tec');check('o técnico não vê as encomendas',not nav());html2=p.evaluate("FinanceBonusV4.panel()");check('o técnico tem o seu código e a ligação para partilhar',code in html2 and 'marketplace?codigo='+code in html2);check('sem erros na página',not errs,errs);c.close()
 finally:b.close()
print('PASS',len(cases))
