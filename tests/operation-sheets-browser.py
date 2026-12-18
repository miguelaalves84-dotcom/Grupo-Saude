"""Folhas em papel da Operação diária: «Folha de abertura» em branco (sempre disponível) e «Folha do dia e fecho»
pré-preenchida (só depois de guardar a abertura), cada uma numa só face A4, com os campos que o programa exige,
pré-visualização com Imprimir e impressão de uma única página — mesmo com muitos profissionais."""
import os,sys,json,datetime,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
SRC=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'opening-composition-browser.py')).read().split('with sync_playwright()')[0]
exec(SRC)  # ajudantes e dados sintéticos (setup, team, numbers, save, day, phase)
results_sheets=[]
def ck(name,value):
 results_sheets.append({'case':name,'passed':bool(value)});print(json.dumps(results_sheets[-1],ensure_ascii=False),flush=True);assert value,name
def pages(page):
 page.emulate_media(media='print');pdf=page.pdf(prefer_css_page_size=True);page.emulate_media(media='screen');return len(re.findall(rb'/Type\s*/Page[^s]',pdf))
def fits(page):return page.evaluate("(()=>{const s=document.querySelector('#gsDocViewer .gs-paper');return s.scrollHeight<=s.clientHeight+1})()")
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  ctx=b.new_context(viewport={'width':1366,'height':900},service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
  page=ctx.new_page();page.clock.install(time=datetime.datetime.combine(datetime.date.today(),datetime.time(9,0),tzinfo=datetime.timezone.utc));page.set_default_timeout(10000);page.on('dialog',lambda d:d.accept());errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  setup(page,'test_adm','light')
  page.evaluate('()=>{const k="grupo_saude_v4_demo_2",s=JSON.parse(localStorage.getItem(k));s.opDate="2026-10-21";s.opPhase="open";localStorage.setItem(k,JSON.stringify(s));App.renderAll();App.showView("operation")}')
  page.wait_for_timeout(700);page.evaluate('OperationSheetsV4.refresh()')
  ck('botões de imprimir na Operação diária',page.locator('[data-os-print=opening]').is_visible() and page.locator('[data-os-print=day]').is_visible())
  ck('folha do dia só depois de guardar a abertura',page.locator('[data-os-print=day]').is_disabled())
  page.locator('[data-os-print=opening]').click();page.wait_for_selector('#gsDocViewer[open] .gs-paper');t=page.locator('#gsDocViewer .gs-paper').inner_text()
  ck('abertura: todos os campos da abertura',all(x in t for x in ['Folha de abertura','N.º de consultas','N.º de técnicas','N.º de tratamentos','Capacidade máxima','Vagas livres hoje','Vagas disponíveis','justificação administrativa','Lista de espera fisioterapia','Lista de suspensos fisioterapia','terminam o tratamento amanhã','avaliação por marcar','Consultas para confirmar','data da consulta','Sessões de fisioterapia a repor']))
  ck('abertura: em branco (sem nomes nem números do dia)','Médico Teste' not in t and 'Técnico Teste' not in t)
  ck('abertura: cabe numa só face A4',fits(page))
  page.evaluate("()=>{window.__printed=0;window.print=()=>{window.__printed++}}");page.locator('#gsDocViewer [data-dv-print]').click()
  ck('abertura: Imprimir manda só a folha',page.evaluate('window.__printed')==1 and page.locator('#gsPrintPages .gs-paper').count()==1)
  ck('abertura: impressão = 1 página A4',pages(page)==1)
  page.evaluate("window.dispatchEvent(new Event('afterprint'))");page.locator('#gsDocViewer [data-dv-close]').click()
  team(page,['test_med'],['test_tec']);numbers(page);save(page);page.wait_for_timeout(600);page.evaluate('OperationSheetsV4.refresh()')
  ck('depois de guardar a abertura a folha do dia fica disponível',not page.locator('[data-os-print=day]').is_disabled())
  page.locator('[data-os-print=day]').click();page.wait_for_selector('#gsDocViewer[open] .gs-paper');t=page.locator('#gsDocViewer .gs-paper').inner_text()
  ck('dia: clínica, data e profissionais presentes já impressos','21/10/2026' in t and 'Médico Teste' in t and 'Técnico Teste' in t and 'Consultas' in t and 'Técnicas' in t)
  ck('dia: atualizações 10h–18h com realizados/faltas/desmarcações/remarcações e fecho',all(x in t for x in ['10h','12h','14h','16h','18h','FECHO','Rm']))
  ck('dia: vagas dos técnicos só no fecho (sem vagas por hora) e listas de espera/suspensos',all(x in t for x in ['Técnico — no fecho','Vagas livres hoje','Vagas amanhã','Lista de espera fisioterapia','Lista de suspensos fisioterapia']) and not any(x in t for x in ['Vagas — técnico','H = hoje','A = amanhã']))
  ck('dia: marcação de novas consultas por intervalo e especialidade','Marcação de novas consultas' in t and '08h–10h' in t and 'Sessão de Fisioterapia Particular' in t)
  ck('dia: seguros, SGTD, pedidos não marcados, faltas por turno',all(x in t for x in ['seguros para faturar','SGTD','sem vaga','sem profissional','Turno da tarde de 20/10','Turno da manhã de 21/10','Contactados']))
  ck('dia: fecho (sessão particular, emails, lasers, material, produtos)',all(x in t for x in ['Sessão particular de fisioterapia extra horário','emails lidos e resolvidos','médicos de amanhã','Lasers','Material','Consumo diário de produtos']))
  ck('dia: folha de caixa (Caixa e Caixa RP)',all(x in t for x in ['Folha de caixa','Total (€)','Multibanco (€)','A depositar (€)','Valor depositado (€)','Data do depósito','Caixa Rubrica Ponderada']))
  ck('dia: cabe numa só face A4',fits(page))
  page.evaluate("()=>{window.print=()=>{}}");page.locator('#gsDocViewer [data-dv-print]').click()
  ck('dia: impressão = 1 página A4 (horizontal)',pages(page)==1)
  page.evaluate("window.dispatchEvent(new Event('afterprint'))");page.locator('#gsDocViewer [data-dv-close]').click()
  page.evaluate('''()=>{const k="grupo_saude_v4_demo_2",s=JSON.parse(localStorage.getItem(k)),d=s.days[s.opDate+"_"+s.opClinic],base=d.open.professionals;for(let i=0;i<9;i++)for(const c of ["consultations","techniques","treatments"])base.push({rowId:"x"+i+":"+c,employeeId:"x"+i,name:"Médico Extra "+i,kind:"doctor",category:c,selected:true,openingBooked:5});for(let i=0;i<8;i++)base.push({rowId:"t"+i+":treatments",employeeId:"t"+i,name:"Técnico Extra "+i,kind:"therapist",category:"treatments",selected:true,openingBooked:20,capacity:20});localStorage.setItem(k,JSON.stringify(s))}''')
  diag=page.evaluate("(()=>{try{OperationSheetsV4.dayHtml(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2')));return 'ok'}catch(e){return 'ERRO: '+e.message}})()");print('DIAG',diag,flush=True)
  page.evaluate('OperationSheetsV4.openDay()')
  try:page.wait_for_selector('#gsDocViewer[open] .gs-paper',timeout=20000,state='attached')
  except Exception:print('DIALOGS',page.evaluate("[...document.querySelectorAll('dialog[open]')].map(d=>d.id+':'+d.innerText.slice(0,200))"),errs,flush=True);raise
  page.wait_for_timeout(300)
  ck('muitos profissionais (37 linhas): continua numa só face, sem cortar',fits(page) and 'Técnico Extra 7' in page.locator('#gsDocViewer .gs-paper').inner_text())
  page.evaluate("()=>{window.print=()=>{}}");page.locator('#gsDocViewer [data-dv-print]').click()
  ck('muitos profissionais: impressão = 1 página',pages(page)==1)
  ck('sem erros na página',not errs)
 finally:b.close()
print(json.dumps({'passed':len(results_sheets),'scope':'Folhas em papel da Operação diária'}))
