"""Abrir no sítio certo: «Ver» num aviso leva ao ecrã desse assunto; nomes só são ligação para quem pode abrir a ficha;
a ficha de um colaborador ainda por guardar não oferece «Arquivar ficha». Computador e telemóvel."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2'
def check(n,v,d=None):print(json.dumps({**scope,'case':n,'passed':bool(v),'detail':d},ensure_ascii=False),flush=True);assert v,(n,d)
SEED='''k=>{const s=JSON.parse(localStorage.getItem(k)),now=new Date(),iso=now.toISOString(),later=new Date(+now+4*864e5).toISOString();
 s.currentUser='u1';s.ceoViewingAs=null;s.attentionRead={};s.employees=s.employees||{};
 const m=s.users.find(u=>u.id==='test_med');m.clinics=['abranfir'];s.employees.test_med={...s.employees.test_med,...m,hr:{...s.employees.test_med?.hr,onlineCare:'yes'}};
 const base={clinicId:'abranfir',doctorId:'test_med',by:'test_call',patient:{name:'Utente Exemplo',phone:'910000000',email:''},minutes:30,amountCents:4000,status:'Marcada',at:iso,updatedAt:iso,files:[]};
 s.onlineConsults=[{...base,id:'oc-porpagar1',startsAt:later,code:'A'.repeat(28)},{...base,id:'oc-paga00001',startsAt:later,code:'B'.repeat(28),paid:{at:iso,by:'test_call',method:'MB WAY'}}];
 s.siteOrders=[{id:'so_teste1',number:'E-2027-0001',at:iso,updatedAt:iso,clinicId:'abranfir',method:'pickup',payment:'clinic',customer:{name:'Cliente Exemplo',phone:'910000000'},items:[{id:'p1',name:'Produto',qty:1,priceCents:1000}],goodsCents:1000,shippingCents:0,totalCents:1000}];
 s.credentials={seq:{},items:[{id:'cr_teste1',clinicId:'abranfir',status:'Pendente',by:'test_adm',byName:'Administrativa Teste',at:iso,updatedAt:iso,round:1,patient:'Utente Exemplo',lines:[],locked:[],review:null,history:[]}]};
 localStorage.setItem(k,JSON.stringify(s))}'''
# cada tipo de aviso: quem o recebe e o ecrã onde tem de abrir
WANT={'test_call':{'online-unpaid':'onlinecare'},'test_med':{'online-new':'onlinecare'},'test_admin':{'shop-new':'siteorders','credential-request':'credentials'}}
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block',locale='pt-PT',timezone_id='Europe/Lisbon');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];alerts=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:(alerts.append(d.message),d.accept()))
   p.goto(URL);p.wait_for_function('window.AttentionUIV4&&window.CEOReservedAreaV4&&window.App');p.evaluate(SEED,K);p.reload();p.wait_for_function('window.AttentionUIV4&&window.HRMasterV4&&window.App')
   def as_user(u):p.evaluate('id=>CEOReservedAreaV4.select(id)',u);p.wait_for_timeout(300)
   for who,kinds in WANT.items():
    as_user(who)
    for kind,view in kinds.items():
     p.evaluate("App.showView('today')");p.wait_for_timeout(200)
     item=p.evaluate("k=>AttentionUIV4.items().find(x=>x.kind===k)?.id||''",kind);check(f'{who}: recebe o aviso {kind}',item,p.evaluate('AttentionUIV4.items().map(x=>x.kind)'))
     p.evaluate('id=>AttentionUIV4.open(id)',item);p.wait_for_timeout(400)
     now=p.evaluate("document.querySelector('main .view.active')?.id");check(f'{who}: «Ver» no aviso {kind} abre {view}',now==view,now)
     check(f'{who}: o aviso {kind} abre o registo',p.evaluate("!!document.querySelector('dialog[open]')"));p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
   # nomes de pessoas e clínicas
   name=p.evaluate("k=>JSON.parse(localStorage.getItem(k)).users.find(u=>u.id==='test_tec').name",K);clinic=p.evaluate("k=>JSON.parse(localStorage.getItem(k)).clinics.find(c=>c.id==='abranfir').name",K)
   def links():
    p.evaluate("App.showView('today')");p.wait_for_timeout(200)
    return p.evaluate('''async([n,c])=>{const v=document.querySelector('main .view.active'),d=document.createElement('div');d.innerHTML='<p><b></b></p><p><b></b></p>';d.querySelectorAll('b')[0].textContent=n;d.querySelectorAll('b')[1].textContent=c;v.append(d);await new Promise(r=>setTimeout(r,250));const out=[...d.querySelectorAll('b')].map(x=>!!x.querySelector('[data-goto]'));out.push(GSGoTo.link(n,'employee:test_tec').includes('data-goto'),GSGoTo.fixLink('clinic:abranfir:ers').includes('data-goto'));d.remove();return out}''',[name,clinic])
   as_user('u1');check('CEO: nomes e clínicas são ligações',links()==[True]*4,links())
   as_user('test_admin');check('Administração: nomes e clínicas são ligações',links()==[True]*4,links())
   for who in ['test_adm','test_call','test_med','test_tec','test_bas']:
    as_user(who);own=who=='test_tec';got=links();check(f'{who}: só é ligação o que pode abrir',got==[own,False,own,False],got)
   as_user('test_admin');check('Administração: o nome do CEO não é ligação',not p.evaluate("GSGoTo.link('CEO','employee:u1').includes('data-goto')"))
   # ficha nova
   as_user('u1');p.evaluate("App.showView('hr')");p.wait_for_timeout(300);p.evaluate('HRMasterV4.create()');p.wait_for_selector('#modal[open]');p.wait_for_timeout(300)
   check('ficha nova não tem «Arquivar ficha»',p.locator('#modal [data-hr-archive]').count()==0)
   p.evaluate("document.getElementById('modal').close();HRMasterV4.open('test_tec')");p.wait_for_timeout(300);check('ficha guardada tem «Arquivar ficha»',p.locator('#modal [data-hr-archive]').count()==1)
   check('sem recusas nem erros',not errs and not alerts,errs+alerts);c.close()
 finally:b.close()
