"""Marketing › Assistente IA — plano de ações do mês (demonstração sem chave: exemplo por regras; com a chave no
servidor de testes é o Claude). Só números agregados; CEO/Administração aprovam ou rejeitam cada ação. Dados sintéticos."""
import os, json, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.environ.get('GS_TEST_URL', 'http://127.0.0.1:8765/index.html'); ORIGIN = URL.split('/index.html')[0]
K = 'grupo_saude_v4_demo_2'; OUT = Path(os.environ.get('GS_TEST_ARTIFACTS', '/tmp/gs-marketing-plan')); OUT.mkdir(parents=True, exist_ok=True)
results = []; scope = {}


def check(name, value):
    results.append({**scope, 'case': name, 'passed': bool(value)}); print(json.dumps(results[-1], ensure_ascii=False), flush=True); assert value, name


SEED = """([k,theme])=>{const s=JSON.parse(localStorage.getItem(k));s.currentUser='u1';s.ceoRealUser='u1';s.ceoViewingAs=null;delete s.marketingPlans;for(const c of s.clinics)if(c.id==='abranfir'){c.phone='241 000 111';c.nif='500000000';c.ers={...(c.ers||{}),license:'E123456'}}
 const cid=String((s.clinics||[])[0]?.id||'abranfir');s.requests=[...(s.requests||[]).filter(r=>!String(r.id).startsWith('syn-mkp')),...[...Array(12)].map((_,i)=>({id:'syn-mkp'+i,clinic:cid,specialty:i<8?'Fisioterapia':'Osteopatia',created:'2026-10-'+String(i+1).padStart(2,'0')+'T10:00:00Z',stage:i<3?'Marcado':'Por marcar',unmetReason:i>=8?'Sem horário compatível':'',channel:'Instagram',name:'SYN-UTE '+i,phone:'91000000'+i}))];
 localStorage.setItem(k,JSON.stringify(s));localStorage.setItem('gs-v4-theme:u1',theme)}"""


def state(p): return p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))', K)


