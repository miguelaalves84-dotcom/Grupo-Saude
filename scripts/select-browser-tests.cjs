'use strict';
/* Escolhe que testes de navegador correm no CI.
   - Bateria completa: commit com «[completo]» na mensagem, envio sem «antes» conhecido, ou alteração em ficheiros
     partilhados (index.html, app.js, estilos gerais, menu, construção, dependências, testes partilhados, este ficheiro).
   - Caso contrário: um conjunto essencial (~12 testes) + os testes da área alterada (mesmo prefixo do nome, ou testes
     que referem o ficheiro alterado ou o seu objeto global).
   Saída: suites=[...] para $GITHUB_OUTPUT. Uso local: node scripts/select-browser-tests.cjs <ficheiro alterado>... */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const all = JSON.parse(fs.readFileSync(path.join(root, 'tests/browser-suites.json'), 'utf8'));

const ESSENTIAL = [
  'browser', 'global-layout-browser', 'navigation-sheet-browser', 'search-browser', 'module-dashboards-browser',
  'today-browser', 'dialogs-browser', 'click-guards-browser', 'accessibility-browser', 'session-guard-browser',
  'ceo-panel-browser', 'errors-panel-browser',
].filter((s) => all.includes(s));

const SHARED = [
  /^index\.html$/, /^app\.js$/, /^styles\.css$/, /^design-system-v4\.css$/, /^brand-font-v4\.css$/, /^fields-v4\.css$/,
  /^workspace-shell-v4\.js$/, /^gs-(topnav|searchbar|compact|dialog)-v4\.js$/, /^access-policy-core-v4\.js$/,
  /^role-access-admin-v4\.js$/, /^server-sync-v4\.js$/, /^boot-ready-v4\.js$/, /^demo-fictitious-v4\.js$/,
  /^scripts\/build-static\.cjs$/, /^scripts\/select-browser-tests\.cjs$/, /^package(-lock)?\.json$/,
  /^\.github\/workflows\//, /^tests\/support\//, /^tests\/browser-suites\.json$/, /^tests\/[^/]+-server\.cjs$/, /^vendor\//,
];

function changedFiles() {
  if (process.argv.length > 2) return { files: process.argv.slice(2), full: false, why: 'ficheiros indicados' };
  const event = process.env.GS_EVENT || '';
  const before = process.env.GS_BEFORE || '';
  const sha = process.env.GS_SHA || 'HEAD';
  const message = process.env.GS_MESSAGE || '';
  if (/\[completo\]/i.test(message)) return { full: true, why: 'commit com [completo]' };
  if (event !== 'push' || !/^[0-9a-f]{40}$/.test(before) || /^0+$/.test(before)) return { full: true, why: 'sem envio anterior conhecido (' + (event || 'local') + ')' };
  try {
    const out = execFileSync('git', ['diff', '--name-only', before, sha], { cwd: root, encoding: 'utf8' });
    return { files: out.split('\n').filter(Boolean), full: false, why: 'alterações desde ' + before.slice(0, 7) };
  } catch {
    return { full: true, why: 'não foi possível comparar com o envio anterior' };
  }
}

function areaOf(file) {
  const base = path.basename(file).replace(/\.(js|cjs|css|py)$/, '').replace(/-(v4|core-v4|ui-v4|browser|postgres|service)$/, '');
  return base.split('-')[0];
}

function select() {
  const c = changedFiles();
  if (c.full) return { suites: all, why: c.why };
  const shared = c.files.filter((f) => SHARED.some((re) => re.test(f)));
  if (shared.length) return { suites: all, why: 'ficheiros partilhados: ' + shared.slice(0, 5).join(', ') };
  const picked = new Set(ESSENTIAL);
  const texts = Object.fromEntries(all.map((s) => {
    const f = path.join(root, 'tests', s + '.py');
    return [s, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''];
  }));
  for (const file of c.files) {
    const base = path.basename(file);
    const direct = /^tests\/(.+-browser)\.py$/.exec(file);
    if (direct && all.includes(direct[1])) picked.add(direct[1]);
    // Mesmo prefixo de área (ex.: hr-portal-ui-v4.js → hr-*-browser).
    const area = areaOf(file);
    if (area && area.length >= 2) for (const s of all) if (s.split('-')[0] === area) picked.add(s);
    // Testes que referem o ficheiro ou o objeto global que ele cria.
    const names = [base];
    const full = path.join(root, file);
    if (/\.js$/.test(file) && fs.existsSync(full)) {
      for (const m of fs.readFileSync(full, 'utf8').matchAll(/window\.([A-Z][A-Za-z0-9]+V4|GS[A-Za-z0-9]+)\s*=/g)) names.push(m[1]);
    }
    for (const s of all) if (names.some((n) => texts[s].includes(n))) picked.add(s);
  }
  return { suites: all.filter((s) => picked.has(s)), why: c.why + ' — ' + c.files.length + ' ficheiro(s)' };
}

const r = select();
console.error(`Testes de navegador: ${r.suites.length} de ${all.length} (${r.why})`);
process.stdout.write('suites=' + JSON.stringify(r.suites) + '\n');
