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
    SHIFT = """(()=>{const off=%d;const R=Date;if(R.__gsShift||globalThis.__pwClock)return;
function D(...a){if(!new.target)return new R(R.now()+off).toString();return a.length?new R(...a):new R(R.now()+off)}
D.prototype=R.prototype;Object.setPrototypeOf(D,R);D.now=function(){return typeof this==="function"&&this!==D?new this().getTime():R.now()+off};D.parse=R.parse;D.UTC=R.UTC;D.__gsShift=true;
Object.defineProperty(D.prototype,'constructor',{value:D,writable:true,configurable:true});globalThis.Date=D})()"""

    def _install(context):
        try:
            import time
            off = int(_fixed_time().timestamp() * 1000 - time.time() * 1000)
            context.add_init_script(SHIFT % off)
        except Exception as error:  # Nunca impedir um teste de arrancar por causa da hora.
            print('Aviso: hora fixa indisponível:', type(error).__name__, flush=True)
        return context

    if Browser is not None:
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
