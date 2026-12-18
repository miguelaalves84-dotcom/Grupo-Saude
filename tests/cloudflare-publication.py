"""Read-only check of exact preview assets; inspect production without deploying."""
import hashlib
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

preview = os.environ['GS_PREVIEW_TEST_URL']
origin = urllib.parse.urlsplit(preview)
if origin.scheme != 'https' or not origin.hostname.endswith('.grupo-saude.pages.dev'):
    raise RuntimeError('Unexpected Cloudflare preview')
base = f'https://{origin.netloc}'

def read(url):
    request = urllib.request.Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'GS-V4-publication-check'})
    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read()

for asset in ['app.js', 'finance-ui-v4.js', 'deployment-version-v4.js']:
    expected = Path(asset).read_bytes()
    actual = read(base + '/' + asset)
    if actual != expected:
        raise RuntimeError(f'Preview asset differs from tested commit: {asset}')
    print('PASS Cloudflare asset:', asset, hashlib.sha256(actual).hexdigest()[:16])
# Logo após a publicação, as funções da Cloudflare podem demorar uns segundos a ficar ativas (até lá o endereço
# devolve a página). Tenta durante ~2 minutos antes de falhar.
import time
identity = None
for attempt in range(12):
    raw_identity = read(base + '/api/version?t=%d' % attempt)
    try:
        identity = json.loads(raw_identity)
        break
    except ValueError:
        print('Cloudflare /api/version ainda sem funções (tentativa %d), a aguardar…' % (attempt + 1), flush=True)
        time.sleep(10)
if identity is None:
    # Mostra o que a Cloudflare devolveu (sem segredos: é um endereço público) para se perceber a causa.
    hint = ''
    if raw_identity.lstrip()[:15].lower().startswith(b'<!doctype html'):
        # A Cloudflare devolve a página em vez da função quando as funções não arrancaram ou quando
        # o limite diário gratuito de pedidos às funções se esgotou (repõe às 00:00 UTC).
        hint = ' — a Cloudflare devolveu a página: funções não ativas ou limite diário de pedidos esgotado (repõe às 00:00 UTC)'
    raise RuntimeError('Cloudflare /api/version did not return JSON (%d bytes)%s: %r' % (len(raw_identity), hint, raw_identity[:300]))
expected_sha = os.environ['GS_PREVIEW_COMMIT']
if identity.get('commit') and identity['commit'] != expected_sha:
    raise RuntimeError('Cloudflare deployed a different commit')
print('Cloudflare runtime identity:', json.dumps(identity, ensure_ascii=False))
# A legacy production deployment may have no identity endpoint. Its content is inspected only.
try:
    live = read('https://grupo-saude.pages.dev/app.js')
    print('Production app.js equals tested preview:', live == Path('app.js').read_bytes())
    print('Production app.js SHA256:', hashlib.sha256(live).hexdigest())
except (urllib.error.URLError, TimeoutError) as error:
    print('Production read-only inspection unavailable:', type(error).__name__)