with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])
    try:
        for device, w, h in [('mobile', 390, 844), ('desktop', 1366, 900)]:
            for theme in (['light', 'dark'] if device == 'desktop' else ['light']):
                scope = {'device': device, 'theme': theme}
                c = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=device != 'desktop', has_touch=device != 'desktop', service_workers='block', accept_downloads=True)
                external = []
                c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(ORIGIN + '/') or r.request.url.startswith(('data:', 'blob:')) else (external.append(r.request.url), r.abort()))
                p = c.new_page(); p.set_default_timeout(9000); errors = []; p.on('pageerror', lambda e: errors.append(str(e))); p.on('dialog', lambda d: d.accept('Fora do orçamento deste mês'))
                p.clock.install(time=datetime.datetime.fromisoformat('2026-11-10T10:00:00+00:00'))
                p.goto(URL); p.wait_for_function('window.MarketingPlanV4&&window.GSMarketingPlan')
                p.evaluate(SEED, [K, theme]); p.reload(); p.wait_for_function('window.MarketingPlanV4'); p.wait_for_timeout(300)
                p.evaluate("App.showView('marketing')"); p.wait_for_timeout(700); p.locator('[data-mk-tab=assistant]').click(); p.wait_for_timeout(600)
                card = p.locator('[data-mkp]')
                check('«Plano de ações do mês» appears in Assistente IA', card.count() == 1 and 'Demonstração' in card.inner_text())
                card.locator('[data-mkp-generate]').click(); p.wait_for_timeout(600)
                plan = (state(p).get('marketingPlans') or [None])[0]
                check('plan generated from aggregated numbers (example without AI)', plan and plan['source'] == 'example' and len(plan['actions']) >= 2 and plan['month'] == 'novembro de 2026')
                check('no personal data in the plan', 'SYN-UTE' not in json.dumps(plan, ensure_ascii=False) and '91000000' not in json.dumps(plan))
                acts = p.locator('[data-mkp-action]')
                check('actions show clinic, channel, budget, why, KPI and steps', acts.count() == len(plan['actions']) and 'Porquê:' in acts.first.inner_text() and 'Medir:' in acts.first.inner_text())
                acts.nth(0).locator('[data-mkp-ok]').click(); p.wait_for_timeout(300)
                p.locator('[data-mkp-action]').nth(1).locator('[data-mkp-no]').click(); p.wait_for_timeout(300)
                a = state(p)['marketingPlans'][0]['actions']
                check('approve and reject (with reason) each action', a[0]['status'] == 'Aprovada' and a[1]['status'] == 'Rejeitada' and a[1]['history'][-1]['note'] == 'Fora do orçamento deste mês')
                img = p.locator('[data-mki]')
                check('«Imagens para publicações» appears with a compliant preview', img.count() == 1 and img.locator('[data-mki-check]').get_attribute('data-mki-check') == 'ok')
                p.locator('[data-mkp-action]').first.locator('[data-mki-from]').click(); p.wait_for_timeout(500)
                img = p.locator('[data-mki]')
                check('«Criar imagem» on a plan action opens the generator with that clinic, specialty and template', img.locator('[name=template]').input_value() == 'specialty' and img.locator('[name=specialty]').input_value() == plan['actions'][0]['specialty'])
                check('only active specialties offered (no Cardiologia/Psicologia)', not any(x in img.locator('[name=specialty] option').all_inner_texts() for x in ['Cardiologia','Psicologia'])); img.locator('[name=specialty]').select_option('Fisioterapia'); p.wait_for_timeout(300); img = p.locator('[data-mki]'); img.locator('[name=template]').select_option('tip'); p.wait_for_timeout(300); img = p.locator('[data-mki]'); img.locator('[name=format]').select_option('square'); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                check('physiotherapy tips offered', any('Dor lombar' in t for t in img.locator('[name=tip] option').all_inner_texts()))
                with p.expect_download() as dl: img.locator('[data-mki-png]').click()
                f = OUT / f'post-{device}-{theme}.png'; dl.value.save_as(str(f)); hd = f.read_bytes()[:24]
                check('square post downloads as 1080×1080 PNG and is logged', hd[:8] == b'\x89PNG\r\n\x1a\n' and int.from_bytes(hd[16:20], 'big') == 1080 and int.from_bytes(hd[20:24], 'big') == 1080 and state(p)['marketingImages'][-1]['format'] == 'square')
                img.locator('[name=theme]').select_option('marinho'); p.wait_for_timeout(300); img = p.locator('[data-mki]'); img.locator('[name=template]').select_option('carousel'); p.wait_for_timeout(400); img = p.locator('[data-mki]')
                n = img.locator('[data-mki-strip] img').count()
                check('carousel shows several slides in a strip with the chosen style', n >= 3 and img.locator('[name=theme]').input_value() == 'marinho' and str(n) in img.locator('[data-mki-png]').inner_text())
                img.locator('[name=template]').select_option('tip'); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                ai_req = []
                fake = {'source': 'claude', 'note': '', 'status': {'spent': 0.01, 'budget': 10}, 'versions': {k: {'label': l, 'text': f'Texto {l}. Mexa-se todos os dias.\n\nRegisto ERS n.º 1', 'issues': []} for k, l in [('instagram', 'Instagram'), ('facebook', 'Facebook'), ('google', 'Perfil Google'), ('story', 'História')]}}
                p.route('**/api/v4-extensions?resource=ad-ai', lambda r: (ai_req.append(json.loads(r.request.post_data)), r.fulfill(status=200, content_type='application/json', body=json.dumps(fake))))
                p.evaluate("Object.defineProperty(window.GSExt,'server',{get:()=>true,configurable:true})"); p.evaluate('MarketingImagesV4.select({})'); p.wait_for_timeout(300)
                p.locator('[data-mki] [data-mki-ai]').click(); p.wait_for_timeout(600); img = p.locator('[data-mki]')
                check('«Escrever legendas com IA» shows one version per network (server, not browser)', img.locator('[data-mki-net]').count() == 4 and ai_req and ai_req[0]['action'] == 'caption' and 'Texto Instagram' in img.locator('[data-mki-edit]').input_value() and img.locator('[data-mki-capcheck]').get_attribute('data-mki-capcheck') == 'ok')
                img.locator('[data-mki-net=google]').click(); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                img.locator('[data-mki-edit]').fill('Cura garantida da dor!'); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                check('edited caption is checked again (promise of cure flagged)', img.locator('[data-mki-capcheck]').get_attribute('data-mki-capcheck') == 'block' and img.locator('[data-mki-net=google]').get_attribute('aria-selected') == 'true')
                png1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
                p.route('**/api/v4-extensions?resource=ad-ai', lambda r: (ai_req.append(json.loads(r.request.post_data)), r.fulfill(status=200, content_type='application/json', body=json.dumps({'photo': 'data:image/png;base64,' + png1, 'note': 'Imagem criada com IA', 'status': {'spent': 0.06, 'budget': 10}}) if json.loads(r.request.post_data)['action'] == 'image' else json.dumps(fake))))
                img.locator('[name=scene]').select_option('natureza'); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                img.locator('[data-mki-photo]').click(); p.wait_for_timeout(600); img = p.locator('[data-mki]')
                src = p.evaluate("decodeURIComponent(document.querySelector('[data-mki-preview]').src)")
                check('AI photo (fixed scene, server) becomes the background with «Imagem criada com IA»', ai_req[-1]['action'] == 'image' and ai_req[-1]['scene'] == 'natureza' and 'Imagem criada com IA' in src and 'data:image/png;base64,' in src and img.locator('[data-mki-photo]').count() == 0)
                with p.expect_download() as dl2: img.locator('[data-mki-png]').click()
                f2 = OUT / f'post-photo-{device}-{theme}.png'; dl2.value.save_as(str(f2))
                check('post with AI photo still downloads as PNG', f2.read_bytes()[:8] == b'\x89PNG\r\n\x1a\n')
                fq = {'items': [], 'assets': 0, 'reqs': []}
                def fake_queue(r):
                    body = json.loads(r.request.post_data or '{}'); fq['reqs'].append(body); act = body.get('action')
                    if act == 'submit':
                        fq['items'].append({'id': 'adq_%d' % len(fq['items']), 'kind': body['kind'], 'clinic': 'Abranfir', 'specialty': body.get('specialty'), 'title': body.get('title'), 'networks': body['networks'], 'captions': body['captions'], 'assetIds': body['assetIds'], 'status': 'Por aprovar', 'createdByName': 'CEO', 'results': []})
                    elif act in ('approve', 'reject'):
                        ids = body.get('ids') or [body.get('id')]
                        for x in fq['items']:
                            if x['id'] in ids: x['status'] = 'Publicada' if act == 'approve' else 'Rejeitada'
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({'items': list(reversed(fq['items'])), 'canApprove': True, 'connected': {'meta': True, 'google': False}}))
                def fake_asset(r):
                    body = json.loads(r.request.post_data); fq['assets'] += 1; fq['reqs'].append({'action': 'asset', 'jpeg': body['data'].startswith('data:image/jpeg;base64,')})
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({'id': 'ada_%018x' % fq['assets']}))
                p.route('**/api/v4-extensions?resource=ad-queue', fake_queue); p.route('**/api/v4-extensions?resource=ad-asset-put', fake_asset)
                p.route('**/api/v4-extensions?resource=ad-asset&id=*', lambda r: r.fulfill(status=200, content_type='image/png', body=__import__('base64').b64decode(png1)))
                img.locator('[name=scene]').select_option(''); p.wait_for_timeout(200); img = p.locator('[data-mki]'); img.locator('[name=template]').select_option('carousel'); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                img.locator('[data-mki-netpick=facebook]').uncheck(); img.locator('[data-mki-submit]').click(); p.wait_for_timeout(1500)
                sub = [x for x in fq['reqs'] if x.get('action') == 'submit']
                check('«Enviar para aprovação» uploads every slide as JPEG and submits carousel to the chosen network', len(sub) == 1 and sub[0]['kind'] == 'carousel' and sub[0]['networks'] == ['instagram'] and fq['assets'] == len(sub[0]['assetIds']) >= 3 and all(x.get('jpeg') for x in fq['reqs'] if x.get('action') == 'asset') and sub[0]['captions']['instagram'])
                adq = p.locator('[data-adq=marketing]')
                check('«Publicações por aprovar» card shows the item with approve/reject', adq.count() == 1 and adq.locator('[data-adq-ok]').count() == 1 and 'Carrossel' in adq.inner_text())
                adq.locator('.gs-cl-row').first.click(); p.wait_for_timeout(200)
                adq.locator('[data-adq-ok]').click(); p.wait_for_timeout(800); adq = p.locator('[data-adq=marketing]')
                check('approval is decided by the server and the item shows «Publicada»', any(x.get('action') == 'approve' for x in fq['reqs']) and 'Publicada' in (adq.text_content() or ''))
                img = p.locator('[data-mki]'); img.locator('[name=template]').select_option('tip'); p.wait_for_timeout(300); img = p.locator('[data-mki]')
                for fmt in ('story', 'google'):
                    img.locator('[name=format]').select_option(fmt); p.wait_for_timeout(300); img = p.locator('[data-mki]'); img.locator('[data-mki-submit]').click(); p.wait_for_timeout(1200); img = p.locator('[data-mki]')
                p.evaluate("App.showView('today')"); p.wait_for_timeout(900)
                tq = p.locator('[data-adq=today]')
                check('Hoje shows pending items with «Aprovar todas»', tq.count() == 1 and tq.locator('[data-adq-all]').count() == 1 and tq.locator('[data-adq-item]').count() == 2)
                tq.locator('[data-adq-all]').click(); p.wait_for_timeout(900)
                ap = [x for x in fq['reqs'] if x.get('action') == 'approve' and x.get('ids')]
                check('«Aprovar todas» approves the story and the Google post in one go; card disappears', ap and len(ap[-1]['ids']) == 2 and p.locator('[data-adq=today]').count() == 0)
                p.evaluate("App.showView('marketing')"); p.wait_for_timeout(700)
                check('no external requests from the browser', not external)
                check('no page errors', not errors); check('no horizontal overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
                p.screenshot(path=str(OUT / f'marketing-plan-{device}-{theme}.png')); c.close()
    finally:
        (OUT / 'marketing-plan-results.json').write_text(json.dumps(results, indent=2, ensure_ascii=False)); browser.close()
print(json.dumps({'passed': sum(r['passed'] for r in results), 'total': len(results)}))
