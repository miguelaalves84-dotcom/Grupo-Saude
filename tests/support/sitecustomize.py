"""Relógio fixo para todos os testes de navegador.

Carregado automaticamente pelo Python quando `tests/support` está no PYTHONPATH (o CI faz isso). Cada janela de teste
começa sempre às 10:30 (hora de Lisboa) do dia de hoje e o tempo corre normalmente a partir daí. Assim os testes não
dependem da hora a que o CI corre (ex.: marcações «sobrepostas» ao fim do dia, avisos de «atrasado» de madrugada).
A data continua a ser a de hoje, para coincidir com as datas que os testes calculam em Python.
Os testes que precisam de outra hora continuam a poder usar `clock.install/set_fixed_time` (substituem esta hora).
Desligar: GS_TEST_REAL_CLOCK=1."""
import datetime
import os

if os.environ.get('GS_TEST_REAL_CLOCK') != '1':
    try:
        from playwright.sync_api._generated import Browser, BrowserType
    except Exception:  # Playwright não instalado: nada a fazer.
        Browser = None

    def _fixed_time():
        try:
            from zoneinfo import ZoneInfo
            tz = ZoneInfo('Europe/Lisbon')
        except Exception:
            tz = datetime.timezone.utc
        today = datetime.datetime.now(tz).date()
        return datetime.datetime(today.year, today.month, today.day, 10, 30, tzinfo=tz)

    # Só a hora muda (Date desviado para as 10:30); os temporizadores da página ficam reais. Um relógio falso completo
    # (clock.install) atrasava ecrãs que usam temporizadores e tornava outros testes instáveis.
    SHIFT = """(()=>{const off=%d;const R=Date;if(R.__gsShift)return;const o=()=>globalThis.__gsNoShift||globalThis.__pwClock?0:off;
function D(...a){if(!new.target)return new R(R.now()+o()).toString();return a.length?new R(...a):new R(R.now()+o())}
D.prototype=R.prototype;Object.setPrototypeOf(D,R);D.now=function(){return typeof this==="function"&&this!==D?new this().getTime():R.now()+o()};D.parse=R.parse;D.UTC=R.UTC;D.__gsShift=true;
Object.defineProperty(D.prototype,'constructor',{value:D,writable:true,configurable:true});globalThis.Date=D})()"""

    def _install(context):
        try:
            import time
            off = int(_fixed_time().timestamp() * 1000 - time.time() * 1000)
            _contexts[id(context._impl_obj)] = context
            context.add_init_script(SHIFT % off)
        except Exception as error:  # Nunca impedir um teste de arrancar por causa da hora.
            print('Aviso: hora fixa indisponível:', type(error).__name__, flush=True)
        return context

    # Quando um teste usa o seu próprio relógio (page.clock / context.clock), a hora fixa desliga-se nessa janela.
    _contexts = {}
    NO_SHIFT = 'globalThis.__gsNoShift=true'

    def _disable_for(clock):
        ctx = _contexts.get(id(getattr(clock._impl_obj, '_browser_context', None)))
        if ctx is None or getattr(ctx, '_gs_no_shift', False):
            return
        ctx._gs_no_shift = True
        try:
            ctx.add_init_script(NO_SHIFT)
            for page in ctx.pages:
                try:
                    page.evaluate(NO_SHIFT)
                except Exception:
                    pass
        except Exception:
            pass

    if Browser is not None:
        from playwright.sync_api._generated import Clock

        for _name in ('install', 'set_fixed_time', 'set_system_time', 'pause_at', 'run_for', 'fast_forward', 'resume'):
            _orig = getattr(Clock, _name, None)
            if _orig is None:
                continue

            def _wrapped(self, *args, _orig=_orig, **kwargs):
                _disable_for(self)
                return _orig(self, *args, **kwargs)

            setattr(Clock, _name, _wrapped)

        _new_context = Browser.new_context
        _new_page = Browser.new_page
        _persistent = BrowserType.launch_persistent_context

        def new_context(self, *args, **kwargs):
            return _install(_new_context(self, *args, **kwargs))

        def new_page(self, *args, **kwargs):
            page = _new_page(self, *args, **kwargs)
            _install(page.context)
            return page

        def launch_persistent_context(self, *args, **kwargs):
            return _install(_persistent(self, *args, **kwargs))

        Browser.new_context = new_context
        Browser.new_page = new_page
        BrowserType.launch_persistent_context = launch_persistent_context
