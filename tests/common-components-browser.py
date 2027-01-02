"""Componentes comuns da Operação: barra de pesquisa (Procurar + Filtros) com memória por pessoa, lista compacta e painel à direita.
Credenciais (pesquisa + filtro por clínica lembrado por pessoa), Tabela de acordos (filtro de estado) e Operação diária
(pesquisa nas consultas só com muitas linhas, sem contar como alteração por gravar). Computador e telemóvel."""
import os,json
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/common-components'));OUT.mkdir(parents=True,exist_ok=True)
cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
SEED='''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;delete s.credentials;
 s.agreements={abranfir:[{id:'ag-adse',name:'ADSE',active:true,lines:[{id:'l1',kind:'consulta',label:'Fisiatria',prices:[{from:'2026-01-01',cents:2500}]}]},{id:'ag-medis',name:'Médis',active:true,lines:[]},{id:'ag-old',name:'Acordo antigo',active:false,lines:[]}],loures:[{id:'ag-mult',name:'Multicare',active:true,lines:[]}]};
 const a={...(s.users.find(u=>u.id==='u1')||{}),...(s.employees?.u1||{}),id:'u1'},C=GSCredentialsCore;let n=0;
 for(const [clinic,patient,ag] of [['abranfir','SYN Ana Sousa','ag-adse'],['abranfir','SYN Bruno Reis','ag-medis'],['loures','SYN Carla Dias','ag-mult']])
  C.request(s,a,{clinicId:clinic,patient,agreementId:ag,insurerAsked:false,lines:[{text:'Fisioterapia lombar',sessions:10}]},{id:'syn-cred-'+(++n),at:'2026-12-10T09:00:00.000Z'});
 localStorage.setItem(k,JSON.stringify(s))}'''
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h in [('desktop',1366,900),('mobile',390,844)]:
   scope={'device':device};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
   p.goto(URL);p.wait_for_function('window.GSCredentialsCore&&window.CredentialsV4&&window.GSSearch&&window.GSCompact&&window.App')
   p.evaluate(SEED,K);p.reload();p.wait_for_function('window.CredentialsV4&&window.GSSearch&&window.CEOReservedAreaV4')
   p.evaluate('CEOReservedAreaV4.select("u1")');p.wait_for_timeout(200)
   # ---------- Credenciais ----------
   H='#credentialsContent ';p.evaluate('App.showView("credentials")');p.wait_for_selector(H+'[data-gs-sbar="credenciais"]')
   rows=lambda:p.locator(H+'.cred-row').count()
   check('credenciais: barra comum desenhada pelo próprio ecrã',p.locator(H+'[data-gs-sbar="credenciais"] [data-gs-sbar-q]').count()==1 and p.locator(H+'.gs-filter-toggle').count()==1)
   check('credenciais: linhas curtas com a cor do estado',rows()==3 and p.locator(H+'.gs-cl--wait .cred-row').count()==3)
   check('credenciais: filtros fechados no início',p.locator(H+'[data-gs-sbar] [data-gs-sbar-f="clinic"]').is_hidden())
   q=p.locator(H+'[data-gs-sbar-q]');q.fill('bruno');p.wait_for_timeout(150)
   check('credenciais: procurar pelo nome (sem maiúsculas)',rows()==1 and 'SYN Bruno Reis' in p.locator(H+'.cred-row').inner_text())
   check('credenciais: o cursor continua em Procurar',p.evaluate('document.activeElement?.matches("[data-gs-sbar-q]")'))
   q.fill('medis');p.wait_for_timeout(150);check('credenciais: procurar pelo subsistema (sem acentos)',rows()==1)
   q.fill('zzz');p.wait_for_timeout(150);check('credenciais: aviso quando nada corresponde',rows()==0 and p.locator(H+'.gs-sbar-empty').is_visible())
   q.fill('');p.wait_for_timeout(150);check('credenciais: limpar mostra tudo',rows()==3)
   p.locator(H+'[data-gs-sbar-toggle]').click();p.locator(H+'[data-gs-sbar-f="clinic"]').select_option('loures');p.wait_for_timeout(150)
   check('credenciais: filtro por clínica',rows()==1 and 'SYN Carla Dias' in p.locator(H+'.cred-row').inner_text())
   check('credenciais: botão Filtros mostra quantos estão ativos','· 1' in p.locator(H+'[data-gs-sbar-toggle]').inner_text())
   p.locator(H+'.cred-row').first.click();p.wait_for_selector('#credDialog[open]')
   check('credenciais: ficha abre no painel lateral comum',p.evaluate('()=>{const d=document.getElementById("credDialog");return d.classList.contains("gs-cl-dlg")&&!!d.querySelector(".gs-cl-head #credDlgTitle")}'))
   p.wait_for_timeout(400);box=p.locator('#credDialog').bounding_box();check('credenciais: painel encostado à direita',abs(box['x']+box['width']-w)<=2,box)
   p.keyboard.press('Escape');p.wait_for_timeout(150)
   p.reload();p.wait_for_function('window.CredentialsV4&&window.GSSearch');p.evaluate('App.showView("credentials")');p.wait_for_selector(H+'[data-gs-sbar]')
   check('credenciais: o filtro fica lembrado depois de reabrir',rows()==1 and p.locator(H+'[data-gs-sbar-f="clinic"]').input_value()=='loures' and p.locator(H+'[data-gs-sbar-f="clinic"]').is_visible())
   check('credenciais: o texto de Procurar não fica guardado',p.locator(H+'[data-gs-sbar-q]').input_value()=='')
   p.evaluate('CEOReservedAreaV4.select("test_admin")');p.wait_for_timeout(250);p.evaluate('App.showView("credentials")');p.wait_for_timeout(250)
   saved=p.evaluate("()=>Object.keys(localStorage).filter(k=>k.startsWith('gs-search:'))")
   check('credenciais: a memória é por pessoa',any(k.startswith('gs-search:u1:') for k in saved) and not any(k.startswith('gs-search:test_admin:credenciais') for k in saved),saved)
   check('credenciais: outra pessoa não herda o filtro',p.locator(H+'.gs-filter-toggle').count()==0 or '·' not in p.locator(H+'[data-gs-sbar-toggle]').inner_text())
   p.evaluate('CEOReservedAreaV4.select("u1")');p.wait_for_timeout(250)
   p.evaluate('App.showView("credentials")');p.wait_for_selector(H+'[data-gs-sbar]');p.locator(H+'[data-gs-sbar-f="clinic"]').select_option('');p.wait_for_timeout(100)
   check('credenciais: escolher «Todas» limpa o filtro',rows()==3)
   p.screenshot(path=str(OUT/f'credenciais-{device}.png'),full_page=True)
   # ---------- Tabela de acordos ----------
   A='#agreementsOpContent ';p.evaluate('App.showView("agreements-op")');p.wait_for_timeout(400)
   p.locator(A+'[data-ag-clinic]').select_option('abranfir');p.wait_for_timeout(200)
   p.locator(A+'[data-ag-mode=cards]').click();p.wait_for_timeout(200)
   check('acordos: lista compacta com 3 acordos (gestão vê inativos)',p.locator(A+'.ag-list .gs-cl-row').count()==3)
   p.locator(A+'[data-gs-sbar-toggle]').click();p.locator(A+'[data-gs-sbar-f="estado"]').select_option('off');p.wait_for_timeout(150)
   check('acordos: filtro «Inativos»',p.locator(A+'.ag-list .gs-cl-row').count()==1 and 'Acordo antigo' in p.locator(A+'.ag-list').inner_text())
   p.locator(A+'[data-gs-sbar-f="estado"]').select_option('');p.wait_for_timeout(150)
   p.locator(A+'[data-gs-cl-key="ag-ag-adse"] [data-gs-cl-open]').click();p.wait_for_timeout(200)
   check('acordos: ficha completa no painel',p.locator('dialog[open] .ag-card[data-ag="ag-adse"]').is_visible() and '25,00' in p.locator('dialog[open]').inner_text())
   p.keyboard.press('Escape');p.wait_for_timeout(150)
   p.locator(A+'[data-ag-mode=grid]').click();p.wait_for_timeout(200)
   p.locator(A+'[data-gs-sbar-q]').fill('adse');p.wait_for_timeout(150)
   check('acordos: a mesma pesquisa serve a grelha',p.locator(A+'table.ag-sheet tbody tr').count()==1)
   p.locator(A+'[data-gs-sbar-q]').fill('');p.wait_for_timeout(100)
   # ---------- Operação diária ----------
   p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.days={};s.opClinic='abranfir';s.opPhase='open';localStorage.setItem(k,JSON.stringify(s))}''',K)
   p.reload();p.wait_for_function('window.GSOperationCore&&window.CEOReservedAreaV4&&window.GSSearch');p.evaluate('CEOReservedAreaV4.select("u1")');p.wait_for_timeout(200)
   p.evaluate('App.showView("operation")');p.evaluate('App.setPhase("open")');p.wait_for_selector('[data-op-queue="evaluation"]')
   Q='[data-op-queue="evaluation"] '
   check('operação: sem barra quando há poucas linhas',p.locator(Q+'[data-gs-sbar]').count()==0)
   p.locator('#new_evaluation').fill('10');p.locator(Q+'[data-queue-add]').click();p.wait_for_selector(Q+'[data-gs-sbar]')
   check('operação: com muitas linhas aparece a barra comum',p.locator(Q+'[data-gs-sbar="op-evaluation"] [data-gs-sbar-q]').count()==1)
   rs=p.locator(Q+'[data-queue-active] [data-op-queue-row]')
   for i in range(rs.count()):rs.nth(i).locator('[data-patient-ref]').fill(f'SYN-{100+i}')
   p.locator(Q+'[data-gs-sbar-q]').fill('SYN-105');p.wait_for_timeout(150)
   vis=p.evaluate('''()=>[...document.querySelectorAll('[data-op-queue="evaluation"] [data-queue-active] [data-op-queue-row]')].filter(r=>!r.hidden).map(r=>r.querySelector('[data-patient-ref]').value)''')
   check('operação: procurar pelo n.º de utente esconde as outras linhas',vis==['SYN-105'],vis)
   check('operação: as linhas escondidas continuam lá (nada se perde)',rs.count()==10 and rs.nth(0).locator('[data-patient-ref]').input_value()=='SYN-100')
   p.locator(Q+'[data-gs-sbar-q]').fill('nada');p.wait_for_timeout(100);check('operação: aviso quando nada corresponde',p.locator(Q+'[data-queue-none]').is_visible())
   p.locator(Q+'[data-gs-sbar-q]').fill('');p.wait_for_timeout(100);check('operação: limpar mostra todas',p.evaluate('''()=>[...document.querySelectorAll('[data-op-queue="evaluation"] [data-queue-active] [data-op-queue-row]')].every(r=>!r.hidden)'''))
   check('operação: pesquisar não liga o campo à gravação',p.locator(Q+'[data-gs-sbar-q]').is_enabled())
   p.screenshot(path=str(OUT/f'operacao-{device}.png'),full_page=True)
   check('sem deslocamento horizontal',p.evaluate('()=>document.documentElement.scrollWidth-innerWidth')<=1)
   check('sem erros de JavaScript',not errs,errs);c.close()
 finally:b.close()
print(json.dumps({'passed':sum(x['passed'] for x in cases),'total':len(cases)}))
