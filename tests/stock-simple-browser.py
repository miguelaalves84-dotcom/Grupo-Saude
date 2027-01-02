"""Stock das administrativas — ecrã simples com três botões, encomenda do mês que só chega à Administração no dia 10,
produto novo com a página da internet onde foi encontrado (a Administração aceita ou recusa), aviso no sino quando um
produto chega ao mínimo e separador «Preços (dia 5)» só para Administração/CEO. Dados sintéticos; sem pedidos externos."""
import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('GS_TEST_URL', 'http://127.0.0.1:8765/index.html'); ORIGIN = URL.split('/index.html')[0]
K = 'grupo_saude_v4_demo_2'; OUT = Path(os.environ.get('GS_TEST_ARTIFACTS', '/tmp/gs-stock-simple')); OUT.mkdir(parents=True, exist_ok=True)
results = []; scope = {}


def check(name, value):
    results.append({**scope, 'case': name, 'passed': bool(value)}); print(json.dumps(results[-1], ensure_ascii=False), flush=True); assert value, name


def as_(p, u):
    p.evaluate("([k,u])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=u;s.ceoRealUser=u;s.ceoViewingAs=u==='u1'?null:u;localStorage.setItem(k,JSON.stringify(s))}", [K, u])
    p.reload(); p.wait_for_function('window.StockUIV4&&window.AttentionUIV4'); p.wait_for_timeout(250); p.evaluate("App.showView('stock')"); p.wait_for_timeout(250)


def call(p, a, b):
    return p.evaluate("([a,b])=>JSON.stringify(GSStockDemo.call(a,{clinicId:'abranfir',idempotencyKey:crypto.randomUUID(),...b}))", [a, b])


def ledger(p): return p.evaluate("k=>JSON.parse(localStorage.getItem(k)).stockLedgers.abranfir", K)


def bell(p): return p.evaluate("AttentionUIV4.items().map(x=>x.kind+'|'+x.title)")


