# Mapa do programa Grupo Saúde V4

> Gerado por `npm run map` (scripts/build-map.cjs). Não editar à mão.

Resumo: 8 áreas · 197 ficheiros de ecrã · 28 funções de servidor · 281 testes · 49 permissões.

## 1. Áreas do menu → ecrãs

- **Dashboard Geral**: Dashboard (`dashboard`)
- **Área pessoal**: Dashboard da área (`hub-personal`), Meu RH (`myhr`), Livro de ponto (`clock`), Agenda (`agenda`)
- **Gestão**: Dashboard da área (`hub-management`), Clínicas (`clinics`), Reclamações (`complaints`), Relatórios (`reports`), Marketing (`marketing`)
- **Operação**: Dashboard da área (`hub-operation`), Operação diária (`operation`), Pedidos de consulta (`wait@op`), Ocupação da clínica (`occupancy`), Credenciais (`credentials`), Tabela de acordos (`agreements-op`), Configuração de tarefas (`tasks`), Stock (`stock`), Chat interno (`chat`), Alertas (`alerts`)
- **Call Center**: Tarefas do Call Center (`cctasks`), Pedidos de consulta (`wait`), Tabela de acordos (`agreements`), Indicadores (`callcenter`)
- **Recursos Humanos**: Dashboard da área (`hub-hr`), Recursos Humanos (`hr`)
- **Financeiro**: Dashboard da área (`hub-finance`), Financeiro (`finance`)
- **Administração do sistema**: Dashboard da área (`hub-system`), Tabelas / Configuração (`tables`), Segurança (`security`), Auditoria (`audit`)

## 2. Ficheiros do ecrã (ordem de carregamento) → testes

