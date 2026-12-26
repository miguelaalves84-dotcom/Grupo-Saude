# Mapa do programa Grupo Saúde V4

> Gerado por `npm run map` (scripts/build-map.cjs). Não editar à mão.

Resumo: 9 áreas · 208 ficheiros de ecrã · 28 funções de servidor · 306 testes · 49 permissões.

## 1. Áreas do menu → ecrãs

- **Dashboard Geral**: Dashboard (`dashboard`)
- **Área pessoal**: Dashboard da área (`hub-personal`), Meu RH (`myhr`), Livro de ponto (`clock`), Agenda (`agenda`)
- **Gestão**: Dashboard da área (`hub-management`), Clínicas (`clinics`), Reclamações (`complaints`), Relatórios (`reports`), Marketing (`marketing`)
- **Operação**: Dashboard da área (`hub-operation`), Operação diária (`operation`), Pedidos de consulta (`wait@op`), Ocupação da clínica (`occupancy`), Credenciais (`credentials`), Tabela de acordos (`agreements-op`), Configuração de tarefas (`tasks`), Stock (`stock`), Chat interno (`chat`), Alertas (`alerts`)
- **Call Center**: Tarefas do Call Center (`cctasks`), Pedidos de consulta (`wait`), Tabela de acordos (`agreements`), Indicadores (`callcenter`)
- **Consultas online**: Consultas online (`onlinecare`)
- **Recursos Humanos**: Dashboard da área (`hub-hr`), Recursos Humanos (`hr`)
- **Financeiro**: Dashboard da área (`hub-finance`), Financeiro (`finance`)
- **Administração do sistema**: Dashboard da área (`hub-system`), Tabelas / Configuração (`tables`), Segurança (`security`), Auditoria (`audit`)

## 2. Ficheiros do ecrã (ordem de carregamento) → testes

