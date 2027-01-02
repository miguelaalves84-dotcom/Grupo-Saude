"""Revisão de design aprovada: auditoria compacta no telemóvel (ação em cima, data/autor/módulo numa linha pequena),
«Colaboradores» só uma vez no RH, «Agora nas clínicas» no topo do Livro de ponto da gestão e clínicas em cartões
no Painel do CEO no telemóvel."""
import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');results=[]
def check(name,value):
 results.append({'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
with sync_playwright() as pw:
 br=pw.chromium.launch(args=['--no-sandbox'])
 try:
  ctx=br.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)[:200]))
  p.goto(URL);p.wait_for_load_state('networkidle');p.wait_for_function('window.App&&window.CeoPanelV4&&window.AttendanceV4');p.wait_for_timeout(600)
  # Auditoria compacta
  p.evaluate("App.showView('audit')");p.wait_for_timeout(500)
  line=p.locator('#auditContent .audit-line').first
  geo=p.evaluate("""(()=>{const l=document.querySelector('#auditContent .audit-line');if(!l)return null;const [d,u,a]=[...l.children].map(e=>e.getBoundingClientRect());return{actionFirst:a.top<d.top&&a.top<u.top,sameRow:d.top>a.top&&u.top>a.top,small:parseFloat(getComputedStyle(l.children[0]).fontSize)<=12.5,h:l.getBoundingClientRect().height}})()""")
  check('auditoria (telemóvel): a ação aparece primeiro',geo and geo['actionFirst'])
  check('auditoria (telemóvel): data e autor em letra pequena por baixo da ação',geo and geo['small'] and geo['sameRow'])
  check('auditoria (telemóvel): cada registo ocupa menos espaço (≤ 125 px; antes ~160)',geo and geo['h']<=125)
  # RH: «Colaboradores» só uma vez
  p.evaluate("App.showView('hr')");p.wait_for_timeout(700)
  txt=p.evaluate("(()=>{const v=document.getElementById('hr');return [...v.querySelectorAll('h1,h2,h3,summary,.page-head p')].filter(e=>e.offsetParent).map(e=>e.textContent.trim())})()")
  n=sum(1 for x in txt if 'olaboradores' in x and 'Fichas' not in x)
  check('RH: «Colaboradores» aparece só uma vez nos títulos (sem «Lista de colaboradores» nem menu repetido)',n==1 and not any('Lista de colaboradores' in x for x in txt))
  check('RH: o menu de áreas diz «Outras áreas de RH»',p.locator('#rhCurrentSection').inner_text().strip()=='Outras áreas de RH')
  # Livro de ponto: «Agora nas clínicas» no topo
  p.set_viewport_size({'width':1280,'height':900});p.evaluate("App.showView('clock');AttendanceV4.render()");p.wait_for_timeout(900)
  first=p.evaluate("(()=>{const r=document.getElementById('clockContent');const nb=r.querySelector('[data-attendance-now]'),hb=r.querySelector('[data-hb]');return{first:r.querySelector(':scope>.card')===nb,beforeHb:!hb||!!(nb.compareDocumentPosition(hb)&Node.DOCUMENT_POSITION_FOLLOWING),title:nb?.querySelector('h2')?.textContent}})()")
  check('Livro de ponto (gestão): «Agora nas clínicas» é o primeiro bloco, antes da Bolsa de horas',first['first'] and first['beforeHb'] and first['title']=='Agora nas clínicas')
  # Painel do CEO: cartões no telemóvel, tabela no computador
  p.evaluate("CeoPanelV4.open()");p.wait_for_timeout(600)
  check('Painel do CEO (computador): tabela das clínicas, sem cartões',p.evaluate("getComputedStyle(document.querySelector('#ceoPanel .cp-clinics-table')).display!=='none'&&getComputedStyle(document.querySelector('#ceoPanel .cp-cards')).display==='none'"))
  p.evaluate("document.getElementById('ceoPanel').close()");p.set_viewport_size({'width':390,'height':844});p.evaluate("CeoPanelV4.open()");p.wait_for_timeout(600)
  check('Painel do CEO (telemóvel): clínicas em cartões, tabela escondida',p.evaluate("getComputedStyle(document.querySelector('#ceoPanel .cp-clinics-table')).display==='none'&&document.querySelectorAll('#ceoPanel .cp-card').length>0&&getComputedStyle(document.querySelector('#ceoPanel .cp-cards')).display==='grid'"))
  check('cartões: botão «Ver» com 44 px',p.evaluate("[...document.querySelectorAll('#ceoPanel .cp-card button')].every(b=>b.getBoundingClientRect().height>=43.5)"))
  check('sem erros na página',not errs)
 finally:
  br.close()
print(json.dumps({'passed':sum(r['passed'] for r in results),'total':len(results)}))
