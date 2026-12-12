"""Erros do programa: o navegador envia os erros (só com sessão real, uma vez cada), e em Auditoria o CEO vê a lista
agrupada por semana. Sem autorização (403) o painel não aparece. Servidor simulado (sem dados reais)."""
import os, json
from playwright.sync_api import sync_playwright

URL = os.environ.get('GS_TEST_URL', 'http://127.0.0.1:8765/index.html')
K = 'grupo_saude_v4_demo_2'
results = []


def check(name, value):
    results.append({'case': name, 'passed': bool(value)})
    print(json.dumps(results[-1], ensure_ascii=False), flush=True)
    assert value, name


WEEKS = {
    'ok': True,
    'server': [],
    'client': [],
    'weeks': [
        {'week': '2026-S50', 'kind': 'navegador', 'where': 'agenda · app.js:12', 'type': 'TypeError', 'msg': 'x is undefined', 'count': 3, 'roles': ['Técnico/a'], 'first': '2026-12-10T09:00:00Z', 'last': '2026-12-11T09:00:00Z'},
        {'week': '2026-S50', 'kind': 'servidor', 'where': 'entrada', 'type': 'Error', 'msg': 'falha na base', 'count': 1, 'roles': [], 'first': '2026-12-11T08:00:00Z', 'last': '2026-12-11T08:00:00Z'},
        {'week': '2026-S49', 'kind': 'navegador', 'where': 'hr · hr-ui-v4.js:4', 'type': 'Error', 'msg': 'antigo', 'count': 2, 'roles': ['CEO'], 'first': '2026-12-01T09:00:00Z', 'last': '2026-12-02T09:00:00Z'},
    ],
}

with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--no-sandbox'])
    try:
        page = br.new_page(viewport={'width': 1366, 'height': 900})
        posts, status = [], {'errors': 200}

        def on_ext(route):
            req = route.request
            if 'resource=client-error' in req.url:
                posts.append(json.loads(req.post_data or '{}'))
                return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
            if 'resource=errors' in req.url:
                if status['errors'] != 200:
                    return route.fulfill(status=status['errors'], content_type='application/json', body='{"error":"Sem autorização."}')
                return route.fulfill(status=200, content_type='application/json', body=json.dumps(WEEKS))
            return route.continue_()

        page.route('**/api/v4-extensions?*', on_ext)
        page.goto(URL)
        page.wait_for_function('window.App&&window.GSClientErrorsV4')
        page.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';delete s.ceoViewingAs;localStorage.setItem(k,JSON.stringify(s))}", K)
        page.reload()
        page.wait_for_function('window.App&&window.GSClientErrorsV4')
        page.wait_for_timeout(800)

        # Demonstração: o erro fica só no navegador, nada é enviado.
        page.evaluate("queueMicrotask(()=>{throw new Error('erro de demonstração')})")
        page.wait_for_timeout(400)
        check('demonstração: erro apanhado mas não enviado', not posts and any(x['msg'].endswith('erro de demonstração') for x in page.evaluate('GSClientErrorsV4.captured')))

        # Sessão real (simulada): o erro é enviado uma vez, com o ecrã atual.
        page.evaluate("document.documentElement.dataset.mode='authenticated'")
        page.evaluate("App.showView('agenda')")
        page.wait_for_timeout(300)
        for _ in range(2):
            page.evaluate("queueMicrotask(()=>{throw new TypeError('falha real no ecrã')})")
            page.wait_for_timeout(300)
        page.evaluate("queueMicrotask(()=>{Promise.reject(new Error('promessa sem resposta'))})")
        page.wait_for_timeout(600)
        sent = [p for p in posts if 'falha real no ecrã' in p.get('msg', '')]
        check('sessão real: erro enviado uma só vez', len(sent) == 1)
        check('envio indica o ecrã e o tipo', sent and sent[0].get('view') == 'agenda' and sent[0].get('type') == 'TypeError')
        check('promessas sem resposta também são enviadas', any('promessa sem resposta' in p.get('msg', '') for p in posts))
        before = len(posts)
        page.evaluate("()=>{const i=new Image();i.src='/nao-existe-'+Date.now()+'.png';document.body.appendChild(i)}")
        page.wait_for_timeout(600)
        check('imagem que falha a carregar não é enviada como erro', len(posts) == before)

        # Auditoria: painel com a semana atual aberta.
        page.evaluate("App.showView('audit')")
        page.wait_for_selector('#gsErrorsPanel tbody tr')
        rows = page.locator('#gsErrorsPanel tbody tr')
        check('painel em Auditoria com uma linha por erro e semana', rows.count() == 3)
        summary = page.locator('#gsErrorsPanel summary').inner_text()
        check('resumo da semana: 4 ocorrências, 2 erros diferentes', '4 ocorrência' in summary and '2 erro' in summary)
        check('aberto porque há erros esta semana', page.evaluate("document.getElementById('gsErrorsPanel').open"))
        first = rows.first.inner_text()
        check('linha mostra origem, onde, vezes e perfil', 'Ecrã' in first and 'agenda · app.js:12' in first and '3' in first and 'Técnico/a' in first)
        check('painel logo abaixo do título', page.evaluate("document.querySelector('#audit .page-head').nextElementSibling.id==='gsErrorsPanel'"))

        # Sem autorização: painel desaparece.
        status['errors'] = 403
        page.evaluate("App.showView('dashboard')")
        page.evaluate("App.showView('audit')")
        page.wait_for_function("!document.getElementById('gsErrorsPanel')")
        check('sem autorização (403) o painel não aparece', page.locator('#gsErrorsPanel').count() == 0)
    finally:
        br.close()
print(json.dumps({'passed': len(results), 'scope': 'Erros do programa (navegador e Auditoria)'}, ensure_ascii=False))
