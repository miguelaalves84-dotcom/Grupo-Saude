/* Arranque mais leve: os módulos só de gestão (marketing, site, contabilidade, contratos, painéis…) não são descarregados
   por quem não os pode abrir. Decide-se antes de os carregar, com o perfil guardado neste aparelho:
   - CEO, Administração, Sócio, demonstração e quem tiver qualquer permissão além das normais da sua função: carrega tudo, pela ordem de sempre;
   - técnico, médico, administrativa, call center e básico, só com as permissões normais: não carrega;
   - primeira entrada (ainda sem dados): não carrega; quando chegam os dados a página recarrega já com o perfil certo.
   Se mais tarde a pessoa passar a precisar deles, missing() fica verdadeiro e a página recarrega. As permissões continuam a ser verificadas no servidor. */
(() => {
  'use strict';
  const K = 'grupo_saude_v4_demo_2', TRY = 'gs-role-load-try';
  const STAFF = ['ADMINISTRATIVA', 'CALL CENTER', 'MEDICO/A', 'TECNICO/A', 'BASICO'];
  let storageOk = true;
  try { sessionStorage.setItem('gs-role-load-test', '1'); sessionStorage.removeItem('gs-role-load-test'); } catch { storageOk = false; }

  /** true = precisa dos módulos de gestão; null = ainda não se sabe quem é. */
  function needs(s) {
    const P = window.GSAccessPolicy;
    if (!P || !storageOk) return true;
    if (s?.authMode !== 'real') return document.documentElement.dataset.launch === '1' ? null : true;
    const id = String(s.authenticatedSubject || s.currentUser || '');
    const u = s.employees?.[id] || (s.users || []).find((x) => String(x.id) === id);
    if (!u) return null;
    const role = P.norm(u.role || u.kind);
    if (!STAFF.includes(role)) return true;
    /* Permissões normais de qualquer destas funções não abrem módulos de gestão. */
    const base = new Set(STAFF.flatMap((r) => P.defaults(r)));
    const own = s.userActionPermissions?.[id] || u.hr?.actionPermissions || {};
    const extra = (o) => Object.entries(o || {}).some(([k, v]) => (v === true || v === 1) && !base.has(k));
    return extra(own) || extra(s.roleActionPermissions?.[role]);
  }
  const state = () => { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch { return {}; } };
  const loaded = needs(state()) === true;

  window.GSRoleLoad = {
    needs, loaded,
    /** Escreve o <script> no sítio exato onde estava na página, para a ordem não mudar. */
    script(src, files) {
      if (!loaded) return;
      document.write('<script src="' + src + '"' + (files ? ' data-files="' + files + '"' : '') + '><\/script>');
    },
    missing: () => !loaded && needs(state()) === true,
    /** Recarrega uma vez para trazer o que falta; nunca entra em ciclo. */
    reloadIfMissing() {
      if (!this.missing()) { try { sessionStorage.removeItem(TRY); } catch {} return false; }
      try { if (sessionStorage.getItem(TRY) === '1') return false; sessionStorage.setItem(TRY, '1'); } catch { return false; }
      location.reload();
      return true;
    },
  };
  /* Com o programa aberto: só recarrega quando a pessoa muda de ecrã (nunca a meio do que está a escrever). */
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-view]') && window.GSRoleLoad.missing() && !document.querySelector('dialog[open]')) window.GSRoleLoad.reloadIfMissing();
  });
})();
