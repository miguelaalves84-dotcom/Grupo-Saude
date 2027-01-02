"""Posição simulada do Chromium nos testes do ponto.
Trocar a posição simulada com uma leitura a decorrer faz o Chromium responder «posição indisponível» (código 2) a essa
leitura — e, com a máquina carregada, também à seguinte. Num telemóvel não existe esta troca; por isso o teste espera que a
leitura pendente acabe antes de continuar."""
COUNT = """(()=>{const g=navigator.geolocation,o=g.getCurrentPosition.bind(g);window.__gpsPending=0;
g.getCurrentPosition=(ok,no,x)=>{window.__gpsPending++;o(p=>{window.__gpsPending--;ok(p)},e=>{window.__gpsPending--;if(no)no(e)},x)}})()"""


def watch(context): context.add_init_script(COUNT)


def place(page, geo):
    """Muda a posição simulada e só volta quando nenhuma leitura antiga está por responder."""
    page.context.set_geolocation(geo)
    for _ in range(100):
        if not page.evaluate('window.__gpsPending'): return
        page.wait_for_timeout(20)
    page.context.set_geolocation(geo)
