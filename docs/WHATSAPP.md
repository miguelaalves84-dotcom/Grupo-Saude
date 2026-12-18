# WhatsApp Business — como ligar

Estado: **pronto no programa, à espera das chaves.** Enquanto as chaves não estiverem no servidor, nada é recebido nem enviado.

## Como funciona
- Um só número para todas as clínicas.
- O call center continua a usar a app **WhatsApp Business** no telemóvel, como hoje (modo «coexistência» da Meta: o mesmo número na app e na ligação ao programa).
- A IA (Claude, mesma chave da Anthropic) só trata **novos pedidos de consulta**. Tudo o resto (remarcar, cancelar, preços, resultados, faturas, reclamações…) fica para o call center responder na app. A IA não responde a esses.
- **Controlo humano no início (modo supervisionado):** a IA só escreve um rascunho. No programa, em **Call Center › WhatsApp (IA)**, uma pessoa aprova, corrige ou carrega em «Não responder». Cada aprovação ou correção fica guardada como exemplo para a IA aprender o que querem.
- Quando o pedido tem nome, clínica e especialidade, cria-se um **Pedido de consulta** com origem «WhatsApp» e o call center marca (a IA nunca confirma datas nem horas).
- Se alguém responder na app, a IA deixa de responder nessa conversa.
- Sinais de urgência: a conversa fica a vermelho para o call center, com a sugestão «ligue 112».
- O **modo automático** só pode ser ligado pelo CEO ou pela Administração, e só depois de 10 respostas aprovadas. Pode voltar ao supervisionado a qualquer momento.
- As conversas são apagadas 90 dias depois da última mensagem.

## O que o CEO precisa de fazer (uma vez)
1. Em business.facebook.com, criar (ou usar) a conta empresarial e uma app do tipo «Business» com o produto **WhatsApp**.
2. Em WhatsApp › Configuração, ligar o número que já está na app WhatsApp Business (opção de **coexistência** / «ligar número existente da app»). Seguir o código que aparece na app.
3. Criar um **utilizador do sistema** com acesso à conta do WhatsApp e gerar um **token permanente** com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`.
4. Pôr estes valores **só nas variáveis do projeto de produção na Vercel** (nunca no chat):
   - `WA_PHONE_NUMBER_ID` — identificador do número (em WhatsApp › Configuração da API);
   - `WA_TOKEN` — o token permanente;
   - `WA_APP_SECRET` — segredo da app (Definições da app › Básico).
   Eu crio o `WA_VERIFY_TOKEN` (código de verificação, não é segredo da Meta) e ligo `GS_WA_ENABLED=true`.
5. Em WhatsApp › Configuração › Webhook: endereço `https://gruposaude.online/api/whatsapp`, o token de verificação que eu der, e subscrever os campos **messages** e **smb_message_echoes**.

Depois disso, fazemos um teste com uma mensagem de um telemóvel pessoal e eu mostro em vídeo.
