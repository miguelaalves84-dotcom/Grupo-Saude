"""Administrativa de férias ou de baixa: só vê a Área pessoal (recibos e conta corrente incluídos) e o chat; o CEO dá-lhe acesso por um dia na ficha."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/leave-access'));OUT.mkdir(parents=True,exist_ok=True);results=[];scope={}
def check(label,value,detail=''):
 results.append({**scope,'case':label,'passed':bool(value)});print(json.dumps(results[-1],ensure_ascii=False),flush=True);assert value,f'{label} {detail}'
PREP='''([k,quem,tipo])=>{const s=JSON.parse(localStorage.getItem(k)),d=GSAccessPolicy.today(),n=x=>String(x||'').toUpperCase();const adm=s.users.find(u=>n(u.role||u.kind)==='ADMINISTRATIVA');adm.name='Pessoa Inventada';s.employees||={};s.employees[adm.id]={...(s.employees[adm.id]||{}),...adm};s.leave=(s.leave||[]).filter(x=>x.id!=='syn-leave');if(tipo)s.leave.push({id:'syn-leave',employeeId:adm.id,userId:adm.id,user:adm.id,type:tipo,status:'Aprovado',days:[d],start:d,end:d,clinic:(adm.clinics||[])[0]});s.currentUser=quem==='ceo'?'u1':adm.id;s.ceoViewingAs=null;localStorage.setItem(k,JSON.stringify(s));return adm.id}'''
def abrir(p,quem,tipo):
 p.wait_for_function('window.RoleAccessAdminV4&&window.HRMasterV4&&window.GSAccessPolicy');i=p.evaluate(PREP,[K,quem,tipo]);p.reload();p.wait_for_function('window.RoleAccessAdminV4&&window.HRMasterV4&&window.App');p.wait_for_timeout(700);return i
FORA=['operation','wait','callcenter','agreements','credentials','stock','agenda','complaints','occupancy'];DENTRO=['myhr','clock','finance','chat','today']
pode=lambda p,l:p.evaluate('l=>l.map(v=>RoleAccessAdminV4.guard(v))',l)
menu=lambda p:p.evaluate("()=>[...document.querySelectorAll('#nav [data-view]')].filter(b=>b.dataset.permissionVisible==='1').map(b=>b.dataset.view)")
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  c=b.new_context(viewport={'width':1366,'height':900},service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN) or r.request.url.startswith(('data:','blob:')) else r.abort());p=c.new_page();erros=[];p.on('pageerror',lambda e:erros.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL)
  scope={'estado':'a trabalhar'};abrir(p,'adm','');check('tem os módulos do dia a dia',all(pode(p,['operation','wait','credentials','stock'])));check('sem aviso',p.locator('[data-leave-access]').count()==0)
  for tipo,nome in(('Férias','férias'),('Baixa médica','baixa')):
   scope={'estado':nome};i=abrir(p,'adm',tipo);check('módulos fechados',not any(pode(p,FORA)),dict(zip(FORA,pode(p,FORA))));check('Área pessoal, conta corrente e chat abertos',all(pode(p,DENTRO)),dict(zip(DENTRO,pode(p,DENTRO))))
   check('menu sem os outros módulos',not set(menu(p))&set(FORA),menu(p));a=p.locator('[data-leave-access]');check('aviso claro',a.count()==1 and nome in a.inner_text() and 'Área pessoal' in a.inner_text(),a.all_inner_texts())
   p.evaluate("App.showView('operation')");p.wait_for_timeout(300);check('abrir pelo endereço também não dá',not p.locator('#operation.active').is_visible() or not p.locator('#operation .card').count());p.evaluate("App.showView('today')");p.wait_for_timeout(500);p.screenshot(path=str(OUT/(nome.replace('é','e')+'.png')))
   p.evaluate("App.showView('finance')");p.wait_for_timeout(700);check('a conta corrente abre',p.locator('#finance').is_visible());p.screenshot(path=str(OUT/(nome.replace('é','e')+'-conta.png')))
  scope={'estado':'CEO'};i=abrir(p,'ceo','Baixa médica');p.evaluate('i=>HRMasterV4.open(i)',i);box=p.locator('[data-hr-leave-access]').first;box.evaluate("x=>{const d=x.closest('details');if(d)d.open=true}");check('em baixa a ficha avisa e não deixa dar acesso','De baixa' in box.inner_text() and box.locator('button').count()==0)
  abrir(p,'ceo','Férias');p.evaluate('i=>HRMasterV4.open(i)',i);box.evaluate("x=>{const d=x.closest('details');if(d)d.open=true}");check('em férias há «Dar acesso hoje»',box.get_by_role('button',name='Dar acesso hoje').count()==1);box.scroll_into_view_if_needed();p.screenshot(path=str(OUT/'ficha.png'))
  box.get_by_role('button',name='Dar acesso hoje').click();p.wait_for_timeout(300);check('fica dado e pode retirar-se',box.get_by_role('button',name='Retirar o acesso de hoje').count()==1);p.screenshot(path=str(OUT/'ficha-dado.png'))
  check('fica registado quem deu',p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));return s.audit.some(x=>/Acesso dado por um dia/.test(x.action)&&x.by==='u1')}",K))
  scope={'estado':'férias com acesso dado'};abrir(p,'adm','Férias');check('volta a ter os módulos',all(pode(p,['operation','wait','credentials','stock'])) and p.locator('[data-leave-access]').count()==0)
  check('no dia seguinte volta a fechar',p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k)),d=x=>new Date(Date.parse(x+'T12:00Z')+864e5).toISOString().slice(0,10),h=GSAccessPolicy.today();s.leave.at(-1).days=[h,d(h)];return !!GSAccessPolicy.away(s,s.employees[s.currentUser],d(h))}",K))
  check('sem erros',not erros,erros)
 finally:
  (OUT/'leave-access-results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False));b.close()
print('leave-access-browser: OK',len(results))
