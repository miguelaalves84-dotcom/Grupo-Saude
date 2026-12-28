"""Livro de ponto › Terminais de ponto: a gestão acrescenta o terminal (o endereço com a chave só aparece uma vez), dá números, liga a ligação
e vê o que ficou por resolver. Os colaboradores não têm o botão. Computador e telemóvel, claro e escuro."""
import os,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];K='grupo_saude_v4_demo_2';OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/clock-terminals'));OUT.mkdir(parents=True,exist_ok=True)
cases=[];scope={}
def check(n,v,d=None):cases.append({**scope,'case':n,'passed':bool(v),'detail':d});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
def st(p):return json.loads(p.evaluate('k=>localStorage.getItem(k)',K))
B='[data-clock-terminals] '
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for device,w,h,theme in [('desktop',1366,900,'light'),('mobile',390,844,'dark')]:
   scope={'device':device,'theme':theme};c=b.new_context(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',color_scheme=theme,service_workers='block',locale='pt-PT',timezone_id='Europe/Lisbon');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
   p=c.new_page();p.set_default_timeout(10000);errs=[];msgs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
   p.goto(URL);p.wait_for_function('window.ClockTerminalsV4&&window.CEOReservedAreaV4&&window.App')
   def as_user(uid):p.evaluate('id=>CEOReservedAreaV4.select(id)',uid);p.wait_for_timeout(250);p.evaluate('App.showView("clock")');p.wait_for_timeout(500)
   def fits():return p.evaluate('()=>{const m=document.querySelector("[data-clock-terminals]");return m.scrollWidth<=m.clientWidth+1&&[...m.querySelectorAll("button,input,select")].every(e=>{const r=e.getBoundingClientRect();return r.right<=innerWidth+1&&r.left>=-1})}')
   def shot(n):p.wait_for_timeout(300);p.screenshot(path=str(OUT/f'{n}-{device}.png'))
   p.evaluate('t=>{const s=JSON.parse(localStorage.getItem("%s"));s.currentUser="u1";s.ceoViewingAs=null;delete s.clockTerminals;localStorage.setItem("%s",JSON.stringify(s));document.documentElement.dataset.theme=t}'%(K,K),theme);p.evaluate('App.showView("clock")')
   btn=p.get_by_role('button',name='Terminais de ponto');btn.first.click();p.wait_for_selector(B)
   check('começa desligada e sem terminais','Ligação desligada' in p.inner_text(B) and 'Ainda não há terminais' in p.inner_text(B))
   p.fill('#ctName','Entrada');clinic=p.input_value('#ctClinic');p.click(B+'.ct-form button');p.wait_for_selector('#ctAddress');addr=p.inner_text('#ctAddress');m=re.search(r'/api/clock-terminal\?t=(t[a-f0-9]{10})&k=([a-f0-9]{48})$',addr);t=st(p)['clockTerminals']['terminals'][0]
   check('mostra o endereço com a chave e guarda só o resumo',m and t['id']==m[1] and t['clinic']==clinic and t['keyHash']==hashlib.sha256(m[2].encode()).hexdigest() and m[2] not in json.dumps(st(p)));shot('chave');check('endereço cabe no ecrã',fits())
   p.click(B+'button:has-text("Já guardei")');check('a chave não volta a aparecer',p.locator('#ctAddress').count()==0 and m[2] not in p.content())
   p.click(B+'button:has-text("Nova chave")');p.wait_for_selector('#ctAddress');check('nova chave substitui a anterior',st(p)['clockTerminals']['terminals'][0]['keyHash']!=t['keyHash'])
   p.click(B+'.ct-switch button');check('ligar',st(p)['clockTerminals']['enabled'] is True and 'Ligação ligada' in p.inner_text(B));shot('terminais')
   p.click(B+'.ct-tabs button:has-text("Números")');p.click(B+'button:has-text("Dar número")');nums=st(p)['clockTerminals']['numbers'];check('dá um número diferente a cada pessoa',len(nums)==p.locator('[data-ct-person]').count()==len(set(nums.values())) and min(map(int,nums.values()))==1001,len(nums));check('números cabem no ecrã',fits());shot('numeros')
   ids=list(nums);f=p.locator(f'[data-ct-number="{ids[0]}"]');f.fill(nums[ids[1]]);f.blur();p.wait_for_timeout(200);check('recusa número repetido',any('já é de' in x for x in msgs) and st(p)['clockTerminals']['numbers']==nums)
   p.fill('#ctSearch','zzzz');check('pesquisa','Sem resultados' in p.inner_text(B));p.fill('#ctSearch','')
   p.evaluate('([k,u])=>{const s=JSON.parse(localStorage.getItem(k));const at=new Date().toISOString(),t=s.clockTerminals.terminals[0];s.clockTerminalLog={seen:{[t.id]:at},issues:[{id:"i1",at,receivedAt:at,terminal:t.id,clinic:t.clinic,number:"9999",user:null,reason:"Número sem colaborador"},{id:"i2",at,receivedAt:at,terminal:t.id,clinic:t.clinic,number:"1001",user:u,reason:"Falta o regresso do almoço"}]};localStorage.setItem(k,JSON.stringify(s))}',[K,ids[0]])
   p.click(B+'.ct-tabs button:has-text("Terminais")');check('último sinal','Ligado' in p.inner_text('[data-ct-terminal]') and 'último sinal' in p.inner_text('[data-ct-terminal]'))
   p.click(B+'.ct-tabs button:has-text("Por resolver")');check('por resolver com motivo',p.locator('[data-ct-issue]').count()==2 and 'Número 9999' in p.inner_text(B));check('por resolver cabe no ecrã',fits());shot('resolver')
   p.evaluate('document.getElementById("modal").close()')
   for u in [x for x in ('test_tec','test_med','test_adm') if any(y['id']==x for y in st(p)['users'])]:
    as_user(u);check('sem botão para '+u,p.locator('#clockContent button:has-text("Terminais de ponto")').count()==0)
   check('sem erros no ecrã',not errs,errs);c.close()
 finally:b.close();(OUT/'results.json').write_text(json.dumps(cases,ensure_ascii=False,indent=1))
print(len(cases),'verificações certas')
