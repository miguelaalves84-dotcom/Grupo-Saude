"""Abertura: lista de espera e suspensos vêm por defeito com o número do fecho do dia anterior da mesma clínica —
também quando o ecrã de hoje já estava aberto antes de o dia anterior ser fechado; o que a pessoa escrever prevalece."""
import os,sys,json,datetime
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'opening-composition-browser.py')).read().split('with sync_playwright()')[0])
res=[]
def ck(n,v):
 res.append({'case':n,'passed':bool(v)});print(json.dumps(res[-1],ensure_ascii=False),flush=True);assert v,n
def vals(p):return p.evaluate("[document.getElementById('open_waitClicloud')?.value,document.getElementById('open_suspended')?.value]")
SET='''([w,su,closed])=>{const k="grupo_saude_v4_demo_2",s=JSON.parse(localStorage.getItem(k)),c=s.opClinic;s.days["2026-10-20_"+c]={date:"2026-10-20",clinic:c,closed,open:{saved:true,professionals:[]},close:{saved:closed},indicators:{waitClicloud:{opening:1,current:w,closing:closed?w:null,history:[]},suspended:{opening:1,current:su,closing:closed?su:null,history:[]}},history:[]};localStorage.setItem(k,JSON.stringify(s));App.renderAll();App.showView("operation")}'''
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  ctx=b.new_context(viewport={'width':1366,'height':900},service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
  page=ctx.new_page();page.clock.install(time=datetime.datetime.combine(datetime.date.today(),datetime.time(9,0),tzinfo=datetime.timezone.utc));page.on('dialog',lambda d:d.accept());errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  setup(page,'test_adm','light')
  page.evaluate('()=>{const k="grupo_saude_v4_demo_2",s=JSON.parse(localStorage.getItem(k)),c=s.opClinic;for(const key of Object.keys(s.days||{}))if(key.endsWith("_"+c))delete s.days[key];s.opDate="2026-10-21";s.opPhase="open";localStorage.setItem(k,JSON.stringify(s))}')
  page.evaluate(SET,[5,2,False]);page.wait_for_timeout(600)
  ck('dia anterior ainda por fechar: começa a 0',vals(page)==['0','0'])
  page.evaluate(SET,[12,4,True]);page.wait_for_timeout(600)
  ck('o dia anterior fecha depois (ecrã de hoje já aberto): passa a 12 e 4 sem recarregar',vals(page)==['12','4'])
  page.locator('#open_waitClicloud').fill('15');page.locator('#open_waitClicloud').dispatch_event('input');page.locator('#open_waitClicloud').dispatch_event('change')
  page.evaluate(SET,[13,5,True]);page.wait_for_timeout(600)
  ck('o que a pessoa escreveu fica; o campo não tocado acompanha o fecho',vals(page)==['15','5'])
  team(page,['test_med'],['test_tec']);numbers(page);page.locator('#open_waitClicloud').fill('15');save(page);page.wait_for_timeout(600)
  d=day(page);ck('ao guardar a abertura grava estes números',d['indicators']['waitClicloud']['opening']==15 and d['indicators']['suspended']['opening']==5)
  ck('sem erros na página',not errs)
 finally:b.close()
print(json.dumps({'passed':len(res),'scope':'Abertura: lista de espera e suspensos do fecho anterior'}))
