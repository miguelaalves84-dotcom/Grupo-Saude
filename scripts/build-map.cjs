'use strict';
/* Gera docs/MAPA.md: o mapa do programa (áreas → ecrãs, ficheiros do ecrã → testes, rotas do servidor, permissões).
   Correr: npm run map   (o ficheiro é gerado; não editar à mão). */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(root, f));

const index = read('index.html');
const shell = read('workspace-shell-v4.js');
const tests = fs.readdirSync(path.join(root, 'tests')).filter((f) => /\.(cjs|py|mjs)$/.test(f));
const testText = Object.fromEntries(tests.map((f) => [f, read('tests/' + f)]));

// Nome visível de cada ecrã: o botão do menu lateral (data-view) ou o título da secção.
function viewLabel(id) {
  const plain = id.replace(/@.*/, '');
  const esc = plain.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const btn = index.match(new RegExp(`data-view="${esc}"[^>]*>(?:[^<]*<span>)?([^<]+)`));
  if (btn && btn[1].replace(/^[^\p{L}]+/u, '').trim()) return btn[1].replace(/^[^\p{L}]+/u, '').trim();
  const sec = index.match(new RegExp(`<section id="${esc}"[^>]*>.*?<h1>([^<]+)</h1>`, 's'));
  if (sec) return sec[1].trim();
  const known = { reports: 'Relatórios', stock: 'Stock', chat: 'Chat', alerts: 'Alertas', security: 'Segurança' };
  return plain.startsWith('hub-') ? 'Dashboard da área' : known[plain] || plain;
}

// 1) Áreas do menu → ecrãs.
const groupsSrc = shell.match(/const groups=(\[\[.*?\]\]\]);/s);
const groups = groupsSrc ? eval(groupsSrc[1]) : [];

// 2) Ficheiros do ecrã, pela ordem de carregamento, com a 1.ª linha de comentário e os testes que os referem.
const scripts = [...index.matchAll(/<script src="([^"#?:]+\.js)/g)].map((m) => m[1]).filter(exists);
function describe(file) {
  const head = read(file).slice(0, 600);
  const c = head.match(/\/\*\s*([^*]+?)(?:\*\/|\n)/) || head.match(/\/\/\s*(.+)/);
  return c ? c[1].replace(/\s+/g, ' ').trim().slice(0, 140) : '';
}
function globalsOf(file) {
  return [...read(file).matchAll(/window\.([A-Z][A-Za-z0-9]+V4|GS[A-Za-z0-9]+)\s*=/g)].map((m) => m[1]);
}
function testsFor(file) {
  const base = path.basename(file);
  const names = [base, ...globalsOf(file)];
  // require('../ficheiro') sem «.js» também conta
  const noExt = new RegExp('[/\'"`]' + base.replace(/\.js$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"`]');
  return tests.filter((t) => names.some((n) => testText[t].includes(n)) || noExt.test(testText[t]));
}

// 3) Servidor: cada função api/*.js → recursos (resource==='x') e módulos de lib usados.
const apis = fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).sort();
function apiInfo(f) {
  const src = read('api/' + f);
  const resources = [...new Set([...src.matchAll(/resource\s*===\s*'([a-z0-9-]+)'/g)].map((m) => m[1]))].sort();
  const libs = [...new Set([...src.matchAll(/require\('\.\.\/lib\/([^']+)'\)/g)].map((m) => m[1].replace(/\.c?js$/, '')))].sort();
  return { resources, libs };
}

// 4) Permissões (perfil → ações possíveis).
const policy = read('access-policy-core-v4.js');
const actionsSrc = policy.match(/const actions=(\[\[.*?\]\]);/s);
const actions = actionsSrc ? eval(actionsSrc[1]) : [];

const out = [];
out.push('# Mapa do programa Grupo Saúde V4', '');
out.push('> Gerado por `npm run map` (scripts/build-map.cjs). Não editar à mão.', '');
out.push(`Resumo: ${groups.length} áreas · ${scripts.length} ficheiros de ecrã · ${apis.length} funções de servidor · ${tests.length} testes · ${actions.length} permissões.`, '');

out.push('## 1. Áreas do menu → ecrãs', '');
for (const [area, views] of groups) {
  out.push(`- **${area}**: ` + views.map((v) => `${viewLabel(v)} (\`${v}\`)`).join(', '));
}
out.push('');

out.push('## 2. Ficheiros do ecrã (ordem de carregamento) → testes', '');
out.push('| # | Ficheiro | KB | Para que serve | Testes que o referem |', '|---|---|---|---|---|');
scripts.forEach((f, i) => {
  const kb = Math.round(fs.statSync(path.join(root, f)).size / 1024);
  const t = testsFor(f);
  const shown = t.slice(0, 6).map((x) => '`' + x + '`').join(' ') + (t.length > 6 ? ` +${t.length - 6}` : '');
  out.push(`| ${i + 1} | \`${f}\` | ${kb} | ${describe(f).replace(/\|/g, '/')} | ${shown || '—'} |`);
});
out.push('');

out.push('## 3. Servidor (api/) → recursos e serviços', '');
out.push('| Função | Recursos (`?resource=`) | Serviços em lib/ |', '|---|---|---|');
for (const f of apis) {
  const { resources, libs } = apiInfo(f);
  out.push(`| \`api/${f}\` | ${resources.join(', ') || '—'} | ${libs.join(', ') || '—'} |`);
}
out.push('');

out.push('## 4. Permissões (Tabelas → Permissões)', '');
for (const [id, label] of actions) out.push(`- \`${id}\` — ${label}`);
out.push('');

const sem = scripts.filter((f) => !testsFor(f).length);
out.push('## 5. Ficheiros sem teste que refira o nome do ficheiro ou o seu objeto global\n\nPodem estar cobertos indiretamente (por outros ecrãs); são os primeiros candidatos a um teste próprio.', '');
out.push(sem.length ? sem.map((f) => '- `' + f + '`').join('\n') : 'Nenhum.');
out.push('');

fs.writeFileSync(path.join(root, 'docs/MAPA.md'), out.join('\n'));
console.log(`docs/MAPA.md: ${groups.length} áreas, ${scripts.length} ficheiros, ${apis.length} funções, ${sem.length} sem testes.`);
