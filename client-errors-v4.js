/* Erros do programa.
   1) Apanha os erros que acontecem no navegador de quem usa o programa e envia-os ao servidor (só com sessão iniciada,
      sem dados pessoais: o servidor limpa emails e números). Cada erro diferente é enviado uma vez por sessão, no máximo 10.
   2) Em Administração do sistema → Auditoria, mostra ao CEO e à Administração a lista «Erros do programa», agrupada por
      semana (servidor + ecrãs dos colaboradores). Carregado primeiro, para apanhar também os erros do arranque. */
(() => {
  'use strict';
  if (window.GSClientErrorsV4) return;

  const MAX_SENT = 10;
  const sent = new Set();
  const captured = [];

  const real = () => document.documentElement.dataset.mode === 'authenticated';
  const currentView = () => document.querySelector('.view.active')?.id || '';
  const E = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function capture(info) {
    const item = {
      msg: String(info.msg || '').slice(0, 300),
      src: String(info.src || '').slice(0, 300),
      line: Number.isInteger(info.line) ? info.line : null,
      type: String(info.type || 'Error').slice(0, 60),
      view: currentView(),
    };
    if (!item.msg) return;
    const key = [item.msg, item.src, item.line].join('|');
    if (sent.has(key)) return;
    sent.add(key);
    captured.push(item);
    if (!real() || sent.size > MAX_SENT) return;
    try {
      fetch('/api/v4-extensions?resource=client-error', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(item),
      }).catch(() => {});
    } catch {}
  }

  window.addEventListener('error', (e) => {
    // Falhas a carregar imagens ou ficheiros chegam aqui sem mensagem: não são erros do código.
    if (!e || !e.message) return;
    capture({ msg: e.message, src: e.filename, line: e.lineno, type: e.error?.name || 'Error' });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e?.reason;
    capture({ msg: r?.message || String(r ?? ''), src: (r?.stack || '').match(/https?:\/\/[^\s)]+?\.js/)?.[0] || '', type: r?.name || 'Promessa' });
  });

  /* ---------- Painel «Erros do programa» (Auditoria) ---------- */
  let generation = 0;

  function when(at) {
    const d = new Date(at);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  function render(data) {
    const host = document.getElementById('audit');
    if (!host) return;
    let box = document.getElementById('gsErrorsPanel');
    if (!box) {
      box = document.createElement('details');
      box.id = 'gsErrorsPanel';
      box.className = 'card gs-errors-panel';
      const head = host.querySelector('.page-head');
      head ? head.after(box) : host.prepend(box);
    }
    const weeks = data.weeks || [];
    const thisWeek = weeks.length ? weeks[0].week : '';
    const current = weeks.filter((g) => g.week === thisWeek);
    const total = current.reduce((n, g) => n + g.count, 0);
    box.open = box.dataset.touched ? box.open : current.length > 0;
    const rows = weeks
      .map(
        (g) => `<tr><td>${E(g.week)}</td><td>${g.kind === 'navegador' ? 'Ecrã' : 'Servidor'}</td><td>${E(g.where)}</td>` +
          `<td>${E(g.type)}: ${E(g.msg)}</td><td class="num">${g.count}</td><td>${E((g.roles || []).join(', ') || '—')}</td><td>${E(when(g.last))}</td></tr>`
      )
      .join('');
    box.innerHTML =
      `<summary><b>Erros do programa</b> <span class="muted">${weeks.length ? `esta semana: ${total} ocorrência(s) · ${current.length} erro(s) diferente(s)` : 'sem erros registados'}</span></summary>` +
      `<p class="muted">Erros inesperados no servidor e nos ecrãs dos colaboradores (sem dados pessoais). O mesmo erro na mesma semana aparece numa só linha. Quando surgem erros novos, o CEO recebe um email.</p>` +
      (weeks.length
        ? `<div class="table-wrap" tabindex="0" role="region" aria-label="Erros do programa por semana"><table class="gs-errors-table"><thead><tr><th>Semana</th><th>Origem</th><th>Onde</th><th>Erro</th><th class="num">Vezes</th><th>Perfis</th><th>Último</th></tr></thead><tbody>${rows}</tbody></table></div>`
        : '<p>Nenhum erro registado. 👍</p>');
  }

  async function refresh() {
    const mine = ++generation;
    const box = document.getElementById('gsErrorsPanel');
    if (!real()) {
      box?.remove();
      return;
    }
    try {
      const r = await fetch('/api/v4-extensions?resource=errors', { credentials: 'same-origin', cache: 'no-store' });
      if (mine !== generation) return;
      if (!r.ok) {
        box?.remove();
        return;
      }
      render(await r.json());
    } catch {
      if (mine === generation) box?.remove();
    }
  }

  document.addEventListener('gs:view-changed', (e) => {
    if (e.detail?.id === 'audit') refresh();
  });
  document.addEventListener('toggle', (e) => {
    if (e.target?.id === 'gsErrorsPanel') e.target.dataset.touched = '1';
  }, true);

  const style = document.createElement('style');
  style.textContent =
    '#gsErrorsPanel{margin:0 0 16px;padding:12px 16px}#gsErrorsPanel>summary{cursor:pointer;min-height:32px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
    '#gsErrorsPanel .gs-errors-table{width:100%;border-collapse:collapse;font-size:13px}#gsErrorsPanel .gs-errors-table th,#gsErrorsPanel .gs-errors-table td{padding:6px 8px;border-bottom:1px solid var(--line,#e3e8ef);text-align:left;vertical-align:top}' +
    '#gsErrorsPanel .num{text-align:right}#gsErrorsPanel .table-wrap{overflow:auto;max-height:420px}';
  document.head.appendChild(style);

  window.GSClientErrorsV4 = { capture, captured, refresh, render };
})();
