"""Relógio fixo para todos os testes de navegador.

Carregado automaticamente pelo Python quando `tests/support` está no PYTHONPATH (o CI faz isso). Cada janela de teste
começa sempre às 10:30 (hora de Lisboa) do dia de hoje e o tempo corre normalmente a partir daí. Assim os testes não
dependem da hora a que o CI corre (ex.: marcações «sobrepostas» ao fim do dia, avisos de «atrasado» de madrugada).
A data continua a ser a de hoje, para coincidir com as datas que os testes calculam em Python.
Os testes que precisam de outra hora continuam a poder usar `clock.install/set_fixed_time` (o último ganha).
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

    def _install(context):
        try:
            context.clock.install(time=_fixed_time())
        except Exception as error:  # Nunca impedir um teste de arrancar por causa do relógio.
            print('Aviso: relógio fixo indisponível:', type(error).__name__, flush=True)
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
