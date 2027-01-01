"""Financeiro › Recibos para médicos: a Administração cria o recibo a partir das consultas do fecho, confere e envia;
o médico vê-o em «Recibos de Vencimento», indica um erro ou confirma, e envia a fatura já com o valor e a clínica.
Dados sintéticos; sem pedidos externos."""
import os, json, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.environ.get('GS_TEST_URL', 'http://127.0.0.1:8765/index.html'); ORIGIN = URL.split('/index.html')[0]
K = 'grupo_saude_v4_demo_2'; OUT = Path(os.environ.get('GS_TEST_ARTIFACTS', '/tmp/gs-medical-receipts')); OUT.mkdir(parents=True, exist_ok=True)
results = []; scope = {}


def check(name, value):
    results.append({**scope, 'case': name, 'passed': bool(value)}); print(json.dumps(results[-1], ensure_ascii=False), flush=True); assert value, name


SEED = """([k,theme])=>{const s=JSON.parse(localStorage.getItem(k)),cl='abranfir';s.currentUser='u1';s.ceoRealUser='u1';s.ceoViewingAs=null;
 const set=(id,x)=>{for(const u of [s.users.find(y=>y.id===id),s.employees?.[id]].filter(Boolean))Object.assign(u,{active:true,clinics:[cl],...x,hr:{...u.hr,...x.hr}})};
 set('test_med',{role:'MEDICO/A',clinicalName:'Dra. Exemplo Silva',specialty:'Ortopedia',hr:{consultationFixed:'20',percentageRate:'',nif:'123456789'}});
 s.financeV2={...(s.financeV2||{}),invoices:[],payslips:[],entries:[],events:[],medicalReceipts:[]};
 const day=(date,done,saved=true)=>({date,clinic:cl,closed:saved,open:{saved:true,professionals:[{rowId:'r1',employeeId:'test_med',kind:'doctor',selected:true}]},close:{saved,professionals:saved?[{rowId:'r1',employeeId:'test_med',kind:'doctor',done,missed:1,cancelled:2}]:[]}});
 s.days={'2027-01-06_abranfir':day('2027-01-06',9),'2027-01-13_abranfir':day('2027-01-13',11),'2027-01-20_abranfir':day('2027-01-20',0,false)};
 localStorage.setItem(k,JSON.stringify(s));for(const u of ['u1','test_med','test_tec'])localStorage.setItem('gs-v4-theme:'+u,theme)}"""


def state(p): return p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))', K)
def txt(loc): return loc.inner_text().replace('\xa0', ' ').replace('\u202f', ' ')
def overflow(p): return p.evaluate('document.documentElement.scrollWidth-innerWidth')
def as_(p, u):
    p.evaluate("([k,u])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser=u;s.ceoRealUser=u;s.ceoViewingAs=null;localStorage.setItem(k,JSON.stringify(s))}", [K, u]); p.reload(); p.wait_for_function('window.MedicalReceiptsV4&&window.FinanceUIV4&&window.GSMedicalReceipts'); p.wait_for_timeout(300)


