# Lançamento em gruposaude.online — lista de verificação

Estado: **preparado, não lançado**. Nada muda em gruposaude.online sem ordem expressa («lança»).

## O que já está pronto no programa
- **Modo de lançamento automático** em `gruposaude.online` (pré-visualizar noutro endereço com `?modo=lancamento`; voltar com `?modo=demo`):
  - sem demonstração: quem não tem sessão vai direto para o ecrã de entrada;
  - sem a faixa «Está a ver a demonstração», sem o seletor antigo de áreas e sem a nota «dados sintéticos»;
  - os dados fictícios do navegador nunca chegam ao servidor.
- **Abertura rápida**: abre logo com os dados do mesmo utilizador guardados no aparelho (menos de 12 h) e atualiza em segundo plano; sessão e dados pedidos em paralelo; já não recarrega a página.
- **Terminar sessão** no cartão do utilizador (menu lateral): termina no servidor e apaga os dados deste aparelho.
- **Ver como (CEO)**: por função e por pessoa, só de leitura; nada é enviado ao servidor enquanto vê.
- **Base nova sem erros**: blocos que ainda não existem começam vazios.

## Passos do lançamento (por esta ordem)
1. **Cópia dos dados de testes (só leitura)** — exportar o estado atual do servidor de testes para um ficheiro JSON.
2. **Ensaio da limpeza** — `node scripts/launch-clean.cjs dados.json dados-limpos.json`
   - Fica: clínicas reais, colaboradores e utilizadores reais, tabelas e modelos (tarefas da operação, acordos, documentos, especialidades, funções, tipos de contrato, modelos de declarações/onboarding/contratos, catálogo de formação, regras de bónus, permissões, proteção de dados, contabilistas, páginas Meta sem chaves).
   - Sai: contas de teste (`test_…`, «… Teste»), clínicas e registos fictícios (SYN, synthetic…), e todos os movimentos (pedidos, dias, caixas, faturas, mensagens, ponto, férias, candidatos, auditoria, campanhas…).
   - **Rever o relatório com o CEO antes de seguir.**
3. **Base de dados de produção** — nova (não reutilizar a de testes). Requer autorização expressa.
4. **Importar `dados-limpos.json`** para a base de produção. Requer autorização expressa.
5. **Contas reais** — criar/convidar as contas reais (Google ou email + palavra-passe com 2 passos). As 6 contas de ensaio não passam.
6. **Interruptor de produção** — o servidor recusa tudo em produção, a não ser que o projeto de produção tenha `GS_PRODUCTION_APPROVED=gruposaude-v4` e `GS_V4_ENVIRONMENT=production` (e `GS_SECURITY_ENVIRONMENT=production`). A base de identidade tem de ser `gs_v4_producao` (Neon UE, TLS verify-full, papel `gs_prod_runtime`), com a marca «production» na tabela `gs_security_environment`. A base de testes é recusada em produção e a de produção é recusada em testes.
6b. **Variáveis do servidor de produção** — ligação à base, identidade, email de saída (por definir), sem chaves da Meta até haver app verificada.
7. **Publicar** no projeto de produção e ligar o domínio `gruposaude.online` (o DNS é feito pelo utilizador).
8. **Verificar ao vivo**: entrar como CEO, «Ver como» cada função, terminar sessão, abrir num telemóvel, confirmar que não aparece nada fictício.
9. **Leitura automática das caixas, de 10 em 10 minutos (GitHub, gratuito)** — caixa de documentos (faturas e recibos), caixa de recrutamento e notificações no telemóvel. Já está feito em `.github/workflows/rh-mailbox.yml`; começa a correr sozinho quando o código chegar ao ramo principal. A Vercel gratuita só permite agendamentos 1 vez por dia, por isso não se usa a Vercel para isto.
   - Inventar uma frase-segredo longa (40 ou mais letras e números, sem espaços) e guardá-la **igual** em dois sítios:
     - Vercel (projeto de produção) › Settings › Environment Variables › `GS_RH_MAIL_CRON_SECRET`;
     - GitHub › Settings › Secrets and variables › Actions › **Secrets** › `GS_RH_MAIL_CRON_SECRET`.
   - GitHub › Settings › Secrets and variables › Actions › **Variables** › `GS_RH_MAIL_URL` = `https://gruposaude.online`.
   - Confirmar em GitHub › Actions › «Caixa de recrutamento e notificações» › Run workflow: os 3 passos ficam verdes.
   - Caixas de documentos e de backup: as mesmas variáveis do ambiente de testes (`GS_DOCS_MAIL_*`, `GS_BACKUP_MAIL_*`) no projeto de produção; confirmar com `/api/v4-extensions?resource=mail-check` (sessão de CEO): as duas com «OK».
   - Cópias na caixa de backup: ficam guardadas até o CEO as apagar (o programa nunca as apaga).

## Pendentes que não impedem o lançamento
- Email de saída (aniversários, contabilidade, avisos).
- IA do avaliador de entrevistas (fornecedor, chave, aviso de privacidade).
- Meta: Gestor de Negócios, verificação da empresa e app (guia em Marketing › Integrações).
- Documento de informação RGPD aos colaboradores.
