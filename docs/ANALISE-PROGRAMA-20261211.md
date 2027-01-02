# Análise do programa Grupo Saúde V4 — 11/12/2026

Visão de gestão de desenvolvimento: o que está bem, onde está o risco e o que fazer a seguir.

## 1. Retrato em números

| Indicador | Valor |
|---|---|
| Ficheiros JavaScript na raiz (interface + regras) | 202 (≈2,9 MB) |
| Serviços de servidor (`lib/`) | 82 (≈0,75 MB) |
| Funções de servidor Vercel (`api/`) | 28 |
| Scripts carregados pela página principal | 195, agrupados em ≈3,2 MB de pacotes |
| Testes automáticos | 146 de regras (Node) + 132 de navegador (Playwright) |
| Verificações por cada envio (CI) | 134, ≈35–45 minutos |
| Linhas de código com mais de 1000 caracteres | 501 de 9 271 |
| Ficheiros que "remendam" o ecrã com `MutationObserver` | 33 |
| Alterações (commits) | 718 |

## 2. O que está bem (manter)

1. **Rede de testes muito forte.** Quase todas as funcionalidades têm testes de regras e de navegador, com vários perfis (CEO, Administração, administrativa, técnico, call center) e três tamanhos de ecrã. Foi isto que apanhou hoje todos os efeitos secundários da navegação nova antes de chegarem ao site.
2. **Regras separadas do ecrã.** Os módulos `*-core-v4.js` têm as regras de negócio sem depender do ecrã e são reutilizados no servidor (ex.: dashboards, credenciais). É a base certa.
3. **Segurança levada a sério.** Login com Google e palavra-passe, MFA, Argon2id, permissões verificadas no servidor ("o navegador não é confiável"), dados de utentes minimizados (credenciais apagam o nome ao fim de 2 meses), cópias de segurança e verificação diária.
4. **Publicação controlada.** Só se publica com o script próprio, depois de testes verdes, e há uma versão de demonstração com dados fictícios para validar.

## 3. Riscos principais (por ordem de impacto)

### R1 — Arquitetura "por camadas de remendos" (alto)
Muitas funcionalidades novas foram feitas *por cima* do ecrã existente: um módulo desenha o ecrã e outro vem depois mudar-lhe a forma (mover botões, esconder filtros, agrupar separadores). Hoje vimos o custo:
- um código antigo mostrava o grupo «Financeiro» através do "pai" direto do botão — bastou mover o botão para os atalhos desaparecerem;
- dois módulos a observar o ecrã criaram um ciclo de redesenho sem fim.

**Consequência:** cada mudança visual parte coisas noutros sítios e obriga a correr os 134 testes para descobrir.

### R2 — Código difícil de ler e rever (alto)
Muitos ficheiros estão escritos em linhas enormes (até milhares de caracteres numa linha). Funciona, mas:
- rever uma alteração é quase impossível para uma pessoa;
- conflitos de alterações entre duas pessoas/sessões são difíceis de resolver;
- um programador novo demora muito a ser produtivo.

### R3 — Peso da página (médio-alto)
A página carrega ≈3,2 MB de código e 195 scripts para todos os perfis, mesmo que a pessoa só use o Ponto e a Agenda. Em telemóveis fracos ou rede móvel, o arranque fica lento e gasta bateria.

### R4 — Dados guardados em "blocos" grandes (médio)
No servidor, cada área (dias de operação, colaboradores, etc.) é guardada como um bloco de dados numa tabela de configurações (`app_settings`), com controlo de revisões. É prático e já trata gravações em simultâneo em listas, mas:
- à medida que os dados crescem (anos de jornadas, milhares de pedidos), cada leitura/gravação fica mais pesada;
- relatórios e pesquisas no servidor ficam difíceis (não há tabelas próprias para consultar).

### R5 — Processo de entrega lento e com ruído (médio)
- O CI demora 35–45 min e por vezes falha por razões que não são do código (hora do dia, ambiente da Cloudflare, versões do navegador). Isto atrasa publicações e esconde falhas reais.
- O PR #13 é de longa duração e acumula tudo; não há versões nomeadas (ex.: v4.12) nem notas de versão para os utilizadores.
- Dois sítios de publicação (Vercel = real; Cloudflare = pré-visualização) com comportamentos diferentes. Hoje: a Cloudflare só falhava quando a publicação era feita pela branch `dev/…`.

