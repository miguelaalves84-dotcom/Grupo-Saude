"""Resolve the immutable Cloudflare deployment for this exact CI head commit."""
import json
import os
import re
import time
import urllib.request

REPO = 'miguelaalves84-dotcom/Grupo-Saude'
sha = os.environ['GS_PREVIEW_COMMIT']
if not re.fullmatch(r'[0-9a-f]{40}', sha):
    raise RuntimeError('Invalid commit')
request = urllib.request.Request(
    # Filtra pelo nome: com dezenas de trabalhos de CI no mesmo commit, a primeira página (30) já não chegava ao «Cloudflare Pages».
    f'https://api.github.com/repos/{REPO}/commits/{sha}/check-runs?check_name=Cloudflare%20Pages&per_page=100',
    headers={'Authorization': 'Bearer ' + os.environ['GH_READ_TOKEN'],
             'Accept': 'application/vnd.github+json', 'User-Agent': 'GS-V4-preview-regression'})
# O mesmo commit pode ser publicado pela Cloudflare em várias branches (ex.: a do PR e a dev/...). Escolher a
# publicação da branch do PR (GITHUB_HEAD_REF); só se não existir usar outra.
head = os.environ.get('GITHUB_HEAD_REF', '')
alias = re.sub(r'[^a-z0-9]+', '-', head.lower())[:28].strip('-') if head else ''
def rank(check):
    summary = (check.get('output') or {}).get('summary') or ''
    return 0 if alias and f'https://{alias}.grupo-saude.pages.dev' in summary else 1
for attempt in range(12):
    with urllib.request.urlopen(request, timeout=20) as response:
        checks = json.load(response)['check_runs']
    for check in sorted(checks, key=rank):
        if check['name'] != 'Cloudflare Pages' or check['head_sha'] != sha:
            continue
        if check['conclusion'] == 'failure':
            raise RuntimeError('Cloudflare build failed')
        if check['conclusion'] == 'success':
            match = re.search(r'https://[0-9a-f]{8}\.grupo-saude\.pages\.dev', (check.get('output') or {}).get('summary') or '')
            if match:
                url = match.group() + '/index.html'
                with open(os.environ['GITHUB_ENV'], 'a', encoding='utf-8') as target:
                    target.write('GS_PREVIEW_TEST_URL=' + url + '\n')
                print('Verified Cloudflare head:', sha, url)
                raise SystemExit(0)
    time.sleep(10)
raise RuntimeError('No verified Cloudflare preview for this commit')
