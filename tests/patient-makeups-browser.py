"""Utentes a compensar (Operação diária): acrescentar, faltas, compensação no dia seguinte (máx. 1), visto de fim de tratamento e limpeza automática; acesso por clínica."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/pm'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(name,value):
 results.append({**scope,'case':name,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,name
def become(p,uid):p.evaluate('''([k,id])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=id;s.ceoViewingAs=id==='u1'?null:id;localStorage.setItem(k,JSON.stringify(s));document.dispatchEvent(new CustomEvent('gs:user-changed'))}''',[K,uid])
def state(p,expr):return p.evaluate("(k=>{const s=JSON.parse(localStorage.getItem(k));return "+expr+"})('"+K+"')")
def op(p):p.evaluate("""()=>{const b=[...document.querySelectorAll('[data-view="operation"]')].find(x=>x.offsetParent)||document.querySelector('[data-view="operation"]');b&&b.click()}""");p.wait_for_timeout(500)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for w,h in [(1280,800),(390,844)]:
   scope={'width':w};c=b.new_context(viewport={'width':w,'height':h});p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
   p.goto(URL);p.wait_for_function('window.PatientMakeupsV4&&window.GSMakeups');p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.patientMakeups=[];s.opDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Lisbon'}).format(new Date());localStorage.setItem(k,JSON.stringify(s))}",K);p.reload();p.wait_for_function('window.PatientMakeupsV4');op(p)
   check('tabela na operação diária',p.locator('#operationContent [data-pm]').count()==1)
   p.locator('[data-pm-toggle]').click();f=p.locator('form[data-pm-form]');f.locator('[name=name]').fill('Utente <b>Teste</b>');f.locator('[name=process]').fill('4521');f.locator('[name=notes]').fill('Prefere manhãs');f.locator('button[type=submit]').click();p.wait_for_timeout(300)
   check('utente acrescentado (texto sem HTML executado)',p.locator('[data-pm-row] th b').first.text_content()=='Utente <b>Teste</b>' and state(p,"s.patientMakeups.length")==1)
   p.locator('[data-pm-toggle]').click();f=p.locator('form[data-pm-form]');f.locator('[name=name]').fill('Outro');f.locator('[name=process]').fill('4521');f.locator('button[type=submit]').click();p.wait_for_timeout(300)
   check('processo repetido recusado',state(p,"s.patientMakeups.length")==1 and 'já está na lista' in p.locator('[data-pm] [role=alert]').text_content())
   d0=state(p,"s.patientMakeups[0].absences[0]");nxt=p.evaluate("d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10)}",d0)
   sub=lambda:p.locator('tr.pm-sub').first
   sub().locator('[data-pm-date]').fill(nxt);sub().locator('[data-pm-absence]').click();p.wait_for_timeout(200)
   # 2 faltas: d0 e nxt; compensação em nxt = dia da falta (recusa); acrescenta 3.ª e 4.ª faltas
   for k in (5,6):
    dd=p.evaluate("([d,k])=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+k);return x.toISOString().slice(0,10)}",[d0,k]);sub().locator('[data-pm-date]').fill(dd);sub().locator('[data-pm-absence]').click();p.wait_for_timeout(200)
   check('4.ª falta sem direito: por compensar = 3',p.locator('[data-pm-row] .pill').first.text_content().strip()=='3' and 'sem direito' in p.locator('tr[data-pm-row]:not(.pm-sub)').first.text_content())
   d2=p.evaluate("d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+2);return x.toISOString().slice(0,10)}",d0)
   sub().locator('[data-pm-date]').fill(d2);sub().locator('[data-pm-makeup]').click();p.wait_for_timeout(200)
   sub().locator('[data-pm-date]').fill(d2);sub().locator('[data-pm-makeup]').click();p.wait_for_timeout(200)
   check('2.ª compensação no dia a seguir à falta recusada',state(p,"s.patientMakeups[0].makeups.length")==1 and 'só é permitida 1' in p.locator('[data-pm] [role=alert]').text_content())
   p.locator('[data-pm-end]').first.check();p.wait_for_timeout(300)
   check('visto de fim de tratamento mostra data de apagar',state(p,"!!s.patientMakeups[0].endDate") and 'Apaga a' in p.locator('[data-pm]').text_content())
   p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.patientMakeups[0].endDate='2020-01-01';localStorage.setItem(k,JSON.stringify(s))}",K);p.evaluate('PatientMakeupsV4.sweep()')
   check('linha apagada 15 dias após o fim do tratamento',state(p,"s.patientMakeups.length")==0)
   check('sem deslocação horizontal',not p.evaluate('document.documentElement.scrollWidth>innerWidth'))
   p.screenshot(path=str(OUT/f'pm-{w}.png'))  # página inteira: o painel pode voltar a desenhar-se durante a captura
   p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.patientMakeups=[{id:'x1',clinicId:'zz-outra',name:'De outra clínica',process:'',notes:'',absences:['2026-11-01'],makeups:[],endDate:null}];localStorage.setItem(k,JSON.stringify(s))}",K)
   become(p,'test_med');p.wait_for_timeout(300);op(p)
   check('médico não vê a tabela',p.locator('[data-pm]').count()==0)
   check('sem erros na página',not errs)
   c.close()
 finally:
  (OUT/'patient-makeups-browser.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));b.close()
