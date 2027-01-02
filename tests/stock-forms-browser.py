"""Stock — cada janela diz em português o que se está a registar (nunca o nome interno do movimento)
e os preços escrevem-se sempre em euros, também na encomenda feita à mão. Dados sintéticos; sem pedidos externos."""
import os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('GS_TEST_URL', 'http://127.0.0.1:8765/index.html'); ORIGIN = URL.split('/index.html')[0]; K = 'grupo_saude_v4_demo_2'
rows = []; scope = {}
TITLES = {'receive': 'Registar entrada', 'issue': 'Registar saída', 'consume': 'Registar consumo', 'transfer': 'Transferir para outra clínica', 'adjust': 'Ajustar stock', 'reserve': 'Reservar material', 'release': 'Libertar reserva'}


def check(name, value, detail=None):
    rows.append({**scope, 'case': name, 'passed': bool(value), 'detail': None if value else detail}); print(json.dumps(rows[-1], ensure_ascii=False), flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox'])
    for device, w, h in [('desktop', 1366, 900), ('mobile', 390, 844)]:
        scope = {'device': device}; c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=device == 'mobile', has_touch=device == 'mobile', service_workers='block')
        c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(ORIGIN + '/') else r.abort())
        p = c.new_page(); p.set_default_timeout(8000); errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto(URL); p.wait_for_function('window.StockUIV4&&window.GSStockDemo&&window.App')
        p.evaluate('''k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoViewingAs=null;s.stockLedgers={};const a={id:'u1',role:'CEO',active:true,clinics:['abranfir'],activeClinicIds:['abranfir'],permissions:{}};let n=0;
         const run=(x,d)=>{const r=GSStockCore.execute(s.stockLedgers,a,x,{clinicId:'abranfir',idempotencyKey:'formularios_'+(++n),...d});s.stockLedgers=r.states;return r.result};
         run('category-save',{id:'cat',name:'Consumíveis'});run('supplier-save',{id:'sup',name:'Fornecedor A'});run('product-save',{id:'luvas',name:'Luvas',reference:'L',unit:'cx',categoryId:'cat',minimum:1,maximum:40,supplierPrices:[{supplierId:'sup',unitCostCents:950}]});run('product-save',{id:'gel',name:'Gel',reference:'G',unit:'un',categoryId:'cat',minimum:1,maximum:40});
         localStorage.setItem(k,JSON.stringify(s))}''', K)
        p.reload(); p.wait_for_function('window.StockUIV4&&window.App'); p.evaluate("StockUIV4.open('abranfir')"); p.wait_for_timeout(300)
        close = lambda: p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
        p.locator('[data-stock-action=tab][data-stock-id=movements]').click()
        for action, title in TITLES.items():
            p.locator(f'#stockContent [data-stock-action="{action}"]').click(); got = p.locator('#modalTitle').inner_text().strip()
            check(f'janela de {action} com título em português', got == title, got); close()
        p.locator('[data-stock-action=tab][data-stock-id=orders]').click(); p.locator('[data-stock-action=order-create]').click()
        form = p.locator('#stockForm'); check('encomenda à mão: preço pedido em euros', '€' in form.inner_text() and 'cêntimos' not in form.inner_text(), form.inner_text())
        price = form.locator('[data-stock-order-line] [name=price]')
        check('encomenda à mão: preço do fornecedor já vem escrito em euros', price.count() == 1 and price.input_value() == '9.50', price.input_value() if price.count() else 'sem campo em euros')
        if price.count():
            check('encomenda à mão: preço em vigor do fornecedor fica fechado e explicado', price.get_attribute('readonly') is not None and 'ficha do produto' in form.inner_text(), form.inner_text())
            form.locator('[name=productId]').select_option('gel'); check('encomenda à mão: sem preço em vigor, o campo abre', price.get_attribute('readonly') is None and price.input_value() == '0.00', price.input_value())
            price.fill('8.75'); form.locator('[name=quantity]').fill('3'); form.locator('[name=quantity]').blur()
            check('encomenda à mão: o preço escrito fica ao mudar a quantidade', price.input_value() == '8.75', price.input_value())
            form.locator('button[type=submit]').click(); p.wait_for_timeout(300)
            line = p.evaluate("k=>JSON.parse(localStorage.getItem(k)).stockLedgers.abranfir.orders.at(-1)?.lines[0]", K)
            check('encomenda à mão: 8,75 € ficam gravados como 8,75 €', line and line['unitCostCents'] == 875 and line['quantity'] == 3, line)
            p.locator('[data-stock-action=order-cancel]').first.click(); check('cancelar encomenda: título em português', p.locator('#modalTitle').inner_text().strip() == 'Cancelar encomenda', p.locator('#modalTitle').inner_text()); close()
        check('sem erros na página', not errors, errors); c.close()
    b.close()
bad = [r for r in rows if not r['passed']]; print(json.dumps({'total': len(rows), 'falhas': len(bad)})); assert not bad, bad[:3]