### R6 — Dependência de uma só pessoa/sessão (médio)
O conhecimento está nos commits e em documentos soltos (`docs/`). Não há um mapa simples "módulo → ficheiros → testes → dono", nem guia de arranque para um novo programador.

## 4. Plano recomendado

### Próximos 30 dias (estabilizar)
1. **Regra de ouro para ecrãs novos:** cada módulo desenha o seu próprio ecrã já na forma final (lista compacta, barra de pesquisa padrão, separadores no topo) usando componentes comuns — em vez de outro módulo o remendar depois. Começar por criar 3 componentes partilhados: *Lista compacta*, *Barra de pesquisa com Filtros*, *Painel lateral*.
2. **Formatar o código automaticamente** (Prettier) ficheiro a ficheiro, à medida que cada um é alterado. Não muda comportamento e torna as revisões possíveis.
3. **Separar testes rápidos e lentos:** em cada envio, só os testes da área alterada + um conjunto essencial (≈10 min); a bateria completa à noite e antes de publicar.
4. **Tornar os testes imunes à hora e à data** (relógio fixo em todos os testes de navegador).
5. **Versões com nome e notas** ("O que há de novo") visíveis no programa.

### 30–90 dias (escalar)
6. **Carregar por área:** o código do Financeiro só carrega quando alguém abre o Financeiro, etc. Objetivo: arranque < 1 MB.
7. **Passar os blocos mais pesados para tabelas próprias** no Neon (primeiro: jornadas/dias de operação, pedidos de consulta, ponto). Manter o formato atual como cópia de transição.
8. **Monitorização de erros reais** (erros no navegador e no servidor agregados por semana, com alerta).
9. **Mapa do programa** (`docs/MAPA.md`): módulo → ficheiros → testes → regras de permissão.

### Indicadores para acompanhar
- Tempo do CI por envio (objetivo: < 15 min para o conjunto rápido).
- Percentagem de envios com CI verde à primeira (objetivo: > 90 %).
- Tamanho do código carregado no arranque (objetivo: < 1 MB).
- Erros reais por semana em produção (objetivo: a descer).
- Tempo entre "pedido do utilizador" e "publicado" (lead time).

## 5. Ponto da situação desta entrega
- Navegação nova (áreas à esquerda, subpastas em cima, últimas 10 opções em baixo), pesquisa padrão com «Filtros», listas compactas com cores por estado e dashboards atualizados: **publicados** em gruposaude.online.
- Painel do CEO com «À sua espera» no topo; dashboards de Gestão com Comercial e Histórias; Operação com Credenciais; RH com candidaturas e pedidos de alteração de dados.
- Cloudflare: a hipótese da branch `dev/…` não se confirmou. O teste passou às 01:28 de 11/12 e falha desde as 01:45 num commit que só mudou um teste: as funções da Cloudflare deixaram de responder (provável limite diário do plano gratuito). A verificar no painel da Cloudflare (Workers & Pages → Metrics/Usage). Produção (Vercel) sem impacto.

## 6. Correções feitas a seguir (plano «Estabilizar»)
- **Hora fixa nos testes de navegador** (`tests/support/sitecustomize.py`): todas as janelas veem as 10:30 de hoje (Lisboa) e o tempo corre normalmente; os temporizadores da página ficam reais (um relógio falso completo tornava outros testes instáveis). Testes deixam de depender da hora a que o CI corre.
- **Testes por área** (`scripts/select-browser-tests.cjs` + `tests/browser-suites.json`): cada envio corre ~12 testes essenciais + os da área alterada. Bateria completa quando se mexe em ficheiros partilhados ou o commit tem `[completo]` (usado antes de cada publicação). A bateria noturna automática exige um agendamento na branch principal (`main`), onde não trabalhamos — fica proposta.
- **Erros do programa**: os erros dos ecrãs dos colaboradores passam a ser enviados ao servidor (sem dados pessoais, uma vez por erro, máx. 10 por sessão) e aparecem, com os do servidor, em Administração do sistema → Auditoria, agrupados por semana. O aviso por email ao CEO inclui-os.
- **Novidades** (botão ✨ no topo): notas de cada versão, com contador das ainda não vistas (`release-notes-v4.js`).
- **Mapa do programa** (`docs/MAPA.md`, gerado por `npm run map`): áreas → ecrãs, ficheiros → testes, rotas do servidor, permissões e lista dos ficheiros sem teste próprio.
- **Formatação**: ficheiros novos escritos já formatados; os existentes são formatados quando forem alterados.