| # | Ficheiro | KB | Para que serve | Testes que o referem |
|---|---|---|---|---|
| 1 | `client-errors-v4.js` | 6 | Erros do programa. | `errors-panel-browser.py` |
| 2 | `field-errors-v4.js` | 10 | V4 — campos em falta ou inválidos ficam assinalados a vermelho, em todo o programa. | `field-errors-browser.py` |
| 3 | `launch-mode-v4.js` | 4 | Login obrigatório em todos os endereços. Os dados simulados (sem login) só existem nos ambientes de testes | — |
| 4 | `session-guard-v4.js` | 5 | Sessão segura no endereço real (com login): | `session-guard-browser.py` |
| 5 | `server-sync-v4.js` | 17 | Ligação de todos os módulos ao servidor (ambiente de testes). | `server-sync-browser.py` |
| 6 | `deep-links-v4.js` | 0 | Ligações diretas: «#operation», «#stock», … abre esse módulo, se o perfil atual tiver acesso. | — |
| 7 | `clinic-specialties-core-v4.js` | 1 | Canonical clinic-specialty catalogue reader. No grants, writers or duplicate tables. | `runtime.cjs` |
| 8 | `marketing-core-v4.js` | 28 | Marketing shares campaigns and canonical Call Center requests. No provider calls or automatic publication. | — |
| 9 | `access-policy-core-v4.js` | 4 | Shared role names and defaults. Saved role/individual overrides remain authoritative. | `finance-ui.cjs` `runtime.cjs` `text-editing.cjs` |
| 10 | `attendance-core-v4.js` | 31 | Canonical attendance rules. Existing events remain immutable; corrections are approved projections. | `runtime.cjs` |
| 11 | `administrative-rosters-core-v4.js` | 8 | Approved administrative shifts project into existing monthlyRosters; pending requests never do. | — |
| 12 | `stock-core-v4.js` | 28 | Canonical stock domain shared by isolated demo and server. No network or identity inference. | `runtime.cjs` `supplier-companies.cjs` |
| 13 | `stock-closing-v4.js` | 15 | One closing record in clinic_days; stock movements use the canonical ledger. No daily financial entries. | — |
| 14 | `server-clock-v4.js` | 1 | Hora oficial: as regras com prazo (faltas até às 14h/20h, seguros, marcações por hora) usam a hora do servidor, | `server-clock.cjs` |
| 15 | `gs-dialog-v4.js` | 3 | Janelas próprias da aplicação em vez das caixas cinzentas do navegador (alert/confirm/prompt). | — |
| 16 | `a11y-v4.js` | 1 | Acessibilidade: zonas que deslizam (tabelas largas, funil, marcações por hora) ficam acessíveis pelo teclado | — |
| 17 | `my-activity-v4.js` | 10 | «A minha atividade» (Meu RH), com pesquisa por datas: | — |
| 18 | `callcenter-tasks-v4.js` | 14 | Módulo «Call Center» (fora da Operação): tarefas do dia definidas pela gestão, emails do call center com pendências | `callcenter-tasks-browser.py` |
| 19 | `agreements-v4.js` | 26 | «Tabela de acordos» — disponível no Call Center e na Operação. | `agreements-browser.py` `navigation-sheet-browser.py` |
| 20 | `clinic-occupancy-core-v4.js` | 12 | «Ocupação da clínica» — regras (puras, testáveis no navegador e no servidor). | `clinic-occupancy.cjs` |
| 21 | `clinic-occupancy-v4.js` | 16 | «Ocupação da clínica» (menu Operação) — ecrã. | `click-guards-browser.py` `clinic-occupancy-browser.py` |
| 22 | `credentials-core-v4.js` | 16 | «Credenciais» (menu Operação) — regras puras, usadas no navegador e no servidor. | `credentials.cjs` |
| 23 | `credentials-v4.js` | 24 | «Credenciais» (menu Operação) — ecrã. Só Administrativas, Administração e CEO. | `credentials-browser.py` |
| 24 | `boot-ready-v4.js` | 1 | Ecrã de carregamento: a página só aparece quando o programa está pronto (menu organizado, perfil e ecrã inicial escolhidos | — |
| 25 | `operation-core-v4.js` | 72 | Canonical operation rules extracted from App. Mutations return a clone; no transport or production access. | `operation-defaults.cjs` `operation-workflows.cjs` `runtime.cjs` `server-clock.cjs` |
| 26 | `candidate-drag-v4.js` | 8 | Shared pointer/native drag controller; domain validation and persistence remain with each board. All persistence/permissions stay in the dom | `candidate-pointer-browser.py` |
| 27 | `complaints-core-v4.js` | 13 | Canonical complaints rules: 15 calendar days in Europe/Lisbon; no legal advice or transport. | — |
| 28 | `recruitment-core-v4.js` | 15 | Shared recruitment rules. No transport, credentials or persistence in this module. | `runtime.cjs` |
| 29 | `safe-actions-v4.js` | 9 | Shared delegated actions: trusted callbacks, arguments serialized as data, never code. | `global-audit.cjs` `p0-browser.py` `runtime.cjs` `text-editing-browser.py` `text-editing.cjs` |
| 30 | `supplier-company-core-v4.js` | 5 | External legal supplier companies. Private commercial data never enters a clinic ledger. | `supplier-companies.cjs` |
| 31 | `document-catalog-core-v4.js` | 7 | Shared synthetic catalogue migration/projection; never deletes uploaded evidence. | `runtime.cjs` |
| 32 | `operation-history-v4.js` | 5 | Read-only projection of the original audit trail. No event is rewritten or removed. | `runtime.cjs` |
| 33 | `chat-core-v4.js` | 10 | Shared Chat policy and immutable commands; no browser identity is a server credential. | `runtime.cjs` |
| 34 | `chat-files-v4.js` | 3 | Anexos do Chat: no aparelho de quem envia e, com servidor, no servidor 30 dias para os membros da conversa. | `chat-browser.py` |
| 35 | `app.js` | 180 | Grupo Saúde V4 — camada de dados local substituível por um adapter de API. | `cloudflare-publication.py` `error-log-postgres.cjs` `errors-panel-browser.py` `finance-ui.cjs` `p0-security.cjs` `runtime.cjs` +3 |
| 36 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 37 | `requests-core-v4.js` | 12 | Pedidos de consulta — regras do call center e das administrativas (sem IO; reutiliza state.requests). | `requests.cjs` |
| 38 | `gs-compact-v4.js` | 6 | Listas compactas em todo o programa: na lista fica só uma linha com o principal (ex.: nome + subsistema); | — |
| 39 | `requests-ui-v4.js` | 19 | Pedidos de consulta — separadores do call center e das administrativas. | `requests-browser.py` |
| 40 | `hr-leave-domain-v4.js` | 24 | Regras únicas de férias: dias efetivos, saldos, contexto e alterações auditadas. | `browser.py` `consolidation.cjs` `improvements.cjs` `performance.cjs` `runtime.cjs` `sick-list-browser.py` +1 |
| 41 | `hr-leave-ui-v4.js` | 26 | Ficha de ausência, contexto de equipa e reagendamento parcial partilhados. | `browser.py` `performance.cjs` `profile-audit-browser.py` `rh-followup-browser.py` `runtime.cjs` `uploads-managers-browser.py` |
| 42 | `hr-performance-domain-v4.js` | 15 | Avaliação e questionários: propostas e eventos append-only, sem decisões financeiras. | `browser.py` `performance.cjs` `runtime.cjs` |
| 43 | `hr-performance-ui-v4.js` | 17 | Interface RH de desempenho e questionários. Todas as escritas passam pelo domínio. | `browser.py` `performance.cjs` `rh-development-browser.py` `runtime.cjs` `text-fields-browser.py` |
| 44 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 45 | `audit-detail-v4.js` | 5 | Auditoria: clicar numa linha abre o detalhe desse registo exato (pelo identificador da linha). | `legacy-cleanup-browser.py` |
| 46 | `scheduled-indicators.js` | 3 | Grupo Saúde V4 — atualizações fixas dos indicadores: 10:00, 12:00, 14:00, 16:00, 18:00 | — |
| 47 | `v4-master-integrations.js` | 6 | V4 — integração: state.clinics é a única fonte de clínicas | — |
| 48 | `funnel-drag.js` | 8 | V4 — mover cartões entre as fases do funil dos pedidos de consulta (Call Center → Pedidos de consulta). | `funnel-drag-browser.py` |
| 49 | `clinic-single-source-v4.js` | 3 | Grupo Saúde V4 — fonte única de clínicas: state.clinics | `consolidation.cjs` |
| 50 | `hr-master-v4.js` | 81 | Vínculo jurídico deriva do «Tipo de contrato» (um só campo para o mesmo facto). | `agenda-rh-browser.py` `audit-corrections-browser.py` `audit-domain-findings.cjs` `audit-expanded-browser.py` `audit-regressions.cjs` `consolidation.cjs` +22 |
| 51 | `hr-rosters-overtime-v4.js` | 5 | Grupo Saúde V4 — Escalas mensais + horas extra | `attendance.cjs` `rh-20261022-browser.py` `rh-followup-browser.py` |
| 52 | `clinic-hr-architecture.js` | 29 | V4 — RH colaboradores/candidatos + ficha + documentos + livro de ponto | `runtime.cjs` |
| 53 | `gs-enterprise.js` | 49 | Grupo Saúde V4 — Enterprise modules: Marketing, Financeiro, Relatórios, Segurança, alertas e governação | `consolidation.cjs` `global-audit.cjs` `profile-audit-browser.py` `runtime.cjs` |
| 54 | `clinic-master-v4.js` | 28 | Grupo Saúde V4 — ficha mestre completa das clínicas | `attendance-gps-browser.py` `audit-corrections-browser.py` `audit-domain-findings.cjs` `audit-regressions.cjs` `clinic-occupancy-browser.py` `lookup-browser.py` +4 |
| 55 | `global-search-v4.js` | 6 | Grupo Saúde V4 — pesquisa transversal por escrita em todos os separadores | `candidates-navigation.cjs` `search-browser.py` `search-populated.py` |
| 56 | `active-clinic-filter-v4.js` | 1 | Filtragem explícita por identificadores; não esconde texto ou históricos. | — |
| 57 | `clinic-relations-v4.js` | 5 | V4 — fonte única Clínica ↔ Especialidade ↔ Profissional + sincronização RH | — |
| 58 | `clinic-structure-renderer-v4.js` | 3 | V4 — renderizador final: Clínicas · Especialidades · Profissionais usa APENAS state.clinics | — |
| 59 | `contract-types-v4.js` | 9 | Grupo Saúde V4 — contratos/documentos isolados do formulário RH | `legacy-cleanup-browser.py` `stock-tables-browser.py` `text-fields-browser.py` |
| 60 | `v4-data-integrity.js` | 2 | Grupo Saúde V4 — integridade transversal das Tabelas Mestre. | `global-audit.cjs` |
| 61 | `access-scope-v4.js` | 6 | Fonte única do âmbito clínico e dos dados do Dashboard. | `audit-corrections-browser.py` `audit-regressions.cjs` `complaints-browser.py` `consolidation.cjs` `executive-design-browser.py` `finance-ui.cjs` +7 |
| 62 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 63 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 64 | `vacation-calendar-v4.js` | 4 | Seleção individual de dias; todas as regras pertencem a HRLeaveV4. | `runtime.cjs` |
| 65 | `clinic-calendars-v4.js` | 6 | Grupo Saúde V4 — calendários/feriados por clínica nas Tabelas | `global-audit.cjs` |
| 66 | `role-access-admin-v4.js` | 13 | Grupo Saúde V4 — matriz de acessos por função + aprovação de férias | `agenda-rh-browser.py` `agreements-browser.py` `audit-corrections-browser.py` `audit-domain-findings.cjs` `audit-regressions.cjs` `browser.py` +35 |
| 67 | `hr-vacation-planning-v4.js` | 1 | Planeamento partilhado; mantém os pontos de entrada antigos. | `runtime.cjs` |
| 68 | `local-test-only-v4.js` | 1 | Ficheiros só do servidor local de testes (dados simulados): o seletor antigo de utilizadores, o Agente de Testes e as | — |
| 69 | `attendance-dashboard-v4.js` | 18 | Grupo Saúde V4 — painel visual de assiduidade, férias e ausências | `attendance-gps-browser.py` `g3-design-browser.py` `text-fields-browser.py` `uploads-managers-browser.py` |
| 70 | `hr-separation-v4.js` | 12 | Grupo Saúde V4 — separação definitiva: Livro de Ponto = dia; Meu RH = vida laboral | `employee-documents-browser.py` `profile-audit-browser.py` `stabilization-browser.py` `uploads-managers-browser.py` |
| 71 | `approvals-center-v4.js` | 13 | Grupo Saúde V4 — Central de Aprovações CEO/Administração | `candidates-navigation.cjs` `design-system-browser.py` `performance.cjs` `runtime.cjs` |
| 72 | `tables-canonical-controller-v4.js` | 1 | Tabelas usa a mesma navegação e autorização de todos os módulos. | `audit-domain-findings.cjs` `consolidation.cjs` |
| 73 | `access-log-v4.js` | 1 | Grupo Saúde V4 — registo diário de acesso e última atividade | — |
| 74 | `finance-core-v4.js` | 34 | Regras financeiras partilhadas por UI e servidor. Valores internos em cêntimos. | `finance-ui.cjs` `runtime.cjs` |
| 75 | `finance-cash-core-v4.js` | 10 | Recovered V3.1 cash sheets inside Finance. No current-account/earnings writer. | `audit-regressions.cjs` |
| 76 | `finance-demo-v4.js` | 30 | Adaptador explícito de demonstração. O modo persistente usa exclusivamente a API autenticada. | `agenda-rh-browser.py` `design-system-browser.py` `finance-bonus-browser.py` `finance-cash-browser.py` `finance-inbox-browser.py` `finance-reorganization-browser.py` +4 |
| 77 | `finance-ui-v4.js` | 78 | Uma apresentação financeira; domínio partilhado com o backend. | `agenda-rh-browser.py` `cash-required-browser.py` `cloudflare-publication.py` `consolidation.cjs` `design-system-browser.py` `documents-browser.py` +10 |
| 78 | `communications-core-v4.js` | 4 | Four communication functions; migration keeps every previous custom address. | `runtime.cjs` |
| 79 | `doc-viewer-v4.js` | 13 | Pré-visualização de documentos dentro do programa (sem descarregar) com «Imprimir». | `doc-viewer-browser.py` |
| 80 | `operation-sheets-v4.js` | 13 | Folhas em papel da Operação diária (uma só face A4 cada), para preencher à mão e depois inserir no programa. | `operation-sheets-browser.py` |
| 81 | `communications-v4.js` | 24 | Recrutamento e configuração de comunicações. Sem credenciais nem envios simulados. | `candidate-pointer-browser.py` `candidates-navigation.cjs` `consolidation.cjs` `documents-browser.py` `hr-archive-browser.py` `hr-lifecycle-browser.py` +6 |
| 82 | `first-fill-core-v4.js` | 4 | Primeiro preenchimento da ficha pelo próprio colaborador — regras partilhadas (programa e servidor). | `first-fill.cjs` |
| 83 | `attention-core-v4.js` | 22 | Attention is derived from canonical records. Reading is separate from resolving. | — |
| 84 | `attention-ui-v4.js` | 9 | One notification renderer; never copies or approves business records. Demo only. | `agenda-phone-browser.py` `agenda-rh-browser.py` `cash-required-browser.py` `chat-browser.py` `clinic-occupancy-browser.py` `complaints-browser.py` +12 |
| 85 | `workspace-shell-v4.js` | 68 | Apresentação partilhada: usa permissões e agregações canónicas, sem outro estado clínico. | `audit-expanded-browser.py` `audit-regressions.cjs` `complaints-browser.py` `complaints-documents-browser.py` `consolidation.cjs` `design-system-browser.py` +12 |
| 86 | `gs-topnav-v4.js` | 12 | Navegação em três sítios (computador e tablet, ≥ 761 px): | — |
| 87 | `gs-searchbar-v4.js` | 5 | Grupo Saúde V4 — barra de pesquisa padrão: Procurar sempre visível, restantes filtros atrás do botão «Filtros». | — |
| 88 | `release-notes-v4.js` | 6 | Novidades («O que há de novo»). | `release-notes-browser.py` |
| 89 | `deployment-version-v4.js` | 1 | Deployment identity is informational; it never changes the active user or data. | `cloudflare-publication.py` |
| 90 | `interview-services-ui-v4.js` | 10 | Existing audio/transcription controls, mounted once in the canonical center. | — |
| 91 | `interview-questions-ui-v4.js` | 5 | Human-editable professional guides. No external service or candidate scoring by AI. | `interview-browser.py` |
| 92 | `recruitment-ui-v4.js` | 30 | One recruitment editor for synthetic demo and authenticated test transport. | `candidate-pointer-browser.py` `interview-browser.py` `recruitment-workflow-runtime.cjs` `text-fields-browser.py` `uploads-managers-browser.py` |
| 93 | `rh-mailbox-ui-v4.js` | 11 | V4 — Caixa de candidaturas (gruposaude.rh) no ecrã Candidatos. | `rh-mailbox-browser.py` |
| 94 | `complaints-ui-v4.js` | 32 | One complaints UI for synthetic demonstration and isolated authenticated transport. | `complaints-browser.py` `complaints-documents-browser.py` `complaints-enhancements-browser.py` `uploads-managers-browser.py` |
| 95 | `marketing-ui-v4.js` | 42 | One Marketing entry, same local demo state or explicitly enabled isolated API. | `marketing-browser.py` `marketing-meta-browser.py` `opening-composition-browser.py` `profile-audit-browser.py` `search-populated.py` `text-fields-browser.py` |
| 96 | `stock-demo-v4.js` | 3 | Static synthetic preview adapter. Identity here is simulation, never an API credential. | `goto-links-browser.py` `profile-audit-browser.py` `stock-flow-browser.py` `stock-tables-browser.py` `supplier-companies-browser.py` `supplier-companies.cjs` |
| 97 | `stock-ui-v4.js` | 43 |  | `profile-audit-browser.py` `stock-flow-browser.py` `stock-tables-browser.py` `supplier-companies-browser.py` `text-fields-browser.py` |
| 98 | `supplier-companies-ui-v4.js` | 11 | CEO-only view within Stock; existing requests/orders remain the single operational ledger. | `lookup-browser.py` `supplier-companies-browser.py` `text-fields-browser.py` |
| 99 | `document-catalog-ui-v4.js` | 4 | Independent catalogue and one authorised entry to all legacy contract editors. | `legacy-cleanup-browser.py` `stock-tables-browser.py` `text-fields-browser.py` `ux-workspaces-browser.py` |
| 100 | `attendance-ui-v4.js` | 35 | One controller for the existing Livro de Ponto. Synthetic preview has no authenticated writer. | `agenda-phone-browser.py` `agenda-rh-browser.py` `attendance-browser.py` `attendance-gps-browser.py` `attendance.cjs` `audit-complete-browser.py` +27 |
| 101 | `employee-documents-core-v4.js` | 10 | Employee evidence uses the existing catalogue and employeeDocuments; no parallel registry. | `runtime.cjs` |
| 102 | `employee-documents-ui-v4.js` | 16 | Personal documents and existing RH checklist share one upload/review controller. | `docs-tabs-browser.py` `employee-documents-browser.py` `ers-proof-browser.py` `hr-archive-browser.py` `payroll-export-browser.py` `rh-20261022-browser.py` +4 |
| 103 | `administrative-rosters-ui-v4.js` | 12 | Weekly roster editor reuses HRRostersV4 and monthlyRosters; all edits remain requests. | — |
| 104 | `hr-development-core-v4.js` | 14 | Functional operations over existing hrTraining/hrEquipment/hrExpenses. Shared by UI and isolated API. | — |
| 105 | `hr-development-ui-v4.js` | 14 | Existing employee development areas; documents and performance remain their canonical modules. | `rh-development-browser.py` `text-fields-browser.py` |
| 106 | `section-accordion-v4.js` | 1 | Keep controls mounted. Close siblings before native summary activation; toggle also covers programmatic opening. | — |
| 107 | `payroll-export-core-v4.js` | 31 | Versioned payroll preparation. Read-only projections reuse attendance, leave and finance. | `runtime.cjs` |
| 108 | `payroll-export-formats-v4.js` | 10 | Universal files, not proprietary import schemas. No third-party scripts or remote calls. | — |
| 109 | `payroll-export-ui-v4.js` | 14 | One manager-only entry point under RH. Static preview is explicitly synthetic. | `payroll-export-browser.py` `ux-workspaces-browser.py` |
| 110 | `agenda-core-v4.js` | 21 | Agenda administrativa. One owner and one explicit clinic per event; no clinical data. | `runtime.cjs` |
| 111 | `recruitment-workflow-v4.js` | 7 | Synthetic workflow joins existing recruitment and administrative Agenda domains. No external IO. | `runtime.cjs` |
| 112 | `agenda-ui-v4.js` | 32 | Administrative agenda; canonical identity/cadastres, local synthetic adapter only. | `agenda-improvements-browser.py` `agenda-phone-browser.py` `agenda-rh-browser.py` `design-system-browser.py` `search-browser.py` `text-editing-browser.py` +1 |
| 113 | `visual-runtime-v4.js` | 5 | Presentation only: never writes values, selection, focus or application state. | `reference-layout-browser.py` `visual-renewal-browser.py` |
| 114 | `hr-occupational-core-v4.js` | 8 | Administrative occupational health only. No clinical notes, diagnoses or test results. | `runtime.cjs` |
| 115 | `hr-declarations-core-v4.js` | 20 | Twelve declaration data projections. Existing HR portal owns requests, versions and audit. | — |
| 116 | `hr-portal-core-v4.js` | 17 | Institutional HR workflows only. Personal documents, leave, attendance and finance remain in their existing domains. | `runtime.cjs` |
| 117 | `hr-management-core-v4.js` | 9 | Read-only HR consolidation and referential organisation in the existing institutional store. | `runtime.cjs` |
| 118 | `hr-portal-ui-v4.js` | 38 | Integrated institutional document panel; existing personal RH controllers remain authoritative. | `candidates-navigation.cjs` `hr-occupational-browser.py` `hr-portal-browser.py` `notice-categories-browser.py` `people-browser.py` `sst-browser.py` |
| 119 | `hr-management-ui-v4.js` | 22 | Consolidates the existing Colaboradores view; native editors remain authoritative. | `hr-lifecycle-browser.py` `hr-management-browser.py` `hr-occupational-browser.py` `hr-portal-browser.py` `payroll-export-browser.py` `ux-workspaces-browser.py` |
| 120 | `hr-declarations-ui-v4.js` | 12 | Declaration catalogue in the institutional RH portal, sharing its command pipeline. | `hr-declarations-browser.py` |
| 121 | `hr-seniority-core-v4.js` | 5 | Explicit, legally reviewed rules; a calculation is never a payment or automatic entitlement. | — |
| 122 | `hr-seniority-ui-v4.js` | 5 |  | — |
| 123 | `module-dashboards-core-v4.js` | 24 | Read-only dashboards over existing sources. No new business registry or notification counter. | — |
| 124 | `module-dashboards-ui-v4.js` | 16 |  | `module-dashboards-browser.py` `module-dashboards-ui.cjs` |
| 125 | `finance-bonus-core-v4.js` | 17 | Bónus trimestral por vendas (regras aprovadas pelo responsável): | `finance-bonus.cjs` |
| 126 | `hour-bank-core-v4.js` | 4 | Bolsa de horas: as horas fora da escala só contam depois de autorizadas pela Administração/CEO | — |
| 127 | `hour-bank-ui-v4.js` | 5 | Cartão «Bolsa de horas» no Livro de ponto: saldo, pedido para gozar horas e decisões da gestão. | — |
| 128 | `finance-bonus-ui-v4.js` | 15 | Bónus trimestral no separador «Faturas»: cada pessoa vê o seu valor a crescer a cada fecho; CEO/Administração | `finance-bonus-browser.py` |
| 129 | `onboarding-models-core-v4.js` | 6 | Modelos de onboarding (Admissão) e offboarding (Rescisão) — regras. Só CEO e Administração editam. | — |
| 130 | `hr-lifecycle-core-v4.js` | 20 | Ciclo de vida do colaborador (acolhimento, saída) e obrigações legais (mapa de férias, 40 h de formação, | — |
| 131 | `hr-lifecycle-ui-v4.js` | 18 | RH — «Entradas e saídas» (acolhimento e saída) e «Obrigações legais» (mapa de férias, 40 h, seguro AT, | `goto-links-browser.py` `hr-growth-browser.py` `hr-lifecycle-browser.py` |
| 132 | `employee-onboarding-v4.js` | 13 | Ficha do colaborador → «Onboarding» (só CEO e Administração). | `employee-onboarding-browser.py` |
| 133 | `goto-links-v4.js` | 9 | Ligações em todo o programa: qualquer elemento com data-goto="tipo:id[:campo]" abre o sítio certo e, quando | `goto-links-browser.py` |
| 134 | `v4-ext-store.js` | 4 | Intermediário dos módulos V4 novos (bónus, bolsa de horas, RH C/D/E e ocorrências, histórias, imagens). | `marketing-plan-browser.py` `social-stories-browser.py` `v4-extensions-browser.py` |
| 135 | `hr-growth-core-v4.js` | 22 | RH blocos C, D e E + ocorrências. | — |
| 136 | `hr-growth-ui-v4.js` | 27 | RH — «Pedidos de dados», «Painel de pessoas», «Objetivos e competências» e «Ocorrências» (gestão), | `hr-growth-browser.py` `v4-extensions-browser.py` |
| 137 | `clinic-profile-core-v4.js` | 2 | Dados de identificação da clínica usados na publicidade e nos documentos: telefone, entidade jurídica, NIF e | — |
| 138 | `health-ad-compliance-v4.js` | 9 | Verificação de publicidade em saúde (Portugal) — Decreto-Lei n.º 238/2015 (regime jurídico das práticas de | — |
| 139 | `marketing-plan-core-v4.js` | 11 | Plano de ações de marketing do mês. | — |
| 140 | `marketing-plan-ui-v4.js` | 7 | Marketing › Assistente IA: cartão «Plano de ações do mês». Com o backend de testes chama /api/marketing | `marketing-plan-browser.py` |
| 141 | `ad-design-v4.js` | 23 | Desenho das peças de publicidade (SVG → PNG no navegador), com a marca Grupo Saúde: | — |
| 142 | `marketing-images-core-v4.js` | 9 | Imagens para publicações (feed 4:5 e 1:1, história 9:16) geradas no próprio programa — ilustrações vetoriais, | — |
| 143 | `marketing-images-ui-v4.js` | 15 | Marketing › Assistente IA: «Imagens para publicações». Escolhe clínica, especialidade, modelo, dica e formato; | `goto-links-browser.py` `marketing-plan-browser.py` |
| 144 | `social-stories-core-v4.js` | 9 | Histórias diárias para as redes sociais a partir da abertura da clínica. | — |
| 145 | `social-stories-ui-v4.js` | 10 | Histórias do dia: cartão na Operação (depois de gravar a abertura), aviso no «Hoje» e autorização do nome no Meu RH. | `social-stories-browser.py` |
| 146 | `ad-approvals-v4.js` | 8 | Publicidade: envio para aprovação e aprovação (CEO/Administração). | — |
| 147 | `today-v4.js` | 18 | Ecrã «Hoje» e navegação (barra inferior no telemóvel, «Hoje» no menu). | `stock-flow-browser.py` `today-browser.py` |
| 148 | `chat-assistant-v4.js` | 12 | V4 — «Assistente Grupo Saúde» no Chat: avisa as tarefas obrigatórias do dia, uma mensagem por tarefa por dia, | — |
| 149 | `push-notifications-v4.js` | 6 | V4 — Notificações no telemóvel/computador (Web Push) para as tarefas do Assistente Grupo Saúde. | `push-notifications-browser.py` |
| 150 | `surveys-core-v4.js` | 9 | Inquéritos anónimos (inclui caixa de sugestões e a consulta anual de segurança e saúde no trabalho). | — |
| 151 | `surveys-v4.js` | 15 | Inquéritos anónimos — ecrã. Colaborador: responde (anónimo). CEO/Administração: cria, publica, fecha e vê resultados. | `rgpd-browser.py` `surveys-browser.py` |
| 152 | `my-schedule-v4.js` | 6 | «O meu horário»: a semana do colaborador com as horas esperadas em cada dia. | `clinic-occupancy-browser.py` `my-schedule-browser.py` |
| 153 | `my-profile-v4.js` | 13 | «O meu perfil» (Área pessoal) — separadores Pessoal, Contacto, Profissional, Sensível e CV, mais «Alterações pendentes». | `my-profile-browser.py` |
| 154 | `first-fill-v4.js` | 4 | «Complete a sua ficha» — em cada entrada, enquanto faltarem dados, o colaborador vê esta janela com os campos em falta | `first-fill-browser.py` |
| 155 | `support-core-v4.js` | 3 | Suporte: o colaborador abre um pedido ao RH (horário, picagens, recibos…); recebem e respondem o CEO e a Administração. | — |
| 156 | `support-v4.js` | 6 | Suporte — ecrã. Colaborador: abre pedidos e conversa com o RH. CEO/Administração: recebem todos, respondem e mudam o estado. | `support-browser.py` |
| 157 | `notifications-page-v4.js` | 4 | Página «Notificações»: tudo o que está no sino, com «Todas» / «Por ler», filtro por tipo e «Marcar todas como lidas». | `notifications-page-browser.py` |
| 158 | `sick-list-v4.js` | 4 | «Baixas/Licenças» em lista: tipo, datas, total de dias, estado, n.º de anexos e detalhe ao abrir. | `sick-list-browser.py` |
| 159 | `team-maps-core-v4.js` | 17 | Mapas da equipa — regras (sem ecrã). | — |
| 160 | `team-maps-v4.js` | 12 | Mapas da equipa — ecrã. Separadores: Horários (semana) · Ausências · Saldos de férias · Ponto. | `team-maps-browser.py` |
| 161 | `team-maps-balances-v4.js` | 9 | Mapas da equipa → Saldos de férias (só CEO e Administração). | — |
| 162 | `team-maps-clock-v4.js` | 9 | Mapas da equipa → Ponto: registos, horas, média por dia, dias sem picagem (por pessoa e por clínica), | — |
| 163 | `people-core-v4.js` | 6 | Pessoas — regras (sem ecrã): cédulas em falta, fichas incompletas, datas comemorativas e último acesso. | — |
| 164 | `people-v4.js` | 15 | Pessoas (CEO e Administração): lista com cédulas e fichas incompletas, «Reporta a» e ações em massa, | `people-browser.py` |
| 165 | `accounting-core-v4.js` | 9 | Contabilidade — resumo mensal para a contabilidade (de 26 do mês anterior a 25) e pacote com comprovativos. | — |
| 166 | `accounting-v4.js` | 13 | Contabilidade — ecrã (CEO e Administração). Resumo do mês (26 a 25), Excel, pacote ZIP com comprovativos, | `accounting-browser.py` |
| 167 | `sst-core-v4.js` | 7 | Segurança e Saúde no Trabalho — regras (sem ecrã). Só CEO e Administração. | — |
| 168 | `sst-v4.js` | 9 | Segurança e Saúde no Trabalho — ecrã (CEO e Administração). | `sst-browser.py` |
| 169 | `contracts-core-v4.js` | 12 | Contratos — regras (sem ecrã). Só CEO e Administração. | — |
| 170 | `contracts-v4.js` | 14 | Contratos — ecrã (CEO e Administração): lista, a expirar, criar/editar, renovar, terminar, documento assinado, modelos. | `contracts-browser.py` |
| 171 | `payslip-batch-core-v4.js` | 5 | Recibos em lote — regras (sem ecrã). Encontra a pessoa de cada recibo pelo NIF lido no PDF ou pelo nome do ficheiro | — |
| 172 | `payslip-batch-v4.js` | 10 | Carregar recibos do mês — ecrã (CEO e Administração). | `payslip-batch-browser.py` |
| 173 | `finance-inbox-v4.js` | 10 | Documentos por classificar — faturas e recibos que chegaram por email (CEO e Administração). | `finance-inbox-browser.py` |
| 174 | `ceo-panel-v4.js` | 25 | Painel do CEO — todas as clínicas numa só página (só CEO). | `ceo-panel-browser.py` `g3-design-browser.py` |
| 175 | `onboarding-models-v4.js` | 7 | Modelos de onboarding (Admissão) e offboarding (Rescisão) — ecrã (CEO e Administração). | `development-browser.py` |
| 176 | `recruitment-board-core-v4.js` | 4 | Recrutamento — quadro (regras). Colunas Novas → Entrevista → Proposta → Admitido e «Recusado / Desistiu», | — |
| 177 | `recruitment-board-v4.js` | 11 | Recrutamento — quadro de arrastar (CEO e Administração). Painel, colunas Novas/Entrevista/Proposta/Admitido, | `development-browser.py` |
| 178 | `interview-eval-core-v4.js` | 5 | Avaliador de entrevistas — regras. Grelha humana de 1 a 5 por critério (com peso) → nota A/B/C. | — |
| 179 | `interview-eval-v4.js` | 10 | Avaliador de entrevistas — ecrã (CEO e Administração): painel, lista, nova avaliação, grelha 1–5 → A/B/C, | `development-browser.py` |
| 180 | `training-core-v4.js` | 7 | Formação — plano anual, catálogo e atribuição, e formação submetida pelo colaborador. Regras (sem ecrã). | — |
| 181 | `training-v4.js` | 13 | Formação — ecrãs. Gestão (CEO e Administração): Plano de formação, Catálogo (+ atribuir), Formações a validar, Horas. | `development-browser.py` |
| 182 | `rgpd-core-v4.js` | 9 | Proteção de dados (RGPD) — regras (sem ecrã). | — |
| 183 | `rgpd-v4.js` | 15 | Proteção de dados — ecrãs. | `rgpd-browser.py` |
| 184 | `declaration-templates-v4.js` | 5 | Modelos de declarações — ecrã (CEO e Administração): ativo/inativo, nome e texto de abertura com campos automáticos. | `rgpd-browser.py` |
| 185 | `patient-makeups-core-v4.js` | 4 | Utentes a compensar — regras (sem ecrã). | `patient-makeups.cjs` |
| 186 | `patient-makeups-v4.js` | 12 | Utentes a compensar — tabela na Operação diária, logo a seguir a «Utentes que faltaram no turno anterior». | `patient-makeups-browser.py` |
| 187 | `meta-core-v4.js` | 12 | Meta (Facebook / Instagram) — regras partilhadas pelo programa e pelo servidor. | `meta.cjs` |
| 188 | `marketing-meta-v4.js` | 21 | Marketing ↔ Meta (Facebook/Instagram) — ecrãs. | `marketing-meta-browser.py` |
| 189 | `ceo-view-as-v4.js` | 8 | «Ver como» do CEO — por função e por pessoa, também com login real. Sempre só de leitura: | — |
| 190 | `partner-panel-core-v4.js` | 4 | Painel do Sócio — cálculo (o mesmo no servidor e no navegador). | — |
| 191 | `partner-panel-v4.js` | 19 | Painel do Sócio — o único ecrã do perfil Sócio. | `partner-panel-browser.py` |
| 192 | `commercial-core-v4.js` | 10 | Comercial (IA) — regras partilhadas pelo programa e pelo servidor. Só o CEO. | `commercial.cjs` |
| 193 | `commercial-v4.js` | 18 | Comercial (IA) — ecrã do CEO. Separadores: Por validar · Validadas (email) · Contactadas · Rejeitadas · Definições. | `commercial-browser.py` |
| 194 | `site-admin-core-v4.js` | 11 | Site — backoffice no programa (só CEO e Administração) e conteúdos públicos. | — |
| 195 | `site-admin-v4.js` | 16 | Site — backoffice (CEO e Administração). Gestão › Site. | `site-admin-browser.py` |
| 196 | `whatsapp-v4.js` | 8 | Call Center › WhatsApp (IA). Um número para todas as clínicas, em coexistência com a app WhatsApp Business. | `whatsapp-browser.py` |
| 197 | `lookup-ui-v4.js` | 5 | Botões de consulta externa (feita pelo servidor): | `lookup-browser.py` |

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
| `api/v4-cron-alerts.js` | — | development-mode, operation-deadline-alerts |
| `api/v4-document.js` | — | — |
| `api/v4-extensions.js` | access-email, ad-ai, ad-asset, ad-asset-put, ad-img, ad-publish-run, ad-queue, alerts-run, appstate, chat-file, chat-file-put, client-error, commercial-run, commercial-status, daily-check-run, db-backup-run, docs-mail-run, errors, findoc-assign, findoc-delete, findoc-get, findoc-put, findoc-queue, geocode, health, hrdoc-get, hrdoc-put, interview-ai, mail-check, partner-panel, push-key, push-run, push-subscribe, push-test, push-unsubscribe, rh-cv, rh-mail-run, rh-mail-status, security-txt, survey-answer, survey-results, survey-status, vat-check, whatsapp | access-email, ad-ai-service, ad-queue-service, app-state-service, authorization-service, chat-files-service, commercial-service, daily-check, db-backup-service, docs-mail-service, error-log, finance-files-service, github-oidc, hr-doc-files-service, interview-ai-service, launch-environment, lookup-service, mail-check-service, partner-panel-service, push-service, rh-mailbox-service, security-txt, site-public-service, surveys-service, v4-extensions-service, whatsapp-service |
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

- `launch-mode-v4.js`
- `deep-links-v4.js`
- `marketing-core-v4.js`
- `administrative-rosters-core-v4.js`
- `stock-closing-v4.js`
- `gs-dialog-v4.js`
- `a11y-v4.js`
- `my-activity-v4.js`
- `boot-ready-v4.js`
- `complaints-core-v4.js`
- `local-test-only-v4.js`
- `gs-compact-v4.js`
- `local-test-only-v4.js`
- `scheduled-indicators.js`
- `v4-master-integrations.js`
- `active-clinic-filter-v4.js`
- `clinic-relations-v4.js`
- `clinic-structure-renderer-v4.js`
- `local-test-only-v4.js`
- `local-test-only-v4.js`
- `local-test-only-v4.js`
- `access-log-v4.js`
- `attention-core-v4.js`
- `gs-topnav-v4.js`
- `gs-searchbar-v4.js`
- `interview-services-ui-v4.js`
- `administrative-rosters-ui-v4.js`
- `hr-development-core-v4.js`
- `section-accordion-v4.js`
- `payroll-export-formats-v4.js`
- `hr-declarations-core-v4.js`
- `hr-seniority-core-v4.js`
- `hr-seniority-ui-v4.js`
- `module-dashboards-core-v4.js`
- `hour-bank-core-v4.js`
- `hour-bank-ui-v4.js`
- `onboarding-models-core-v4.js`
- `hr-lifecycle-core-v4.js`
- `hr-growth-core-v4.js`
- `clinic-profile-core-v4.js`
- `health-ad-compliance-v4.js`
- `marketing-plan-core-v4.js`
- `ad-design-v4.js`
- `marketing-images-core-v4.js`
- `social-stories-core-v4.js`
- `ad-approvals-v4.js`
- `chat-assistant-v4.js`
- `surveys-core-v4.js`
- `support-core-v4.js`
- `team-maps-core-v4.js`
- `team-maps-balances-v4.js`
- `team-maps-clock-v4.js`
- `people-core-v4.js`
- `accounting-core-v4.js`
- `sst-core-v4.js`
- `contracts-core-v4.js`
- `payslip-batch-core-v4.js`
- `recruitment-board-core-v4.js`
- `interview-eval-core-v4.js`
- `training-core-v4.js`
- `rgpd-core-v4.js`
- `ceo-view-as-v4.js`
- `partner-panel-core-v4.js`
- `site-admin-core-v4.js`
