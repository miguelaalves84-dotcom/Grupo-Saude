"""Perfil Sócio: ao entrar só vê o Painel do Sócio (nada do resto do programa), só as clínicas associadas,
faturação (Caixa + Caixa RP) e atividade, 7 dias / mês com comparação ao ano anterior, sem nomes de pessoas.
Com sessão real os números vêm do servidor (pedido partner-panel), não dos dados do aparelho."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';results=[]
VIDEO=os.environ.get('GS_TEST_VIDEO')
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
SEED="""()=>{const K='%s',s=JSON.parse(localStorage.getItem(K));delete s.ceoViewingAs;
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}),today=fmt.format(new Date()),ly=GSPartnerPanel.lastYear(today);
 const cl=(s.clinics||[]).filter(c=>c.active!==false&&c.operational!==false&&!c.virtual&&c.id!=='administracao');const [a,b,c]=cl;s.days||={};
 const prof=(id,cat)=>({rowId:id+':'+cat,employeeId:id,name:'Nome Muito Secreto',category:cat,selected:true});
 const day=(cid,date,cash,rp,done,missed)=>({date,clinic:cid,closed:true,cash:cash==null?undefined:{totalCents:cash},cashRP:rp==null?undefined:{totalCents:rp},open:{saved:true,professionals:[prof('e1','consultations'),prof('e2','treatments')]},close:{saved:true,professionals:[{rowId:'e1:consultations',done,missed,cancelled:1},{rowId:'e2:treatments',done:3,missed:0,cancelled:0}]}});
 for(const k of Object.keys(s.days))if(k.startsWith(today+'_')||k.startsWith(ly+'_'))delete s.days[k];
 s.days[today+'_'+a.id]=day(a.id,today,125000,15000,10,2);s.days[today+'_'+b.id]=day(b.id,today,80000,null,6,1);if(c)s.days[today+'_'+c.id]=day(c.id,today,999900,null,90,0);
 s.employees||={};s.employees['soc1']={id:'soc1',name:'Sócia Teste',role:'Sócio',active:true,clinics:[a.id,b.id]};s.users=(s.users||[]).filter(u=>u.id!=='soc1');
 s.currentUser='soc1';localStorage.setItem(K,JSON.stringify(s));return {a:a.name||a.id,b:b.name||b.id,c:c?(c.name||c.id):null,aId:a.id,bId:b.id,today,ly}}"""%K
with sync_playwright() as pw:
 br=pw.chromium.launch(args=['--no-sandbox'])
 try:
  opts={'viewport':{'width':1280,'height':860}}
  if VIDEO:opts.update(record_video_dir=VIDEO,record_video_size={'width':1280,'height':860})
  ctx=br.new_context(**opts);p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
  p.goto(URL);p.wait_for_load_state('networkidle');p.wait_for_timeout(800)
  p.wait_for_function('window.PartnerPanelV4&&window.GSPartnerPanel&&window.RoleAccessAdminV4');p.wait_for_timeout(300)
  info=p.evaluate(SEED);p.evaluate("document.dispatchEvent(new CustomEvent('gs:user-changed'))");p.wait_for_timeout(900)
  root=p.locator('#gsPartner')
  check('Sócio: abre diretamente o Painel do Sócio',root.is_visible() and 'Painel do Sócio' in root.inner_text())
  check('o resto do programa fica escondido (menu, Hoje, cabeçalho)',p.evaluate("[...document.body.children].filter(e=>e.id!=='gsPartner'&&!['SCRIPT','STYLE','DIALOG'].includes(e.tagName)&&e.id!=='toast'&&e.id!=='gsViewAsBar').every(e=>getComputedStyle(e).display==='none')"))
  check('permissões: só o Painel do Sócio',p.evaluate("RoleAccessAdminV4.can('partnerPanel')&&!RoleAccessAdminV4.can('hrManage')&&!RoleAccessAdminV4.can('personal')&&!RoleAccessAdminV4.can('account')&&!RoleAccessAdminV4.can('settings')"))
  t=root.inner_text()
  check('mostra as clínicas associadas e não as outras',info['a'] in t and info['b'] in t and (info['c'] is None or info['c'] not in t))
  check('faturação total = Caixa + Caixa RP das clínicas dele (1250+150+800 = 2200 €)','2200' in t.replace(' ','').replace('\xa0','').replace('.','').replace(' ',''))
  check('realizados 22 (10+3+6+3) e faltas 3',p.evaluate("(()=>{const k=[...document.querySelectorAll('#gsPartner .pp-k b')].map(b=>b.textContent);return k[1]==='22'&&k[2]==='3'})()"))
  check('nenhum nome de pessoa no ecrã (só números)','Nome Muito Secreto' not in t)
  check('sem dados do ano anterior: avisa e não inventa comparação','Ainda não há registos no programa' in t and root.locator('.pp-sw-prev').count()==0)
  check('dois gráficos (faturação e realizados) e cartões por clínica',root.locator('.pp-chart svg').count()==2 and root.locator('.pp-card').count()==2)
  # ano anterior
  p.evaluate(f"""(()=>{{const K='{K}',s=JSON.parse(localStorage.getItem(K));s.days['{info['ly']}_{info['aId']}']={{date:'{info['ly']}',clinic:'{info['aId']}',closed:true,cash:{{totalCents:100000}},open:{{saved:true,professionals:[{{rowId:'e1:consultations',employeeId:'e1',category:'consultations',selected:true}}]}},close:{{saved:true,professionals:[{{rowId:'e1:consultations',done:8,missed:2,cancelled:0}}]}}}};localStorage.setItem(K,JSON.stringify(s));PartnerPanelV4.load()}})()""");p.wait_for_timeout(600)
  t=root.inner_text()
  check('com dados do ano anterior: legenda e comparação (▲ faturação 2200 vs 1000)',root.locator('.pp-sw-prev').count()==1 and '▲' in root.locator('.pp-k-main').inner_text())
  p.wait_for_timeout(600)
  root.locator('[data-pp-mode=month]').click();p.wait_for_timeout(500)
  check('«Mês até ao dia»: período desde o dia 1',p.evaluate("PartnerPanelV4._state().data.dates.length")==int(info['today'][8:]) and root.locator('[data-pp-mode=month][aria-pressed=true]').count()==1)
  p.wait_for_timeout(600)
  root.locator('select[data-pp=clinic]').select_option(info['bId']);p.wait_for_timeout(400)
  check('filtro por clínica: só a clínica escolhida (800 €)','800' in root.locator('.pp-k-main').inner_text().replace('\xa0','').replace(' ',''))
  p.wait_for_timeout(600)
  hit=root.locator('.pp-hit').first;hit.scroll_into_view_if_needed();bb=hit.bounding_box();p.mouse.move(bb['x']+bb['width']-4,bb['y']+bb['height']/2);p.wait_for_timeout(300)
  check('ao passar no gráfico mostra o valor do dia',root.locator('.pp-tip:not([hidden])').count()==1)
  root.locator('details.pp-table summary').click();p.wait_for_timeout(300)
  check('tabela por dia disponível',root.locator('details.pp-table[open] tbody tr').count()>=1)
  # Sessão real: os números vêm do servidor
  served={'ok':True,'today':info['today'],'date':info['today'],'mode':'7d','dates':[info['today']],'prev':[info['ly']],'hasPrev':False,'clinics':[{'id':'srv','name':'Clínica do Servidor','daily':[{'open':1,'done':41,'missed':4,'cancelled':0,'consultations':41,'techniques':0,'treatments':0,'revenueCents':4242400,'cashDays':1}],'dailyPrev':[{'open':0,'done':0,'missed':0,'cancelled':0,'consultations':0,'techniques':0,'treatments':0,'revenueCents':0,'cashDays':0}],'now':{'open':1,'done':41,'missed':4,'cancelled':0,'consultations':41,'techniques':0,'treatments':0,'revenueCents':4242400,'cashDays':1},'prev':{'open':0,'done':0,'missed':0,'cancelled':0,'consultations':0,'techniques':0,'treatments':0,'revenueCents':0,'cashDays':0}}]}
  asked=[]
  def srv(r):asked.append(r.request.url);r.fulfill(status=200,content_type='application/json',body=json.dumps(served))
  p.route('**/api/v4-extensions?resource=partner-panel*',srv)
  p.evaluate("document.documentElement.dataset.sync='server';PartnerPanelV4.load()");p.wait_for_timeout(700)
  t=root.inner_text()
  check('sessão real: pede os totais ao servidor e mostra-os','Clínica do Servidor' in t and len(asked)>=1 and 'date=' in asked[-1] and 'mode=' in asked[-1])
  p.evaluate("delete document.documentElement.dataset.sync");p.unroute('**/api/v4-extensions?resource=partner-panel*')
  # telemóvel
  p.set_viewport_size({'width':390,'height':844});p.evaluate("PartnerPanelV4.load()");p.wait_for_timeout(700)
  check('telemóvel: sem deslocação horizontal',p.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
  check('telemóvel: botões com 44px',p.evaluate("[...document.querySelectorAll('#gsPartner button,#gsPartner select,#gsPartner input')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().height>=43.5)"))
  p.set_viewport_size({'width':1280,'height':860})
  # outro perfil: o painel desaparece
  p.evaluate(f"(()=>{{const s=JSON.parse(localStorage.getItem('{K}'));s.currentUser='u1';localStorage.setItem('{K}',JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}})()");p.wait_for_timeout(800)
  check('outro perfil (CEO): sem Painel do Sócio, programa normal',p.locator('#gsPartner').count()==0 and not p.evaluate("document.body.classList.contains('gs-partner')"))
  print('ERRS',errs);check('sem erros na página',not errs)
 finally:
  br.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
