'use strict';
/* Erros do programa vistos no navegador: regras (limpeza, ruído, semanas) e rotas do servidor (sessão, limite, quem consulta). */
const assert = require('node:assert/strict');
const L = require('../lib/error-log');
const H = require('../api/v4-extensions');

let count = 0;
async function test(name, run) {
  await run();
  count++;
  console.log('PASS Erros do programa: ' + name);
}

// Base de dados falsa: só app_settings (chave → valor JSON).
function fakeDb() {
  const settings = new Map();
  return {
    settings,
    async query(sql, params = []) {
      if (/^insert into app_settings/.test(sql)) {
        const [key, item, max] = params;
        const prev = settings.get(key)?.items || [];
        settings.set(key, { items: [JSON.parse(item)].concat(prev).slice(0, max) });
        return [];
      }
      if (/select key,value from app_settings where key=any/.test(sql)) {
        return params[0].filter((k) => settings.has(k)).map((k) => ({ key: k, value: settings.get(k) }));
      }
      throw Error('SQL inesperado: ' + sql);
    },
  };
}

function res() {
  const r = { code: 0, body: null, setHeader() {}, status(c) { r.code = c; return r; }, json(j) { r.body = j; return r; } };
  return r;
}

(async () => {
  await test('limpa dados pessoais e caminhos; ignora ruído do navegador', async () => {
    const item = L.clientItem({ msg: 'falhou para ana@exemplo.pt nif 123456789', src: 'https://gruposaude.online/hr-ui-v4.js?v=9#x', line: 40, view: 'hr', type: 'TypeError' }, { role: 'Técnico/a', email: 'ana@exemplo.pt' });
    assert.equal(item.where, 'hr · hr-ui-v4.js:40');
    assert.equal(item.kind, 'navegador');
    assert.equal(item.role, 'Técnico/a');
    assert.ok(!JSON.stringify(item).includes('ana@') && !JSON.stringify(item).includes('123456789'));
    assert.equal(L.clientItem({ msg: 'ResizeObserver loop completed with undelivered notifications.' }), null);
    assert.equal(L.clientItem({ msg: 'Script error.' }), null);
    assert.equal(L.clientItem({ msg: 'x', src: 'chrome-extension://abc/inject.js' }), null);
    assert.equal(L.clientItem({}), null);
  });

  await test('semana ISO e agrupamento do mesmo erro', async () => {
    assert.equal(L.isoWeek('2026-12-11T10:00:00Z'), '2026-S50');
    assert.equal(L.isoWeek('2027-01-01T10:00:00Z'), '2026-S53');
    const g = L.weekly([
      { at: '2026-12-10T10:00:00Z', kind: 'navegador', where: 'a', type: 'E', msg: 'm', role: 'CEO' },
      { at: '2026-12-11T10:00:00Z', kind: 'navegador', where: 'a', type: 'E', msg: 'm', role: 'Técnico/a' },
      { at: '2026-12-01T10:00:00Z', kind: 'navegador', where: 'a', type: 'E', msg: 'm' },
      { at: '2026-12-11T09:00:00Z', where: 'rota', type: 'E', msg: 'servidor' },
    ]);
    assert.equal(g.length, 3);
    assert.equal(g[0].week, '2026-S50');
    assert.equal(g[0].count, 2);
    assert.deepEqual(g[0].roles, ['CEO', 'Técnico/a']);
    assert.equal(g.at(-1).week, '2026-S49');
  });

  await test('rota: sem sessão recusa; com sessão guarda; limite de 20 em 10 minutos', async () => {
    const db = fakeDb();
    const deps = (actor) => ({ env: {}, errlog: { db }, context: async () => ({ s: {}, actor }) });
    const req = (body) => ({ method: 'POST', query: { resource: 'client-error' }, headers: { 'content-type': 'application/json' }, body });
    let r = res();
    await H(req({ msg: 'x' }), r, deps(null));
    assert.equal(r.code, 401);
    const actor = { id: 'tec-limite', role: 'Técnico/a' };
    for (let i = 0; i < 20; i++) {
      r = res();
      await H(req({ msg: 'erro ' + i, view: 'agenda' }), r, deps(actor));
      assert.equal(r.code, 200);
    }
    r = res();
    await H(req({ msg: 'erro 21' }), r, deps(actor));
    assert.equal(r.code, 429);
    assert.equal(db.settings.get(L.CLIENT_KEY).items.length, 20);
  });

  await test('rota: só o CEO e a Administração veem a lista, agrupada por semana', async () => {
    const db = fakeDb();
    await L.recordClient({ msg: 'falha no ecrã', view: 'agenda' }, { role: 'CEO' }, {}, { db });
    await L.record(Error('falha no servidor'), 'rota', {}, { db });
    const get = async (role) => {
      const r = res();
      await H({ method: 'GET', query: { resource: 'errors' }, headers: {} }, r, { env: {}, errlog: { db }, context: async () => ({ s: {}, actor: role ? { id: 'x', role } : null }) });
      return r;
    };
    assert.equal((await get('Técnico/a')).code, 403);
    assert.equal((await get(null)).code, 403);
    assert.equal((await get('Administração')).code, 200);
    const r = await get('CEO');
    assert.equal(r.code, 200);
    assert.equal(r.body.client.length, 1);
    assert.equal(r.body.server.length, 1);
    assert.equal(r.body.weeks.length, 2);
  });

  console.log(JSON.stringify({ passed: count, scope: 'Erros do programa (navegador e servidor)' }));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
