/* Novidades («O que há de novo»).
   Botão ✨ no topo com o número de versões ainda não vistas neste navegador; abre uma janela com as notas por data.
   Para acrescentar uma versão: pôr um novo bloco no INÍCIO de NOTES (id = data AAAA-MM-DD, ou data + letra se houver duas). */
(() => {
  'use strict';
  if (window.GSReleaseNotesV4) return;

  const NOTES = [
    {
      id: '2027-01-02',
      date: '02/01/2027',
      title: 'Correções depois do teste a todos os botões',
      items: [
        'Stock: as janelas de entrada, saída, consumo, transferência, ajuste e reserva têm agora o título em português.',
        'Stock: na encomenda feita à mão os preços escrevem-se em euros (antes eram cêntimos). Quando o fornecedor tem preço em vigor, o preço vem preenchido e fechado.',
        'Auditoria e histórico da ficha do colaborador: cada registo diz em português o que foi feito.',
        'Reclamações: se faltar escolher a clínica ou a etapa, o programa explica o que falta.',
        'Avisos: «Ver» num aviso de consulta online, encomenda do site ou credencial abre logo esse registo.',
        'Os nomes de colegas e de clínicas só são ligação para quem pode abrir essa ficha.',
        'Colaborador novo: «Arquivar ficha» só aparece depois de a ficha estar guardada.'
      ]
    },
    {
      id: '2027-01-01e',
      date: '01/01/2027',
      title: 'Consultas online: próxima consulta e faltas',
      items: [
        'O médico marca a próxima consulta do utente na própria ficha da consulta, em «Próxima consulta».',
        'O Call Center vê em «Por pagar» o dia em que deve cobrar e recebe um aviso no sino na véspera da consulta (à sexta-feira, se for fim de semana).',
        'As administrativas veem as consultas online da sua clínica e podem reenviar a ligação ao utente, sem exames e sem alterar nada.',
        'Se o utente faltar, o médico carrega em «O utente faltou» e o Call Center remarca sem novo pagamento. A falta não conta para a parte do médico.'
      ]
    },
    {
      id: '2027-01-01d',
      date: '01/01/2027',
      title: 'Emails para fornecedores pelo noreply',
      items: [
        'O programa já pode enviar emails a empresas de fora pela caixa noreply, com a resposta para o endereço que a Administração indicar.'
      ]
    },
    {
      id: '2027-01-01c',
      date: '01/01/2027',
      title: 'Loja do site: encomendas, envios e código do técnico',
      items: [
        'Gestão › Site › Loja: a Administração abre a loja quando quiser, com a empresa que fatura, os portes e as formas de pagamento. Os produtos podem ser editados e ter fotografia.',
        'No site, o cliente encomenda e escolhe levantar na clínica ou receber em casa. Paga na clínica, por MB WAY ou por transferência.',
        'Operação › Encomendas do site: confirmar o pagamento, registar a fatura, preparar, enviar e entregar. O filtro mostra as que estão por faturar e as já faturadas.',
        'Cada técnico tem um código e uma ligação para partilhar. As vendas pagas com esse código contam sozinhas no bónus.',
        'Site: os produtos publicados não apareciam no Marketplace. Está corrigido.'
      ]
    },
    {
      id: '2027-01-01b',
      date: '01/01/2027',
      title: 'Recibos de conferência para médicos',
      items: [
        'Financeiro › Recibos para médicos: a Administração cria o recibo do mês a partir das consultas do fecho do dia, confere os valores e envia ao médico. Não tem valor contabilístico.',
        'Área pessoal › Os meus recibos: o médico confere o recibo. Se estiver certo, a fatura abre já com o valor e a clínica; se houver um erro, a Administração recebe o aviso.',
        'Se a fatura do médico tiver um valor diferente do recibo, a Administração vê um aviso.'
      ]
    },
    {
      id: '2027-01-01',
      date: '01/01/2027',
      title: 'Fichas apagadas deixam de voltar à lista',
      items: [
        'Quando a Administração ou o CEO apaga uma ficha, a pessoa sai da lista e já não volta a aparecer como inativa.',
        'Site: o assistente deixa de dar Lagoa como exemplo, porque essa clínica não está ativa.',
        'Recursos Humanos › Colaboradores: o filtro «Profissão / cargo» passa a mostrar os cargos de toda a equipa, sem as especialidades dos médicos (essas procuram-se em «Pesquisar»), e cada perfil aparece escrito sempre da mesma maneira.',
        'Ficha dos médicos: há uma linha para o «Nome profissional», que é o nome que a equipa e os utentes veem. O nome completo continua nas contas e nos contratos.',
        'Colaborador novo: quando a ficha é criada e a pessoa fica com acesso, recebe logo um email a informar, com os passos para entrar.',
        'Moradas: em todos os ecrãs, o código postal fica num campo separado e a localidade aparece sozinha (clínicas, fornecedores, candidatos, entrevistas, empresas de faturação, vendedores do site e pedidos de alteração de dados).',
        'Financeiro: as faturas que cada pessoa envia chegam à Administração, e os recibos de vencimento validados aparecem a cada colaborador. Antes, o servidor recusava-os.',
        'Emails: todos os emails do programa saem só do endereço «não responder» do Grupo Saúde. Nenhum sai de outra caixa.',
        'Ficha: novo campo «Género». Nos médicos, o nome profissional fica com «Dr.» ou «Dra.» conforme o género, e é esse que aparece no site.',
        'Ficha: quando a inscrição na ERS é necessária e ainda não está feita, a ficha guarda-se na mesma. Fica como tarefa em «Hoje» até estar completa.',
        'Ficha: o contrato com dados em falta (por exemplo, a referência do contrato assinado) já não impede de guardar. Fica como tarefa em «Hoje» até estar completo.',
        'Onde é pedido um comprovativo (cédula, ERS, onboarding, aptidão, formação e despesas), há o botão «Procurar e anexar» no próprio sítio. É opcional.',
        'Ficha e «O meu perfil»: o código postal fica por baixo da morada e preenche sozinho a localidade.',
        '«A minha atividade» (Meu RH) aparece logo, mesmo com o programa ocupado.',
        'Fichas das clínicas: o endereço do site passa a ser o da página de cada clínica em gruposaude.website, e o que escrever nesse campo já não volta atrás.',
        'Ficha nova com percentagens: se não indicar o início da vigência, contam desde a data de admissão. Já não impede de guardar.',
        'Ficha: o subsídio de alimentação pode ter um IBAN próprio, diferente do IBAN do ordenado.'
      ]
    },
    {
      id: '2026-12-31c',
      date: '31/12/2026',
      title: 'Dados dos colegas mais protegidos',
      items: [
        'Os dados pessoais dos colegas (telemóvel, email, morada, NIF, IBAN, ordenado e contrato) já não saem do servidor. Só os recebem a própria pessoa e quem gere os Recursos Humanos.',
        'Ausências dos colegas: vêem-se os dias, nunca o motivo, a nota ou o comprovativo.',
        'Ponto, ocorrências, documentos e avisos: cada pessoa recebe só os seus. As administrativas mantêm os mapas da equipa.',
        'Avisos: ninguém, além da gestão, pode mudar ou apagar avisos de outra pessoa.',
        'Prémio: cada pessoa recebe só a decisão sobre o seu. As decisões do CEO sobre colegas não saem do servidor.',
        'Agenda: a escolha «Mostrar o meu aniversário» passa a ficar gravada.',
        'Auditoria: todas as linhas abrem o seu detalhe. Tabelas: adicionar sem nome avisa o que falta.'
      ]
    },
    {
      id: '2026-12-31b',
      date: '31/12/2026',
      title: 'Férias e baixas: acesso só à Área pessoal',
      items: [
        'Administrativas: durante as férias ou a baixa aprovadas, o programa mostra só a Área pessoal, os seus recibos e conta corrente e o chat. Os outros módulos voltam sozinhos no regresso.',
        'Recursos Humanos: na ficha, em «Estado», o CEO e a Administração podem «Dar acesso hoje» a quem está de férias. Vale só nesse dia e fica registado. Não se aplica às baixas.',
        'Férias e baixas já aprovadas: a própria pessoa deixa de as poder apagar ou mudar. Pede uma alteração à gestão.'
      ]
    },
    {
      id: '2026-12-31',
      date: '31/12/2026',
      title: 'Isento de horário',
      items: [
        'Recursos Humanos: em «Tipo de horário», na ficha do colaborador, há uma opção nova: «Isento de horário». Serve para quem não tem horas marcadas, como os médicos.',
        'Livro de ponto: quem está isento pica a qualquer hora, sem aparecer como atrasado ou em falta e sem precisar de aprovação. As horas trabalhadas continuam registadas.'
      ]
    },
    {
      id: '2026-12-30d',
      date: '30/12/2026',
      title: 'Horário certo na ficha do colaborador',
      items: [
        'Recursos Humanos: a ficha do colaborador mostra agora o horário que o ponto usa, dia a dia. Cada dia pode ser «Horário habitual», «Folga» ou «Outro horário», com o total de horas por semana.',
        'Novo na ficha: «Tipo de horário». Escolha «Horário corrido» (seguido, sem pausa) ou «Por turnos» (manhã e tarde, com pausa).',
        'Corrigido: a ficha mostrava um almoço das 13:00 às 14:00 a quem não tem hora de almoço, e das 9:00 às 18:00 a quem ainda não tinha horário. Agora mostra só o que está escrito.',
        'Corrigido: mudar as horas na ficha passa a mudar também o horário usado no ponto.'
      ]
    },
    {
      id: '2026-12-30c',
      date: '30/12/2026',
      title: 'Entrar com um código por email',
      items: [
        'Quem não tem Gmail já pode entrar no programa: escreve o email da ficha, recebe um código de 6 dígitos e entra. O código vale 10 minutos e só serve uma vez.',
        'O CEO e a Administração, quando entram com código, confirmam também com uma aplicação de autenticação no telemóvel.',
        'Recursos Humanos: o email de acesso, enviado na ficha do colaborador, explica agora a forma certa de entrar: com Google para quem tem Gmail, com código para os restantes.'
      ]
    },
    {
      id: '2026-12-30b',
      date: '30/12/2026',
      title: 'Entrada de muita gente ao mesmo tempo',
      items: [
        'Corrigido: quando muitas pessoas entravam no programa no mesmo quarto de hora, o programa podia responder «Demasiadas tentativas». Agora cada clínica conta à parte e a equipa toda pode entrar à mesma hora.',
        'A proteção contra quem tenta adivinhar palavras-passe mantém-se: ao fim de 10 tentativas na mesma conta, é preciso esperar.'
      ]
    },
    {
      id: '2026-12-30',
      date: '30/12/2026',
      title: 'Acesso para o pessoal de limpeza e auxiliares',
      items: [
        'Recursos Humanos: quem tem o perfil Básico (limpeza, auxiliares) já pode entrar no programa com o email da ficha. Vê o ponto, as férias, os seus documentos, a conta corrente, o chat e o Stock da sua clínica. Não vê utentes nem consultas.',
        'Atenção: mudar a função de alguém para Básico deixou de cortar o acesso. Para cortar o acesso, desative a ficha.',
        'Livro de ponto: corrigido um erro que podia ficar registado quando o programa abria neste ecrã com a ligação lenta.'
      ]
    },
    {
      id: '2026-12-29',
      date: '29/12/2026',
      title: 'Emails de candidaturas e de documentos',
      items: [
        'Corrigido: desde 22 de dezembro, o programa não lia os emails das candidaturas nem os da caixa de documentos. Os emails recebidos nesses dias não se perderam: entram no programa depois desta correção.'
      ]
    },
    {
      id: '2026-12-28',
      date: '28/12/2026',
      title: 'Preparação dos terminais de ponto',
      items: [
        'Livro de ponto: o CEO e a Administração têm o botão «Terminais de ponto», para ligar os terminais de reconhecimento facial quando chegarem às clínicas. A ligação está desligada: por agora, o ponto continua a marcar-se no telemóvel.',
        'O terminal envia só o número da pessoa, a data e a hora. A cara fica no terminal e nunca chega ao programa.'
      ]
    },
    {
      id: '2026-12-27g',
      date: '27/12/2026',
      title: 'Documentos pessoais cifrados e distância do ponto até 150 metros',
      items: [
        'Baixas, comprovativos do ponto, documentos dos colaboradores e documentos das clínicas ficam cifrados no servidor, como já acontecia com os recibos, as faturas e os talões. Só o programa os consegue abrir, e só para quem tem acesso.',
        'Clínicas: a distância permitida para marcar o ponto pode ir até 150 metros (antes, até 100). Aumente-a se, dentro da clínica, a localização falhar.'
      ]
    },
    {
      id: '2026-12-27f',
      date: '27/12/2026',
      title: 'Ensaio do primeiro dia: o que corrigimos',
      items: [
        'Operação: gravar o mesmo dia mais do que uma vez já fica sempre guardado. Antes, a segunda gravação de uma administrativa podia ser recusada.',
        'Fecho: pode registar mais consultas do que as marcadas de manhã, e as vagas que ninguém preencheu já não impedem de fechar o dia.',
        'Fecho: em «Registar consumo diário de produtos», o botão «Registar produtos» leva ao quadro. Se não houve consumo, deixe a zero e carregue em Guardar.',
        'Stock: duas clínicas podem pedir material no mesmo momento sem uma apagar o pedido da outra.',
        'Privacidade: cada pessoa recebe só os seus registos de recursos humanos e conta corrente. As reclamações chegam só a quem tem essa permissão, e só das suas clínicas.',
        'Reclamações, marcações do Call Center, bolsa de horas, acolhimento e picagens fora da zona: quem tem acesso já consegue gravar.',
        'Comprovativos (baixas, livro de ponto, talões e documentos das clínicas): pode tirar a fotografia com o telemóvel. As fotografias grandes são reduzidas sozinhas e o ficheiro fica num arquivo privado.',
        'Ficha do colaborador: já se consegue guardar com a fotografia da pessoa. Antes, o programa recusava.',
        'Complete a sua ficha: já se guarda à primeira, e os avisos de demonstração deixaram de aparecer no programa verdadeiro.'
      ]
    },
    {
      id: '2026-12-27e',
      date: '27/12/2026',
      title: 'Muita gente a gravar ao mesmo tempo, e permissões iguais em todo o lado',
      items: [
        'Quando várias clínicas gravam no mesmo segundo, já nada se perde: o programa volta a tentar sozinho até ficar guardado.',
        'As alterações dos colegas chegam sempre aos outros computadores. Antes, uma em cada cem podia falhar até reabrir o programa.',
        'Funções e permissões: o que o CEO ou a Administração escolhe passa a valer também no servidor, e não só nos botões do ecrã.',
        'Só o CEO muda as permissões do CEO, e o CEO nunca fica sem acesso às configurações.'
      ]
    },
    {
      id: '2026-12-27d',
      date: '27/12/2026',
      title: 'Dois separadores ao mesmo tempo',
      items: [
        'Corrigido: com o programa aberto em dois separadores, o que gravava num enquanto o outro abria podia perder-se. Agora fica tudo guardado.',
        'Corrigido: se gravasse logo a seguir a um colega, a alteração dele podia só aparecer quando voltasse a abrir o programa.'
      ]
    },
    {
      id: '2026-12-27c',
      date: '27/12/2026',
      title: 'Contactos da equipa mais protegidos',
      items: [
        'O email de apoio da caixa de documentos passou do código para as definições do servidor. Os emails que recebe não mudam.'
      ]
    },
    {
      id: '2026-12-27b',
      date: '27/12/2026',
      title: 'Abertura segura com rede fraca',
      items: [
        'Se uma parte do programa não chegar por causa da rede, ele tenta de novo sozinho em vez de abrir incompleto.',
        'Se continuar a falhar, aparece o botão «Tentar de novo».'
      ]
    },
    {
      id: '2026-12-27',
      date: '27/12/2026',
      title: 'Programa mais leve e mais seguro a gravar',
      items: [
        'Operação: o histórico de cada dia mostra só o que mudou, em vez de repetir a equipa inteira. Cada dia ocupa cerca de quatro vezes menos.',
        'Operação: nos dias com mais de uma semana, o histórico abre com o botão «Ver o histórico deste dia».',
        'Primeira abertura mais leve para administrativas, call center, médicos e técnicos: já não descarregam os ecrãs de gestão.',
        'O programa continua a funcionar mesmo quando há mais dados do que o navegador consegue guardar.',
        'Se uma gravação falhar, a mensagem diz o motivo. O programa volta a tentar sozinho e o erro fica em Auditoria › Erros do programa.',
        'Relatórios: corrigido um erro ao abrir quando ainda não há relatórios.'
      ]
    },
    {
      id: '2026-12-26b',
      date: '26/12/2026',
      title: 'Lembretes das consultas online e «Hoje» mais certo',
      items: [
        'Consultas online: na véspera, o utente recebe um lembrete por email. Sem email, há o botão «Enviar lembrete por WhatsApp».',
        'Hoje: já não pede para abrir a clínica nos dias em que está fechada. Os avisos de prazos também param nesses dias.',
        'Livro de ponto: o botão para marcar a entrada e a saída aparece logo no topo.',
        'Stock e Ocupação da clínica: mensagens mais claras para quem não pode fazer a configuração.',
        'Site: a página «Consultas online» aparece sozinha quando a primeira clínica estiver ativa.',
        'Cópia de segurança diária: leva agora tudo o que é preciso para levantar uma base nova.'
      ]
    },
    {
      id: '2026-12-26',
      date: '26/12/2026',
      title: 'Consultas online: videochamada ao lado da ficha',
      items: [
        'Médicos: o botão «Iniciar consulta» abre o Google Meet numa janela ao lado. A ficha e os exames continuam à vista.',
        'No telemóvel, a videochamada abre como antes.'
      ]
    },
    {
      id: '2026-12-25i',
      date: '25/12/2026',
      title: 'Consultas online: o utente lê e aceita antes',
      items: [
        'Na sua página, o utente lê como funciona a consulta online e aceita-a. Só depois envia exames e entra na videochamada.',
        'A ficha da consulta mostra a data e a hora em que o utente aceitou. O médico escreve-as no processo clínico.',
        'A mensagem de WhatsApp pede ao utente que leia e aceite antes de pagar.',
        'Se o preço mudar, o utente tem de aceitar de novo.'
      ]
    },
    {
      id: '2026-12-25h',
      date: '25/12/2026',
      title: 'Ecrãs mais curtos e mais fáceis de usar',
      items: [
        'Telemóvel: em Pedidos de consulta e Reclamações a lista aparece logo no primeiro ecrã; no Meu RH os cartões estão dois a dois.',
        'Tabela de acordos: «Editar estrutura» fica fechado até ser preciso.',
        'Marketing e Stock: setas para chegar aos separadores que não cabem no ecrã.',
        'Tabela de acordos: o botão «Grelha» tem agora a cor dos outros botões.'
      ]
    },
    {
      id: '2026-12-25g',
      date: '25/12/2026',
      title: 'Correções no modo escuro e no telemóvel',
      items: [
        'Credenciais e Consultas online: o número ao lado de cada título já se lê no modo escuro.',
        'Chat (assistente), email de Recursos Humanos e faturas por email: cores corrigidas no modo escuro.',
        'Dashboard Geral: «Consultar valores diários» deixou de aparecer cortado.',
        'Site, página «Deixe a sua opinião»: a resposta escolhida já se lê no modo escuro.'
      ]
    },
    {
      id: '2026-12-25f',
      date: '25/12/2026',
      title: 'Consultas online',
      items: [
        'Área nova no menu, «Consultas online»: marcar, confirmar o pagamento, enviar a ligação ao utente por WhatsApp e entrar na videochamada (Google Meet).',
        'Marcam o Call Center, a Administração e o CEO. Cada clínica só fica disponível depois de ativada em «Clínicas e pagamento».',
        'O utente paga primeiro. Depois envia os exames numa página só dele no site. Só o médico da consulta os abre.',
        'Os exames são apagados 7 dias depois de o médico carregar em «Consulta terminada». O médico pode apagá-los antes.',
        'Ficha do médico: campo novo «Dá consultas online?». Um médico de fora pode ter acesso só a esta área.',
      ],
    },
    {
      id: '2026-12-25e',
      date: '25/12/2026',
      title: 'Prazos dos dados do site e apagar comentários',
      items: [
        'Proteção de dados tem um separador novo, «Dados do site»: mostra quantos pedidos de consulta passaram dos 90 dias e quantas candidaturas passaram de 1 ano.',
        'A eliminação automática vem desligada. Só o CEO a pode ligar; enquanto estiver desligada, nada é apagado.',
        'Pedidos com dados apagados deixam de aparecer nas listas por tratar, mas continuam a contar nas estatísticas.',
        'Site › Comentários: botão «Apagar», para o CEO e a Administração, quando um utente pedir para retirar o comentário.',
      ],
    },
    {
      id: '2026-12-25d',
      date: '25/12/2026',
      title: 'Site mais limpo e avisos legíveis no modo escuro',
      items: [
        'Site: o Marketplace só aparece no menu quando há produtos publicados. Volta sozinho com o primeiro produto.',
        'Site: a mensagem do Gui aparece uns segundos depois e fecha quando a pessoa desce a página.',
        'Site: a política de privacidade tem subtítulos e as datas das notícias aparecem por extenso (ex.: 18 dez 2026).',
        'Programa, modo escuro: os números por fazer, os avisos do painel de pessoas e alguns botões de aviso liam-se mal. Corrigido.',
        'Programa: o campo «Novo tipo de contrato» passa a ser lido pelos leitores de ecrã.',
      ],
    },
    {
      id: '2026-12-25c',
      date: '25/12/2026',
      title: 'Site revisto no modo escuro e claro',
      items: [
        'Site: no modo escuro, os nomes dos seguros por baixo dos logótipos não se viam e alguns botões tinham letra clara sobre azul claro. Corrigido.',
        'Site: revistas todas as páginas, janelas, formulários e menus nos dois modos, no computador e no telemóvel.',
        'Site: na página da clínica, enquanto não houver comentários aprovados, «O que dizem os utentes» mostra uma frase e o botão para as opiniões no Google.',
      ],
    },
    {
      id: '2026-12-25b',
      date: '25/12/2026',
      title: 'Site no modo escuro',
      items: [
        'Site: no modo escuro do telemóvel ou do computador, o topo ficava branco com letras claras e não se lia. Agora fica escuro e o símbolo das folhas fica claro.',
      ],
    },
    {
      id: '2026-12-25a',
      date: '25/12/2026',
      title: 'Avaliações dos utentes',
      items: [
        'Call Center: novo botão «Pedir avaliação por WhatsApp» em Tarefas do Call Center (Call Center, CEO e Administração). Abre o WhatsApp com a mensagem pronta, com a ligação do Google da clínica e uma ligação para deixar um comentário no site. O nome e o telemóvel do utente não ficam guardados.',
        'Gestão › Site › Clínicas: novo campo para a página da clínica no Google.',
        'Gestão › Site: novo separador «Comentários» para aprovar ou recusar os comentários dos utentes e descarregar uma imagem para as redes sociais.',
        'Site: secção «O que dizem os utentes» no início e na página de cada clínica, só com comentários aprovados e autorizados, com o primeiro nome.',
      ],
    },
    {
      id: '2026-12-24e',
      date: '24/12/2026',
      title: 'Site mais apelativo',
      items: [
        'Site: cada consulta e serviço tem agora a sua fotografia.',
        'Site: a página de cada clínica começa pela apresentação e pelas consultas; o mapa passou para «Onde estamos».',
        'Site no telemóvel: o título e «Pedir consulta» vêm antes das fotografias, e há uma barra fixa com «Ligar» e «Pedir consulta».',
        'Site: a página inicial mostra os logótipos dos acordos e tem «Perguntas frequentes».',
        'Acordos: «MAFRE» passou a «MAPFRE».',
        'Ausências: enviar um comprovativo já não é recusado só porque outra pessoa gravou algo no programa ao mesmo tempo.'
      ]
    },
    {
      id: '2026-12-24d',
      date: '24/12/2026',
      title: 'Revisão geral do programa e do site',
      items: [
        'Configuração de tarefas: o botão «Arquivar» fica sempre à vista e os códigos internos passaram a nomes («Lista de suspensos», «Vagas»…).',
        'Menu: «Hoje» e «Dashboard Geral» ficam alinhados e do mesmo tamanho das outras áreas.',
        'Reclamações, Colaboradores e Stock: a pesquisa e os filtros ficam arrumados na mesma linha.',
        'Meu RH: cada área tem o seu símbolo. A barra «Procurar» saiu do Hoje e do Call Center, que não têm lista.',
        'Modo escuro: todos os cartões passam a ter a mesma cor.',
        'Datas e valores sempre à portuguesa (24/12/2026 e 0,00 €) na Agenda, Segurança, feriados, Stock e contabilidade.',
        'Leitores de ecrã: passam a dizer para que servem o seletor da área reservada, os ficheiros das clínicas e os nomes das funções.',
        'Site: a página inicial mostra tudo o que as clínicas têm (consultas médicas, nutrição, enfermagem e reabilitação) e não só a fisioterapia.',
        'Site: «Consultas» e «Serviços» aparecem separados no início, no menu, em cada clínica e no pedido de consulta.',
        'Site: o Gui já sugere Fisiatria e Massagem Terapêutica, que antes ficavam de fora.',
        'Site: o título e a descrição para os motores de pesquisa, escritos em Gestão › Site, passam a ser usados na página inicial.',
        'Site: menos espaços vazios, imagens mais leves no telemóvel e telefones das clínicas numa só linha.',
        'Site: «Equipa» só aparece no menu quando houver profissionais autorizados.',
        'Site: se a base de dados falhar por momentos, as páginas continuam a abrir com os últimos conteúdos.',
      ],
    },
    {
      id: '2026-12-24c',
      date: '24/12/2026',
      title: 'Mais proteção contra ataques',
      items: [
        'O navegador passa a correr só código do próprio programa. Se alguém tentar meter código numa página, ele não corre. Os botões funcionam como antes.',
        'Site: os pedidos de consulta e as candidaturas feitos por robôs são recusados. Se a verificação não responder, o pedido segue.',
        'Confirmado: o CEO e a Administração entram sempre com o código de 6 dígitos do telemóvel, além da palavra-passe.',
        'Botões tapados corrigidos: no telemóvel, a barra das opções abertas já não fica escondida atrás dos botões de baixo.',
        'O botão «Escalas» deixa de se partir em «Escal-as». O botão «Arquivar» das Tarefas deixa de ficar com uma letra por linha.',
        'Tabelas › Gerir clínicas: no telemóvel, os botões passam para baixo do nome da clínica, que volta a ler-se.',
        'Barra de cima: o botão «Mais ▾» deixa de ficar escondido atrás do sino nos ecrãs com «Clínica nesta área». Em ecrãs mais pequenos, a caixa «Ir para…» fica só com a lupa.',
      ],
    },
    {
      id: '2026-12-24b',
      date: '24/12/2026',
      title: 'Ecrãs mais simples: menos botões e filtros escondidos',
      items: [
        'Barra de cima: «Novidades» e «Modo escuro» passam para o botão «Mais», com o nome escrito. O relógio passa a dizer «Escalas».',
        'Separadores do topo: quando não cabem todos, aparece uma seta › para ver os restantes.',
        'Colaboradores: as 16 secções ficam num só botão, «Outras áreas de RH». Saem os três botões repetidos (Férias e baixas, Documentos, Aprovações).',
        'Agenda, Reclamações e faturas do Financeiro: a lista aparece primeiro e os filtros ficam atrás de «Filtros». A lista atualiza-se logo que muda um filtro.',
        'No telemóvel, o topo mostra o símbolo das quatro folhas. A pesquisa do topo diz só «Ir para…», sem texto cortado.',
      ],
    },
    {
      id: '2026-12-24',
      date: '24/12/2026',
      title: 'Programa com a imagem do Grupo Saúde',
      items: [
        'O programa passa a usar as cores do logótipo (azul-escuro e azul-claro) e o mesmo tipo de letra do site.',
        'O menu da esquerda mostra o símbolo das quatro folhas, sem o quadrado branco.',
        'Letra maior: nenhum texto fica abaixo de 12 pontos (avisos, etiquetas dos campos, números pequenos).',
        'Os botões já não partem palavras a meio. No telemóvel, os filtros do Financeiro ficam um por linha.',
      ],
    },
    {
      id: '2026-12-23e',
      date: '23/12/2026',
      title: 'Site com o logótipo do Grupo Saúde',
      items: [
        'O topo do site mostra o logótipo novo (símbolo das quatro folhas e «Grupo Saúde»). Também aparece no separador do navegador.',
        'Nas páginas de cada clínica, das suas especialidades e dos seus profissionais, aparece por baixo do logótipo a cidade da clínica.',
        'Nos telemóveis mais pequenos o topo deixa de sair do ecrã: o botão de pesquisa passa para dentro do menu («Pesquisar»).',
      ],
    },
    {
      id: '2026-12-23d',
      date: '23/12/2026',
      title: 'Site: letras certas, acessibilidade e contagem anti-robôs',
      items: [
        'O site passa a mostrar as letras escolhidas (estavam bloqueadas por uma regra de segurança e aparecia a letra do sistema).',
        'Acessibilidade: o botão do menu no telemóvel diz «Abrir menu» a quem usa leitor de ecrã, e os títulos das páginas ficam pela ordem certa.',
        'O site deixa de pedir acesso ao microfone (o programa continua a poder usá-lo).',
        'Marketplace sem produtos mostra «Ainda não há produtos à venda».',
        'Gestão › Site › Estatísticas: nova caixa «Formulários do site: verificação anti-robôs», com quantos pedidos foram de pessoas e de robôs este mês.',
      ],
    },
    {
      id: '2026-12-23c',
      date: '23/12/2026',
      title: 'Site: proteção invisível contra robôs nos formulários',
      items: [
        'Os pedidos de consulta e as candidaturas enviados pelo site passam por uma verificação invisível da Vercel (BotID) que confirma que vêm de um navegador verdadeiro. Não há perguntas nem imagens para resolver.',
        'Nesta primeira fase só regista o resultado e não bloqueia ninguém; o bloqueio liga-se depois de confirmarmos que funciona bem. As proteções que já existiam (campo armadilha, tempo mínimo e limite por endereço) continuam.',
        'Na página de Acordos do site deixa de aparecer «Healthcare» repetido: fica só «Future Healthcare».',
      ],
    },
    {
      id: '2026-12-23b',
      date: '23/12/2026',
      title: 'Site com imagem nova',
      items: [
        'Aspeto mais clínico e sério: branco e azul-escuro, letras e botões mais sóbrios e um símbolo ao lado do nome Grupo Saúde.',
        'O início do site diz logo o que fazemos («Fisioterapia, fisiatria e reabilitação perto de si»), com uma fotografia e os botões «Pedir consulta» e «Clínicas e telefones». A pergunta «Como se sente hoje?» passa para logo a seguir.',
        'Cada clínica mostra um mapa verdadeiro da morada. As notícias mostram as datas em português (por exemplo 22 dez 2026).',
        'No telemóvel, o botão «Pedir consulta» fica sempre no topo. A mensagem do Gui aparece só uma vez por visita. Os logótipos dos acordos ficam todos do mesmo tamanho.',
      ],
    },
    {
      id: '2026-12-23a',
      date: '23/12/2026',
      title: 'Estatísticas do site no programa e textos próprios por clínica',
      items: [
        'Gestão › Site › Estatísticas: visitas por dia e por mês, páginas mais vistas, de onde vêm as pessoas (Google, Facebook, WhatsApp…), telemóvel ou computador, e quantos pedidos de consulta chegaram pelo site em cada clínica. Contadas pelo próprio site, sem cookies e sem guardar dados pessoais; os robôs não contam.',
        'Gestão › Site › Clínicas: novos campos «Nome da clínica no site», «Localidade da morada» (por exemplo São João da Talha) e um texto por especialidade só para essa clínica. Se ficar vazio, o site usa o texto geral.',
        'Gestão › Site › Notícias: campo «Revisto por» (nome e cédula do profissional), que aparece no fim da notícia e ajuda o Google a confiar no conteúdo de saúde.',
        'A página inicial do site passa a mostrar ao Google as especialidades em cada cidade, os acordos e as últimas notícias.',
      ],
    },
    {
      id: '2026-12-22c',
      date: '22/12/2026',
      title: 'Notícias do site com página própria e botões de partilha',
      items: [
        'Cada notícia tem agora o seu endereço (por exemplo /noticias/trabalhe-connosco). Ao partilhar no WhatsApp, Facebook ou LinkedIn aparece o título, o resumo e a imagem dessa notícia; se não tiver imagem, usa a imagem geral do site.',
        'No fim de cada notícia há botões para partilhar no WhatsApp, Facebook e LinkedIn, e um botão «Copiar ligação» para colar no Instagram, num email ou noutro sítio.',
        'As notícias também entram no mapa do site para o Google.',
      ],
    },
    {
      id: '2026-12-22b',
      date: '22/12/2026',
      title: 'Logótipos dos acordos com o nome da entidade',
      items: [
        'No site, cada logótipo de acordo tem agora o seu próprio endereço com o nome da entidade (por exemplo /logos/acordos/medis.webp). Ao guardar a imagem, o ficheiro já vem com esse nome, e o Google Imagens também o vê.',
        'Ao passar o rato por cima de um logótipo aparece o nome da entidade.',
      ],
    },
    {
      id: '2026-12-22',
      date: '22/12/2026',
      title: 'Criar colaborador a partir de um candidato',
      items: [
        'A janela «Criar colaborador — confirmar dados» passa a ter o campo «Profissão / função». Antes só aparecia o perfil de acesso e, se a candidatura não tivesse a função, dava o aviso «Confirme a função e clínica».',
        'A função e a clínica escolhidas nessa janela ficam gravadas na candidatura e na ficha do colaborador.',
      ],
    },
    {
      id: '2026-12-20d',
      date: '20/12/2026',
      title: 'Redes sociais por clínica no site',
      items: [
        'Em Gestão › Site › Clínicas, cada clínica tem os seus campos de Instagram, Facebook e WhatsApp. Só aparecem nas páginas dessa clínica no site.',
        'Saíram as redes sociais gerais do grupo em «Textos e contactos».',
        'A apresentação de cada clínica passa a aparecer na página da clínica no site.',
      ],
    },
    {
      id: '2026-12-20c',
      date: '20/12/2026',
      title: 'Caixas de email lidas de 15 em 15 minutos',
      items: [
        'As caixas do RH e dos documentos passam a ser lidas pelo agendamento da Vercel, de 15 em 15 minutos, das 8h às 21h (hora de Lisboa).',
        'Antes dependia do GitHub, que às vezes só lia de poucas em poucas horas. O GitHub continua como segunda via.',
      ],
    },
    {
      id: '2026-12-20b',
      date: '20/12/2026',
      title: 'Logótipo na ficha do acordo e pedido de currículo',
      items: [
        'Na ficha de cada acordo (Operação › Acordos) pode carregar o logótipo da entidade e marcar que a entidade autorizou. É o mesmo logótipo de Site › Acordos e aparece no site.',
        'Quem envia um email para gruposaude.rh@gmail.com sem currículo recebe uma resposta automática a pedir o CV em PDF ou Word (no máximo uma vez por semana para o mesmo endereço). Publicidade e emails automáticos são ignorados.',
        'O texto desse email pode ser alterado em Recrutamento › Caixa de email («Pedido de currículo»).',
      ],
    },
    {
      id: '2026-12-20a',
      date: '20/12/2026',
      title: 'Faturas de fornecedores por clínica',
      items: [
        'As faturas de fornecedores enviadas para gruposaude.documentos@gmail.com são lidas: a clínica sai do NIF do cliente (e do nome ou morada quando a empresa tem várias clínicas).',
        'Se o fornecedor ainda não existe nessa clínica, é criado e aparece um aviso no sino para confirmar o nome.',
        'Em Financeiro › Fornecedores vê a conta corrente de cada fornecedor: faturas, PDF, por pagar e pagas.',
        'Quando a leitura tem dúvidas, a fatura fica em «Documentos por classificar» com a opção «Fatura de fornecedor».',
      ],
    },
    {
      id: '2026-12-19d',
      date: '19/12/2026',
      title: 'Emails automáticos saem do «não responder»',
      items: [
        'Convites de acesso, emails de candidaturas, «recebemos o seu email» e avisos de pagamento saem de gruposaude.noreply@gmail.com.',
        'No fim de cada email aparece o aviso para não responder e os contactos certos: RH, Documentos e o email de cada clínica para marcar consultas (ou o site).',
      ],
    },
    {
      id: '2026-12-19c',
      date: '19/12/2026',
      title: 'Clínicas inativas continuam na lista',
      items: [
        'Ao inativar uma clínica, ela fica em Tabelas › Clínicas com a etiqueta «Inativa» e pode ser reativada.',
        'Enquanto inativa não aparece na operação, nas marcações nem no site.',
      ],
    },
    {
      id: '2026-12-19b',
      date: '19/12/2026',
      title: 'Site: uma página por localidade e especialidade',
      items: [
        'Cada clínica tem o endereço da sua localidade (ex.: gruposaude.website/portimao) e cada especialidade a sua página (ex.: /portimao/fisioterapia).',
        'Os profissionais que autorizaram aparecer no site têm página própria (ex.: /portimao/fisioterapia/nome).',
        'Em Gestão › Site › Especialidades pode rever o texto de cada especialidade.',
        'O mapa com o pino na ficha da clínica fica disponível quando a chave do Google Maps estiver configurada.',
      ],
    },
    {
      id: '2026-12-19',
      date: '19/12/2026',
      title: 'Site no Google e nas partilhas',
      items: [
        'O site gruposaude.website fica pronto para ser validado no Google Search Console.',
        'Quem partilhar um link do site no WhatsApp ou no Facebook vê o logótipo do Grupo Saúde.',
      ],
    },
    {
      id: '2026-12-18b',
      date: '18/12/2026',
      title: 'Programa mais poupado com a base de dados',
      items: [
        'Com o separador escondido, o programa deixa de perguntar ao servidor por novidades. À vista mas sem ninguém mexer há 15 minutos, faz uma pausa e mostra um aviso. Ao tocar no ecrã ou mexer no rato, atualiza logo.',
        'A leitura das caixas de email e as notificações agendadas só correm das 8h às 21h. O que chegar de noite entra às 8h.',
        'As gravações nunca param: o que se grava vai sempre logo para o servidor.',
      ],
    },
    {
      id: '2026-12-18',
      date: '18/12/2026',
      title: 'Site público em gruposaude.website',
      items: [
        'O site das clínicas passa a abrir em gruposaude.website (o www leva ao mesmo endereço). O programa continua em gruposaude.online.',
        'Os pedidos de consulta feitos no site entram em Pedidos (origem «Website») e as candidaturas em Recrutamento (origem «Site»).',
        'Cada clínica tem a sua página, com lista para o Google (sitemap). O conteúdo muda-se em Gestão › Site.',
      ],
    },
    {
      id: '2026-12-17e',
      date: '17/12/2026',
      title: 'Menos avisos falsos da caixa de faturas e recibos',
      items: [
        'Quando o Gmail não responde a tempo, a leitura da caixa fica para a execução seguinte sem dar erro. Só avisa se falhar 3 vezes seguidas.',
      ],
    },
    {
      id: '2026-12-17d',
      date: '17/12/2026',
      title: 'Programa mais leve para a base de dados',
      items: [
        'As atualizações automáticas (a cada 20 segundos) passam a trazer da base de dados só o que mudou, em vez de tudo. Gasta muito menos transferência de dados.',
        'A leitura das caixas de email deixa de ficar presa quando o Gmail demora a responder: desiste ao fim de poucos segundos e tenta de novo na vez seguinte.',
      ],
    },
    {
      id: '2026-12-17c',
      date: '17/12/2026',
      title: 'Stock: uma só lista de produtos para todas as clínicas',
      items: [
        'Categorias, fornecedores e produtos passam a ser os mesmos em todas as clínicas: criar ou editar numa clínica muda em todas.',
        'Mínimo, máximo, localização e preços dos fornecedores também são iguais em todas as clínicas.',
        'Só as quantidades e os lotes continuam separados por clínica.',
      ],
    },
    {
      id: '2026-12-17b',
      date: '17/12/2026',
      title: 'Caixa de faturas e recibos já não excede o tempo',
      items: [
        'A leitura automática da caixa de email de faturas e recibos trata menos emails de cada vez e pára antes dos 30 segundos que o agendador espera.',
        'Os emails que ficarem por tratar entram na execução seguinte, sem repetir nem perder nenhum.',
      ],
    },
    {
      id: '2026-12-17',
      date: '17/12/2026',
      title: 'Pesquisa de preços só nas categorias escolhidas',
      items: [
        'A pesquisa de preços na internet passa a procurar só os produtos das categorias marcadas.',
        'Para marcar: Stock → Configuração → Editar categoria → «Pesquisa de preços na internet» → «Incluir os produtos desta categoria». As categorias marcadas mostram «na pesquisa de preços».',
        'Todas as categorias começam desmarcadas, também as novas. Sem nenhuma marcada, «Procurar agora» avisa e não gasta pesquisas.',
      ],
    },
    {
      id: '2026-12-16b',
      date: '16/12/2026',
      title: 'Pesquisa de preços também em Espanha',
      items: [
        'O relatório tem agora duas colunas: «Melhor em Portugal» e «Melhor em Espanha», cada uma com a loja.',
        'Os preços de Espanha aparecem com IVA de 23% (o programa tira os 21% espanhóis e põe os 23% portugueses), para comparar de forma justa. Atenção aos portes de envio.',
        'O nome do produto é traduzido sozinho para espanhol. Na ficha do produto há um campo opcional «Nome em espanhol» para corrigir a tradução.',
      ],
    },
    {
      id: '2026-12-16',
      date: '16/12/2026',
      title: 'Pesquisa de preços na internet encontra mais lojas',
      items: [
        'A pesquisa procura o nome do produto de várias formas (por exemplo «ultrassom» e «5 litros»), como as lojas o escrevem.',
        'Lê o preço em mais tipos de loja online. Conta o preço do produto, não portes nem produtos relacionados, e só em euros.',
        'O preço aparece sempre com IVA quando se sabe: se a loja mostra sem IVA, soma 23%. Se a loja não diz, aparece «IVA não indicado — confirme na loja».',
        'Se a pesquisa falhar, o aviso diz porquê. «Procurar agora» pode repetir logo quando a última pesquisa teve avisos ou deixou algum produto sem preço (em Portugal ou em Espanha).',
      ],
    },
    {
      id: '2026-12-14b',
      date: '14/12/2026',
      title: 'Consultas por marcar: clínica, especialidades e médico mais simples',
      items: [
        'Em «Durante o dia», o pedido de consulta fica sempre na clínica do dia. No Call Center escolhe-se qualquer clínica a que se tem acesso.',
        'Aparecem todas as especialidades, mesmo as que a clínica não tem.',
        'O médico só aparece se tiver a especialidade e trabalhar na clínica escolhida. Se não houver, fica «Sem médico» e o motivo preenche-se sozinho (pode ser mudado).',
        'A data para voltar a contactar e o n.º de utente da clínica são opcionais (o utente pode ainda não estar inscrito).',
      ],
    },
    {
      id: '2026-12-14',
      date: '14/12/2026',
      title: 'Operação: utentes que terminam o tratamento amanhã também «Durante o dia»',
      items: [
        'A tabela «Utentes que terminam o tratamento amanhã» aparece agora também em «Durante o dia». As administrativas vão classificando (Alta ou Continua) e cada utente classificado sai da lista. Também podem juntar utentes novos.',
        'O Fecho usa o mesmo nome («Utentes que terminam o tratamento amanhã») em vez de «Utentes por classificar». O botão «Classificar agora» leva à tabela.',
        'A tarefa da abertura fica feita ao guardar a abertura. O Fecho continua a avisar enquanto houver utentes por classificar.',
        'No Fecho também se pode classificar diretamente na tabela (Alta ou Continua, notas) e gravar com «Guardar». O n.º de utente continua bloqueado.',
      ],
    },
    {
      id: '2026-12-13c',
      date: '13/12/2026',
      title: 'Stock: ecrã simples para as administrativas, encomenda do mês (dia 10) e pesquisa de preços (dia 5)',
      items: [
        'As administrativas veem só três botões no Stock: «O que gastei», «Encomendar» e «O que recebi».',
        'Encomendar: durante o mês vão juntando o que faz falta à encomenda da clínica e podem mudar ou retirar até ao dia 10. No dia 10 a encomenda inteira aparece à Administração e ao CEO. O que se juntar a partir do dia 10 fica para o mês seguinte.',
        'Quando um produto chega ao stock mínimo, o programa pergunta à administrativa (no Stock e no sino) se o quer juntar à encomenda: só tem de escrever a quantidade.',
        'Produto que não está na lista: a administrativa pode pedi-lo, indicando sempre a página da internet onde o encontrou. A Administração aceita (o produto entra na lista) ou recusa com motivo, que chega a quem pediu.',
        'Novo separador «Preços (dia 5)» para a Administração e o CEO: todos os meses, a partir do dia 5, o programa procura na internet o preço de todos os produtos da lista e avisa no sino quando encontra mais barato. Nada muda sozinho.',
        'A pesquisa usa o crédito grátis do Brave Search (o programa mostra as pesquisas usadas). Fica ligada quando a chave BRAVE_SEARCH_API_KEY for posta na Vercel.',
        'O Stock das administrativas passa a ficar guardado no servidor; o servidor só as deixa mexer nos seus próprios pedidos e nunca em produtos, preços ou aprovações.',
      ],
    },
    {
      id: '2026-12-13b',
      date: '13/12/2026',
      title: 'Pedidos e aprovações: a Administração e o CEO não precisam de autorização e a resposta chega sempre',
      items: [
        'O que a Administração e o CEO fazem não precisa de autorização: as suas férias ficam logo marcadas e podem decidir os seus próprios pedidos (ponto, bolsa de horas, dados, formação, proteção de dados, documentos e escalas).',
        'Os pedidos das outras pessoas continuam a chegar ao sino do CEO e da Administração.',
        'Quem pede recebe sempre a resposta no sino: «Pedido aprovado» ou «Pedido recusado — motivo». Isto vale para férias, ponto, bolsa de horas, dados, formação, proteção de dados, material e ocupação. O aviso sai do sino quando o abre.',
        'Os pedidos da bolsa de horas, de alteração de dados, de formação e de proteção de dados passam a aparecer no sino do CEO e da Administração.',
        'Na Ocupação da clínica, recusar um pedido passa a exigir um motivo, que chega a quem pediu.',
        'O servidor também verifica estas regras, mesmo que alguém tente contornar o ecrã.',
        'Mais segurança ao abrir: um registo antigo com dados incompletos (pedidos, material) já não faz falhar o sino nem a página «Os meus dados».',
      ],
    },
    {
      id: '2026-12-13a',
      date: '13/12/2026',
      title: 'Operação: mudar a equipa durante o dia e vagas no fecho',
      items: [
        'Durante o dia há um botão «Mudar equipa»: juntar quem chegou mais tarde (com os mesmos números da abertura) ou retirar quem saiu, com motivo (Doença, Urgência ou Outro) e hora.',
        'Quem sai fica registado no histórico do dia; os números que já tinha registado aparecem no Fecho com a indicação «Saiu às…».',
        'As vagas dos técnicos ficam só na Abertura e no Fecho. No Fecho há um quadro «Vagas dos técnicos» para confirmar as vagas de hoje e de amanhã.',
        'Na folha em papel do dia e fecho, as vagas dos técnicos deixam de ser por hora: há só um quadro para preencher no fecho.',
      ],
    },
    {
      id: '2026-12-12d',
      date: '12/12/2026',
      title: 'Chat: grupos para todos e contactos como no telemóvel',
      items: [
        'Qualquer pessoa pode criar grupos no Chat, com os colegas com quem já pode falar: «＋» → «Novo grupo», escolher os contactos e dar um nome.',
        'Os contactos aparecem como numa lista telefónica: pesquisa no topo, «Direção» primeiro e depois as suas clínicas, cada pessoa com fotografia (ou iniciais) e o nome.',
        'Tocar num contacto abre logo a conversa (ou a que já existe).',
        'Quem criou o grupo pode juntar ou retirar pessoas e mudar o nome; o CEO e a Administração podem sempre.',
      ],
    },
    {
      id: '2026-12-12c',
      date: '12/12/2026',
      title: 'Administrativas preenchem, a gestão vê as taxas',
      items: [
        'Operação diária: as administrativas preenchem os números (realizados, faltas, desmarcações…) mas já não veem as percentagens de ocupação e comparência no Fecho.',
        'O separador «Estatísticas» e a ocupação em % do painel da Operação ficam só para o CEO e a Administração.',
      ],
    },
    {
      id: '2026-12-12b',
      date: '12/12/2026',
      title: 'Clínicas das administrativas e «Ver como» só para consultar',
      items: [
        'Administrativas: em todo o programa só veem e marcam nas clínicas a que estão associadas.',
        'Exceção: na área Call Center (Tarefas, Pedidos de consulta, Tabela de acordos e Indicadores) veem e marcam em todas as clínicas. Esta área só aparece a quem tem a permissão do Call Center (Administração do sistema › Segurança).',
        'Ocupação da clínica: os pedidos por aprovar aparecem sempre, mesmo quando o dia escolhido está encerrado.',
        '«Ver como outra pessoa» é só para consultar: os botões que gravam ficam desligados e aparece um aviso. Para fazer pedidos ou aprovações, entre com a conta da própria pessoa.',
      ],
    },
    {
      id: '2026-12-12',
      date: '12/12/2026',
      title: 'Operação com o mesmo formato em todos os ecrãs',
      items: [
        'Credenciais, Ocupação da clínica e Tabela de acordos: cada registo numa linha curta; ao carregar, a ficha completa abre num painel à direita (no telemóvel, em ecrã inteiro).',
        'Barra de pesquisa igual em todos: «Procurar» sempre à vista e o botão «Filtros» com os restantes. Os filtros ficam lembrados para cada pessoa, neste aparelho.',
        'Operação diária: quando há muitas consultas por marcar ou por confirmar, aparece a barra para procurar pelo n.º de utente ou filtrar pelo estado.',
        'Tabela de acordos: a vista «Cartões» passou a chamar-se «Lista».',
      ],
    },
    {
      id: '2026-12-11b',
      date: '11/12/2026',
      title: 'Estabilidade e erros do programa',
      items: [
        'Administração do sistema → Auditoria: novo quadro «Erros do programa», com os erros do servidor e dos ecrãs dos colaboradores agrupados por semana (só CEO e Administração).',
        'O CEO recebe um email quando surgem erros novos — agora também os que acontecem nos ecrãs.',
        'Esta janela «Novidades», com o que mudou em cada versão.',
        'Painel do CEO: «À sua espera» em botões lado a lado.',
      ],
    },
    {
      id: '2026-12-11',
      date: '11/12/2026',
      title: 'Navegação nova e dashboards',
      items: [
        'À esquerda ficam só as áreas; as subpastas da área escolhida aparecem na barra de cima.',
        'Barra de baixo com as últimas 10 opções abertas nesta sessão (✕ para fechar).',
        'Pesquisa igual em todas as listas: Procurar + Filtros + Pesquisar + Limpar.',
        'Painel do CEO com «À sua espera» no topo (credenciais, prospeções, marketing, pedidos, candidaturas, reclamações, faturas).',
        'Dashboards: credenciais na Operação; candidaturas e pedidos de dados nos RH; prospeções comerciais e histórias na Gestão.',
        'Listas compactas com cor por estado e ficha completa numa janela.',
      ],
    },
    {
      id: '2026-12-10',
      date: '10/12/2026',
      title: 'Credenciais e cliques seguros',
      items: [
        'Operação → Credenciais: pedido, aprovação e folha A4 numerada.',
        'Os botões já não gravam a dobrar nem perdem alterações com cliques rápidos.',
        'Verificação diária automática do programa e security.txt.',
      ],
    },
    {
      id: '2026-12-08',
      date: '08/12/2026',
      title: 'Avisos e consultas externas',
      items: [
        'Avisos de prazos da Operação no sino e no telemóvel.',
        'NIF do fornecedor confirmado no registo europeu e coordenadas da clínica pela morada.',
        'Melhorias de acessibilidade (contraste, tabelas navegáveis por teclado).',
      ],
    },
    {
      id: '2026-12-05',
      date: '05/12/2026',
      title: 'Site, WhatsApp e publicidade',
      items: [
        'Backoffice do site público dentro do programa (CEO/Administração).',
        'WhatsApp Business com respostas sugeridas pela IA e aprovação humana.',
        'Documentos e comunicados numa zona única, com visto obrigatório.',
      ],
    },
  ];

  const user = () => {
    try { return String(JSON.parse(localStorage.getItem('grupo_saude_v4_demo_2') || '{}').currentUser || 'anon'); } catch { return 'anon'; }
  };
  const seenKey = () => 'gs-news-seen:' + user();
  const E = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function seen() {
    try { return localStorage.getItem(seenKey()) || ''; } catch { return ''; }
  }
  // Por ver: as versões mais recentes do que a última vista. Quem nunca abriu vê só a mais recente como nova.
  function unseen() {
    const last = seen();
    if (!last) return 1;
    const i = NOTES.findIndex((n) => n.id === last);
    return i < 0 ? NOTES.length : i;
  }

  function button() {
    const bar = document.querySelector('.topbar .top-actions');
    if (!bar) return null;
    let b = document.getElementById('gsNewsBtn');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'gsNewsBtn';
      b.className = 'icon-btn';
      b.title = 'Novidades';
      b.addEventListener('click', open);
      bar.prepend(b);
    }
    const n = unseen();
    const label = n ? `Novidades (${n} por ver)` : 'Novidades';
    const html = '✨' + (n ? ` <span class="counter">${n}</span>` : '');
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
    if (b.innerHTML !== html) b.innerHTML = html;
    // No telemóvel a barra de cima não tem espaço: o mesmo acesso fica no topo do menu lateral.
    const nav = document.getElementById('nav');
    if (nav) {
      let m = document.getElementById('gsNewsNavBtn');
      if (!m) {
        m = document.createElement('button');
        m.type = 'button';
        m.id = 'gsNewsNavBtn';
        m.addEventListener('click', open);
        nav.prepend(m);
      }
      const text = '✨ <span>Novidades</span>' + (n ? ` <span class="counter">${n}</span>` : '');
      if (m.innerHTML !== text) m.innerHTML = text;
      if (m.getAttribute('aria-label') !== label) m.setAttribute('aria-label', label);
    }
    return b;
  }

  function open() {
    let d = document.getElementById('gsNewsDialog');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'gsNewsDialog';
      d.setAttribute('aria-labelledby', 'gsNewsTitle');
      document.body.appendChild(d);
      d.addEventListener('click', (e) => {
        if (e.target === d || e.target.closest('[data-news-close]')) d.close();
      });
    }
    const fresh = unseen();
    d.innerHTML =
      '<div class="gs-news-box"><div class="gs-news-head"><h2 id="gsNewsTitle">Novidades</h2><button type="button" class="secondary" data-news-close>Fechar</button></div>' +
      NOTES.map(
        (n, i) => `<section class="gs-news-item${i < fresh ? ' is-new' : ''}"><h3>${E(n.title)} <small>${E(n.date)}${i < fresh ? ' · <b>novo</b>' : ''}</small></h3><ul>${n.items.map((x) => `<li>${E(x)}</li>`).join('')}</ul></section>`
      ).join('') +
      '</div>';
    if (!d.open) d.showModal();
    try { localStorage.setItem(seenKey(), NOTES[0].id); } catch {}
    button();
  }

  const style = document.createElement('style');
  style.textContent =
    '#gsNewsDialog{max-width:min(720px,94vw);width:100%;border:none;border-radius:14px;padding:0;background:var(--surface,#fff);color:var(--text,#1a2b3c)}' +
    '#gsNewsDialog::backdrop{background:rgba(10,20,35,.45)}.gs-news-box{padding:18px 22px;max-height:80vh;overflow:auto}' +
    '.gs-news-head{display:flex;justify-content:space-between;align-items:center;gap:12px;position:sticky;top:-18px;background:inherit;padding:4px 0}' +
    '.gs-news-head h2{margin:0}.gs-news-item{border-top:1px solid var(--line,#e3e8ef);padding:10px 0}.gs-news-item h3{margin:4px 0;font-size:16px}' +
    '#nav #gsNewsNavBtn{display:none}@media(max-width:799px){.topbar #gsNewsBtn{display:none}#nav #gsNewsNavBtn{display:flex}}' +
    '.gs-news-item h3 small{font-weight:500;color:var(--muted,#5a6b7c)}.gs-news-item.is-new h3 b{color:#1b7f3b}.gs-news-item ul{margin:6px 0 0;padding-left:20px}.gs-news-item li{margin:3px 0}';
  document.head.appendChild(style);

  const refresh = () => button();
  document.addEventListener('DOMContentLoaded', refresh);
  document.addEventListener('gs:user-changed', refresh);
  if (document.readyState !== 'loading') refresh();

  window.GSReleaseNotesV4 = { NOTES, open, unseen, refresh };
})();