with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])
    try:
        for device, w, h, theme in [('mobile', 390, 844, 'dark'), ('desktop', 1366, 900, 'light')]:
            scope = {'device': device, 'theme': theme}
            c = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=device == 'mobile', has_touch=device == 'mobile', service_workers='block')
            c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(ORIGIN + '/') else r.abort())
            p = c.new_page(); p.set_default_timeout(9000); errors = []; said = []; p.on('pageerror', lambda e: errors.append(str(e)))
            def dialog(d): said.append(d.message); d.accept('Dia 13 foram 12 consultas') if d.type == 'prompt' else d.accept()
            p.on('dialog', dialog)
            p.clock.install(time=datetime.datetime.fromisoformat('2027-02-01T10:00:00+00:00')); p.goto(URL); p.wait_for_function('window.MedicalReceiptsV4')
            p.evaluate(SEED, [K, theme]); as_(p, 'u1')
            p.evaluate("FinanceUIV4.open('medicalReceipts')"); root = p.locator('#medicalReceiptsRoot'); root.locator('.mr-row').first.wait_for()
            check('lista: o médico com as consultas realizadas do mês passado', root.locator('.mr-row').count() == 1 and 'Dra. Exemplo Silva' in txt(root) and '20' in txt(root.locator('.mr-row')) and '1 dia sem fecho' in txt(root))
            p.screenshot(path=str(OUT / f'{device}-1-lista.png'))
            root.locator('[data-mr=create]').click(); d = p.locator('#mrDialog'); d.locator('form').wait_for()
            check('conferir: soma 20 × 20 € e avisa do dia sem fecho', '400,00' in txt(d.locator('[data-mr-total]')) and d.locator('[data-mr-warning=open]').count() == 1)
            d.locator('[name="q_2027-01-06"]').fill('8'); check('o total muda enquanto se escreve', '380,00' in txt(d.locator('[data-mr-total]')))
            d.locator('[data-mr=add]').click(); d.locator('[name=xd]').fill('Infiltrações'); d.locator('[name=xq]').fill('2'); d.locator('[name=xu]').fill('25')
            check('atos somam ao total', '430,00' in txt(d.locator('[data-mr-total]')))
            p.screenshot(path=str(OUT / f'{device}-2-conferir.png'))
            d.locator('button[type=submit]').click(); p.wait_for_timeout(150)
            check('sem a confirmação não envia', any('Confirme' in m for m in said) and state(p)['financeV2']['medicalReceipts'][0]['status'] == 'Rascunho')
            as_(p, 'test_med'); p.evaluate("FinanceUIV4.open('payslips')"); p.locator('.mr-mine').wait_for()
            check('o rascunho não aparece ao médico', p.locator('[data-mr-id]').count() == 0)
            as_(p, 'u1'); p.evaluate("FinanceUIV4.open('medicalReceipts')"); p.locator('[data-mr=edit]').click(); d = p.locator('#mrDialog'); d.locator('[name=confirmed]').check(); d.locator('button[type=submit]').click(); p.wait_for_timeout(200)
            r = state(p)['financeV2']['medicalReceipts'][0]
            check('enviado ao médico com número, sem movimentos na conta', r['status'] == 'Enviado' and r['number'] == 'RC 2027/01-001' and r['totalCents'] == 43000 and not state(p)['financeV2']['entries'])
            # médico: sino, ver, indicar erro
            as_(p, 'test_med')
            check('sino do médico: recibo para conferir', p.evaluate("AttentionUIV4.items().some(x=>x.kind==='medical-receipt'&&/para conferir/.test(x.title))"))
            p.evaluate('id=>MedicalReceiptsV4.openRecord(id)', r['id']); own = p.locator('.mr-own'); own.wait_for()
            check('o médico vê o recibo e o valor', '430,00' in txt(own) and 'Para conferir' in txt(own)); p.screenshot(path=str(OUT / f'{device}-3-medico.png'))
            own.locator('[data-mr=see]').click(); doc = p.locator('.gs-docview .mr-doc'); doc.wait_for()
            check('documento sem valor contabilístico e isento de IVA', 'SEM VALOR CONTABILÍSTICO' in txt(doc) and 'isento de IVA' in txt(doc) and '430,00' in txt(doc) and p.evaluate("[...document.querySelectorAll('.gs-docview .mr-doc p')].every(x=>getComputedStyle(x).color==='rgb(17, 17, 17)')")); p.screenshot(path=str(OUT / f'{device}-4-documento.png')); p.evaluate("document.querySelector('.gs-docview').close()")
            own.locator('[data-mr=wrong]').click(); p.wait_for_timeout(200); check('«Há um erro» chega à Administração com a razão', state(p)['financeV2']['medicalReceipts'][0]['response']['reason'] == 'Dia 13 foram 12 consultas')
            as_(p, 'u1'); p.evaluate('id=>MedicalReceiptsV4.openRecord(id)', r['id']); d = p.locator('#mrDialog'); d.locator('[data-mr=reopen]').click(); d.locator('form').wait_for()
            check('a Administração corrige e vê o que o médico escreveu', 'Dia 13 foram 12 consultas' in txt(d)); d.locator('[name="q_2027-01-13"]').fill('12'); d.locator('[name=confirmed]').check(); d.locator('button[type=submit]').click(); p.wait_for_timeout(200)
            # médico confirma e a fatura abre preenchida
            as_(p, 'test_med'); p.evaluate("FinanceUIV4.open('payslips')"); p.locator('.mr-own [data-mr=ok]').click(); f = p.locator('form.finance-form:visible'); f.wait_for()
            check('depois de confirmar, a fatura abre com o valor e a clínica', f.locator('[name=value]').input_value() == '450.00' and f.locator('[name=clinicId]').input_value() == 'abranfir' and 'RC 2027/01-001' in txt(f)); p.screenshot(path=str(OUT / f'{device}-5-fatura.png'))
            f.locator('[name=number]').fill('FR 1/10'); f.locator('input[type=file]').set_input_files({'name': 'fatura.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'})
            if f.locator('[name=invoiceDate]').count() and not f.locator('[name=invoiceDate]').input_value(): f.locator('[name=invoiceDate]').fill('2027-02-01')
            f.locator('button[type=submit]').click(); p.wait_for_function("k=>JSON.parse(localStorage.getItem(k)).financeV2.medicalReceipts[0].invoiceId", arg=K); s = state(p)
            check('a fatura fica ligada ao recibo', s['financeV2']['invoices'][0]['id'] == s['financeV2']['medicalReceipts'][0]['invoiceId'] and s['financeV2']['invoices'][0]['valueCents'] == 45000)
            check('sem erros e sem sair do ecrã', not errors and overflow(p) <= 1)
            as_(p, 'u1'); p.evaluate("(k)=>{const s=JSON.parse(localStorage.getItem(k));s.financeV2.invoices[0].valueCents=44000;localStorage.setItem(k,JSON.stringify(s))}", K); p.evaluate("FinanceUIV4.open('medicalReceipts')"); p.locator('.mr-row').wait_for()
            check('aviso se a fatura tiver outro valor', 'valor diferente' in txt(p.locator('.mr-row')) and overflow(p) <= 1); p.screenshot(path=str(OUT / f'{device}-6-fim.png'))
            as_(p, 'test_tec'); p.evaluate("(async()=>{try{await FinanceUIV4.open('medicalReceipts')}catch{}})()"); p.wait_for_timeout(300); check('um técnico não abre esta área', p.locator('#medicalReceiptsRoot').count() == 0 and p.locator('.mr-mine').count() == 0)
            check('sem erros no fim', not errors); c.close()
    finally:
        browser.close(); (OUT / 'results.json').write_text(json.dumps(results, ensure_ascii=False, indent=1))
print(json.dumps({'passed': len(results), 'total': len(results)}))
