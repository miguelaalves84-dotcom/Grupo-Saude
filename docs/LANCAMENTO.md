# Lançamento em gruposaude.online — lista de verificação

Estado (4 dez 2026): **lançado**. O programa está em produção em `https://gruposaude.online`, com base de dados própria.

## Feito
- [x] Modo de lançamento: sem demonstração, sem dados fictícios, entrada obrigatória.
- [x] Limpeza dos dados de testes (ficaram clínicas, colaboradores, tabelas e modelos reais; saíram contas de teste e movimentos fictícios).
- [x] Base de produção nova `gs_v4_producao` (Neon, UE), com a marca «production».
- [x] Projeto de produção na Vercel com o interruptor de produção (`GS_PRODUCTION_APPROVED`, `GS_V4_ENVIRONMENT`, `GS_SECURITY_ENVIRONMENT`).
- [x] Domínio `gruposaude.online` ligado (DNS feito pelo utilizador).
- [x] Entrada com Google ou email + palavra-passe; acesso automático para colaboradores ativos com email.
- [x] Financeiro no servidor (PDF cifrados na base, tudo por aprovação, 6 meses + backup ao apagar).
- [x] Documentos de RH guardados à parte no servidor.
- [x] Caixas de email: recrutamento, documentos (faturas e recibos) e backup.
- [x] Agendamento de 10 em 10 minutos no GitHub (`.github/workflows/rh-mailbox.yml`, sem segredo, bilhete OIDC):
  - caixa de recrutamento;
  - caixa de documentos;
  - notificações no telemóvel;
  - publicidade aprovada à espera.
  - Último teste manual: todos os passos verdes.
- [x] Cópia de segurança diária às 3h, cifrada, para a caixa de backup (30 dias).
- [x] Monitorização: `/api/v4-extensions?resource=health` responde `{"ok":true}`; registo de erros e avisos ao CEO.
- [x] Fora dos motores de pesquisa (robots.txt + X-Robots-Tag noindex).
- [x] Documentos e comunicados: uma só zona na área pessoal; tudo exige «Tomei conhecimento»; o que falta ler aparece no Hoje; a gestão vê quem já leu.
- [x] Publicidade: gerador de imagens e legendas, aprovação (CEO/Administração), histórias diárias da abertura, publicação automática quando houver ligação às redes.

## A confirmar pelo CEO (uma vez)
- [ ] No cron-job.org: as tarefas da cópia de segurança (3h) e dos avisos de erros estão ativas e com resultado «OK».
- [ ] Na caixa de backup: chegou a cópia de segurança desta noite.
- [ ] Entrar como CEO num telemóvel, usar «Ver como» para cada função e confirmar que não aparece nada fictício.

## Em espera (não impedem o funcionamento)
- Chaves da publicidade: Anthropic (legendas), Gemini (fotografias IA), Meta (Instagram/Facebook) e Perfil Google. Sem elas, as legendas são feitas pelas regras e as aprovadas ficam «aguarda ligação».
- Logótipo e cores oficiais da marca.
- Convites reais às 7 contas e teste dos 6 perfis.
- Email de saída para avisos automáticos (aniversários, contabilidade) e tabela de avisos por email.
- IA do avaliador de entrevistas: pronta (Claude, mesma chave da Anthropic). Liga-se quando a chave estiver no servidor e o CEO marcar que os candidatos são informados.
- Informação RGPD aos colaboradores: modelo pronto (Proteção de dados › Informação › «Publicar a partir do modelo»); falta o CEO rever e publicar.
- Regulamento interno: falta o ficheiro/texto para o publicar na zona de documentos.
- Site: ligado ao programa por API (conteúdos, pedidos de consulta → Pedidos com origem «Website», candidaturas → Recrutamento com origem «Site»). Backoffice no programa: Gestão › Site (backoffice), só CEO/Administração. Cópia do site já ligada em `site/index.html`. Ligado em 18/12/2026 ao domínio `gruposaude.website` (comprado na amen.pt; www redireciona), no mesmo projeto Vercel: `middleware.js` desvia `/` e `/robots.txt` desse domínio para o site, e a regra do `vercel.json` desvia o resto. Variáveis: `GS_SITE_API_ENABLED=true`, `GS_SITE_ORIGINS` e `GS_SITE_PUBLIC_URL` = `https://gruposaude.website`.
- Logótipos das entidades com acordo: no backoffice do site (Acordos) aparece «Pedir logotipo» para cada entidade sem logótipo autorizado; carrega-se a imagem e confirma-se a autorização da entidade; o site mostra-os em «Acordos e convenções».
- WhatsApp Business: pronto no programa (Call Center › WhatsApp (IA), modo supervisionado); à espera das chaves da Meta. Passos em `docs/WHATSAPP.md`.