with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])
    try:
        for device, w, h in [('desktop', 1366, 1000), ('mobile', 390, 844)]:
            for theme in ['light', 'dark']:
                scope = {'device': device, 'theme': theme}
                c = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=device == 'mobile', has_touch=device == 'mobile', service_workers='block')
                c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(ORIGIN + '/') else r.abort())
                p = c.new_page(); p.set_default_timeout(9000); errors = []; p.on('pageerror', lambda e: errors.append(str(e))); p.on('dialog', lambda d: d.dismiss())
                p.clock.set_fixed_time('2026-12-04T10:30:00')
                p.goto(URL); p.wait_for_function('window.StockUIV4')
                p.evaluate("t=>{for(const u of ['u1','test_adm','test_admin'])localStorage.setItem('gs-v4-theme:'+u,t)}", theme)
                as_(p, 'u1')
                call(p, 'category-save', {'id': 'cat', 'name': 'SYN Consumíveis'})
                call(p, 'product-save', {'id': 'luvas', 'name': 'SYN Luvas', 'reference': 'LUV', 'unit': 'cx', 'categoryId': 'cat', 'minimum': 5, 'maximum': 40})
                call(p, 'product-save', {'id': 'gaze', 'name': 'SYN Gaze', 'reference': 'GAZ', 'unit': 'un', 'categoryId': 'cat', 'minimum': 0, 'maximum': 10})
                # administrativa: o sino pergunta pelo produto no mínimo
                as_(p, 'test_adm')
                check('bell asks the administrativa about the product at the minimum', any(x.startswith('stock-min|SYN Luvas chegou ao mínimo') for x in bell(p)))
                check('only three big buttons, no management tabs', p.locator('#stockContent [data-simple-section]').count() == 3 and p.locator('#stockContent [role=tab]').count() == 0)
                box = p.locator('[data-stock-min=luvas]'); box.locator('[data-min-qty]').fill('12'); box.locator('[data-min-add=luvas]').click(); p.wait_for_timeout(150)
                check('only the quantity is needed to join the month order', [(r['productId'], r['quantity'], r.get('batch')) for r in ledger(p)['requests']] == [('luvas', 12, '2026-12')])
                check('bell question disappears once added', not any(x.startswith('stock-min|') for x in bell(p)))
                # alterar a quantidade até ao dia 10
                line = p.locator('#stockSimplePanel [data-simple-line]').first; line.locator('[data-line-qty]').fill('15'); line.locator('[data-line-save]').click(); p.wait_for_timeout(150)
                check('the administrativa can change her line until the 10th', ledger(p)['requests'][0]['quantity'] == 15)
                # produto novo sem página → recusado; com página → fica na encomenda
                p.locator('[data-simple-new]').click(); nf = p.locator('#stockSimpleNew')
                nf.locator('[name=name]').fill('SYN Pinças'); nf.locator('[name=url]').fill('https://loja.example.pt/pincas'); nf.locator('[name=quantity]').fill('4'); nf.locator('[name=note]').fill('SYN para pensos')
                nf.locator('button[type=submit]').click(); p.wait_for_timeout(200)
                req = ledger(p)['requests'][-1]
                check('new product request keeps the internet page', req.get('proposal', {}).get('url') == 'https://loja.example.pt/pincas' and req['quantity'] == 4 and not req.get('productId'))
                check('new product shows in the month order with its link', 'Produto novo' in p.locator('#stockSimplePanel').inner_text() and p.locator('#stockSimplePanel a[href="https://loja.example.pt/pincas"]').count() == 1)
                check('administrativa never sees the prices tab', p.locator('[data-stock-id=prices]').count() == 0)
                # Administração antes do dia 10: não vê nada
                as_(p, 'test_admin'); p.locator('[role=tab][data-stock-id=requests]').click()
                check('before the 10th the Administração sees nothing of the month order', 'SYN Pinças' not in p.locator('#stockPanel').inner_text() and 'SYN Luvas' not in p.locator('#stockPanel').inner_text())
                # dia 10: aparece tudo; aceita o produto novo
                p.clock.set_fixed_time('2026-12-10T10:30:00'); as_(p, 'test_admin')
                check('on the 10th the bell shows the new product to accept', any('Produto novo por aceitar: SYN Pinças' in x for x in bell(p)))
                p.locator('[role=tab][data-stock-id=requests]').click()
                panel = p.locator('#stockPanel')
                check('on the 10th the whole order is there', 'SYN Luvas' in panel.inner_text() and 'Produto novo: SYN Pinças' in panel.inner_text() and panel.locator('a[href="https://loja.example.pt/pincas"]').count() == 1)
                panel.locator('[data-stock-action=proposal-decide]').click(); f = p.locator('#stockForm')
                check('decision form shows the page where it was found', 'https://loja.example.pt/pincas' in f.inner_text())
                f.locator('[name=categoryId]').select_option('cat'); f.locator('[name=minimum]').fill('2'); f.locator('[name=maximum]').fill('10'); f.locator('button[type=submit]').click(); expect(p.locator('#modal')).not_to_be_visible()
                led = ledger(p); prod = next((x for x in led['products'] if x.get('fromProposal')), None)
                check('accepted product enters the list with its page', prod and prod['name'] == 'SYN Pinças' and prod['links'][0]['url'] == 'https://loja.example.pt/pincas' and led['requests'][-1]['productId'] == prod['id'])
                p.locator('#stockPanel .actions [data-stock-action=request-approve]').click()
                check('approval now includes both products', p.locator('#stockForm [data-approve-line]').count() == 2)
                p.locator('#stockForm button[type=submit]').click(); expect(p.locator('#modal')).not_to_be_visible()
                check('both lines approved into an order', [r['status'] for r in ledger(p)['requests']] == ['Aprovado', 'Aprovado'])
                # preços (dia 5): só gestão; relatório e aviso no sino
                p.evaluate("""()=>{const s=GSStockDemo.read();s.stockPrices={month:'2026-12',status:'Concluída',engine:'Brave Search (crédito grátis)',used:2,limit:900,total:2,cheaper:1,results:[{name:'SYN Luvas',currentCents:420,bestCents:350,bestStore:'loja1.example.pt',bestUrl:'https://loja1.example.pt/luvas',bestVat:'excl',bestRawCents:285,cheaper:true,es:{bestCents:330,bestRawCents:325,bestVat:'incl',bestStore:'tienda.example.es',bestUrl:'https://tienda.example.es/guantes',cheaper:true}},{name:'SYN Gaze',currentCents:100,bestCents:110,bestStore:'loja2.example.pt',bestUrl:'https://loja2.example.pt/gaze',cheaper:false}],errors:[],history:[{month:'2026-12',cheaper:1,used:2}],ranAt:'2026-12-05T06:23:00Z'};localStorage.setItem('grupo_saude_v4_demo_2',JSON.stringify(s))}""")
                as_(p, 'test_admin')
                check('bell tells the Administração there is a better price', any(x.startswith('stock-prices|Preços de 2026-12: 1 produto') for x in bell(p)))
                p.locator('[role=tab][data-stock-id=prices]').click(); rep = p.locator('[data-prices-report]')
                check('prices report shows the cheaper product with store link and searches used', 'mais barato' in rep.inner_text() and rep.locator('a[href="https://loja1.example.pt/luvas"]').count() == 1 and 'pesquisas usadas 2 de 900' in rep.inner_text() and '3,50 €' in rep.inner_text())
                check('prices report has Portugal and Spain columns, always with VAT', 'Melhor em Portugal' in rep.inner_text() and 'Melhor em Espanha' in rep.inner_text() and rep.locator('a[href="https://tienda.example.es/guantes"]').count() == 1 and '3,30 €' in rep.inner_text() and 'IVA espanhol (21%)' in rep.inner_text() and 'com IVA 23% · na loja 2,85 € sem IVA' in rep.inner_text())
                p.locator('[data-stock-action=prices-run]').click(); p.wait_for_timeout(200)
                check('«Procurar agora» explains the demo mode', 'demonstração' in p.locator('#stockPricesStatus').inner_text())
                check('prices card says only marked categories are searched', 'categorias marcadas' in p.locator('#stockPanel').inner_text())
                p.locator('[role=tab][data-stock-id=settings]').click()
                check('categories start outside the price search', p.locator('[data-price-search-on]').count() == 0)
                p.locator('#stockPanel [data-stock-action=category-save][data-stock-id=cat]').click()
                p.locator('#stockForm [name=priceSearch]').select_option('true'); p.locator('#stockForm button[type=submit]').click(); expect(p.locator('#modal')).not_to_be_visible()
                check('category and products appear in every clinic (one shared list)', p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k)),ids=(s.clinics||[]).filter(c=>c.active!==false&&c.operational!==false&&!c.virtual&&c.id!=='administracao').map(c=>String(c.id));return ids.length>1&&ids.every(id=>{const l=s.stockLedgers[id];return l&&l.categories.some(c=>c.id==='cat'&&c.priceSearch===true)&&l.products.some(p=>p.reference==='LUV')})}", K))
                check('marked category shows «na pesquisa de preços» and is saved', p.locator('[data-price-search-on]').count() == 1 and next(c for c in ledger(p)['categories'] if c['id'] == 'cat').get('priceSearch') is True)
                as_(p, 'test_adm')
                check('administrativa does not get the prices notice', not any(x.startswith('stock-prices|') for x in bell(p)))
                check('no minimum question while the order is on its way', not any(x.startswith('stock-min|') for x in bell(p)) and p.locator('[data-stock-min-box]').count() == 0)
                check('no page errors', not errors); check('no horizontal overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
                p.screenshot(path=str(OUT / f'stock-simple-{device}-{theme}.png'), full_page=True); c.close()
    finally:
        (OUT / 'stock-simple-results.json').write_text(json.dumps(results, indent=2, ensure_ascii=False)); browser.close()
print(json.dumps({'passed': sum(r['passed'] for r in results), 'total': len(results)}))
