"""Administrativas preenchem os números da Operação, sem ver taxas: no Fecho não aparece «Ocupação · Comparência», o separador
«Estatísticas» nunca aparece (mesmo com a permissão Relatórios) e o painel da Operação não mostra ocupação em %.
CEO/Administração continuam a ver tudo. Computador e telemóvel."""
import os,json
from datetime import date
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/operation-rates'));OUT.mkdir(parents=True,exist_ok=True)
cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
SEED='''k=>{const s=JSON.parse(localStorage.getItem(k)),today=new Date().toISOString().slice(0,10),c='abranfir';
 s.roleActionPermissions.ADMINISTRATIVA={...s.roleActionPermissions.ADMINISTRATIVA,reports:true,closeClinic:true,operation:true};
 const prof=(id,cat)=>({rowId:id+':'+cat,employeeId:id,name:'SYN '+id,kind:cat==='consultations'?'doctor':'therapist',category:cat,selected:true,capacity:10,openingBooked:8,currentBooked:8});
 s.days={};s.days[today+'_'+c]={date:today,clinic:c,closed:false,open:{saved:true,at:today+'T08:05:00Z',professionals:[prof('test_med','consultations'),prof('test_tec','treatments')]},close:{saved:false,professionals:[]},periods:[]};
 s.opClinic=c;s.opDate=today;s.opPhase='close';localStorage.setItem(k,JSON.stringify(s))}'''
def operation(p,uid):
 p.evaluate(f'CEOReservedAreaV4.select("{uid}")');p.wait_for_timeout(400);p.evaluate('App.showView("operation")');p.wait_for_timeout(400)
 tabs=p.evaluate('()=>[...document.querySelectorAll("#operationContent .operation-steps button")].map(b=>b.getAttribute("aria-label"))')
 if 'Fecho' in tabs:p.evaluate('App.setPhase("close")');p.wait_for_timeout(500)
 return tabs,p.evaluate('()=>document.getElementById("operationContent").innerText')
def dash(p,uid):
 # painel da Operação calculado para esta pessoa: análises em % e colunas de ocupação
 return p.evaluate("""u=>{const s=JSON.parse(localStorage.getItem("grupo_saude_v4_demo_2")),x={...s.users.find(v=>v.id===u),...(s.employees?.[u]||{}),id:u,active:true};
  x.permissions=Object.fromEntries(Object.keys(s.roleActionPermissions?.[String(x.role).toUpperCase()]||{}).map(k=>[k,true]));x.permissions.operation=true;
  const r=GSModuleDashboards.project(s,x,"operation",{});return {pct:r.analyses.filter(a=>a.unit==="%").map(a=>a.title),cols:r.tables.flatMap(t=>t.headers||[]).filter(h=>/ocupa|compar/i.test(h))}}""",uid)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
   p.goto(URL);p.wait_for_function('window.CEOReservedAreaV4&&window.App');p.evaluate(SEED,K);p.reload();p.wait_for_function('window.CEOReservedAreaV4&&window.App')
   tabs,text=operation(p,'test_admin')
   check('Administração: vê o separador Estatísticas',  'Estatísticas' in tabs,tabs)
   check('Administração: vê Ocupação · Comparência no Fecho','Comparência' in text,text[:200])
   tabs,text=operation(p,'test_adm')
   check('administrativa: tem o Fecho para preencher','Fecho' in tabs,tabs)
   check('administrativa: Estatísticas escondido mesmo com a permissão Relatórios','Estatísticas' not in tabs,tabs)
   check('administrativa: Fecho sem Ocupação nem Comparência','Comparência' not in text and 'Ocupação' not in text,[l for l in text.split('\n') if 'Ocupa' in l or 'Compar' in l][:4])
   check('administrativa: continua a ter os campos para preencher',p.locator('#operationContent [data-op-result]').count()>0)
   p.screenshot(path=str(OUT/f'fecho-administrativa-{device}.png'))
   p.evaluate('App.setPhase("stats")');p.wait_for_timeout(300)
   check('administrativa: forçar Estatísticas não abre os indicadores','Indicadores de gestão' not in p.evaluate('()=>document.getElementById("operationContent").innerText'))
   d=dash(p,'test_admin');check('Administração: painel da Operação mostra a ocupação',bool(d['pct'] or d['cols']),d)
   d=dash(p,'test_adm');check('administrativa: painel da Operação sem ocupação em %',not d['pct'] and not d['cols'],d)
   check('sem erros na página',not errs,errs)
   c.close()
 finally:b.close()
print(json.dumps({'passed':sum(x['passed'] for x in cases),'failed':sum(not x['passed'] for x in cases)}))