| # | Ficheiro | KB | Para que serve | Testes que o referem |
|---|---|---|---|---|
| 1 | `inline-handlers-v4.js` | 8 | Segurança (CSP sem 'unsafe-inline'): os botões antigos com onclick="…", onchange="…", oninput="…" e onkeydown="…" | `csp-strict-browser.py` `inline-handlers.cjs` |
| 2 | `boot-guard-v4.js` | 1 | Arranque: o ecrã «A carregar…» nunca fica preso (antes estava escrito dentro de index.html; saiu para a regra de segurança CSP). | `small-modules.cjs` |
| 3 | `boot-text-v4.js` | 0 | Arranque: texto do ecrã de carregamento depois de uma atualização (antes estava escrito dentro de index.html). | — |
| 4 | `client-errors-v4.js` | 6 | Erros do programa. | `errors-panel-browser.py` |
| 5 | `field-errors-v4.js` | 10 | V4 — campos em falta ou inválidos ficam assinalados a vermelho, em todo o programa. | `field-errors-browser.py` |
| 6 | `launch-mode-v4.js` | 4 | Login obrigatório em todos os endereços. Os dados simulados (sem login) só existem nos ambientes de testes | — |
| 7 | `session-guard-v4.js` | 5 | Sessão segura no endereço real (com login): | `session-guard-browser.py` |
| 8 | `server-sync-v4.js` | 19 | Ligação de todos os módulos ao servidor (ambiente de testes). | `server-sync-browser.py` |
| 9 | `deep-links-v4.js` | 0 | Ligações diretas: «#operation», «#stock», … abre esse módulo, se o perfil atual tiver acesso. | `small-modules.cjs` |
| 10 | `clinic-specialties-core-v4.js` | 1 | Canonical clinic-specialty catalogue reader. No grants, writers or duplicate tables. | `runtime.cjs` |
| 11 | `marketing-core-v4.js` | 28 | Marketing shares campaigns and canonical Call Center requests. No provider calls or automatic publication. | `marketing-postgres.cjs` `marketing.cjs` |
| 12 | `access-policy-core-v4.js` | 4 | Shared role names and defaults. Saved role/individual overrides remain authoritative. | `agenda.cjs` `finance-cash.cjs` `finance-ui.cjs` `global-audit.cjs` `hr-portal.cjs` `improvements.cjs` +11 |
| 13 | `attendance-core-v4.js` | 31 | Canonical attendance rules. Existing events remain immutable; corrections are approved projections. | `accounting.cjs` `administrative-rosters-postgres.cjs` `administrative-rosters.cjs` `attendance-postgres.cjs` `attendance.cjs` `global-audit.cjs` +5 |
| 14 | `administrative-rosters-core-v4.js` | 8 | Approved administrative shifts project into existing monthlyRosters; pending requests never do. | `administrative-rosters-postgres.cjs` `administrative-rosters.cjs` `chat-assistant.cjs` `module-dashboards.cjs` |
| 15 | `stock-core-v4.js` | 36 | Canonical stock domain shared by isolated demo and server. No network or identity inference. | `runtime.cjs` `stock-closing-postgres.cjs` `stock-closing.cjs` `stock-domain.cjs` `stock-monthly.cjs` `supplier-companies.cjs` |
| 16 | `stock-closing-v4.js` | 15 | One closing record in clinic_days; stock movements use the canonical ledger. No daily financial entries. | `quarterly-formulas.cjs` `stock-closing.cjs` |
| 17 | `server-clock-v4.js` | 1 | Hora oficial: as regras com prazo (faltas até às 14h/20h, seguros, marcações por hora) usam a hora do servidor, | `server-clock.cjs` |
| 18 | `gs-dialog-v4.js` | 3 | Janelas próprias da aplicação em vez das caixas cinzentas do navegador (alert/confirm/prompt). | — |
| 19 | `a11y-v4.js` | 1 | Acessibilidade: zonas que deslizam (tabelas largas, funil, marcações por hora) ficam acessíveis pelo teclado | — |
| 20 | `my-activity-v4.js` | 10 | «A minha atividade» (Meu RH), com pesquisa por datas: | — |
| 21 | `gs-compact-v4.js` | 7 | Listas compactas em todo o programa: na lista fica só uma linha com o principal (ex.: nome + subsistema); | `common-components-browser.py` |
| 22 | `gs-search-v4.js` | 6 | Grupo Saúde V4 — componente comum «Barra de pesquisa»: Procurar sempre visível + botão «Filtros» com os restantes filtros. | `candidates-navigation.cjs` `common-components-browser.py` `search-browser.py` `search-populated.py` |
| 23 | `callcenter-tasks-v4.js` | 19 | Módulo «Call Center» (fora da Operação): tarefas do dia definidas pela gestão, emails do call center com pendências | `callcenter-tasks-browser.py` |
| 24 | `agreements-v4.js` | 30 | «Tabela de acordos» — disponível no Call Center e na Operação. | `agreements-browser.py` `clinic-scope-browser.py` `navigation-sheet-browser.py` |
| 25 | `clinic-occupancy-core-v4.js` | 12 | «Ocupação da clínica» — regras (puras, testáveis no navegador e no servidor). | `clinic-occupancy.cjs` `own-requests.cjs` |
| 26 | `clinic-occupancy-v4.js` | 17 | «Ocupação da clínica» (menu Operação) — ecrã. | `approvals-flow-browser.py` `click-guards-browser.py` `clinic-occupancy-browser.py` `own-requests-browser.py` |
| 27 | `supplier-invoices-core-v4.js` | 7 | Faturas de fornecedores por clínica (conta corrente do fornecedor). | `supplier-invoices.cjs` |
| 28 | `supplier-invoices-v4.js` | 7 | Financeiro › Fornecedores: conta corrente de cada fornecedor, por clínica (CEO e Administração com gestão financeira). | — |
| 29 | `online-care-core-v4.js` | 19 | «Consultas online» — regras puras, usadas no navegador e no servidor. | `online-care.cjs` |
| 30 | `online-care-v4.js` | 24 | «Consultas online» — ecrã. Call Center, Administração e CEO marcam, confirmam o pagamento e enviam a ligação ao utente; | `online-care-browser.py` |
| 31 | `credentials-core-v4.js` | 16 | «Credenciais» (menu Operação) — regras puras, usadas no navegador e no servidor. | `credentials.cjs` |
| 32 | `credentials-v4.js` | 24 | «Credenciais» (menu Operação) — ecrã. Só Administrativas, Administração e CEO. | `common-components-browser.py` `credentials-browser.py` |
| 33 | `boot-ready-v4.js` | 1 | Ecrã de carregamento: a página só aparece quando o programa está pronto (menu organizado, perfil e ecrã inicial escolhidos | — |
| 34 | `operation-core-v4.js` | 76 | Canonical operation rules extracted from App. Mutations return a clone; no transport or production access. | `chat-assistant.cjs` `finance-cash.cjs` `opening-lists.cjs` `operation-deadline-notices.cjs` `operation-defaults.cjs` `operation-ending.cjs` +8 |
| 35 | `candidate-drag-v4.js` | 8 | Shared pointer/native drag controller; domain validation and persistence remain with each board. All persistence/permissions stay in the dom | `candidate-pointer-browser.py` |
| 36 | `complaints-core-v4.js` | 13 | Canonical complaints rules: 15 calendar days in Europe/Lisbon; no legal advice or transport. | `complaints.cjs` `interviews-complaints-postgres.cjs` |
| 37 | `recruitment-core-v4.js` | 15 | Shared recruitment rules. No transport, credentials or persistence in this module. | `recruitment-mails.cjs` `recruitment.cjs` `rh-followup.cjs` `runtime.cjs` |
| 38 | `safe-actions-v4.js` | 9 | Shared delegated actions: trusted callbacks, arguments serialized as data, never code. | `global-audit.cjs` `inline-handlers.cjs` `p0-browser.py` `runtime.cjs` `text-editing-browser.py` `text-editing.cjs` |
| 39 | `supplier-company-core-v4.js` | 5 | External legal supplier companies. Private commercial data never enters a clinic ledger. | `supplier-companies.cjs` |
| 40 | `document-catalog-core-v4.js` | 7 | Shared synthetic catalogue migration/projection; never deletes uploaded evidence. | `document-catalog.cjs` `rh-followup.cjs` `runtime.cjs` `stock-catalog-postgres.cjs` |
| 41 | `operation-history-v4.js` | 5 | Read-only projection of the original audit trail. No event is rewritten or removed. | `operation-history.cjs` `runtime.cjs` |
| 42 | `chat-core-v4.js` | 11 | Shared Chat policy and immutable commands; no browser identity is a server credential. | `chat.cjs` `runtime.cjs` |
| 43 | `chat-files-v4.js` | 3 | Anexos do Chat: no aparelho de quem envia e, com servidor, no servidor 30 dias para os membros da conversa. | `chat-browser.py` |
| 44 | `app.js` | 195 | Grupo Saúde V4 — camada de dados local substituível por um adapter de API. | `cloudflare-publication.py` `error-log-postgres.cjs` `errors-panel-browser.py` `finance-ui.cjs` `p0-security.cjs` `runtime.cjs` +4 |
| 45 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 46 | `requests-core-v4.js` | 12 | Pedidos de consulta — regras do call center e das administrativas (sem IO; reutiliza state.requests). | `requests.cjs` `site-retention.cjs` |
| 47 | `requests-ui-v4.js` | 19 | Pedidos de consulta — separadores do call center e das administrativas. | `requests-browser.py` |
| 48 | `hr-leave-domain-v4.js` | 25 | Regras únicas de férias: dias efetivos, saldos, contexto e alterações auditadas. | `approvals-flow-browser.py` `browser.py` `consolidation.cjs` `improvements.cjs` `own-requests-browser.py` `performance.cjs` +3 |
| 49 | `hr-leave-ui-v4.js` | 26 | Ficha de ausência, contexto de equipa e reagendamento parcial partilhados. | `browser.py` `performance.cjs` `profile-audit-browser.py` `rh-followup-browser.py` `runtime.cjs` `uploads-managers-browser.py` |
| 50 | `hr-performance-domain-v4.js` | 15 | Avaliação e questionários: propostas e eventos append-only, sem decisões financeiras. | `browser.py` `performance.cjs` `runtime.cjs` |
| 51 | `hr-performance-ui-v4.js` | 17 | Interface RH de desempenho e questionários. Todas as escritas passam pelo domínio. | `browser.py` `performance.cjs` `rh-development-browser.py` `runtime.cjs` `text-fields-browser.py` |
| 52 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 53 | `audit-detail-v4.js` | 5 | Auditoria: clicar numa linha abre o detalhe desse registo exato (pelo identificador da linha). | `legacy-cleanup-browser.py` |
| 54 | `scheduled-indicators.js` | 3 | Grupo Saúde V4 — atualizações fixas dos indicadores: 10:00, 12:00, 14:00, 16:00, 18:00 | — |
| 55 | `v4-master-integrations.js` | 6 | V4 — integração: state.clinics é a única fonte de clínicas | — |
| 56 | `funnel-drag.js` | 8 | V4 — mover cartões entre as fases do funil dos pedidos de consulta (Call Center → Pedidos de consulta). | `funnel-drag-browser.py` |
| 57 | `clinic-single-source-v4.js` | 3 | Grupo Saúde V4 — fonte única de clínicas: state.clinics | `consolidation.cjs` |
| 58 | `hr-master-v4.js` | 81 | Vínculo jurídico deriva do «Tipo de contrato» (um só campo para o mesmo facto). | `agenda-rh-browser.py` `audit-corrections-browser.py` `audit-domain-findings.cjs` `audit-expanded-browser.py` `audit-regressions.cjs` `consolidation.cjs` +23 |
| 59 | `hr-rosters-overtime-v4.js` | 5 | Grupo Saúde V4 — Escalas mensais + horas extra | `approvals-flow-browser.py` `attendance.cjs` `rh-20261022-browser.py` `rh-followup-browser.py` |
| 60 | `clinic-hr-architecture.js` | 29 | V4 — RH colaboradores/candidatos + ficha + documentos + livro de ponto | `runtime.cjs` |
| 61 | `gs-enterprise.js` | 49 | Grupo Saúde V4 — Enterprise modules: Marketing, Financeiro, Relatórios, Segurança, alertas e governação | `consolidation.cjs` `global-audit.cjs` `profile-audit-browser.py` `runtime.cjs` |
| 62 | `clinic-master-v4.js` | 29 | Grupo Saúde V4 — ficha mestre completa das clínicas | `attendance-gps-browser.py` `audit-corrections-browser.py` `audit-domain-findings.cjs` `audit-regressions.cjs` `clinic-map-picker.cjs` `clinic-occupancy-browser.py` +5 |
| 63 | `global-search-v4.js` | 6 | Grupo Saúde V4 — pesquisa transversal por escrita em todos os separadores. | `candidates-navigation.cjs` `search-browser.py` `search-populated.py` |
| 64 | `active-clinic-filter-v4.js` | 1 | Filtragem explícita por identificadores; não esconde texto ou históricos. | `small-modules.cjs` |
| 65 | `clinic-relations-v4.js` | 5 | V4 — fonte única Clínica ↔ Especialidade ↔ Profissional + sincronização RH | `small-modules.cjs` |
| 66 | `clinic-structure-renderer-v4.js` | 3 | V4 — renderizador final: Clínicas · Especialidades · Profissionais usa APENAS state.clinics | — |
| 67 | `contract-types-v4.js` | 9 | Grupo Saúde V4 — contratos/documentos isolados do formulário RH | `legacy-cleanup-browser.py` `stock-tables-browser.py` `text-fields-browser.py` |
| 68 | `v4-data-integrity.js` | 2 | Grupo Saúde V4 — integridade transversal das Tabelas Mestre. | `global-audit.cjs` |
| 69 | `access-scope-v4.js` | 8 | Fonte única do âmbito clínico e dos dados do Dashboard. | `audit-corrections-browser.py` `audit-regressions.cjs` `clinic-scope-browser.py` `complaints-browser.py` `consolidation.cjs` `executive-design-browser.py` +9 |
| 70 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 71 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 72 | `vacation-calendar-v4.js` | 4 | Seleção individual de dias; todas as regras pertencem a HRLeaveV4. | `runtime.cjs` |
| 73 | `clinic-calendars-v4.js` | 6 | Grupo Saúde V4 — calendários/feriados por clínica nas Tabelas | `global-audit.cjs` |
| 74 | `role-access-admin-v4.js` | 13 | Grupo Saúde V4 — matriz de acessos por função + aprovação de férias | `agenda-rh-browser.py` `agreements-browser.py` `audit-corrections-browser.py` `audit-domain-findings.cjs` `audit-regressions.cjs` `browser.py` +36 |
| 75 | `hr-vacation-planning-v4.js` | 1 | Planeamento partilhado; mantém os pontos de entrada antigos. | `runtime.cjs` |
| 76 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 77 | `attendance-dashboard-v4.js` | 18 | Grupo Saúde V4 — painel visual de assiduidade, férias e ausências | `attendance-gps-browser.py` `g3-design-browser.py` `inline-handlers.cjs` `text-fields-browser.py` `uploads-managers-browser.py` |
| 78 | `hr-separation-v4.js` | 12 | Grupo Saúde V4 — separação definitiva: Livro de Ponto = dia; Meu RH = vida laboral | `employee-documents-browser.py` `profile-audit-browser.py` `stabilization-browser.py` `uploads-managers-browser.py` |
| 79 | `approvals-center-v4.js` | 13 | Grupo Saúde V4 — Central de Aprovações CEO/Administração | `approvals-flow-browser.py` `candidates-navigation.cjs` `design-system-browser.py` `own-requests-browser.py` `performance.cjs` `runtime.cjs` |
| 80 | `tables-canonical-controller-v4.js` | 1 | Tabelas usa a mesma navegação e autorização de todos os módulos. | `audit-domain-findings.cjs` `consolidation.cjs` |
| 81 | `access-log-v4.js` | 1 | Grupo Saúde V4 — registo diário de acesso e última atividade | `small-modules.cjs` |
| 82 | `finance-core-v4.js` | 34 | Regras financeiras partilhadas por UI e servidor. Valores internos em cêntimos. | `chat.cjs` `declaration-layout-examples.cjs` `document-workflows.cjs` `email-association.cjs` `finance-cash.cjs` `finance-reorganization.cjs` +9 |
| 83 | `finance-cash-core-v4.js` | 10 | Recovered V3.1 cash sheets inside Finance. No current-account/earnings writer. | `audit-regressions.cjs` `finance-cash.cjs` |
| 84 | `finance-demo-v4.js` | 30 | Adaptador explícito de demonstração. O modo persistente usa exclusivamente a API autenticada. | `agenda-rh-browser.py` `design-system-browser.py` `finance-bonus-browser.py` `finance-cash-browser.py` `finance-inbox-browser.py` `finance-reorganization-browser.py` +4 |
| 85 | `finance-ui-v4.js` | 78 | Uma apresentação financeira; domínio partilhado com o backend. | `agenda-rh-browser.py` `cash-required-browser.py` `cloudflare-publication.py` `consolidation.cjs` `design-system-browser.py` `documents-browser.py` +10 |
| 86 | `communications-core-v4.js` | 4 | Four communication functions; migration keeps every previous custom address. | `document-workflows.cjs` `email-association.cjs` `runtime.cjs` |
| 87 | `doc-viewer-v4.js` | 13 | Pré-visualização de documentos dentro do programa (sem descarregar) com «Imprimir». | `doc-viewer-browser.py` |
| 88 | `operation-sheets-v4.js` | 13 | Folhas em papel da Operação diária (uma só face A4 cada), para preencher à mão e depois inserir no programa. | `operation-sheets-browser.py` |
| 89 | `communications-v4.js` | 24 | Recrutamento e configuração de comunicações. Sem credenciais nem envios simulados. | `candidate-pointer-browser.py` `candidates-navigation.cjs` `consolidation.cjs` `documents-browser.py` `hr-archive-browser.py` `hr-lifecycle-browser.py` +6 |
| 90 | `first-fill-core-v4.js` | 4 | Primeiro preenchimento da ficha pelo próprio colaborador — regras partilhadas (programa e servidor). | `first-fill.cjs` |
| 91 | `attention-core-v4.js` | 29 | Attention is derived from canonical records. Reading is separate from resolving. | `agenda.cjs` `chat.cjs` `complaints.cjs` `hr-portal.cjs` `improvements.cjs` `online-care.cjs` +6 |
| 92 | `attention-ui-v4.js` | 10 | One notification renderer; never copies or approves business records. Demo only. | `agenda-phone-browser.py` `agenda-rh-browser.py` `approvals-flow-browser.py` `cash-required-browser.py` `chat-browser.py` `clinic-occupancy-browser.py` +16 |
| 93 | `workspace-shell-v4.js` | 70 | Apresentação partilhada: usa permissões e agregações canónicas, sem outro estado clínico. | `audit-expanded-browser.py` `audit-regressions.cjs` `complaints-browser.py` `complaints-documents-browser.py` `consolidation.cjs` `design-system-browser.py` +12 |
| 94 | `gs-topnav-v4.js` | 21 | Navegação em três sítios (computador e tablet, ≥ 761 px): | — |
| 95 | `gs-searchbar-v4.js` | 6 | Grupo Saúde V4 — barra de pesquisa padrão: Procurar sempre visível, restantes filtros atrás do botão «Filtros». | — |
| 96 | `release-notes-v4.js` | 41 | Novidades («O que há de novo»). | `release-notes-browser.py` |
| 97 | `deployment-version-v4.js` | 1 | Deployment identity is informational; it never changes the active user or data. | `cloudflare-publication.py` |
| 98 | `interview-services-ui-v4.js` | 10 | Existing audio/transcription controls, mounted once in the canonical center. | — |
| 99 | `interview-questions-ui-v4.js` | 5 | Human-editable professional guides. No external service or candidate scoring by AI. | `interview-browser.py` |
| 100 | `recruitment-ui-v4.js` | 30 | One recruitment editor for synthetic demo and authenticated test transport. | `candidate-pointer-browser.py` `interview-browser.py` `recruitment-workflow-runtime.cjs` `text-fields-browser.py` `uploads-managers-browser.py` |
| 101 | `rh-mailbox-ui-v4.js` | 11 | V4 — Caixa de candidaturas (gruposaude.rh) no ecrã Candidatos. | `rh-mailbox-browser.py` |
| 102 | `complaints-ui-v4.js` | 32 | One complaints UI for synthetic demonstration and isolated authenticated transport. | `complaints-browser.py` `complaints-documents-browser.py` `complaints-enhancements-browser.py` `uploads-managers-browser.py` |
| 103 | `marketing-ui-v4.js` | 42 | One Marketing entry, same local demo state or explicitly enabled isolated API. | `marketing-browser.py` `marketing-meta-browser.py` `opening-composition-browser.py` `profile-audit-browser.py` `search-populated.py` `text-fields-browser.py` |
| 104 | `stock-demo-v4.js` | 3 | Static synthetic preview adapter. Identity here is simulation, never an API credential. | `approvals-flow-browser.py` `goto-links-browser.py` `profile-audit-browser.py` `stock-flow-browser.py` `stock-simple-browser.py` `stock-tables-browser.py` +2 |
| 105 | `stock-ui-v4.js` | 50 |  | `profile-audit-browser.py` `stock-flow-browser.py` `stock-simple-browser.py` `stock-tables-browser.py` `supplier-companies-browser.py` `text-fields-browser.py` |
| 106 | `stock-simple-v4.js` | 11 | Stock simples das administrativas: três botões — «O que gastei», «Encomendar» e «O que recebi». | — |
| 107 | `supplier-companies-ui-v4.js` | 11 | CEO-only view within Stock; existing requests/orders remain the single operational ledger. | `lookup-browser.py` `supplier-companies-browser.py` `text-fields-browser.py` |
| 108 | `document-catalog-ui-v4.js` | 4 | Independent catalogue and one authorised entry to all legacy contract editors. | `legacy-cleanup-browser.py` `stock-tables-browser.py` `text-fields-browser.py` `ux-workspaces-browser.py` |
| 109 | `attendance-ui-v4.js` | 35 | One controller for the existing Livro de Ponto. Synthetic preview has no authenticated writer. | `agenda-phone-browser.py` `agenda-rh-browser.py` `attendance-browser.py` `attendance-gps-browser.py` `attendance.cjs` `audit-complete-browser.py` +27 |
| 110 | `employee-documents-core-v4.js` | 10 | Employee evidence uses the existing catalogue and employeeDocuments; no parallel registry. | `documents-by-role.cjs` `employee-documents.cjs` `hr-development.cjs` `runtime.cjs` |
| 111 | `employee-documents-ui-v4.js` | 16 | Personal documents and existing RH checklist share one upload/review controller. | `docs-tabs-browser.py` `employee-documents-browser.py` `ers-proof-browser.py` `hr-archive-browser.py` `payroll-export-browser.py` `rh-20261022-browser.py` +4 |
| 112 | `administrative-rosters-ui-v4.js` | 12 | Weekly roster editor reuses HRRostersV4 and monthlyRosters; all edits remain requests. | — |
| 113 | `hr-development-core-v4.js` | 14 | Functional operations over existing hrTraining/hrEquipment/hrExpenses. Shared by UI and isolated API. | `hr-development.cjs` `hr-portal.cjs` |
| 114 | `hr-development-ui-v4.js` | 14 | Existing employee development areas; documents and performance remain their canonical modules. | `rh-development-browser.py` `text-fields-browser.py` |
| 115 | `section-accordion-v4.js` | 1 | Keep controls mounted. Close siblings before native summary activation; toggle also covers programmatic opening. | — |
| 116 | `payroll-export-core-v4.js` | 31 | Versioned payroll preparation. Read-only projections reuse attendance, leave and finance. | `module-dashboards.cjs` `payroll-export.cjs` `payroll-reconciliation.cjs` `runtime.cjs` |
| 117 | `payroll-export-formats-v4.js` | 10 | Universal files, not proprietary import schemas. No third-party scripts or remote calls. | `payroll-export.cjs` |
| 118 | `payroll-export-ui-v4.js` | 14 | One manager-only entry point under RH. Static preview is explicitly synthetic. | `payroll-export-browser.py` `ux-workspaces-browser.py` |
| 119 | `agenda-core-v4.js` | 21 | Agenda administrativa. One owner and one explicit clinic per event; no clinical data. | `agenda.cjs` `recruitment-workflow.cjs` `runtime.cjs` |
| 120 | `recruitment-workflow-v4.js` | 7 | Synthetic workflow joins existing recruitment and administrative Agenda domains. No external IO. | `recruitment-workflow.cjs` `runtime.cjs` |
| 121 | `agenda-ui-v4.js` | 32 | Administrative agenda; canonical identity/cadastres, local synthetic adapter only. | `agenda-improvements-browser.py` `agenda-phone-browser.py` `agenda-rh-browser.py` `design-system-browser.py` `search-browser.py` `text-editing-browser.py` +1 |
| 122 | `visual-runtime-v4.js` | 5 | Presentation only: never writes values, selection, focus or application state. | `reference-layout-browser.py` `visual-renewal-browser.py` |
| 123 | `hr-occupational-core-v4.js` | 8 | Administrative occupational health only. No clinical notes, diagnoses or test results. | `hr-occupational.cjs` `runtime.cjs` |
| 124 | `hr-declarations-core-v4.js` | 20 | Twelve declaration data projections. Existing HR portal owns requests, versions and audit. | `declaration-layout-examples.cjs` `hr-declarations.cjs` |
| 125 | `hr-portal-core-v4.js` | 17 | Institutional HR workflows only. Personal documents, leave, attendance and finance remain in their existing domains. | `declaration-layout-examples.cjs` `docs-communications.cjs` `hr-declarations.cjs` `hr-management.cjs` `hr-occupational.cjs` `hr-portal.cjs` +1 |
| 126 | `hr-management-core-v4.js` | 9 | Read-only HR consolidation and referential organisation in the existing institutional store. | `hr-management.cjs` `hr-portal-postgres.cjs` `runtime.cjs` |
| 127 | `hr-portal-ui-v4.js` | 38 | Integrated institutional document panel; existing personal RH controllers remain authoritative. | `candidates-navigation.cjs` `hr-occupational-browser.py` `hr-portal-browser.py` `notice-categories-browser.py` `people-browser.py` `sst-browser.py` |
| 128 | `hr-management-ui-v4.js` | 22 | Consolidates the existing Colaboradores view; native editors remain authoritative. | `hr-lifecycle-browser.py` `hr-management-browser.py` `hr-occupational-browser.py` `hr-portal-browser.py` `payroll-export-browser.py` `ux-workspaces-browser.py` |
| 129 | `hr-declarations-ui-v4.js` | 12 | Declaration catalogue in the institutional RH portal, sharing its command pipeline. | `hr-declarations-browser.py` |
| 130 | `hr-seniority-core-v4.js` | 5 | Explicit, legally reviewed rules; a calculation is never a payment or automatic entitlement. | `module-dashboards.cjs` |
| 131 | `hr-seniority-ui-v4.js` | 5 |  | — |
| 132 | `module-dashboards-core-v4.js` | 24 | Read-only dashboards over existing sources. No new business registry or notification counter. | `hr-portal-postgres.cjs` `module-dashboards.cjs` |
| 133 | `module-dashboards-ui-v4.js` | 16 |  | `module-dashboards-browser.py` `module-dashboards-ui.cjs` |
| 134 | `finance-bonus-core-v4.js` | 17 | Bónus trimestral por vendas (regras aprovadas pelo responsável): | `finance-bonus.cjs` `hr-growth.cjs` |
| 135 | `hour-bank-core-v4.js` | 4 | Bolsa de horas: as horas fora da escala só contam depois de autorizadas pela Administração/CEO | `attendance.cjs` `hour-bank.cjs` `own-requests.cjs` |
| 136 | `hour-bank-ui-v4.js` | 5 | Cartão «Bolsa de horas» no Livro de ponto: saldo, pedido para gozar horas e decisões da gestão. | — |
| 137 | `finance-bonus-ui-v4.js` | 15 | Bónus trimestral no separador «Faturas»: cada pessoa vê o seu valor a crescer a cada fecho; CEO/Administração | `finance-bonus-browser.py` |
| 138 | `onboarding-models-core-v4.js` | 6 | Modelos de onboarding (Admissão) e offboarding (Rescisão) — regras. Só CEO e Administração editam. | `onboarding-models.cjs` |
| 139 | `hr-lifecycle-core-v4.js` | 20 | Ciclo de vida do colaborador (acolhimento, saída) e obrigações legais (mapa de férias, 40 h de formação, | `hr-lifecycle.cjs` `onboarding-models.cjs` `training.cjs` |
| 140 | `hr-lifecycle-ui-v4.js` | 18 | RH — «Entradas e saídas» (acolhimento e saída) e «Obrigações legais» (mapa de férias, 40 h, seguro AT, | `goto-links-browser.py` `hr-growth-browser.py` `hr-lifecycle-browser.py` |
| 141 | `employee-onboarding-v4.js` | 13 | Ficha do colaborador → «Onboarding» (só CEO e Administração). | `employee-onboarding-browser.py` |
| 142 | `goto-links-v4.js` | 9 | Ligações em todo o programa: qualquer elemento com data-goto="tipo:id[:campo]" abre o sítio certo e, quando | `goto-links-browser.py` |
| 143 | `v4-ext-store.js` | 4 | Intermediário dos módulos V4 novos (bónus, bolsa de horas, RH C/D/E e ocorrências, histórias, imagens). | `marketing-plan-browser.py` `social-stories-browser.py` `v4-extensions-browser.py` |
| 144 | `hr-growth-core-v4.js` | 22 | RH blocos C, D e E + ocorrências. | `hr-growth.cjs` `my-profile.cjs` `own-requests.cjs` |
| 145 | `hr-growth-ui-v4.js` | 27 | RH — «Pedidos de dados», «Painel de pessoas», «Objetivos e competências» e «Ocorrências» (gestão), | `hr-growth-browser.py` `v4-extensions-browser.py` |
| 146 | `clinic-profile-core-v4.js` | 2 | Dados de identificação da clínica usados na publicidade e nos documentos: telefone, entidade jurídica, NIF e | `small-modules.cjs` |
| 147 | `health-ad-compliance-v4.js` | 9 | Verificação de publicidade em saúde (Portugal) — Decreto-Lei n.º 238/2015 (regime jurídico das práticas de | `marketing-images.cjs` `social-stories.cjs` |
| 148 | `marketing-plan-core-v4.js` | 11 | Plano de ações de marketing do mês. | `marketing-plan.cjs` |
| 149 | `marketing-plan-ui-v4.js` | 7 | Marketing › Assistente IA: cartão «Plano de ações do mês». Com o backend de testes chama /api/marketing | `marketing-plan-browser.py` |
| 150 | `ad-design-v4.js` | 23 | Desenho das peças de publicidade (SVG → PNG no navegador), com a marca Grupo Saúde: | — |
| 151 | `marketing-images-core-v4.js` | 9 | Imagens para publicações (feed 4:5 e 1:1, história 9:16) geradas no próprio programa — ilustrações vetoriais, | `ad-ai.cjs` `marketing-images.cjs` |
| 152 | `marketing-images-ui-v4.js` | 15 | Marketing › Assistente IA: «Imagens para publicações». Escolhe clínica, especialidade, modelo, dica e formato; | `goto-links-browser.py` `marketing-plan-browser.py` |
| 153 | `social-stories-core-v4.js` | 9 | Histórias diárias para as redes sociais a partir da abertura da clínica. | `social-stories.cjs` |
| 154 | `social-stories-ui-v4.js` | 10 | Histórias do dia: cartão na Operação (depois de gravar a abertura), aviso no «Hoje» e autorização do nome no Meu RH. | `social-stories-browser.py` |
| 155 | `ad-approvals-v4.js` | 8 | Publicidade: envio para aprovação e aprovação (CEO/Administração). | — |
| 156 | `today-v4.js` | 19 | Ecrã «Hoje» e navegação (barra inferior no telemóvel, «Hoje» no menu). | `stock-flow-browser.py` `today-browser.py` |
| 157 | `chat-assistant-v4.js` | 12 | V4 — «Assistente Grupo Saúde» no Chat: avisa as tarefas obrigatórias do dia, uma mensagem por tarefa por dia, | `chat-assistant.cjs` |
| 158 | `push-notifications-v4.js` | 6 | V4 — Notificações no telemóvel/computador (Web Push) para as tarefas do Assistente Grupo Saúde. | `push-notifications-browser.py` |
| 159 | `surveys-core-v4.js` | 9 | Inquéritos anónimos (inclui caixa de sugestões e a consulta anual de segurança e saúde no trabalho). | `surveys.cjs` |
| 160 | `surveys-v4.js` | 15 | Inquéritos anónimos — ecrã. Colaborador: responde (anónimo). CEO/Administração: cria, publica, fecha e vê resultados. | `rgpd-browser.py` `surveys-browser.py` |
| 161 | `my-schedule-v4.js` | 6 | «O meu horário»: a semana do colaborador com as horas esperadas em cada dia. | `clinic-occupancy-browser.py` `inline-handlers.cjs` `my-schedule-browser.py` |
| 162 | `my-profile-v4.js` | 13 | «O meu perfil» (Área pessoal) — separadores Pessoal, Contacto, Profissional, Sensível e CV, mais «Alterações pendentes». | `my-profile-browser.py` |
| 163 | `first-fill-v4.js` | 4 | «Complete a sua ficha» — em cada entrada, enquanto faltarem dados, o colaborador vê esta janela com os campos em falta | `first-fill-browser.py` |
| 164 | `support-core-v4.js` | 3 | Suporte: o colaborador abre um pedido ao RH (horário, picagens, recibos…); recebem e respondem o CEO e a Administração. | `support.cjs` |
| 165 | `support-v4.js` | 6 | Suporte — ecrã. Colaborador: abre pedidos e conversa com o RH. CEO/Administração: recebem todos, respondem e mudam o estado. | `support-browser.py` |
| 166 | `notifications-page-v4.js` | 4 | Página «Notificações»: tudo o que está no sino, com «Todas» / «Por ler», filtro por tipo e «Marcar todas como lidas». | `notifications-page-browser.py` |
| 167 | `sick-list-v4.js` | 4 | «Baixas/Licenças» em lista: tipo, datas, total de dias, estado, n.º de anexos e detalhe ao abrir. | `sick-list-browser.py` |
| 168 | `team-maps-core-v4.js` | 17 | Mapas da equipa — regras (sem ecrã). | `team-maps.cjs` |
| 169 | `team-maps-v4.js` | 12 | Mapas da equipa — ecrã. Separadores: Horários (semana) · Ausências · Saldos de férias · Ponto. | `team-maps-browser.py` |
| 170 | `team-maps-balances-v4.js` | 9 | Mapas da equipa → Saldos de férias (só CEO e Administração). | — |
| 171 | `team-maps-clock-v4.js` | 9 | Mapas da equipa → Ponto: registos, horas, média por dia, dias sem picagem (por pessoa e por clínica), | — |
| 172 | `people-core-v4.js` | 6 | Pessoas — regras (sem ecrã): cédulas em falta, fichas incompletas, datas comemorativas e último acesso. | `people.cjs` |
| 173 | `people-v4.js` | 15 | Pessoas (CEO e Administração): lista com cédulas e fichas incompletas, «Reporta a» e ações em massa, | `people-browser.py` |
| 174 | `accounting-core-v4.js` | 9 | Contabilidade — resumo mensal para a contabilidade (de 26 do mês anterior a 25) e pacote com comprovativos. | `accounting.cjs` |
| 175 | `accounting-v4.js` | 13 | Contabilidade — ecrã (CEO e Administração). Resumo do mês (26 a 25), Excel, pacote ZIP com comprovativos, | `accounting-browser.py` |
| 176 | `sst-core-v4.js` | 7 | Segurança e Saúde no Trabalho — regras (sem ecrã). Só CEO e Administração. | `sst.cjs` |
| 177 | `sst-v4.js` | 9 | Segurança e Saúde no Trabalho — ecrã (CEO e Administração). | `sst-browser.py` |
| 178 | `contracts-core-v4.js` | 12 | Contratos — regras (sem ecrã). Só CEO e Administração. | `contracts.cjs` |
| 179 | `contracts-v4.js` | 14 | Contratos — ecrã (CEO e Administração): lista, a expirar, criar/editar, renovar, terminar, documento assinado, modelos. | `contracts-browser.py` |
| 180 | `payslip-batch-core-v4.js` | 5 | Recibos em lote — regras (sem ecrã). Encontra a pessoa de cada recibo pelo NIF lido no PDF ou pelo nome do ficheiro | `payslip-batch.cjs` |
| 181 | `payslip-batch-v4.js` | 10 | Carregar recibos do mês — ecrã (CEO e Administração). | `payslip-batch-browser.py` |
| 182 | `finance-inbox-v4.js` | 12 | Documentos por classificar — faturas e recibos que chegaram por email (CEO e Administração). | `finance-inbox-browser.py` |
| 183 | `ceo-panel-v4.js` | 25 | Painel do CEO — todas as clínicas numa só página (só CEO). | `ceo-panel-browser.py` `g3-design-browser.py` |
| 184 | `onboarding-models-v4.js` | 7 | Modelos de onboarding (Admissão) e offboarding (Rescisão) — ecrã (CEO e Administração). | `development-browser.py` |
| 185 | `recruitment-board-core-v4.js` | 4 | Recrutamento — quadro (regras). Colunas Novas → Entrevista → Proposta → Admitido e «Recusado / Desistiu», | `recruitment-board.cjs` |
| 186 | `recruitment-board-v4.js` | 11 | Recrutamento — quadro de arrastar (CEO e Administração). Painel, colunas Novas/Entrevista/Proposta/Admitido, | `development-browser.py` |
| 187 | `interview-eval-core-v4.js` | 5 | Avaliador de entrevistas — regras. Grelha humana de 1 a 5 por critério (com peso) → nota A/B/C. | `interview-eval.cjs` |
| 188 | `interview-eval-v4.js` | 10 | Avaliador de entrevistas — ecrã (CEO e Administração): painel, lista, nova avaliação, grelha 1–5 → A/B/C, | `development-browser.py` |
| 189 | `training-core-v4.js` | 7 | Formação — plano anual, catálogo e atribuição, e formação submetida pelo colaborador. Regras (sem ecrã). | `own-requests.cjs` `training.cjs` |
| 190 | `training-v4.js` | 13 | Formação — ecrãs. Gestão (CEO e Administração): Plano de formação, Catálogo (+ atribuir), Formações a validar, Horas. | `development-browser.py` |
| 191 | `rgpd-core-v4.js` | 9 | Proteção de dados (RGPD) — regras (sem ecrã). | `own-requests.cjs` `rgpd.cjs` |
| 192 | `site-retention-core-v4.js` | 5 | Prazos dos dados recebidos pelo site (regras, sem ecrã nem servidor). Cumprem o que a política de privacidade promete: | `site-retention.cjs` |
| 193 | `rgpd-v4.js` | 18 | Proteção de dados — ecrãs. | `rgpd-browser.py` |
| 194 | `declaration-templates-v4.js` | 5 | Modelos de declarações — ecrã (CEO e Administração): ativo/inativo, nome e texto de abertura com campos automáticos. | `rgpd-browser.py` |
| 195 | `patient-makeups-core-v4.js` | 4 | Utentes a compensar — regras (sem ecrã). | `patient-makeups.cjs` |
| 196 | `patient-makeups-v4.js` | 12 | Utentes a compensar — tabela na Operação diária, logo a seguir a «Utentes que faltaram no turno anterior». | `patient-makeups-browser.py` |
| 197 | `meta-core-v4.js` | 12 | Meta (Facebook / Instagram) — regras partilhadas pelo programa e pelo servidor. | `meta.cjs` |
| 198 | `marketing-meta-v4.js` | 21 | Marketing ↔ Meta (Facebook/Instagram) — ecrãs. | `marketing-meta-browser.py` |
| 199 | `ceo-view-as-v4.js` | 11 | «Ver como» do CEO — por função e por pessoa, também com login real. Sempre só de leitura: | — |
| 200 | `partner-panel-core-v4.js` | 4 | Painel do Sócio — cálculo (o mesmo no servidor e no navegador). | `partner.cjs` |
| 201 | `partner-panel-v4.js` | 19 | Painel do Sócio — o único ecrã do perfil Sócio. | `partner-panel-browser.py` |
| 202 | `commercial-core-v4.js` | 10 | Comercial (IA) — regras partilhadas pelo programa e pelo servidor. Só o CEO. | `commercial.cjs` |
| 203 | `commercial-v4.js` | 18 | Comercial (IA) — ecrã do CEO. Separadores: Por validar · Validadas (email) · Contactadas · Rejeitadas · Definições. | `commercial-browser.py` |
| 204 | `site-specialty-texts-v4.js` | 9 | Site — textos base de cada especialidade, para as páginas «localidade + especialidade» (ex.: /portimao/fisioterapia). | — |
| 205 | `site-admin-core-v4.js` | 20 | Site — backoffice no programa (só CEO e Administração) e conteúdos públicos. | `site-public.cjs` `site-render.cjs` `site-retention.cjs` |
| 206 | `site-admin-v4.js` | 30 | Site — backoffice (CEO e Administração). Gestão › Site. | `site-admin-browser.py` |
| 207 | `whatsapp-v4.js` | 8 | Call Center › WhatsApp (IA). Um número para todas as clínicas, em coexistência com a app WhatsApp Business. | `whatsapp-browser.py` |
| 208 | `lookup-ui-v4.js` | 5 | Botões de consulta externa (feita pelo servidor): | `lookup-browser.py` |

## 3. Servidor (api/) → recursos e serviços

| Função | Recursos (`?resource=`) | Serviços em lib/ |
|---|---|---|
| `api/agenda.js` | — | agenda-service, authorization-service, launch-environment |
| `api/attendance.js` | — | administrative-rosters-service, attendance-service, authorization-service, launch-environment |
| `api/chat.js` | — | authorization-service, chat-service, launch-environment |
| `api/complaints.js` | — | authorization-service, complaints-service, launch-environment |
| `api/document-catalog.js` | — | authorization-service, document-catalog-service, launch-environment |
| `api/employee-documents.js` | — | authorization-service, document-security-service, employee-documents-service, launch-environment |
| `api/finance.js` | — | — |
| `api/hr-development.js` | — | authorization-service, hr-development-service, launch-environment |
| `api/hr-portal.js` | — | authorization-service, hr-portal-service, launch-environment |
| `api/marketing.js` | — | authorization-service, launch-environment, marketing-ai-service, marketing-plan-ai-service, marketing-service |
| `api/meta-webhook.js` | — | app-state-service, authorization-service, meta-service |
| `api/module-dashboards.js` | — | authorization-service, launch-environment, module-dashboards-service |
| `api/operation.js` | — | authorization-service, launch-environment, operation-service |
| `api/payroll-export.js` | — | authorization-service, launch-environment, payroll-export-service |
| `api/recruitment.js` | — | authorization-service, recruitment-mail-service, recruitment-service |
| `api/stock.js` | — | authorization-service, launch-environment, stock-service, supplier-company-service |
| `api/v4-auth.js` | — | error-log, identity-runtime |
| `api/v4-clinic-gps.js` | — | authorization-service, schema-version-service |
| `api/v4-cron-alerts.js` | — | development-mode, operation-deadline-alerts, stock-price-search |
| `api/v4-document.js` | — | — |
| `api/v4-extensions.js` | access-email, ad-ai, ad-asset, ad-asset-put, ad-img, ad-publish-run, ad-queue, alerts-run, appstate, chat-file, chat-file-put, client-error, commercial-run, commercial-status, daily-check-run, db-backup-run, docs-mail-run, errors, findoc-assign, findoc-delete, findoc-get, findoc-put, findoc-queue, findoc-supplier, geocode, health, hrdoc-get, hrdoc-put, interview-ai, mail-check, mail-tick, maps-key, online-exam, online-exams-erase, partner-panel, push-key, push-run, push-subscribe, push-test, push-unsubscribe, rh-cv, rh-mail-run, rh-mail-status, security-txt, site-admin-stats, stock-prices-run, survey-answer, survey-results, survey-status, vat-check, whatsapp | access-email, ad-ai-service, ad-queue-service, app-state-service, authorization-service, chat-files-service, commercial-service, daily-check, db-backup-service, docs-mail-service, error-log, finance-files-service, github-oidc, hr-doc-files-service, interview-ai-service, launch-environment, lookup-service, mail-check-service, mail-hours, online-care-service, partner-panel-service, push-service, rh-mailbox-service, security-txt, site-public-service, site-retention-service, site-stats, stock-price-search, supplier-invoices-service, surveys-service, v4-extensions-service, whatsapp-service |
| `api/v4-finance-email-job.js` | — | finance-payment-email, gmail-automation-service |
| `api/v4-finance.js` | — | attention-service, authorization-service, development-mode, document-archive-service, document-security-service, document-storage-service, email-settings-service, error-log, finance-authorization-service, finance-cash-service, finance-email-alerts, finance-email-ingest, finance-mail-queue, finance-payment-email, finance-service, finance-turnover-service, gmail-oauth-service, gmail-sync-service, identity-runtime, private-storage-envelope |
| `api/v4-gmail-callback.js` | — | gmail-oauth-service |
| `api/v4-retention.js` | — | — |
| `api/v4-upload.js` | — | authorization-service, document-storage-service |
| `api/v4.js` | alerts, audit-log, candidate-email-ingest, candidates, clinics, document-compliance, document-requirement, employee-documents, management-report, me, monthly-consolidation, notification-deliveries, permissions, privacy-export, process-alert-escalations, settings, supersede-document, sync-document-alerts, system-health, technician-sales, users | authorization-service, error-log |
| `api/whatsapp.js` | — | whatsapp-service |

## 4. Permissões (Tabelas → Permissões)

- `agenda` — Agenda administrativa
- `dashboard` — Dashboard de gestão
- `personal` — Área pessoal
- `clock` — Livro de ponto
- `account` — Conta corrente
- `invoicesOwn` — Enviar as próprias faturas (sem conta corrente nem recibos)
- `teamMaps` — Mapas da equipa (horários, ausências e ponto da equipa)
- `commercial` — Comercial com IA (parcerias) — só CEO
- `ceoPanel` — Painel do CEO (todas as clínicas numa página) — só CEO
- `partnerPanel` — Painel do Sócio (só as clínicas associadas, só números) — perfil Sócio
- `operation` — Operação diária
- `openClinic` — Abertura da clínica
- `closeClinic` — Fecho da clínica
- `clinicTasks` — Executar tarefas
- `waiting` — Lista de espera / pedidos
- `bookings` — Marcações / nº consultas
- `leaveRequest` — Pedir férias/ausências
- `leaveApprove` — Aprovar/recusar férias
- `hrManage` — Recursos Humanos
- `hrDocumentReview` — Validar documentos RH
- `performanceManage` — Propor avaliações de desempenho
- `performanceRead` — Consultar o próprio desempenho
- `peerReview` — Responder a questionários entre colegas
- `financeManage` — Gerir financeiro
- `reports` — Relatórios
- `marketing` — Marketing
- `marketingCampaigns` — Gerir campanhas e tarefas
- `marketingApprove` — Aprovar campanhas e conteúdos
- `marketingBudgets` — Gerir orçamentos e objetivos
- `marketingEditorial` — Gerir calendário editorial
- `marketingAI` — Solicitar apoio IA de marketing
- `marketingIntegrations` — Configurar integrações de marketing
- `alerts` — Alertas
- `security` — Segurança e backups
- `audit` — Auditoria
- `settings` — Tabelas / configuração
- `clinics` — Clínicas
- `complaints` — Reclamações — consultar e registar
- `stockRead` — Consultar Stock
- `stockManage` — Configurar Stock e encomendas
- `stockMove` — Movimentos e ajustes de Stock
- `stockConsume` — Registar consumos
- `stockRequest` — Pedir material
- `stockApprove` — Aprovar material/encomendas
- `stockReceive` — Receber material
- `stockTransfer` — Transferir material
- `stockCosts` — Consultar custos de Stock
- `stockDocuments` — Consultar documentos de encomendas
- `complaintsManage` — Reclamações — encerrar, reabrir e preparar envios

## 5. Ficheiros sem teste que refira o nome do ficheiro ou o seu objeto global

Podem estar cobertos indiretamente (por outros ecrãs); são os primeiros candidatos a um teste próprio.

- `boot-text-v4.js`
- `launch-mode-v4.js`
- `gs-dialog-v4.js`
- `a11y-v4.js`
- `my-activity-v4.js`
- `supplier-invoices-v4.js`
- `boot-ready-v4.js`
- `local-test-only-v4.js`
- `local-test-only-v4.js`
- `scheduled-indicators.js`
- `v4-master-integrations.js`
- `clinic-structure-renderer-v4.js`
- `local-test-only-v4.js`
- `local-test-only-v4.js`
- `local-test-only-v4.js`
- `gs-topnav-v4.js`
- `gs-searchbar-v4.js`
- `interview-services-ui-v4.js`
- `stock-simple-v4.js`
- `administrative-rosters-ui-v4.js`
- `section-accordion-v4.js`
- `hr-seniority-ui-v4.js`
- `hour-bank-ui-v4.js`
- `ad-design-v4.js`
- `ad-approvals-v4.js`
- `team-maps-balances-v4.js`
- `team-maps-clock-v4.js`
- `ceo-view-as-v4.js`
- `site-specialty-texts-v4.js`
