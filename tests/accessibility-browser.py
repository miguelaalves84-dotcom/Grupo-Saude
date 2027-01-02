"""Acessibilidade automática (axe-core 4.10.2, WCAG 2 A/AA): todas as páginas, temas claro e escuro, computador e telemóvel."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.environ.get('GS_TEST_URL','http://127.0.0.1:8765/index.html');ORIGIN=URL.split('/index.html')[0];OUT=Path(os.environ.get('GS_TEST_ARTIFACTS','/tmp/accessibility'));OUT.mkdir(parents=True,exist_ok=True)
AXE=(Path(__file__).parent/'fixtures/axe-core-4.10.2.min.js').read_text();cases=[]
def check(n,v,detail=None):cases.append({'case':n,'passed':bool(v),'detail':detail});print(json.dumps(cases[-1],ensure_ascii=False),flush=True);assert v,n
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox'])
 try:
  for dev,w,h in [('desktop',1440,900),('mobile',390,844)]:
   for theme in ['light','dark']:
    ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=dev=='mobile',has_touch=dev=='mobile');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort());p=ctx.new_page()
    p.goto(URL);p.wait_for_function('window.App&&window.CEOReservedAreaV4');p.wait_for_timeout(800);p.evaluate("CEOReservedAreaV4.select('u1')");p.evaluate('t=>document.documentElement.dataset.theme=t',theme);p.add_script_tag(content=AXE)
    bad={}
    for v in p.evaluate('()=>[...new Set([...document.querySelectorAll("[data-view]")].map(b=>b.dataset.view))]'):
     p.evaluate('v=>App.showView(v)',v);p.wait_for_timeout(200)
     r=p.evaluate("async()=>{const r=await axe.run(document.querySelector('main')||document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}});return r.violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>x.id+' '+x.nodes[0].target.join(' '))}")
     if r:bad[v]=r
    check(f'{dev}/{theme}: no serious or critical WCAG A/AA violations',not bad,bad or None)
    # Avisos, contadores e botões que só aparecem em certas situações: amostras sobre o fundo do cartão, medidas pelo axe.
    p.evaluate('''()=>{const d=document.createElement('div');d.id='amostras';d.className='card';d.style.cssText='position:relative;z-index:9999;opacity:1';d.innerHTML='<span class="today-badge">14</span><p class="fb-warn">Aviso</p><p class="fb-bad">Aviso</p><p class="cred-err">Erro</p><p class="ie-c">Erro</p><p class="adq-err">Erro</p><div class="sst-kpi red"><b>3</b></div><div class="rhm-tabs"><button aria-selected="true">Separador</button></div><div class="gs-dialog danger"><button class="gs-dialog-ok">Eliminar</button></div>';(document.querySelector('main')||document.body).prepend(d)}''');p.wait_for_timeout(150)
    s=p.evaluate("async()=>{const r=await axe.run('#amostras',{runOnly:{type:'rule',values:['color-contrast']}});return{mal:r.violations.flatMap(x=>x.nodes.map(n=>n.html.slice(0,90))),bem:r.passes.flatMap(x=>x.nodes).length}}")
    check(f'{dev}/{theme}: avisos, contadores e botões de aviso legíveis',not s['mal'] and s['bem']>=6,s);ctx.close()
 finally:b.close();(OUT/'accessibility-results.json').write_text(json.dumps(cases,indent=2,ensure_ascii=False))
