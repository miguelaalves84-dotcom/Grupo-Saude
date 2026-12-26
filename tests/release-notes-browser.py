"""Novidades: botão ✨ no topo com o número de versões por ver; a janela lista as notas por data, marca as novas,
fecha com Esc ou «Fechar» e, depois de vista, o contador desaparece (por utilizador)."""
import os, json
from playwright.sync_api import sync_playwright

URL = os.environ.get('GS_TEST_URL', 'http://127.0.0.1:8765/index.html')
K = 'grupo_saude_v4_demo_2'
results = []


def check(name, value):
    results.append({'case': name, 'passed': bool(value)})
    print(json.dumps(results[-1], ensure_ascii=False), flush=True)
    assert value, name


with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--no-sandbox'])
    try:
        page = br.new_page(viewport={'width': 1366, 'height': 900})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        page.wait_for_function('window.App&&window.GSReleaseNotesV4')
        page.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';delete s.ceoViewingAs;localStorage.setItem(k,JSON.stringify(s));for(const x of Object.keys(localStorage))if(x.startsWith('gs-news-seen:'))localStorage.removeItem(x)}", K)
        page.reload()
        page.wait_for_function('window.App&&window.GSReleaseNotesV4')
        page.wait_for_selector('#gsNewsBtn', state='attached')

        btn = page.locator('#gsNewsBtn')
        check('menu «Mais» no topo avisa que há novidades', page.locator('#gsMoreBtn .gs-more-dot').count() == 1 and 'novidades' in page.locator('#gsMoreBtn').get_attribute('aria-label'))
        page.locator('#gsMoreBtn').click()
        check('botão Novidades dentro do menu «Mais», com nome escrito', btn.is_visible() and btn.get_attribute('data-more-label') == 'Novidades')
        check('no computador não se repete no menu lateral', not page.locator('#gsNewsNavBtn').is_visible())
        check('primeira vez: 1 versão por ver', btn.locator('.counter').inner_text().strip() == '1' and 'por ver' in btn.get_attribute('aria-label'))

        btn.click()
        dlg = page.locator('#gsNewsDialog')
        dlg.wait_for(state='visible')
        items = dlg.locator('.gs-news-item')
        notes = page.evaluate('GSReleaseNotesV4.NOTES.length')
        check('janela lista todas as versões', items.count() == notes and notes >= 3)
        check('só a mais recente marcada como nova', dlg.locator('.gs-news-item.is-new').count() == 1 and 'novo' in items.first.inner_text())
        check('título acessível', page.evaluate("document.getElementById('gsNewsDialog').getAttribute('aria-labelledby')==='gsNewsTitle'"))
        page.keyboard.press('Escape')
        page.wait_for_function("!document.getElementById('gsNewsDialog').open")
        check('fecha com Esc', True)
        check('depois de vista, o contador desaparece', btn.locator('.counter').count() == 0 and btn.get_attribute('aria-label') == 'Novidades')
        page.wait_for_function("!document.querySelector('#gsMoreBtn .gs-more-dot')")
        check('depois de vista, o aviso do menu «Mais» desaparece', True)

        # Outra pessoa no mesmo navegador ainda tem a versão por ver.
        page.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));const other=Object.keys(s.employees||{}).find(id=>id!=='u1')||'u2';s.currentUser=other;localStorage.setItem(k,JSON.stringify(s))}", K)
        page.reload()
        page.wait_for_selector('#gsNewsBtn', state='attached')
        check('contador é por utilizador', page.locator('#gsNewsBtn .counter').count() == 1)

        # Uma versão nova publicada depois da última vista conta como por ver.
        page.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';localStorage.setItem(k,JSON.stringify(s))}", K)
        page.reload()
        page.wait_for_function('window.GSReleaseNotesV4')
        page.evaluate("()=>{localStorage.setItem('gs-news-seen:u1',GSReleaseNotesV4.NOTES[2].id);GSReleaseNotesV4.refresh()}")
        check('duas versões novas desde a última vista', page.locator('#gsNewsBtn .counter').inner_text().strip() == '2')
        page.locator('#gsMoreBtn').click()
        page.locator('#gsNewsBtn').click()
        page.locator('#gsNewsDialog [data-news-close]').click()
        page.wait_for_function("!document.getElementById('gsNewsDialog').open")
        check('fecha com o botão Fechar', page.locator('#gsNewsBtn .counter').count() == 0)

        page.set_viewport_size({'width': 390, 'height': 844})
        page.wait_for_timeout(300)
        check('no telemóvel o ✨ sai da barra de cima (espaço para o título)', not page.locator('#gsNewsBtn').is_visible())
        page.locator('#menuBtn').click()
        page.locator('#gsNewsNavBtn').click()
        box = page.locator('#gsNewsDialog').bounding_box()
        check('no telemóvel a janela cabe no ecrã', box and box['width'] <= 390 and box['x'] >= 0)
        check('sem erros na página', not errors)
    finally:
        br.close()
print(json.dumps({'passed': len(results), 'scope': 'Novidades'}, ensure_ascii=False))
