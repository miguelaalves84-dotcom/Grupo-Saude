"""Botões tapados ou cortados: percorre todos os ecrãs do menu em computador (1280×650), tablet e telemóvel e confirma
que nenhum botão fica por baixo de outra coisa (mesmo depois de deslizar até ele) e que nenhuma palavra de um botão
se parte a meio (ex.: «Escal|as», uma letra por linha)."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/layout-covered'));OUT.mkdir(parents=True,exist_ok=True)
SCAN=(Path(__file__).parent/'layout-covered-scan.js').read_text();cases=[]
def check(n,v,extra=None):cases.append({'case':n,'passed':bool(v),**({'found':extra} if extra else {})});print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for dev,vp,mob in [('computador',{'width':1280,'height':650},False),('tablet',{'width':820,'height':1180},True),('telemovel',{'width':390,'height':844},True)]:
   ctx=b.new_context(viewport=vp,is_mobile=mob,has_touch=mob);p=ctx.new_page();p.on('dialog',lambda d:d.dismiss())
   p.goto(URL);p.wait_for_selector('#nav',state='attached');p.wait_for_timeout(1200)
   views=p.evaluate("[...new Set([...document.querySelectorAll('[data-view]')].map(e=>e.dataset.view).filter(Boolean))]")
   for v in views:
    p.evaluate('v=>App.showView(v)',v);p.wait_for_timeout(300);p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    found=p.evaluate(SCAN);p.evaluate('window.scrollTo(0,0)')
    if found:p.screenshot(path=str(OUT/f'{dev}-{v}.png'))
    check(f'{dev} · {v}: nenhum botão tapado ou cortado',not found,found[:5])
   ctx.close()
 finally:b.close()
(OUT/'layout-covered-results.json').write_text(json.dumps(cases,ensure_ascii=False,indent=1))
bad=[c for c in cases if not c['passed']]
assert not bad,f'{len(bad)} ecrãs com botões tapados ou cortados: '+'; '.join(c['case'] for c in bad[:10])
print(f'PASS layout covered browser: {len(cases)} ecrãs verificados')
