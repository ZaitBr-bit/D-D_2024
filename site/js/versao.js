// ============================================================
// Versão do app e notas de versão.
//
// A versão exibida no header é CONTROLADA À MÃO aqui -- não vem
// mais do número de build do GitHub Actions. O build continua
// existindo e continua governando a atualização automática
// (CACHE_VERSION em sw.js, substituído no deploy); ele só não é
// mais o que o usuário vê.
//
// Para lançar uma versão nova: acrescente a entrada NO TOPO de
// NOTAS_VERSAO e atualize VERSAO_ATUAL para a mesma string. As duas
// precisam bater -- há teste que cobra isso.
// ============================================================

/** Versão exibida no header e marcada como atual na lista de notas. */
export const VERSAO_ATUAL = '3.8.0';

// Cada entrada é uma versão. `melhorias` e `correcoes` são listas de
// grupos, e cada grupo tem um título curto e seus itens. O emoji do
// grupo entra no próprio título -- é o que separa visualmente melhoria
// de correção sem depender de cor.
export const NOTAS_VERSAO = [
  {
    versao: '3.8.0',
    data: '2027-01-02',
    rotulo: 'Criação e lista',
    resumo: 'A criação de personagem foi refeita para o celular e para o computador, e a lista de personagens ficou mais limpa.',
    melhorias: [
      {
        grupo: '🧭 Criação sem perder escolhas',
        itens: [
          'Voltar a um passo não apaga mais nada. Ao trocar de classe, espécie ou antecedente, um aviso mostra '
            + 'o que continua, o que você escolhe de novo e o que sai.',
          'Uma linha acima dos botões diz o que falta no passo. Tocar nela leva ao ponto.',
          'A criação fica salva no aparelho: ao voltar, dá para continuar de onde parou. Sair da conta apaga '
            + 'esse rascunho.',
        ],
      },
      {
        grupo: '📱 Telas novas da criação',
        itens: [
          'Classe, espécie e antecedente escolhidos ficam no topo, com os detalhes e o botão de trocar.',
          'Perícias, ferramentas e talentos são escolhidos em cards, com a explicação do livro ao tocar no nome.',
          'Os antecedentes que aumentam o atributo principal da classe aparecem com "Bom para" a classe.',
          'Atributos mostram a conta inteira: o valor com o bônus do antecedente e, embaixo, o Modificador.',
          'Equipamento mostra "O que você leva", com o botão Equipar e um aviso se a armadura ficou na mochila.',
          'Magias tem uma aba para cada escolha, com contador.',
          'Detalhes mostra primeiro o obrigatório e tem "Confira seu personagem", com um resumo de cada passo.',
          'No computador, a criação usa a largura da tela, em duas colunas.',
        ],
      },
      {
        grupo: '👥 Lista de personagens',
        itens: [
          'As ações de cada ficha, de cada pasta e da lista ficam no botão ⋯, com o nome de cada uma. '
            + 'Sair da conta também está lá.',
          'Fichas mais compactas, em duas colunas no computador.',
          'Ordem nova: "Alterados por último".',
          'Com 8 fichas ou mais aparece a busca por nome, espécie, classe ou mesa.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Criação',
        itens: [
          'Trocar de classe não descarta mais a escolha feita na classe nova, como a Ordem Divina do Clérigo.',
          'A mesma perícia não pode mais ser escolhida duas vezes, nem repetir uma que o antecedente já dá.',
          'Trocar o pacote de equipamento retira o dinheiro do pacote antigo, mesmo que parte já tenha sido gasta.',
        ],
      },
    ],
  },
  {
    versao: '3.7.0',
    data: '2026-12-31',
    rotulo: 'Regras da casa',
    resumo: 'Atributos podem passar de 30, e as regras opcionais da mesa ganharam um lugar próprio em Editar ficha.',
    melhorias: [
      {
        grupo: '🏠 Regras da casa',
        itens: [
          'Aba nova em Editar ficha. "Ignorar limite padrão dos atributos (30)" libera atributos até 999. '
            + 'Ela vem desmarcada.',
          'Com a opção desmarcada, a ficha calcula com 30, avisa no atributo e guarda o valor real. '
            + 'Marcar ou desmarcar recalcula os Pontos de Vida.',
          'A opção de sobrecarga saiu do Inventário e foi para esta aba. No Inventário ficou um atalho '
            + 'que mostra se ela está ligada.',
          'O histórico da mesa registra quando um jogador muda uma dessas opções.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Ficha',
        itens: [
          'Mudanças de atributos feitas em Editar ficha não se perdem mais ao trocar de aba antes de salvar.',
          'PV máximo temporário menor que o normal aparece como "Ajuste: -46", e não mais "Bônus: +-46".',
        ],
      },
    ],
  },
  {
    versao: '3.6.9',
    data: '2026-12-31',
    rotulo: 'Arma Arcana',
    resumo: 'O Artilheiro agora escolhe o objeto que vira Arma de Fogo Arcana, e a ficha marca as magias que ganham +1d8.',
    melhorias: [
      {
        grupo: '✨ Artífice Artilheiro',
        itens: [
          'Botão "Arma de fogo" na característica Arma de Fogo Arcana: escolha um Bastão, Cajado, '
            + 'Varinha, Cetro ou arma Marcial à Distância.',
          'Com o objeto equipado, as magias de Artífice com dano mostram "+1d8 arma arcana". O dado '
            + 'vale para uma rolagem de dano por conjuração e é rolado na mesa.',
        ],
      },
    ],
    correcoes: [],
  },
  {
    versao: '3.6.8',
    data: '2026-12-30',
    rotulo: 'Voltar de nível',
    resumo: 'Subiu sem querer ou escolheu errado? Agora dá para voltar a um nível anterior e subir de novo.',
    melhorias: [
      {
        grupo: '✨ Histórico de níveis',
        itens: [
          'Botão "↩ Níveis" ao lado de "Subir nível": volta a qualquer nível guardado. Itens, '
            + 'dinheiro, XP, anotações e condições ficam como estão.',
          'Antes de confirmar, a tela mostra o que muda, o que sai e os itens que dependem do '
            + 'nível. Até a próxima subida, dá para retornar ao nível de onde você saiu.',
          'O histórico começa na próxima subida de nível: níveis ganhos antes desta versão não '
            + 'têm como ser recuperados.',
        ],
      },
    ],
  },
  {
    versao: '3.6.7',
    data: '2026-12-30',
    rotulo: 'Visão do mestre',
    resumo: 'A ficha vista pelo mestre ou pelo link abre com um resumo do momento do personagem.',
    melhorias: [
      {
        grupo: '✨ Ficha do mestre e do link',
        itens: [
          'Quadro "Agora" no topo, com PV, CA, ataques, defesas, condições, concentração, '
            + 'usos de classe e espaços de magia. A ficha completa continua logo abaixo.',
          'Em Forma Selvagem, o quadro, a ficha lida e o cartão da mesa mostram os números '
            + 'da Fera. A impressão e o PDF continuam com os do druida.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Correções',
        itens: [
          'Impressão, PDF e ficha lida consideram o aumento temporário do PV máximo e não '
            + 'mostram mais a linha errada de Espaços de Pacto.',
          'Metabolismo Incomum: o botão da característica recupera os Pontos de Foco e '
            + 'marca o mesmo uso do quadro de recursos.',
          'Fonte de Inspiração não mostra mais um limite de uso que o livro não dá, e o uso '
            + 'de Arquidruida aparece como Natureza Xamânica.',
          'O cartão da mesa não repete mais a Exaustão.',
          'Ficha com efeito ativo sem nome volta a abrir, e o efeito pode ser removido.',
        ],
      },
    ],
  },
  {
    versao: '3.6.6',
    data: '2026-12-30',
    rotulo: 'Forma Selvagem',
    resumo: 'Em Forma Selvagem, a ficha inteira passa a mostrar os números da Fera.',
    melhorias: [
      {
        grupo: '✨ Forma Selvagem',
        itens: [
          'Combate, atributos, salvaguardas, perícias, sentidos e defesas mostram os '
            + 'valores da Fera, com o selo "Fera". PV e Dados de Vida continuam os seus.',
          'Ataques da Fera no lugar das armas, com bônus e dano. Toque na linha para ler '
            + 'a descrição.',
          'Ao transformar, escolha entre fundir o equipamento ou continuar usando.',
          'A forma termina sozinha com 0 PV ou ao ficar incapacitado. O aviso permite '
            + 'cancelar e continuar em forma, sem gastar outro uso.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Correções',
        itens: [
          'Magias em forma seguem o livro: o Círculo da Lua conjura as magias do círculo, '
            + 'e o Druida 18 conjura todas, exceto as com material caro ou consumido.',
          'Itens fundidos à forma não conjuram nem gastam cargas ou usos.',
          'Bardo, Taumaturgo e Xamã recebem o bônus de perícia também como segunda classe.',
          'A CA mínima da Pele-Casca não varia mais com a ordem dos efeitos.',
          'Equipar armadura pesada encerra a Fúria também quando Bárbaro não é a primeira '
            + 'classe.',
          'Dados das Feras corrigidos: Gavião, Morcego, Cavalo Marinho Gigante, Elefante '
            + 'e Polvo.',
        ],
      },
    ],
  },
  {
    versao: '3.6.5',
    data: '2026-12-29',
    rotulo: 'Layout da ficha',
    resumo: 'A ficha ficou mais compacta, com o que se usa no turno logo no começo e '
      + 'atalhos sempre à vista.',
    melhorias: [
      {
        grupo: '✨ Layout da ficha',
        itens: [
          'Barra fixa no topo com nome, PV e CA, e atalhos para Combate, Magias, '
            + 'Perícias, Traços e Itens.',
          'Card de combate compacto: PV, CA, Iniciativa, Deslocamento, Ataques e '
            + 'descansos juntos. Editar ficha e Gerar PDF ficam em Detalhes.',
          'Ataques ou Magias aparecem logo depois do combate, conforme a classe.',
          'Familiar, companheiros e mortos-vivos ficam reunidos no card Em campo.',
          'Condições e Defesas só ocupam um card quando têm conteúdo; vazias, viram '
            + 'botões no card de combate.',
          'CD e ataque mágico de cada classe ficam no topo do card Magias.',
          'Espaços de magia em duas colunas, do menor círculo para o maior, com o '
            + 'Pacto logo abaixo do seu círculo.',
          'No computador, a ficha usa duas colunas, com atributos e perícias sempre à '
            + 'direita.',
          'Salvaguardas dentro da caixa de cada atributo, e sentidos passivos no título '
            + 'de Perícias.',
          'Traços e talentos em um card só: o que tem uso para gastar fica à vista, e o '
            + 'resto em grupos por origem.',
          'Inventário em linhas compactas. Toque no item para remover ou mover para '
            + 'outro espaço.',
          'Em multiclasse, o atributo primário de todas as classes fica destacado.',
          'O seletor de dano, cura, PV Temporário e PV Máximo rola até 1000.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Correções',
        itens: [
          'Seletor de rolagem: o valor acompanha a roda do mouse e o teclado desde a '
            + 'primeira rolagem.',
          'Usos de itens mágicos têm um botão Usar próprio: tocar na linha só abre os '
            + 'detalhes, sem gastar o uso.',
          'Selos e botões pequenos da ficha ficaram mais fáceis de acertar com o dedo.',
        ],
      },
    ],
  },
  {
    versao: '3.6.1',
    data: '2026-12-29',
    rotulo: 'Compartilhar ficha',
    resumo: 'Compartilhe uma ficha por link ou código. Quem recebe abre sem precisar '
      + 'de conta.',
    melhorias: [
      {
        grupo: '✨ Compartilhar ficha',
        itens: [
          'Na lista de personagens, crie um link ou código para a ficha. É preciso '
            + 'entrar com a conta Google.',
          'Quem tem o link vê a ficha só para leitura, sempre na versão atual, e pode '
            + 'salvar uma cópia nas próprias fichas.',
          'Suas anotações e a mesa da ficha não vão junto.',
          'Encerre o compartilhamento quando quiser: o link para de funcionar, e as '
            + 'cópias já salvas continuam com quem salvou.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Correções',
        itens: [
          'Importar uma ficha com textos em formato inesperado é recusado, em vez de '
            + 'travar a lista de personagens.',
        ],
      },
    ],
  },
  {
    versao: '3.6.0',
    data: '2026-12-29',
    rotulo: 'Mesas',
    resumo: 'O mestre acompanha as fichas dos jogadores ao vivo. Em coautoria '
      + 'com Larissa Carvalho (@laricfc), que criou a primeira versão das mesas.',
    melhorias: [
      {
        grupo: '✨ Mesas',
        itens: [
          'Crie uma mesa no cartão Mesas da tela inicial e convide os jogadores '
            + 'por código ou link. É preciso entrar com a conta Google.',
          'O mestre vê PV, CA, espaços de magia, concentração e condições de cada '
            + 'ficha, atualizados enquanto o jogador joga.',
          'O mestre abre a ficha inteira, inclusive as anotações, só para leitura. '
            + 'Os outros jogadores veem apenas nome, classe e imagem.',
          'Histórico da mesa: o jogador e o mestre veem o que mudou na ficha e '
            + 'quando. Textos livres aparecem só como alterados.',
          'O jogador retira a ficha quando quiser, e o mestre deixa de vê-la.',
          'A lista de personagens mostra em qual mesa cada ficha está.',
          'O mestre troca o código de convite quando quiser; os convites já enviados '
            + 'param de valer.',
          'O mestre retira um jogador da mesa: as fichas dele saem, nada é apagado e o '
            + 'código é trocado.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔧 Correções',
        itens: [
          'Imprimir uma ficha importada de um arquivo adulterado não executa mais '
            + 'código.',
        ],
      },
    ],
  },
  {
    versao: '3.5.1',
    data: '2026-12-28',
    rotulo: 'Importação segura',
    resumo: 'Arquivos de ficha adulterados não conseguem mais '
      + 'executar código no app.',
    melhorias: [],
    correcoes: [
      {
        grupo: '🔧 Correções',
        itens: [
          'Importar um arquivo de ficha adulterado, ou abrir uma ficha assim já '
            + 'salva, não executa mais código.',
          'Campos com formato errado são corrigidos, e a importação avisa quais '
            + 'foram.',
          'Magia personalizada com aspas no nome volta a ser conjurada pelo botão.',
        ],
      },
    ],
  },
  {
    versao: '3.5.0',
    data: '2026-12-28',
    rotulo: 'Pastas de fichas',
    resumo: 'Tela inicial nova, com a lista de personagens em tela própria, '
      + 'pastas e ordenação das fichas.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'A tela inicial mostra os cartões Personagens, Mesas e HomeBrew. '
            + 'Mesas e HomeBrew chegam em breve.',
          'Personagens: crie pastas e mova as fichas pelo botão de pasta ou '
            + 'arrastando pela alça ☰. A alça também muda a ordem das pastas.',
          'Personagens: ordene por nome, data de criação, nível, classe ou '
            + 'espécie, com botão para inverter.',
          'Com a conta Google conectada, as pastas aparecem nos seus outros '
            + 'aparelhos.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'O login que terminava de carregar com uma ficha aberta não desenha '
            + 'mais a lista por cima dela.',
          'Voltar antes de a ficha terminar de abrir não traz a ficha de volta '
            + 'sobre a outra tela.',
        ],
      },
    ],
  },
  {
    versao: '3.4.4',
    data: '2026-12-28',
    rotulo: 'Ladino e Bruxo',
    resumo: 'Especialização do Ladino na multiclasse, invocações do Bruxo no '
      + 'PDF e correções do Surto de Ação e das magias acima do limite.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'PDF da ficha: o Bruxo tem a seção Invocações Místicas, com as '
            + 'invocações escolhidas, o texto de cada uma e o truque ou '
            + 'talento ligado a ela.',
          'Bruxo: a busca de invocações aceita o nome em inglês e avisa '
            + 'quando não encontra nada.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Guerreiro: o botão Usar Surto de Ação volta a descontar o uso.',
          'Ladino como segunda classe: a subida de nível pede as duas '
            + 'Especializações e o idioma da Gíria do Ladrão. Quem já subiu '
            + 'escolhe as Especializações pelo botão na característica '
            + 'Especialista; o idioma pode ser adicionado em Editar ficha.',
          'Bardo, Bruxo e Feiticeiro: em Consultar Magias, dá para remover '
            + 'magias de círculo enquanto a classe estiver acima do limite.',
        ],
      },
    ],
  },
  {
    versao: '3.4.3',
    data: '2026-12-14',
    rotulo: 'Magias na ficha',
    resumo: 'Adicionar magias à mão como sempre preparadas, magias ativas '
      + 'visíveis na ficha e Vantagem para manter a Concentração.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Magias: o botão Adicionar Magia inclui um truque ou uma magia do '
            + 'livro, até o maior círculo de espaço do personagem. Ela fica '
            + 'sempre preparada, não conta no limite e pode ser removida.',
          'A magia adicionada aceita um motivo opcional, que aparece nos '
            + 'detalhes dela.',
          'Magias com duração de 1 minuto ou mais ficam registradas como '
            + 'ativas, com o selo ATIVA no card, o botão Encerrar e a faixa '
            + 'Magias ativas.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Conjurador Bélico e Mente Mística mostram a Vantagem para manter a '
            + 'Concentração na salvaguarda de Constituição.',
        ],
      },
    ],
  },
  {
    versao: '3.4.2',
    data: '2026-12-10',
    rotulo: 'Pacto e talentos',
    resumo: 'Arma do Pacto da Lâmina, troca de terreno do Druida da Terra, '
      + 'remoção de talentos, magias personalizadas mais compactas, '
      + 'distâncias em quadrados e correções de metamagia, multiclasse e '
      + 'preparo de magias.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Pacto da Lâmina: o card do pacto tem o botão Arma do pacto. Você '
            + 'vincula uma arma mágica do Inventário ou conjura uma arma '
            + 'corpo a corpo Simples ou Marcial. A arma do pacto tem '
            + 'proficiência, usa o Carisma no ataque e no dano quando ele é '
            + 'maior e permite trocar o tipo de dano para Necrótico, '
            + 'Psíquico ou Radiante. Vincular outra arma desfaz a conjurada.',
          'Druida do Círculo da Terra: o botão Trocar terreno troca o tipo '
            + 'de terreno pela ficha, e as magias do terreno novo entram no '
            + 'lugar das do antigo.',
          'Talentos: cada talento tem o botão Remover talento. Nos talentos '
            + 'adicionados a partir de agora, o aumento de atributo e as '
            + 'proficiências que eles deram também saem. Os talentos antigos '
            + 'saem da lista, e o aviso lembra de ajustar o resto em Editar '
            + 'ficha.',
          'Magia personalizada: novo campo Conjuração como Magia de Círculo, '
            + 'que aparece na descrição da magia, e formulário mais curto, '
            + 'com descrição, círculo superior, fonte e classes em seções '
            + 'recolhidas.',
          'Distâncias da ficha em metros e em quadrados do grid, como '
            + '9 m (6 q): deslocamento, sentidos, alcance de magias, '
            + 'invocações e selos de item, e também no texto das descrições '
            + 'de magia.',
          'Recuperação Arcana: o aviso do popup lembra que o que sobra do '
            + 'limite não fica guardado até o próximo Descanso Longo.',
          'Preparar Magias: quando sobra vaga em Bardo, Bruxo ou '
            + 'Feiticeiro, você consegue escolher o truque ou a magia que '
            + 'falta, e desfazer o que acabou de marcar.',
        ],
      },
      {
        grupo: '🐛 Correções',
        itens: [
          'Metamagia do Feiticeiro: o popup de cada opção mostra o texto do '
            + 'livro, incluindo a Magia Cautelosa (a criatura escolhida não '
            + 'sofre dano nem pela metade). A Magia Persistente deixou de '
            + 'tirar a Concentração: ela dobra a duração e dá Vantagem para '
            + 'manter a Concentração, com selo V* na salvaguarda de '
            + 'Constituição.',
          'Multiclasse: ao entrar em Guerreiro, a subida de nível passa a '
            + 'pedir o Estilo de Luta, e o estilo que o personagem já tinha '
            + 'de outra classe não some mais. O Estilo de Luta Adicional do '
            + 'Campeão ficou separado do estilo da classe.',
          'Druida do Círculo da Terra: o terreno escolhido não concedia '
            + 'nenhuma magia sempre preparada, nem na subida de nível. Agora '
            + 'concede as do terreno.',
          'Conjurar de graça uma magia de Concentração com outra '
            + 'Concentração ativa agora pergunta se você quer trocar, em vez '
            + 'de não fazer nada.',
        ],
      },
    ],
  },
  {
    versao: '3.4.1',
    data: '2026-11-08',
    rotulo: 'Lâmina Maldita',
    resumo: 'Nova subclasse de Bruxo, o Patrono Lâmina Maldita (Hexblade), do '
      + 'Guia de Xanathar, com a Maldição ativa na ficha.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Nova subclasse de Bruxo: Patrono Lâmina Maldita (Guia de Xanathar, '
            + 'Suplemento 6), nos níveis 3, 6, 10 e 14, com as magias do '
            + 'patrono sempre preparadas e as proficiências do Guerreiro '
            + 'Maldito (armadura média, escudos e armas marciais).',
          'Maldição da Lâmina Maldita: a seção do patrono tem os botões '
            + 'Amaldiçoar, O alvo morreu (curar ou passar a maldição) e '
            + 'Encerrar. Com a maldição ativa, cada ataque mostra "+N '
            + 'amaldiçoado · crítico 19–20", e ela termina ao ficar '
            + 'Incapacitado, ao cair a 0 PV e nos descansos.',
          'Espectro Amaldiçoado (nível 6) com ficha técnica, PV temporários e '
            + 'ataque com Carisma; Armadura de Maldições (nível 10) com o d6 '
            + 'da Reação; Mestre das Maldições (nível 14) para passar a '
            + 'maldição ao próximo alvo.',
          'Funciona como segunda classe: o nível de Bruxo (e não o total) '
            + 'rege a cura e o Espectro, e a subida de nível concede as '
            + 'magias e as proficiências do patrono.',
        ],
      },
    ],
  },
  {
    versao: '3.4.0',
    data: '2026-11-07',
    rotulo: 'Warforged',
    resumo: 'Nova espécie Warforged (Eberron), Magias de Itens no padrão das '
      + 'outras magias, ordem das Perícias à sua escolha e botão de novo '
      + 'personagem no topo da lista.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Nova espécie Warforged (Eberron: Forge of the Artificer, '
            + 'Suplemento 5): +1 na CA, Resistência a Venenoso, Vantagem '
            + 'contra Envenenado, tamanho Médio ou Pequeno e escolha de uma '
            + 'perícia e de uma ferramenta no criador. A ficha mostra as '
            + 'escolhas no traço Projeto Especializado.',
          'Magias de Itens: o bloco agora nasce recolhido, com a contagem no '
            + 'título, e cada magia segue o padrão das magias preparadas: '
            + 'selos de escola, tempo, duração e alcance, e o botão '
            + 'Conjurar sempre à direita.',
          'Perícias: novo seletor "Ordem" no quadro, com Padrão, Atributo, '
            + 'Maior bônus e A–Z. A escolha fica salva em cada personagem.',
          'Início: o botão "+ Novo Personagem" ficou menor e passou para o '
            + 'lado do título "Meus Personagens", em vez de ficar embaixo da '
            + 'lista.',
        ],
      },
    ],
  },
  {
    versao: '3.3.9',
    data: '2026-11-07',
    rotulo: 'Golias',
    resumo: 'A capacidade de carga do Golias passa a contar como Grande, e '
      + 'a ficha avisa da Vantagem para escapar de Imobilizado.',
    melhorias: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Golias: o traço Porte Poderoso não entrava na capacidade de '
            + 'carga, que contava como Médio (Força 17 dava 119 kg e a ficha '
            + 'acusava sobrecarga). Agora conta como Grande: Força 17 dá '
            + '229,5 kg, e o cálculo ao clicar no peso do Inventário mostra '
            + 'o traço.',
          'Golias com a condição Imobilizado: Atletismo e Acrobacia mostram o '
            + 'selo V* com a Vantagem do Porte Poderoso no teste para escapar.',
        ],
      },
    ],
  },
  {
    versao: '3.3.8',
    data: '2026-10-19',
    rotulo: 'PDF e importação',
    resumo: 'O PDF de ficha multiclasse sai com as características de cada '
      + 'classe, o botão Gerar PDF volta a responder sempre e a importação '
      + 'de fichas ficou mais confiável.',
    melhorias: [
      {
        grupo: '🐛 Correções',
        itens: [
          'PDF de ficha multiclasse: as características saíam só da '
            + 'primeira classe e pelo nível total (Guerreiro 3 / Bruxo 1 '
            + 'saía como Guerreiro 4). Agora cada classe tem a sua seção, '
            + 'pelo nível nela.',
          'O botão Gerar PDF parava de responder depois de qualquer '
            + 'alteração na ficha, e só voltava ao recarregar a página. O '
            + 'mesmo valia para o botão Escolher agora das manobras '
            + 'pendentes.',
          'Ficha importada de um arquivo que aparecia e sumia logo depois, '
            + 'ou dava "personagem não encontrado" ao abrir, quando o mesmo '
            + 'personagem tinha sido excluído antes.',
        ],
      },
      {
        grupo: '✨ Melhorias',
        itens: [
          'Se a importação de um arquivo der problema, abre um relatório '
            + 'com o motivo de cada ficha recusada, um botão para copiar e '
            + 'um link para relatar o problema (anexe o arquivo .json da '
            + 'ficha ao relato).',
          'O título do app passou a ser Ficha 5.5.',
        ],
      },
    ],
  },
  {
    versao: '3.3.7',
    data: '2026-10-16',
    rotulo: 'Lâmina Cantante',
    resumo: 'Nova subclasse de Mago do Tasha\'s e 13 magias novas na lista '
      + 'do Mago.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Subclasse Lâmina Cantante (Mago, Tasha\'s): a Canção da Lâmina '
            + 'tem botão para ativar e encerrar, com usos por descanso. '
            + 'Enquanto ativa, a ficha soma a Inteligência na CA, +3 m de '
            + 'deslocamento, Vantagem em Acrobacia e bônus na Concentração. '
            + 'Também entram o Ataque Extra, a Canção da Defesa (gasta um '
            + 'espaço de magia) e a Canção da Vitória (dano corpo a corpo).',
          'A Canção da Lâmina termina sozinha ao equipar escudo ou armadura '
            + 'Média ou Pesada, ao ficar Incapacitado e ao fazer um '
            + 'descanso.',
          '13 magias novas do Tasha\'s na lista do Mago, com o selo de '
            + 'origem: Chicote Elétrico, Farpa Mental, Lâmina da Chama '
            + 'Esverdeada, Lâmina Estrondosa, Rompante de Espadas, Beberagem '
            + 'Cáustica de Tasha, Chicote Mental de Tasha, Fortaleza '
            + 'Intelectual, Invocar Prole Sombria, Mortalha Espiritual, '
            + 'Disfarce Sobrenatural de Tasha, Sonho do Véu Azul e Lâmina do '
            + 'Desastre.',
          'Na subida de nível, a arma da Lâmina Cantante, as Descobertas '
            + 'Mágicas do Bardo, o truque do Ilusionista e o Estilo de Luta '
            + 'do Campeão são escolhidos em cards, e o toque no card abre os '
            + 'detalhes.',
          'A proficiência com a arma escolhida vale também para uma arma '
            + 'personalizada renomeada que tenha as mesmas características.',
        ],
      },
    ],
  },
  {
    versao: '3.3.6',
    data: '2026-10-16',
    rotulo: 'Sincronização',
    resumo: 'Fichas com item mágico que tem tabela voltam a sincronizar '
      + 'entre aparelhos.',
    melhorias: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Ficha com item mágico que tem tabela (Anel de Resistência, '
            + 'Baralho das Muitas Coisas, Cajado da Cura e outros) não '
            + 'salvava na nuvem e ficava diferente em outro aparelho. Ao '
            + 'abrir a ficha ela é corrigida e volta a sincronizar.',
          'Truque concedido pela subclasse (Raio de Gelo, Fagulha Estelar) '
            + 'aparece entre os truques conhecidos e mostra a descrição.',
        ],
      },
      {
        grupo: '✨ Melhorias',
        itens: [
          'Recuperação Arcana: os espaços recuperados são escolhidos com '
            + 'botões − e +, sem digitar números.',
        ],
      },
    ],
  },
  {
    versao: '3.3.5',
    data: '2026-10-07',
    rotulo: 'PV por dados',
    resumo: 'Vitalidade Vazia e Banquete de Heróis perguntam se você usa a '
      + 'média ou os dados que rolou.',
    melhorias: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Vitalidade Vazia ignorava o círculo superior: agora soma +5 PV '
            + 'temporários por círculo acima do 1º (média 9, 14, 19).',
        ],
      },
      {
        grupo: '✨ Melhorias',
        itens: [
          'Vitalidade Vazia e Banquete de Heróis perguntam ao conjurar se '
            + 'você quer a média ou informar a soma dos dados que rolou (o '
            + 'app soma a parte fixa). Antes aplicavam sempre a média.',
        ],
      },
    ],
  },
  {
    versao: '3.3.4',
    data: '2026-10-07',
    rotulo: 'Itens de mão',
    resumo: 'Varinhas, bastões, cajados e alguns itens mágicos passam a '
      + 'ocupar mão quando equipados.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Itens mágicos de mão ocupam 1 mão quando equipados: varinhas, '
            + 'bastões, cajados e 16 itens do livro que só funcionam '
            + '"enquanto o segura" (Orbe do Tempo, Chapéu de Muitas Magias, '
            + 'Livro da Escuridão Vil e outros). Entram no botão Mãos e '
            + 'aparecem na seção Ataques.',
          'Bastão e cajado são versáteis: botão "Empunhar com duas mãos" '
            + 'na seção Ataques, e o escudo devolve o cajado para uma mão.',
          'Sem mão livre, o item de mão equipa e mostra o aviso de mãos '
            + 'excedidas, em vez de ser recusado como as armas.',
        ],
      },
    ],
  },
  {
    versao: '3.3.3',
    data: '2026-10-07',
    rotulo: 'Inventário e loja',
    resumo: 'Componentes de magia na loja, espaços do inventário reordenáveis '
      + 'e escolha do espaço ao adicionar um item.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Loja: nova categoria Componentes de Magia com os materiais de custo '
            + 'em PO das magias, as magias que usam cada um e o selo '
            + '"Consumido".',
          'Inventário: arraste os espaços pela alça ☰ para mudar a ordem; '
            + 'Equipados fica sempre em primeiro.',
          'Loja, item mágico e item personalizado: campo "Guardar em" para '
            + 'escolher o espaço do item novo.',
          'Item personalizado: categoria Componente de Magia.',
          'Ficha: o quadro de Perícias pode ser recolhido pelo título (nasce aberto).',
        ],
      },
    ],
  },
  {
    versao: '3.3.2',
    data: '2026-10-07',
    rotulo: 'Sincronização',
    resumo: 'Cópia antiga não sobrescreve mais a ficha na nuvem, o erro ao '
      + 'salvar mostra o motivo e os espaços do inventário lembram se estão '
      + 'recolhidos.',
    melhorias: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Sincronização: uma cópia antiga presa na fila (de um envio que '
            + 'falhou) podia sobrescrever a ficha na nuvem e fazer outro '
            + 'aparelho voltar ao estado de criação. Agora a nuvem só aceita '
            + 'versão igual ou mais nova; se a dela for mais nova, o aparelho '
            + 'adota essa versão e a ficha aberta é recarregada com aviso.',
          'Espaços criados no inventário nascem recolhidos e lembram se '
            + 'estão recolhidos ou expandidos, como os demais.',
        ],
      },
      {
        grupo: '✨ Melhorias',
        itens: [
          '"Erro ao salvar" agora é um toque que abre o motivo do erro '
            + '(código, mensagem, tamanho da ficha e campos mais pesados), '
            + 'com botão para copiar.',
        ],
      },
    ],
  },
  {
    versao: '3.3.1',
    data: '2026-10-07',
    rotulo: 'Correções',
    resumo: 'CA com Armadura Arcana, busca de itens, Invocar Morto-Vivo '
      + 'completo e cards que abrem os detalhes fora do círculo.',
    melhorias: [
      {
        grupo: '🐛 Correções',
        itens: [
          'CA: a Armadura Arcana trocava a CA inteira e fazia sumir o bônus '
            + 'do Manto de Proteção e o +2 do escudo. Agora ela só troca a '
            + 'base e os bônus somam por cima.',
          'Invocar Morto-Vivo agora cria o Espírito Morto-Vivo de verdade: '
            + 'escolha da forma (Esquelético, Fantasmagórico ou Pútrido), PV '
            + 'e CA pelo círculo usado, ataques e ficha em popup.',
        ],
      },
      {
        grupo: '✨ Melhorias',
        itens: [
          'Busca de itens: aceita palavras em qualquer ordem, ignora '
            + '"de/da/do" e acha também pelo nome em inglês, em um bloco '
            + 'separado depois dos resultados em português. Item achado por '
            + 'variante mostra a variante e só a raridade dela.',
          'Vitalidade Morta-Viva: lista os Mortos-Vivos feridos (e o '
            + 'familiar Morto-Vivo) com botão para curar, em vez de só avisar.',
          'Cards de escolha: o círculo seleciona e tocar no resto do card '
            + 'abre os detalhes; o link "ver detalhes" saiu.',
        ],
      },
    ],
  },
  {
    versao: '3.3.0',
    data: '2026-10-07',
    rotulo: 'Necromante',
    resumo: 'Subclasse Necromante (Arcana Unleashed), selo de origem nas telas '
      + 'de seleção e cabeçalho da ficha retrátil no celular.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Nova subclasse Necromante do Mago (Arcana Unleashed), nível 3 ao '
            + '14, com 8 magias de Necromancia novas: card Mortos-Vivos '
            + '(registro, PV, ficha da criatura, Colher, Fortalecer, Extinguir), '
            + 'Vitalidade Morta-Viva, Resiliência Sepulcral e familiar '
            + 'Esqueleto, Zumbi ou Morto-Vivo.',
          'Livro de magias do Necromante: linha em Ataques que ocupa 1 mão, '
            + 'com popup do que ele ativa; sem ele aparece só um aviso.',
          'Selo de origem do livro em magias e itens de expansão, nas telas '
            + 'de seleção (não na ficha).',
          'Cabeçalho da ficha no celular: nome e Subir de Nível sempre à '
            + 'vista; Editar ficha, Gerar PDF e as informações do personagem '
            + 'ficam num bloco que nasce fechado, sem quebrar o texto.',
        ],
      },
      {
        grupo: '🐛 Correções',
        itens: [
          'Lista de magias do Artífice inclui a Lanterna Espiritual, que o '
            + 'livro dá à classe.',
        ],
      },
    ],
  },
  {
    versao: '3.2.2',
    data: '2026-10-07',
    rotulo: 'Familiar e criaturas',
    resumo: 'Familiar e Forma Selvagem funcionais, Invocações do Bruxo, espécie '
      + 'Renascido e recursos de classe em chips.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Convocar Familiar: forma escolhida por cards com ficha técnica e '
            + 'card Familiar na ficha. Vale para o Pacto da Corrente e para o '
            + 'Companheiro Selvagem do Druida.',
          'Forma Selvagem funcional: formas conhecidas por ND, ativar e '
            + 'desativar com PV temporários, e 23 Feras do Manual dos Monstros.',
          'Invocações Místicas do Bruxo: popup com a descrição, usos '
            + 'limitados por Descanso Longo, Punição Mística, Sorvedouro de '
            + 'Vida, Presente dos Protetores e as que valem sem Pacto.',
          'Nova espécie Renascido (Ravenloft), com Conhecimento de uma Vida '
            + 'Passada (1d6 no d20) e a perícia escolhida no criador.',
          'Recursos de classe em chips no card Magias; dano e cura de '
            + 'criaturas (familiar, Mortos-Vivos, companheiros do Artífice) '
            + 'por modal.',
          'Botão Grátis mostra os usos restantes (x/y) e o card de '
            + 'Características usa o mesmo contador.',
          'Efeitos mágicos ativos: toque para ver o efeito, a condição e o '
            + 'texto da magia. O aviso de truques do personagem inteiro pode '
            + 'ser fechado.',
        ],
      },
      {
        grupo: '🐛 Correções',
        itens: [
          'Legado Ínfero e outras magias concedidas com uso grátis agora '
            + 'mostram o botão Grátis, inclusive em fichas antigas.',
          'Companheiro Selvagem do Druida passa a invocar o familiar de '
            + 'verdade, e dispensá-lo pelo card Familiar o desliga.',
          'Sintonização restrita por espécie reconhece o Renascido.',
        ],
      },
    ],
  },
  {
    versao: '3.2.1',
    data: '2026-10-06',
    rotulo: 'Ataques e mãos',
    resumo: 'Nova seção Ataques, limite de mãos ao equipar, atributo do '
      + 'modificador escolhido por arma e armadura, e a loja com o mesmo '
      + 'detalhe do inventário.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Nova seção Ataques entre Magias e Inventário: lista as armas '
            + 'equipadas com bônus de ataque, dano, mãos ocupadas, selos de '
            + 'proficiência e do atributo usado. Toque no nome para ver o '
            + 'detalhe do item.',
          'Mãos: o personagem tem 2 mãos (você pode cadastrar mais). Equipar '
            + 'uma arma ou escudo além do limite é recusado com aviso. Ao '
            + 'equipar um escudo com uma arma versátil empunhada com duas '
            + 'mãos, a arma passa sozinha para uma mão e o dano volta ao dado '
            + 'base. Fichas antigas com mais itens equipados não perdem nada: '
            + 'aparece o aviso "Mãos excedidas".',
          'Armas versáteis: o botão "Empunhar com duas mãos" troca o dano '
            + '(por exemplo, 1d8 para 1d10) e passa a ocupar duas mãos.',
          'Atributo do modificador: no detalhe de armas e de armaduras '
            + 'leves e médias, escolha qual atributo entra no ataque, no dano '
            + 'ou na CA. O texto da CA acompanha a escolha.',
          'Armadura personalizada: o formulário ganhou "Soma de atributo na '
            + 'CA" e "Limite do modificador" (opcionais) na seção Atributos. '
            + 'Sem escolha, a CA dos itens já salvos não muda.',
          'Item personalizado: Propriedade e Maestria agora são escolhidas '
            + 'por cards em uma janela, com a descrição de cada opção, e o '
            + 'detalhe de uma arma personalizada mostra categoria, dano, '
            + 'maestria e propriedades como as armas do catálogo.',
          'Loja: o detalhe do item tem as propriedades expansíveis e a '
            + 'maestria, igual ao do inventário.',
          'Itens novos e itens recém-equipados vão para o início da lista.',
        ],
      },
    ],
  },
  {
    versao: '3.2.0',
    data: '2026-10-06',
    rotulo: 'Artífice',
    resumo: 'Nova classe Artífice (Tasha\'s Cauldron of Everything, versão 2024) '
      + 'com as cinco subclasses, Replicar Item Mágico e o selo de origem do livro.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Nova classe Artífice, do nível 1 ao 20, na criação, na subida de '
            + 'nível e na multiclasse: conjuração de meio-conjurador, Magia de '
            + 'Funileiro, Lampejo de Genialidade, Armazenar Magia e o limite '
            + 'de itens sintonizados que cresce com o nível. (#95)',
          'Replicar Item Mágico: escolha os planos na subida de nível e crie '
            + 'os itens de verdade no inventário (selos "Replicado" e '
            + '"Temporário"), com Carregar, Drenar, Transmutar e Trapacear a '
            + 'Morte.',
          'Subclasses: Alquimista (Elixir Experimental, resistências do nível '
            + '15), Armeiro (Armadura Arcana, modelos Couraçado, Guardião e '
            + 'Infiltrador, arma especial e contadores), Artilheiro (Canhão '
            + 'Místico), Ferreiro de Batalha (Defensor de Aço, Inteligência em '
            + 'arma mágica) e Cartógrafo (Atlas do Aventureiro, com o +1d4 de '
            + 'Iniciativa também no PDF e na impressão).',
          'Novo selo de origem em classes e subclasses de livros de expansão: '
            + 'toque em "Tasha\'s" para ver o nome do livro. Classes do Livro '
            + 'do Jogador não mostram o selo.',
          'Escolhas de magia e item do Artífice (Magia de Funileiro, efeito do '
            + 'elixir, planos) usam cards com as informações de cada opção.',
        ],
      },
    ],
  },
  {
    versao: '3.1.3',
    data: '2026-10-05',
    rotulo: 'Compra e moedas',
    resumo: 'Item personalizado pode ser pago ao adicionar, a Poção de Cura '
      + 'fica só em Itens Mágicos e as moedas ganharam cores.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Item personalizado: o campo "Pagar" (valor e moeda) no rodapé do '
            + 'modal desconta o dinheiro ao adicionar; o campo de preço em '
            + 'texto livre saiu do formulário (itens antigos continuam '
            + 'mostrando o preço que já tinham). (#125)',
          'A Poção de Cura comum não aparece mais em Equipamento na ficha; '
            + 'use Itens Mágicos (as poções que você já tinha continuam '
            + 'iguais e somam na mesma linha).',
          'O saldo de moedas no inventário e na Carteira mostra cada moeda '
            + 'com a sua cor (platina, ouro, electrum, prata e cobre).',
        ],
      },
    ],
  },
  {
    versao: '3.1.2',
    data: '2026-10-05',
    rotulo: 'Loja no celular',
    resumo: 'O modal de adicionar item ficou utilizável no celular, com busca '
      + 'em todas as categorias e ajuste ao teclado.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Adicionar item: o modal tem altura fixa e só a lista rola; a '
            + 'categoria virou um menu e o teclado do celular não cobre mais '
            + 'os resultados.',
          'Nova categoria "Todos": digite para buscar em armas, armaduras, '
            + 'equipamento, ferramentas e itens mágicos de uma vez.',
          'Os botões "+ Item" e "+ Local" agora se chamam "Loja" e '
            + '"Novo Espaço".',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'A raridade de item mágico escolhida no filtro agora aparece '
            + 'destacada.',
        ],
      },
    ],
  },
  {
    versao: '3.1.1',
    data: '2026-10-05',
    rotulo: 'Pergaminho e carteira',
    resumo: 'Pergaminho Mágico com a magia escolhida, preço informado ao '
      + 'adicionar item mágico, conversão de moedas para baixo e armadura '
      + 'personalizada completa.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Pergaminho Mágico agora só existe em Itens Mágicos: escolha o '
            + 'círculo e a magia (ou deixe "Em branco") numa grade de cards. '
            + 'Tocar no card mostra os detalhes da magia e o círculo '
            + 'seleciona. A magia pode ser trocada depois, no detalhe do '
            + 'item; o pergaminho conjura sem equipar e some depois de usado. (#103)',
          'Itens mágicos: campo "Preço" no modal de adicionar. Com valor '
            + 'informado, o dinheiro é descontado sempre, com ou sem "Comprar" '
            + 'marcado; o valor não fica guardado.',
          'Carteira: novo botão ↓ para converter moedas para a denominação '
            + 'abaixo (platina em ouro, por exemplo), com o layout refeito '
            + 'para caber no celular. (#133)',
          'Item personalizado: armadura com tipo (leve, média, pesada ou '
            + 'escudo), requisito de Força e desvantagem em Furtividade; o '
            + 'detalhe mostra CA, requisito, custo e peso e a ficha mostra a '
            + 'proficiência. (#134)',
          'Troca de truque no Descanso Longo: o texto avisa que, pelo livro, '
            + 'só o Mago troca truque nessa hora. (#128)',
        ],
      },
    ],
  },
  {
    versao: '3.1.0',
    data: '2026-10-05',
    rotulo: 'Itens mágicos',
    resumo: 'Os itens mágicos do Livro do Mestre chegaram à ficha: 350 itens '
      + 'com bônus, cargas, magias, defesas e atributos aplicados '
      + 'automaticamente.',
    melhorias: [
      {
        grupo: '🔮 Itens mágicos no inventário',
        itens: [
          'Nova categoria Itens Mágicos no Adicionar Item: os 350 itens do '
            + 'Livro do Mestre, com busca e filtros por raridade e tipo. Itens '
            + 'com variantes pedem a variante; armas e armaduras mágicas pedem '
            + 'a arma ou armadura de base.',
          'Tocar no item abre a descrição completa do livro, com as tabelas. '
            + 'A linha mostra raridade, sintonização e os bônus que o item dá, '
            + 'apagados enquanto ainda não valem (sem equipar ou sintonizar).',
          'Bônus de CA, salvaguardas, ataque e CD de magia e ataque e dano da '
            + 'arma entram sozinhos na ficha, na impressão e no PDF. Item '
            + 'destruído e item sem sintonização exigida não contam.',
          'Sintonização de item restrito (por exemplo, "por um Mago" ou '
            + '"por um Conjurador"): a ficha avisa quando o personagem não '
            + 'atende e pede confirmação antes de sintonizar.',
        ],
      },
      {
        grupo: '⚡ Cargas e usos',
        itens: [
          'Varinhas, cajados, anéis e outros itens com cargas mostram o '
            + 'contador na mochila: toque em − para gastar e em + para '
            + 'devolver. Usos diários ("uma vez por dia") viram botões que '
            + 'alternam entre gasto e disponível.',
          'No Descanso Longo, os usos diários voltam sozinhos e a ficha pede '
            + 'o resultado da recuperação de cargas de cada item (por exemplo, '
            + '1d6 + 1). Se você fechar o aviso, o botão no inventário '
            + 'continua lá até resolver.',
          'Ao gastar a última carga, a ficha pergunta o resultado do d20. '
            + 'Item destruído fica riscado e pode ser restaurado se foi engano.',
          'Qualquer item pode ganhar um contador próprio no detalhe, que '
            + 'também pode ser editado ou removido.',
          'Pérola do Poder e Bastão do Guardião do Pacto: ao usar, a ficha '
            + 'lista os espaços de magia gastos (até o 3º círculo na Pérola, '
            + 'qualquer círculo no Bastão, incluindo os de Pacto) e pergunta '
            + 'qual restaurar. Sem espaço gasto, o uso não é consumido.',
        ],
      },
      {
        grupo: '✨ Magias de itens',
        itens: [
          'Itens que conjuram magias do Livro do Jogador ganham o bloco '
            + 'Magias de Itens na seção Magias, com o custo, a CD e o botão '
            + 'Conjurar. O botão gasta as cargas (com escolha do círculo '
            + 'quando o item permite) ou o uso diário e aplica a magia como as '
            + 'outras, com concentração.',
          'Item fora da mão ou sem sintonização mostra o que falta. Itens '
            + 'com magia escolhida na hora, sorteada ou com restrição própria '
            + 'seguem só na descrição.',
          'As magias de itens também saem na folha impressa e no PDF.',
        ],
      },
      {
        grupo: '🛡️ Defesas, deslocamento e sentidos',
        itens: [
          'Resistências e imunidades de itens aparecem em Defesas, e '
            + 'imunidades a condição em Condições. Anel de Resistência e '
            + 'similares pedem o tipo no detalhe do item.',
          'Voo, Natação e Escalada de itens entram no Deslocamento, junto com '
            + 'o mínimo das Botas de Caminhar e Saltar. Visão no Escuro, Visão '
            + 'Verdadeira e Visão às Cegas de itens entram em Sentidos (os '
            + 'Óculos da Noite somam à visão da espécie).',
          'Vantagem de itens em perícias, salvaguardas e Iniciativa entra nos '
            + 'selos de Vantagem. Quando só vale numa situação (por exemplo, '
            + '"contra magias"), aparece como nota V* e não anula Desvantagem.',
        ],
      },
      {
        grupo: '💪 Atributos',
        itens: [
          'Itens que definem um atributo (Cinturão de Força do Gigante, '
            + 'Manoplas de Poder do Ogro, Tiara do Intelecto, Amuleto da '
            + 'Saúde) passam a valer na ficha enquanto equipados e '
            + 'sintonizados. O card mostra o valor-base logo abaixo, e o PV '
            + 'máximo acompanha a Constituição do item.',
          'Itens que aumentam um atributo até um teto (Pedras Ioun, '
            + 'Cinturão dos Anões, Machado dos Senhores Anões) somam enquanto '
            + 'usados. O Martelo dos Trovões soma ao Cinturão de Força do '
            + 'Gigante ou às Manoplas de Poder do Ogro.',
          'Manuais, Tomos e os Livros que aumentam um atributo para sempre '
            + 'ganham o botão Aplicar aumento no detalhe do item, que vale uma '
            + 'vez, respeita o teto e ajusta o PV da Constituição.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Pequenos bugs corrigidos',
        itens: [
          'PV: editar a Constituição, reverter uma edição, aplicar um '
            + 'aumento ou subir de nível com o Amuleto da Saúde equipado não '
            + 'cura nem tira PV atual sem motivo. A tela de resultado do '
            + 'level-up mostra o ganho real de PV.',
          'Adicionar Talento e dádivas que aumentam a Constituição agora '
            + 'ajustam o PV como o aumento do level-up.',
          'Level-up com PV rolado agora mostra "(Rolado: N)" no resultado.',
          'Exaustão passou a reduzir também os Deslocamentos especiais fixos '
            + '(Voo, Natação, Escalada) de itens e magias, como diz o livro.',
          'Guardião multiclasse no nível 18 agora mostra a Visão às Cegas '
            + 'dos Sentidos Selvagens, com o rótulo e o valor corretos.',
          'Natação e Escalada duplicadas entre a classe e um item, e '
            + 'imunidades repetidas em Condições, agora aparecem uma vez só.',
          'Os modais de trocar magia ou truque do Descanso Longo agora '
            + 'abrem a recuperação de cargas dos itens ao fechar.',
        ],
      },
    ],
  },
  {
    versao: '3.0.22',
    data: '2026-10-05',
    rotulo: 'Magias e itens',
    resumo: 'Reação na magia personalizada, selo Personalizada no Mago, nomes '
      + 'longos de magia e propriedades em itens personalizados.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Magia personalizada: o tempo de conjuração Reação com gatilho '
            + 'longo (por exemplo, citando uma arma) deixou de ser recusado. (#138)',
          'Preparar Magias do Mago: a magia personalizada agora mostra o '
            + 'selo Personalizada, a escola e a fonte, como nas outras '
            + 'classes. (#131)',
          'Nomes de magia compridos não ficam mais cortados pelo botão de '
            + 'selecionar. (#130)',
          'Item personalizado: a propriedade criada aparece no detalhe de '
            + 'qualquer item, não só de armas. (#135)',
        ],
      },
    ],
  },
  {
    versao: '3.0.21',
    data: '2026-10-03',
    rotulo: 'Itens e inventário',
    resumo: 'Descrições e ferramentas na loja, formulário de item personalizado '
      + 'com categorias, propriedades e seções, locais customizados no '
      + 'inventário e modificadores temporários.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'A loja ganhou a categoria Ferramentas (instrumentos musicais e '
            + 'kits de jogos aparecem por variante, com o preço e o peso dela) '
            + 'e os itens do Equipamento de Aventura agora trazem a descrição '
            + 'do livro. (#120)',
          'Item personalizado: novas categorias (Armadura, Consumível, '
            + 'Munição, Equipamento, Item Mágico e Ferramenta) no lugar de '
            + '"não é arma". (#100)',
          'Item personalizado: as propriedades agora são escolhidas por botão, '
            + 'a partir da lista do livro, ou criadas com nome e descrição '
            + 'próprios. (#104)',
          'Item personalizado: o formulário ficou compacto, com as seções '
            + 'Categoria, Atributos e Raridade recolhíveis; na edição abre a '
            + 'seção que já tem dado. (#101)',
          'Inventário: crie locais para guardar itens (ex.: Bolsa de '
            + 'Armazenamento), escolha se contam no peso e mova itens entre '
            + 'a Mochila e os locais. (#80)',
          'Novo botão Modificadores no card de Condições: registre buffs '
            + 'temporários de aliados ou itens (CA, iniciativa, deslocamento, '
            + 'voo, natação, ataque e CD de magia); saem no Descanso Longo. (#83)',
        ],
      },
    ],
  },
  {
    versao: '3.0.20',
    data: '2026-10-03',
    rotulo: 'Magias e textos',
    resumo: 'Rótulo de upcast do livro, classes com acesso na descrição das '
      + 'magias, novos campos na magia personalizada, Revelação Celestial '
      + 'com as três formas no próprio card e textos com acento.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'O bloco de upcast das magias agora abre com "Usando um Espaço de '
            + 'Magia de Círculo Superior." em negrito, como o PHB 2024, no '
            + 'lugar do antigo "Em círculos superiores". (#102)',
          'A descrição da magia mostra as classes com acesso a ela também na '
            + 'seção Magias da ficha, nas trocas do Descanso Longo e na subida '
            + 'de nível. (#118)',
          'Magia personalizada ganhou os campos "Círculo superior" (descreve o '
            + 'upcast), "Fonte (livro)" (badge e busca) e "Classes com acesso" '
            + '(a magia aparece só nas listas das classes marcadas; em '
            + 'multiclasse o formulário já vem com as suas classes). (#98, #111, #123)',
          'Aasimar: as três formas da Revelação Celestial agora ficam dentro '
            + 'do card da própria Revelação Celestial, em vez de cards soltos. (#106)',
          'Rótulos da ficha e dos formulários que estavam sem acento e Ç '
            + '(Percepção, Intuição, Descrição, Bônus CA, Preço e outros) '
            + 'foram corrigidos. (#99)',
          'O Grimório do Mago abre com os círculos recolhidos. (#110)',
        ],
      },
    ],
  },
  {
    versao: '3.0.19',
    data: '2026-10-03',
    rotulo: 'Sincronização e correções',
    resumo: 'Abrir a ficha não sobrescreve mais o que foi editado em outro '
      + 'aparelho, personagem excluído deixa de reaparecer, o Mestre das '
      + 'Armas troca a arma no Descanso Longo e a magia personalizada que '
      + 'ocupa vaga aparece em Preparar Magias.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Sincronização: só abrir a ficha marcava o personagem como o mais '
            + 'recente e podia apagar alterações feitas em outro aparelho; '
            + 'agora só edição de verdade conta. A ficha também confere a '
            + 'nuvem antes de abrir, e personagem excluído em um aparelho não '
            + 'volta a aparecer no outro. (#122)',
          'Mestre das Armas: o Descanso Longo agora oferece trocar a arma do '
            + 'talento, mesmo para quem não tem Maestria em Arma pela classe. (#119)',
          'Magia personalizada que ocupa vaga agora aparece em Preparar '
            + 'Magias de Clérigo, Druida, Paladino e Guardião, com a marca '
            + '"Personalizada". (#124)',
        ],
      },
    ],
  },
  {
    versao: '3.0.18',
    data: '2026-10-02',
    rotulo: 'Pequenas correções',
    resumo: 'Comprar na loja não converte mais as moedas quando há o '
      + 'suficiente da denominação do preço, condições '
      + 'incapacitantes quebram a concentração, o talento com Constituição '
      + 'dá o PV retroativo e os botões dos modais cabem na tela do celular.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Comprar um item na loja da ficha convertia a carteira inteira para '
            + 'cima mesmo havendo moedas suficientes da denominação do preço; '
            + 'agora só as moedas do preço são retiradas e as demais '
            + 'denominações ficam como estavam. (#121)',
          'Atordoado, Inconsciente, Paralisado e Petrificado agora quebram a '
            + 'concentração ao serem marcados, como o Incapacitado que '
            + 'implicam; o Sentido de Perigo do Bárbaro também deixa de valer '
            + 'nessas condições. (#116)',
          'Talento com aumento de Constituição na subida de nível (como '
            + 'Resistente) não dava o PV retroativo do novo modificador; '
            + 'agora dá +1 PV por nível para cada +1 de modificador. Fichas '
            + 'que subiram de nível com esse talento antes desta versão '
            + 'continuam com o PV antigo: a diferença (1 PV por nível para '
            + 'cada +1 de modificador que faltou) não é corrigida sozinha. (#115)',
          'Em tela estreita (celular), o rodapé de botões dos modais quebra '
            + 'linha em vez de vazar pela esquerda; no Descanso Longo do Mago '
            + 'o botão "Manter Tudo" ficava cortado. (#117)',
        ],
      },
    ],
  },
  {
    versao: '3.0.17',
    data: '2026-09-22',
    rotulo: 'Magias por classe',
    resumo: 'No multiclasse, cada classe conta e mostra só os próprios truques '
      + 'e magias em "Preparar Magias", e as magias concedidas pela subclasse '
      + 'de uma classe não aparecem mais na outra.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Truques de uma classe sumiam da contagem ao entrar numa segunda '
            + 'classe conjuradora, liberando escolher truques a mais; agora cada '
            + 'classe mostra os próprios, o truque da outra aparece travado e o '
            + 'excedente fica marcado em vermelho. (#105)',
          'Truque ou magia de ficha antiga sem classe definida aparece num '
            + 'aviso "Classe não definida" para o jogador escolher a classe. (#105)',
          'Magias de domínio/subclasse de uma classe não se misturam mais no '
            + '"Preparar Magias" da outra; magias de talento e espécie ficam em '
            + '"Outras origens". (#61)',
        ],
      },
    ],
  },
  {
    versao: '3.0.16',
    data: '2026-09-22',
    rotulo: 'Exportar no celular',
    resumo: '"Exportar Todos" e o exportar de um personagem só passam a '
      + 'entregar o arquivo do mesmo jeito que o PDF da ficha, que já '
      + 'funcionava em mais navegadores de celular.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Exportar personagens podia não baixar nada em navegador de '
            + 'celular (relato no Opera GX, Android): o arquivo era '
            + 'descartado antes de o navegador terminar de lê-lo. (#114)',
        ],
      },
    ],
  },
  {
    versao: '3.0.15',
    data: '2026-09-21',
    rotulo: 'Condições com efeito',
    resumo: 'As 14 condições (Amedrontado, Atordoado, Caído, Cego, Contido, '
      + 'Enfeitiçado, Envenenado, Exaustão, Imobilizado, Incapacitado, '
      + 'Inconsciente, Invisível, Paralisado, Petrificado, Surdo) já tinham o '
      + 'texto certo do livro -- agora passam a mudar de verdade Deslocamento, '
      + 'salvaguardas, resistências, Concentração, Iniciativa e jogadas de '
      + 'ataque, conforme a condição marcada na ficha.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Contido, Imobilizado, Paralisado, Petrificado e Inconsciente '
            + 'zeram o Deslocamento (e Voo/Escalada/Natação junto) -- antes '
            + 'não mudavam nada. (#94)',
          'Atordoado, Inconsciente, Paralisado e Petrificado forçam falha '
            + 'automática em salvaguardas de Força e Destreza, com badge '
            + 'próprio. (#94)',
          'Petrificado dá Resistência a todo dano e Imunidade a Envenenado '
            + 'na seção de Defesas. (#94)',
          'Marcar Incapacitado quebra a Concentração ativa sozinho, sem '
            + 'precisar clicar em "Quebrar" manualmente. (#94)',
          'Invisível dá Vantagem na Iniciativa. (#94)',
          'Amedrontado, Envenenado, Caído, Contido, Imobilizado e Cego dão '
            + 'Desvantagem nas jogadas de ataque, mostrada na arma equipada '
            + '(combinada com Ataque Imprudente/Caçador Preciso, quando '
            + 'ativos). (#94)',
        ],
      },
    ],
  },
  {
    versao: '3.0.14',
    data: '2026-09-20',
    rotulo: 'Preparar Magias sempre',
    resumo: 'O modal "Preparar Magias" agora abre sozinho ao fechar '
      + 'qualquer subida de nível que dê vagas de magia preparada novas '
      + 'para uma classe preparadora (Clérigo/Druida/Paladino/Guardião) '
      + '-- não só ao entrar na classe pela primeira vez.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'A correção da 3.0.13 só abria "Preparar Magias" automaticamente '
            + 'quando a classe entrava NOVA via multiclasse -- uma subida '
            + 'de nível comum (mesma classe, inclusive classe única, ex.: '
            + 'Clérigo indo do nível 1 para o 2) não abria o modal, mesmo '
            + 'ganhando vagas de magia preparada novas. (#59)',
        ],
      },
    ],
  },
  {
    versao: '3.0.13',
    data: '2026-09-20',
    rotulo: 'Ordem Divina multiclasse',
    resumo: 'Multiclasse Clérigo/Druida passa a pedir a escolha de Ordem '
      + 'Divina/Primal ao entrar na classe, igual o criador sempre pediu. '
      + 'Além disso, entrar numa classe conjuradora preparadora nova '
      + '(Clérigo, Druida, Paladino ou Guardião) abre "Preparar Magias" '
      + 'automaticamente ao fechar o resumo da subida.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Entrar em Clérigo ou Druida pela primeira vez num multiclasse '
            + 'nunca pedia a escolha de Ordem Divina/Ordem Primal (Protetor/'
            + 'Taumaturgo, Protetor/Xamã) — o criador sempre pediu isso para '
            + 'quem começa nessas classes, mas o assistente de subida de '
            + 'nível nunca oferecia a mesma escolha. Sem ela, o personagem '
            + 'ficava sem a proficiência do Protetor e sem o truque extra do '
            + 'Taumaturgo/Xamã. (#59)',
          'Como consequência da correção acima, o cálculo de truques '
            + 'ganhos no assistente agora soma corretamente o bônus do '
            + 'Taumaturgo/Xamã quando a Ordem é escolhida na MESMA subida '
            + 'que a classe entra — antes esse bônus só valia quando a '
            + 'Ordem já vinha da criação. (#59)',
        ],
      },
    ],
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Ao fechar o resumo de uma subida que trouxe uma classe '
            + 'conjuradora PREPARADORA nova (Clérigo, Druida, Paladino ou '
            + 'Guardião), o modal "Preparar Magias" abre sozinho, mirando a '
            + 'classe que acabou de entrar — antes o jogador tinha de '
            + 'lembrar de ir na ficha manualmente. (#59)',
        ],
      },
    ],
  },
  {
    versao: '3.0.12',
    data: '2026-09-20',
    rotulo: 'Truque e maestria',
    resumo: 'Descrição de Aprimoramento de Truque não mostra mais o rótulo '
      + 'de upcast de magia normal, e a badge de maestria de arma '
      + 'personalizada só aparece depois de escolhida de verdade no modal '
      + '"Definir Maestrias" -- a arma personalizada com categoria agora '
      + 'entra nessa lista. O detalhe de uma arma personalizada também '
      + 'ganhou a descrição formatada de propriedade e maestria, como uma '
      + 'arma do livro.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'A descrição de "Aprimoramento de Truque" vinha com o rótulo '
            + 'fixo "Em círculos superiores" na frente -- o mesmo rótulo '
            + 'de upcast que magia de círculo 1+ usa, contraditório pra '
            + 'truque, que não sobe de círculo. (#97)',
        ],
      },
    ],
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'Arma personalizada com categoria (issue #82) agora entra na '
            + 'lista de escolha do modal "Definir Maestrias" -- a badge '
            + '"Maestria: X" deixou de aparecer incondicionalmente e só '
            + 'aparece depois de escolhida de verdade, igual a uma arma '
            + 'de catálogo. (#96)',
          'O detalhe de uma arma personalizada (clique no item, no '
            + 'inventário) passou a mostrar a descrição de cada '
            + 'propriedade e da maestria, formatada como a de uma arma '
            + 'do livro. (#96)',
        ],
      },
    ],
  },
  {
    versao: '3.0.11',
    data: '2026-09-20',
    rotulo: 'Grimório e rótulos',
    resumo: 'Botão de item personalizado com rótulo claro, opções de troca '
      + 'de truque/magia no level-up nascendo minimizadas, e magia '
      + 'personalizada "ocupa vaga" do Mago volta a ter caminho pago de '
      + 'cópia para o grimório quando sai dele.',
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'O botão "+ Custom" do inventário passou a dizer "+ Item '
            + 'Personalizado" — rótulo mais claro, sem mudar o que o botão '
            + 'faz. (#84)',
          'As opções de "Trocar Magias"/"Trocar Truques" do assistente de '
            + 'level-up nascem minimizadas por padrão — antes ficavam '
            + 'sempre abertas, mesmo quando o jogador não ia trocar nada. '
            + '(#90)',
          'Mago: magia personalizada que "ocupa vaga" (não é sempre '
            + 'preparada) e caiu do grimório volta a aparecer na lista paga '
            + 'de "Copiar Magia para o Grimório" (50 PO/círculo, modelo da '
            + '3.0.1) — antes só voltava pelo toggle grátis do formulário '
            + 'de edição. A personalizada "sempre preparada" (nunca sai do '
            + 'grimório) continua fora dessa lista. (#77)',
        ],
      },
    ],
  },
  {
    versao: '3.0.10',
    data: '2026-09-20',
    rotulo: 'Item com bônus',
    resumo: 'Cinco correções (teto de atributo da Edição livre, scroll do '
      + 'PV Max, sub-modal por cima do rodapé, PV do talento Vigoroso '
      + 'atualizado na hora, e seletor de forma da Revelação Celestial do '
      + 'Aasimar) e duas melhorias: item personalizado agora pode ser uma '
      + 'arma de verdade (categoria/propriedades/maestria) e conceder '
      + 'bônus de ataque/CD de magia, e a lista de magias personalizadas '
      + 'não preparadas passa a nascer minimizada e organizada por círculo.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Edição livre de atributos: o teto de validação ficava em 20, '
            + 'mesmo quando a própria tela pré-preenche o valor FINAL do '
            + 'atributo — um Bárbaro com Campeão Primitivo (Força/'
            + 'Constituição até 25, capstone de nível 20) não conseguia '
            + 'salvar edição nenhuma. Teto subiu para 30. (#85)',
          'Modais com lista de rolagem numérica (ex.: "PV Max"): o valor '
            + 'inicial acima do que o picker renderiza (min+49) era '
            + 'sobrescrito por engano ao abrir o modal, silenciosamente. '
            + 'Agora só um toque de verdade no picker altera o valor. (#86)',
          'Sub-modal "Configurar Talento" (ex.: escolher arma de Mestre '
            + 'das Armas): o círculo de seleção do último card vazava por '
            + 'cima dos botões fixos do rodapé. (#87)',
          'Talento Vigoroso: o PV máximo só recalculava no PRÓXIMO render '
            + 'da ficha, não na hora da subida de nível — a própria modal '
            + '"Subida de Nível Concluída" podia mostrar um total '
            + 'desatualizado antes de fechar. (#89)',
          'Revelação Celestial (Aasimar nível 3): a característica-mãe '
            + 'caía no toggle genérico, sem seletor para escolher entre '
            + 'Asas Celestiais/Manto Necrótico/Transfiguração Radiante — '
            + 'nenhuma das três aplicava efeito mecânico nenhum. Agora tem '
            + 'seletor de forma, e Asas Celestiais concede o deslocamento '
            + 'de voo. (#91)',
        ],
      },
    ],
    melhorias: [
      {
        grupo: '✨ Item personalizado com bônus mecânico',
        itens: [
          'Item personalizado ganhou categoria de arma (simples/marcial), '
            + 'propriedades e maestria — com isso, entra no MESMO cálculo '
            + 'de proficiência/ataque/dano que uma arma de catálogo, em '
            + 'vez de só mostrar o bônus bruto digitado. (#82, #37)',
          'Item personalizado ganhou bônus de ataque de magia e de CD de '
            + 'magia, que somam nos números da ficha quando o item está '
            + 'equipado (e sintonizado, se exigir sintonização). (#37)',
          'A lista de magias personalizadas não preparadas passa a '
            + 'agrupar por círculo, com um botão de minimizar por círculo '
            + '(mesmo padrão visual da lista de Preparadas), e a seção '
            + 'inteira nasce minimizada por padrão. (#75, #92)',
        ],
      },
    ],
  },
  {
    versao: '3.0.9',
    data: '2026-09-20',
    rotulo: 'Mais botões Grátis',
    resumo: 'Magias concedidas por Contatar Patrono, Destruição do '
      + 'Paladino, Montaria Fiel, Inimigo Favorito, Reforços Feéricos, '
      + 'Andarilho Nebuloso e Mapa Estelar ganham o botão "Grátis" na '
      + 'lista de Magias; Criaturas Espectrais (Ilusionista) e Manto de '
      + 'Majestade (Bardo) migram do botão próprio no painel de '
      + 'Características para o mesmo botão único.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Truques/magias concedidos por características de classe ou '
            + 'subclasse com uso grátis limitado (Contatar Patrono do '
            + 'Bruxo, Destruição do Paladino, Montaria Fiel, Inimigo '
            + 'Favorito e Reforços Feéricos/Andarilho Nebuloso do '
            + 'Guardião, Mapa Estelar da Druida do Círculo das Estrelas) '
            + 'não tinham o botão "Grátis" na lista principal de Magias — '
            + 'agora têm, com contagem certa mesmo quando o uso é '
            + 'múltiplo ou escala pelo modificador de um atributo. (#76)',
          'Criaturas Espectrais (Ilusionista), Manto de Majestade (Bardo '
            + 'do Colégio do Glamour) e Destruição do Paladino tinham um '
            + 'botão PRÓPRIO no card de Características de Classe que só '
            + 'avisava "conjurado gratuitamente" sem conjurar de verdade '
            + 'nem concordar com o botão "Grátis" da lista de Magias — dava '
            + 'para clicar os dois e conjurar de graça mais vezes do que o '
            + 'livro permite. Os botões antigos foram removidos; o '
            + 'controle agora vive só na lista de Magias. (#76)',
        ],
      },
    ],
  },
  {
    versao: '3.0.8',
    data: '2026-09-18',
    rotulo: 'Correções da comunidade',
    resumo: 'Botão de item personalizado sem cortar no inventário, e o '
      + 'talento Aumento no Valor de Atributo pelo botão "+ Talento" da '
      + 'ficha volta a exigir os 2 pontos de distribuição do livro.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Inventário: o botão "+ Custom" podia espremer e cortar texto em '
            + 'telas estreitas, disputando espaço com "+ Item" e a carteira '
            + 'na mesma linha sem quebrar. Agora o grupo de botões quebra '
            + 'linha quando necessário, e nenhum botão da ficha encolhe '
            + 'abaixo do próprio texto. (#81)',
          '"+ Talento" da ficha: adicionar Aumento no Valor de Atributo não '
            + 'pedia a distribuição de 2 pontos do livro (+2 num atributo, '
            + 'ou +1 em dois) — usava por engano o mesmo select de "+1 '
            + 'automático" de talentos como Resiliente, concedendo só a '
            + 'metade do que o talento dá. Agora exige e aplica a '
            + 'distribuição certa, igual à subida de nível. (#67)',
          'Mago: a magia personalizada escolhida para Maestria de Magias '
            + 'ou Assinatura Mágica não mostrava descrição ao clicar "ver '
            + 'detalhes" quando também ocupava vaga no grimório — o '
            + 'grimório guarda só nome e círculo, e a tela buscava a '
            + 'descrição no acervo real, que não conhece magia inventada. '
            + 'Agora usa a descrição da própria personalizada. (#78)',
          'Multiclasse: um Mago com Clérigo (ou qualquer outra classe '
            + 'conjuradora) tinha as magias preparadas PELA OUTRA classe '
            + 'copiadas para dentro do grimório do Mago — a limpeza da '
            + 'ficha varria toda magia preparada de círculo 1+ sem olhar '
            + 'de qual classe ela era. Agora só copia o que está '
            + 'carimbado com a classe certa. (#62)',
        ],
      },
    ],
  },
  {
    versao: '3.0.7',
    data: '2026-09-18',
    rotulo: 'Grátis e organização',
    resumo: 'Magias de Maestria de Magias e Assinatura Mágica ganham o '
      + 'botão "Grátis" direto na lista de Preparadas, a magia '
      + 'personalizada não preparada sai para uma seção própria, os '
      + 'traços de espécie ganham selo de nível, agora dá para liberar '
      + 'uma vaga na hora ao marcar uma magia (ou truque) personalizada '
      + 'para ocupar espaço, e o truque personalizado ganhou a mesma '
      + 'opção.',
    melhorias: [
      {
        grupo: '✨ Grátis na lista principal',
        itens: [
          'As magias escolhidas para Maestria de Magias e Assinatura '
            + 'Mágica agora têm o botão "Grátis" junto delas na lista '
            + 'principal de Preparadas — antes só dava para conjurá-las '
            + 'sem gastar espaço pelo painel de recursos do Mago, lá em '
            + 'cima da ficha, obrigando a rolar a tela toda vez. Maestria '
            + 'de Magias continua à vontade (nunca esgota); Assinatura '
            + 'Mágica continua esgotando por magia, 1x por Descanso Curto '
            + 'ou Longo — os dois lugares mostram sempre o mesmo estado. '
            + '(#68)',
        ],
      },
      {
        grupo: '✨ Personalizada não preparada, fora da lista principal',
        itens: [
          'A magia personalizada que ocupa vaga mas ainda não foi '
            + 'preparada (o Mago que ainda não a copiou do grimório, ou '
            + 'outra classe que a tirou pelo "x" das preparadas) saía '
            + 'misturada dentro da lista de círculo, marcada "Não '
            + 'preparada" — agora ela tem uma seção própria, separada do '
            + 'que está realmente pronto para conjurar, mantendo os '
            + 'botões de editar e remover. (#71)',
        ],
      },
      {
        grupo: '✨ Liberar vaga na hora para a magia personalizada',
        itens: [
          'Ao desmarcar "sempre preparada" numa magia personalizada sem '
            + 'ter vaga livre no limite da classe, a ficha não recusa mais '
            + 'de vez — abre um modal para você escolher qual magia '
            + 'preparada libera o lugar. A escolhida sai da lista, e a '
            + 'personalizada entra no lugar dela, sem precisar fechar o '
            + 'formulário e ir despreparar algo em outra tela primeiro. '
            + '(#74)',
        ],
      },
      {
        grupo: '✨ Traços de Espécie: nível e sem separação Ativa/Passiva',
        itens: [
          'Cada traço de espécie agora mostra o selo com o nível em que '
            + 'foi concedido, e o card parou de separar Habilidades '
            + 'Ativas/Passivas em duas seções — mesmo ajuste já feito nas '
            + 'Características de Classe (versão 3.0.6): a lista fica '
            + 'única, na ordem do livro, com o selo Ativa/Passiva mantido '
            + 'em cada card. (#73)',
        ],
      },
      {
        grupo: '✨ Truque personalizado também pode ocupar vaga',
        itens: [
          'O truque personalizado ganhou a mesma opção que a magia de '
            + 'círculo 1º ou superior já tinha: ao criar ou editar, '
            + 'escolha entre "sempre conhecido" (fora do limite de '
            + 'truques da classe, como hoje) ou "ocupa vaga" — ele entra '
            + 'na sua lista de truques conhecidos de verdade, contando no '
            + 'limite. Sem vaga livre, o mesmo modal de liberar vaga da '
            + 'magia aparece para truque também, oferecendo trocar por um '
            + 'truque conhecido. (comentário na #74)',
        ],
      },
    ],
  },
  {
    versao: '3.0.6',
    data: '2026-09-17',
    rotulo: 'Correções e idiomas',
    resumo: 'Nome de armadura corrigido, truque do Ilusionista deixa de '
      + 'sumir ao ser trocado, características ordenadas por nível na '
      + 'ficha, e agora dá para adicionar ou remover idiomas depois da '
      + 'criação.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'O catálogo de armaduras guardava "Placas" e "Placas Parcial" '
            + 'sem o prefixo "Armadura de", que é o nome completo do livro. '
            + 'Corrigido para "Armadura de Placas" e "Armadura de Placas '
            + 'Parcial". Personagens que já tinham a armadura equipada não '
            + 'mudam sozinhos — só armaduras adicionadas depois desta '
            + 'versão usam o nome novo. (#64)',
          'Ilusionista: o truque de Ilusões Aprimoradas (Ilusão Menor, ou '
            + 'o substituto escolhido por já conhecê-la) aparecia na aba '
            + '"Truques" como um truque de classe comum, sem o selo de '
            + 'travado que um truque de espécie tem. Clicar nele o '
            + 'removia da ficha para sempre, deixando o personagem com um '
            + 'truque a menos permanentemente. (#63)',
        ],
      },
    ],
    melhorias: [
      {
        grupo: '✨ Características por nível, não por seção',
        itens: [
          'O card "Características de Classe" (e o de Subclasse) parou de '
            + 'separar Habilidades Ativas e Habilidades Passivas em duas '
            + 'seções — a separação empurrava característica ativa de '
            + 'nível alto para cima de passiva de nível baixo (ex.: '
            + 'Assinatura Mágica do Mago, nível 20, aparecia acima de '
            + 'Acadêmico, nível 2). Agora é uma lista única, na ordem em '
            + 'que o livro apresenta; cada característica continua com o '
            + 'selo Ativa/Passiva. (#60)',
        ],
      },
      {
        grupo: '✨ Idiomas editáveis',
        itens: [
          'O modal "Editar ficha" ganhou uma aba "Idiomas": marque ou '
            + 'desmarque livremente qualquer idioma do catálogo do livro '
            + '(Comuns e Raros), ou adicione qualquer outro nome pelo '
            + 'campo de texto — útil para idiomas de suplementos ou '
            + 'homebrew que não estão no catálogo. Sem limite de '
            + 'quantidade: a regra de orçamento da criação vale só ali. '
            + '(#58)',
        ],
      },
    ],
  },
  {
    versao: '3.0.5',
    data: '2026-09-15',
    rotulo: 'Vaga opcional',
    resumo: 'A magia personalizada volta a poder ocupar vaga de verdade, se '
      + 'você quiser — e agora entra também na lista de Maestria de Magias e '
      + 'Assinatura Mágica do Mago.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Mago: Maestria de Magias (nível 18) e Assinatura Mágica (nível '
            + '20) não enxergavam mais a sua magia personalizada depois que '
            + 'ela deixou de morar no grimório (versão 3.0.3). Agora ela '
            + 'aparece como candidata, junto das magias do seu grimório. (#49)',
          'Mago: renomear uma magia personalizada que já ocupava vaga e já '
            + 'estava preparada podia deixar uma cópia com o nome antigo '
            + 'presa na sua lista de preparadas, ocupando uma vaga fantasma. '
            + 'Agora o rename também atualiza essa cópia.',
        ],
      },
    ],
    melhorias: [
      {
        grupo: '✨ Magia personalizada: vaga opcional',
        itens: [
          'Ao criar ou editar uma magia personalizada de 1º círculo ou '
            + 'superior, você escolhe se ela fica sempre preparada e fora do '
            + 'limite (o padrão desde a 3.0.3) ou se ocupa uma vaga de '
            + 'verdade — entrando na lista de escolha do seu círculo, como '
            + 'uma magia do livro. Útil para magias de outros suplementos que '
            + 'não estão no catálogo do app. (#50, #54)',
          'Desmarcando "sempre preparada", a magia entra no seu grimório '
            + '(Mago) ou na sua lista de preparadas (demais classes '
            + 'conjuradoras), e passa a contar no limite normalmente. Com o '
            + 'limite de magias preparadas da classe já cheio, a troca é '
            + 'recusada com aviso — nada fica "ocupando vaga" sem realmente '
            + 'ocupar.',
          'Na ficha e no PDF ela aparece em UMA linha só, no bloco do seu '
            + 'círculo: com os botões de editar e remover de sempre, sem o '
            + 'selo de "sempre preparada" e sem a cópia duplicada que '
            + 'aparecia antes. Enquanto não estiver preparada (Mago que '
            + 'ainda não a preparou do grimório, por exemplo), a linha sai '
            + 'marcada como "Não preparada".',
        ],
      },
    ],
  },
  {
    versao: '3.0.4',
    data: '2026-09-09',
    rotulo: 'Consertos e melhorias',
    resumo: 'Três consertos antigos — os "?" ao redor dos dados no PDF, '
      + '"Trocar Maestrias" abrindo por cima da troca de magia no Descanso '
      + 'Longo, e a Fúria sem o selo de Vantagem nas perícias do Conhecimento '
      + 'Primordial — e um conjunto de melhorias: no PDF, a mochila e os '
      + 'detalhes do personagem saem organizados em blocos; e o item que você '
      + 'mesmo cria pode ter raridade, preço e sintonização, com o limite de '
      + 'três sintonizados na ficha.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'PDF: as expressões de dado (1d6, 2d8) apareciam cercadas de "?" em '
            + 'magias, talentos e características. O marcador que destaca o '
            + 'dado na tela não é codificável pela fonte do PDF, e agora sai '
            + 'do texto antes de gerar o arquivo. (#55)',
          'Descanso Longo: em Guardião, Paladino e Ladino — as classes que '
            + 'refazem todas as maestrias — clicar em "Trocar Maestrias" abria '
            + 'a troca de magia por cima do modal de maestria. Agora a cadeia '
            + 'só avança depois que você sai da tela de maestria, salvando ou '
            + 'cancelando. Em Bárbaro e Guerreiro, que trocam uma maestria por '
            + 'vez, quem não tinha maestria nenhuma definida também deixa de '
            + 'perder em silêncio as trocas de magia e truque seguintes. (#51)',
          'Bárbaro: durante a Fúria, Acrobacia, Furtividade, Intimidação, '
            + 'Percepção e Sobrevivência já usavam o modificador de Força '
            + 'pelo Conhecimento Primordial, mas não exibiam o selo "V" de '
            + 'Vantagem. Agora exibem, com a bolha explicando "Fúria '
            + '(Conhecimento Primordial)". (#48)',
        ],
      },
    ],
    melhorias: [
      {
        grupo: '✨ Melhorias',
        itens: [
          'PDF: cada item da mochila sai em Nome, Efeitos (dano, propriedades, '
            + 'CA, bônus) e Detalhes (custo, peso, raridade e sintonização), '
            + 'um bloco por item — em vez de a mochila inteira sair em um '
            + 'parágrafo só. Os equipamentos ganham o mesmo tratamento. (#57)',
          'PDF: Aparência, Personalidade, Ideais, Laços, Defeitos, História e '
            + 'Notas saem cada um em seu bloco, com as quebras de linha que '
            + 'você digitou preservadas — em vez de virarem um parágrafo único '
            + 'de dezenas de linhas. (#57)',
          'Item customizado: ao criar ou editar o seu, agora dá para marcar '
            + 'raridade (de Comum a Artefato, ou nenhuma para item não '
            + 'mágico), preço em texto livre ("150 PO", "de graça") e "requer '
            + 'sintonização" — os três aparecem como etiquetas no item. (#57)',
          'Sintonização: o item que pede sintonização ganha uma caixa na '
            + 'ficha, e o cabeçalho do inventário mostra "Sintonizados: X / '
            + '3". Ao chegar em três, as caixas dos outros itens ficam cinzas '
            + 'e não deixam marcar; desmarcar um libera as outras de novo. '
            + '(#57)',
        ],
      },
    ],
  },
  {
    versao: '3.0.3',
    data: '2026-09-02',
    rotulo: 'Magias personalizadas',
    resumo: 'Uma MUDANÇA DE REGRA, não só um conserto: o truque e a magia que '
      + 'você mesmo cria deixam de gastar vaga do limite e passam a estar '
      + 'sempre prontos, sem preparo nenhum. ATENÇÃO, muda o seu contador — '
      + 'quem já tinha uma delas vai ver o número CAIR sozinho na primeira '
      + 'abertura da ficha; nada foi apagado, e nenhuma magia sumiu. Veja '
      + 'abaixo o que isso muda em cada tela.',
    correcoes: [
      {
        grupo: '🪄 O que você inventa não custa vaga',
        itens: [
          'ATENÇÃO, muda o seu contador: truque e magia personalizados não '
            + 'gastam mais vaga do limite. Isto REVERTE uma decisão que veio '
            + 'em duas etapas: a 3.0.1 fez o truque personalizado passar a '
            + 'cobrar vaga, como a magia de círculo já cobrava, e a 3.0.2 '
            + 'reafirmou a cobrança ao arrumar o limite em multiclasse ("o '
            + 'truque continua contando como sempre contou — inclusive o '
            + 'personalizado"). Se você rolar até aquelas duas notas, é esta '
            + 'aqui que vale. O relato que trouxe a volta foi de uma ficha '
            + 'acusando "truques demais" por um truque que o próprio jogador '
            + 'inventou. Um Clérigo com dois truques do livro e um '
            + 'personalizado sai de "3 / 3" para "2 / 3 + 1 personalizado": o '
            + 'truque continua na ficha, só parou de custar vaga.',
          'As duas continuam à vista no contador, para o número que caiu não '
            + 'se ler como magia perdida: a seção de Magias mostra "Truques '
            + 'Personalizados" e "Personalizadas" ao lado do limite, com '
            + 'quantas ficaram fora da conta.',
          'Para quem CONHECE magias — Bardo, Bruxo, Feiticeiro e as '
            + 'subclasses conjuradoras — quem tinha uma personalizada '
            + 'preparada vai ver mais uma coisa na primeira abertura: a ficha '
            + 'oferece escolher uma magia nova. Você passou a contar uma '
            + 'magia a menos, então sobrou uma vaga da tabela da sua classe. '
            + 'A vaga é de verdade, não é engano do app: era a personalizada '
            + 'que a ocupava, e ela não ocupa mais. Preencha quando quiser — '
            + 'a sua magia continua na ficha e continua conjurável do mesmo '
            + 'jeito.',
          'Elas também estão SEMPRE prontas. O truque personalizado já era '
            + 'assim; a magia personalizada de 1º círculo ou superior '
            + 'precisava ser preparada, e agora não precisa mais — ela '
            + 'aparece direto no círculo dela, entre as Preparadas, com o '
            + 'botão de Conjurar e sem clique nenhum. O estado "Não '
            + 'preparada" deixou de existir para magia que você inventou.',
          'Como elas não ocupam vaga nem passam por preparo, saíram da lista '
            + 'de escolha do modal de preparar magias e da troca de magia do '
            + 'Descanso Longo. Para Bardo, Bruxo, Feiticeiro e as subclasses '
            + 'conjuradoras isso pesa mais: eles têm UMA troca por Descanso '
            + 'Longo, e oferecer a personalizada ali fazia você gastá-la para '
            + 'trazer o que já tinha, perdendo uma magia da classe em troca '
            + 'de nada.',
          'O botão "+ Magia" da seção Magias virou "Preparar Magias" (o modal '
            + 'que ele abre se chamava "Gerenciar Magias"). Os dois nomes '
            + 'antigos prometiam cadastrar magia ali dentro, e a magia que '
            + 'você inventa não passa mais por lá. Para quem PREPARA magia, o '
            + 'botão abre a tela de preparar, e preparar é tudo o que ela faz '
            + 'agora. Para quem CONHECE magia — Bardo, Bruxo, Feiticeiro e as '
            + 'subclasses conjuradoras — ele abre "Consultar Magias", que é '
            + 'tela de leitura: a lista dessas classes continua sendo '
            + 'definida na subida de nível e trocada no Descanso Longo. Criar '
            + 'a sua continua no botão ao lado, "Magia Personalizada".',
        ],
      },
      {
        grupo: '🧙 Mago — a cópia no grimório',
        itens: [
          'A magia personalizada que você tinha COPIADO para o grimório (o '
            + 'caminho de 50 PO e 2 horas por círculo, que a 3.0.1 passou a '
            + 'exigir) foi removida de lá. Aquela cópia existia para poder '
            + 'preparar a magia pelo grimório; com ela sempre pronta, a '
            + 'página não compra mais nada e ainda desenhava a mesma magia '
            + 'duas vezes, com um Preparar que não fazia efeito. A magia '
            + 'continua na ficha e continua conjurável.',
          'Os PO e as horas gastos naquela cópia NÃO são devolvidos: foram '
            + 'gastos na mesa, e o app não desfaz o que já aconteceu na sua '
            + 'sessão.',
          'Uma ressalva de segurança: se a sua magia personalizada tem o '
            + 'MESMO nome e o mesmo círculo de uma magia do livro, a página '
            + 'FICA no grimório. O grimório não guarda de qual das duas é a '
            + 'página, e apagar pelo nome removeria a cópia legítima da magia '
            + 'do livro, que você pagou para ter. Nesse caso a linha continua '
            + 'lá como magia do livro, e o "×" dela remove à mão se você '
            + 'quiser.',
        ],
      },
    ],
  },
  {
    versao: '3.0.2',
    data: '2026-09-01',
    rotulo: 'Classes e multiclasse',
    resumo: 'Sete correções: as que a multiclasse trouxe à tona, o Bruxo e o '
      + 'Bárbaro. A tela inicial mostra todas as suas classes; os Espaços de '
      + 'Magia de Pacto aparecem ao lado dos de Conjuração; o limite de '
      + 'truques volta a valer em multiclasse (ATENÇÃO, muda o seu contador — '
      + 'veja abaixo); as invocações que concedem magia passam a aplicar o '
      + 'efeito de verdade, as passivas dizem o que dão, e o Bárbaro nível 3 '
      + 'finalmente escolhe a perícia do Conhecimento Primordial.',
    correcoes: [
      {
        grupo: '🏠 Tela inicial — todas as classes',
        itens: [
          'O cartão da tela inicial mostrava só a PRIMEIRA classe, ao lado do '
            + 'nível total. Um Mago 5/Bruxo 3 aparecia como "Mago" e "Nv. 8", '
            + 'que se lê como um Mago de nível 8 — não era uma informação '
            + 'incompleta, era uma informação errada. Agora sai '
            + '"Mago (Evocação) 5 / Bruxo 3", com o nível de cada uma.',
          'O dado de vida do cartão também vinha só da primeira classe. Quem '
            + 'tem d6 e d8 via só o d6; agora vê os dois.',
        ],
      },
      {
        grupo: '🕯️ Bruxo — Espaços de Pacto na tela',
        itens: [
          'Os Espaços de Magia de Pacto sumiam da tela quando o mesmo círculo '
            + 'também era servido pela Conjuração de outra classe. Num Mago '
            + '5/Bruxo 3 os 2 espaços de pacto do 2º círculo não apareciam em '
            + 'lugar nenhum — embora existissem e pudessem ser gastos. Agora '
            + 'as duas reservas aparecem, e a de pacto se identifica: ela '
            + 'volta no Descanso Curto, a outra não.',
          'A ficha inteira do Bruxo sumia quando ele não era a sua PRIMEIRA '
            + 'classe: as marcas de invocação nos truques, os espaços de pacto '
            + 'e o Livro das Sombras na impressão. Tudo isso volta a aparecer '
            + 'para quem pegou Bruxo como segunda classe.',
        ],
      },
      {
        grupo: '✨ Bruxo — Invocações Místicas',
        itens: [
          'Conjurar pela invocação só mostrava um aviso na tela: usar Armadura '
            + 'Arcana por "Armadura de Sombras" não mexia na sua CA. Agora a '
            + 'conjuração acontece de verdade — alvo, efeito e concentração —, '
            + 'sem gastar espaço, que é o que o livro dispensa.',
          'Três magias de invocação estavam grafadas sem acento e não batiam '
            + 'com o catálogo: Levitação (Passo Ascendente) aparecia como 1º '
            + 'círculo em vez de 2º, e Respirar na Água (Presente das '
            + 'Profundezas) como 1º em vez de 3º. Corrigido.',
          'As invocações puramente passivas não diziam o que davam. Mente '
            + 'Mística (Vantagem em salvaguardas de Constituição para manter a '
            + 'Concentração), Visão da Bruxa, Visão Diabólica e Presente das '
            + 'Profundezas agora mostram o benefício no bloco de Recursos do '
            + 'Bruxo.',
        ],
      },
      {
        grupo: '🪓 Bárbaro — Conhecimento Primordial',
        itens: [
          'No nível 3 o Bárbaro ganha proficiência em mais uma perícia da '
            + 'lista dele, à escolha do jogador. O app anunciava a '
            + 'característica no resumo da subida e não fazia nada com ela: '
            + 'nem oferecia a escolha, nem concedia a perícia. Agora a '
            + 'subida ao nível 3 pede a perícia, e ela entra na ficha.',
          'A lista oferecida já exclui as perícias que você tem — Atletismo, '
            + 'Intimidação, Lidar com Animais, Natureza, Percepção e '
            + 'Sobrevivência, menos as suas.',
          'A outra metade da característica (usar Força no lugar do atributo '
            + 'normal em certas perícias durante a Fúria) já funcionava e não '
            + 'mudou.',
          'Se o seu Bárbaro já passou do nível 3 antes desta versão, a '
            + 'perícia não aparece sozinha: ela é escolha sua, e o app não '
            + 'escolhe por você. Dá para marcá-la na edição da ficha.',
        ],
      },
      {
        grupo: '🔢 Limite de truques em multiclasse',
        itens: [
          'Com duas classes conjuradoras o limite de truques simplesmente não '
            + 'valia: dava para marcar quantos quisesse (medimos 16 truques '
            + 'num limite de 4). Isso acontecia porque o app não sabia de qual '
            + 'classe era cada truque, e preferiu não travar a travar errado.',
          'ATENÇÃO, muda o seu contador: agora cada truque que você adicionar '
            + 'fica marcado com a classe pela qual você o pegou, e o contador '
            + 'passa a ser por classe. Nos truques que você JÁ tinha não há '
            + 'essa marca — em ficha multiclasse eles aparecem como '
            + '"+N sem classe" ao lado do contador, não somem e nada é '
            + 'apagado. Enquanto houver truque sem marca o app não bloqueia '
            + 'nada: ele prefere mostrar a dúvida a chutar de quem é o truque. '
            + 'Para acertar a conta, tire e ponha de novo o truque pela aba da '
            + 'classe certa.',
          'Quem tem uma classe só não muda em nada: sem duas classes não há '
            + 'dúvida possível, e o truque continua contando como sempre '
            + 'contou — inclusive o personalizado.',
        ],
      },
    ],
  },
  {
    versao: '3.0.1',
    data: '2026-09-01',
    rotulo: 'Correções da comunidade',
    resumo: 'Nove correções pontuais, uma para cada problema relatado no GitHub '
      + 'desde a 3.0.0: o Bardo do Colégio do Conhecimento volta a subir de '
      + 'nível, a rolagem de Pontos de Vida aceita qualquer valor do dado, o '
      + 'PDF mostra todas as classes do multiclasse, a magia sempre preparada '
      + 'que vem de talento passa a valer de verdade, magia customizada ganha '
      + 'os mesmos caminhos que as demais (descrição, preparo e cópia para o '
      + 'grimório), o Ilusionista que já sabe Ilusão Menor escolhe outro '
      + 'truque, e o peso de ferramentas e itens volta a ser contado certo.',
    correcoes: [
      {
        grupo: '🎓 Bardo — Descobertas Mágicas',
        itens: [
          'O Bardo do Colégio do Conhecimento não conseguia passar do nível '
            + '5: o card de Descobertas Mágicas pedia duas magias e nascia com '
            + 'os dois seletores vazios, sem nada para marcar, e a subida de '
            + 'nível ficava travada esperando uma escolha que não existia. '
            + 'Agora ele oferece magias de Clérigo, Druida e Mago do círculo '
            + 'disponível, e a subida segue normalmente.',
        ],
      },
      {
        grupo: '❤️ Pontos de Vida',
        itens: [
          'O campo de rolagem de Pontos de Vida da subida de nível só '
            + 'aceitava os valores 1 e 10 — qualquer outro número digitado '
            + 'era reescrito sozinho, sempre para um desses dois, no meio da '
            + 'digitação. Agora o campo aceita o valor real que caiu no dado.',
        ],
      },
      {
        grupo: '🖨️ Ficha impressa e PDF',
        itens: [
          'O PDF de um personagem multiclasse mostrava só a classe inicial '
            + 'no cabeçalho, como se as outras classes não existissem. Agora '
            + 'ele lista todas as classes do personagem, com o nível de cada '
            + 'uma — como a ficha e a impressão pelo navegador já faziam.',
        ],
      },
      {
        grupo: '✨ Magia sempre preparada por talento',
        itens: [
          'A magia de 1º círculo escolhida pelo Tocado Pelas Sombras ou pelo '
            + 'Tocado Por Fadas não ficava sempre preparada nem ganhava o uso '
            + 'grátis quando o personagem já tinha aquela magia preparada por '
            + 'outro caminho — só a magia fixa do talento (Invisibilidade) '
            + 'recebia o tratamento certo. Agora a magia escolhida também '
            + 'fica sempre preparada e com uso grátis, como o livro descreve.',
        ],
      },
      {
        grupo: '📖 Magias personalizadas',
        itens: [
          'Clicar numa magia customizada dentro do Grimório do Mago não '
            + 'abria a descrição — só funcionava na seção de Preparadas. '
            + 'Agora abre nos dois lugares.',
          'Uma magia customizada de 1º círculo ou superior não aparecia '
            + 'entre as preparáveis: ficava numa lista separada, sem botão '
            + 'de Preparar e sem Lançar. Agora ela entra na grade do modal '
            + '"+ Magia" e pode ser preparada por lá, em qualquer classe '
            + 'conjuradora. Bardo, Bruxo, Feiticeiro e as subclasses '
            + 'conjuradoras, que usam magias conhecidas, podem marcá-la e '
            + 'desmarcá-la por lá também, e trocá-la no Descanso Longo '
            + 'quando a lista já estiver cheia — a magia da lista da classe '
            + 'continua definida na subida de nível, como antes. A grade de '
            + 'magias da própria subida de nível ainda não lê magia '
            + 'customizada; use o "+ Magia" depois de subir.',
          'Uma magia customizada com o mesmo nome de uma magia da lista da '
            + 'classe não pode ficar preparada ao mesmo tempo que a '
            + 'homônima — magias preparadas são identificadas pelo nome em '
            + 'toda a ficha, e marcar uma com a outra já preparada mostra um '
            + 'aviso dizendo quem ocupa a vaga, em vez de preparar as duas.',
          'Magia customizada do Mago ia direto para o grimório ao ser '
            + 'criada, pulando o custo de copiar (50 PO e 2h por círculo) '
            + 'que toda outra magia paga. Agora ela precisa ser copiada como '
            + 'as demais, pelo botão "+ Copiar Magia para Grimório".',
          'ATENÇÃO, muda o seu contador: truque customizado passa a gastar '
            + 'vaga do limite de truques da classe, como a magia customizada '
            + 'de círculo já gastava vaga das preparadas. Antes o truque era '
            + 'de graça e a magia não, sem razão para a diferença. Se você já '
            + 'tem truque customizado, o contador sobe e pode ficar vermelho, '
            + 'acima do limite — nada é apagado, e nenhum truque some; você '
            + 'só não pega mais um da classe até acertar a conta.',
        ],
      },
      {
        grupo: '🧙 Mago Ilusionista',
        itens: [
          'Quem já conhecia Ilusão Menor — por talento, traço de espécie ou '
            + 'classe anterior — e escolhia a subclasse Ilusionista não '
            + 'ganhava truque nenhum no lugar, como o livro manda. Agora o '
            + 'Ilusionista escolhe outro truque de Mago quando já conhece '
            + 'Ilusão Menor. Vale para subidas de nível novas: personagem '
            + 'que já passou do nível 3 não recebe o truque substituto '
            + 'sozinho.',
        ],
      },
      {
        grupo: '🎒 Peso de itens',
        itens: [
          'Ferramentas, foco arcano, foco druídico e vários itens do '
            + 'equipamento inicial (como Roupas de Viagem) apareciam sem '
            + 'peso nenhum, e o peso de um item personalizado não podia mais '
            + 'ser alterado pelo botão Editar depois de criado. Agora o peso '
            + 'vem certo do livro, e o campo também aparece na edição.',
        ],
      },
    ],
  },
  {
    versao: '3.0.0',
    data: '2026-08-29',
    rotulo: 'Multiclasse',
    resumo: 'Chegou a multiclasse: dá para levar um personagem por mais de uma '
      + 'classe, e a ficha inteira calcula pela classe certa em cada caso — '
      + 'combate, Pontos de Vida, descansos, magias, proficiências e subida de '
      + 'nível. É um recurso grande e novo, que toca quase toda tela do app: '
      + 'conte com ajustes nas próximas versões, e avise pelo botão 🐛 quando '
      + 'algo não bater com o livro.',
    melhorias: [
      {
        grupo: '🧬 Uma segunda classe',
        itens: [
          'Ao subir de nível, escolha em qual classe o nível entra. O app '
            + 'aplica o pré-requisito de atributo que o livro exige para abrir '
            + 'uma classe nova.',
          'A ficha, o resumo e a versão impressa mostram todas as classes do '
            + 'personagem, com o nível de cada uma.',
          'Características, subclasse e recursos seguem o nível NA CLASSE. O '
            + 'bônus de proficiência, os pontos de experiência e o teto de '
            + 'nível 20 seguem o nível TOTAL, como manda o livro.',
        ],
      },
      {
        grupo: '⚔️ Combate, defesas e deslocamento',
        itens: [
          'Ataque Extra, Classe de Armadura, Maestria em Arma, deslocamento e '
            + 'iniciativa saem da classe certa.',
          'Quando mais de uma classe oferece uma forma de calcular a Classe de '
            + 'Armadura, um seletor deixa escolher qual usar.',
        ],
      },
      {
        grupo: '❤️ Pontos de Vida e descansos',
        itens: [
          'Os Pontos de Vida e os Dados de Vida somam pelo dado de cada '
            + 'classe, com o valor cheio do primeiro nível na classe inicial.',
          'O Descanso Curto e o Descanso Longo restauram os recursos pela '
            + 'classe a que cada um pertence.',
        ],
      },
      {
        grupo: '✨ Magias',
        itens: [
          'Os espaços de magia seguem a tabela de Conjurador Multiclasse '
            + 'quando duas ou mais classes conjuram. A Magia de Pacto do Bruxo '
            + 'continua sendo reserva própria, que volta num Descanso Curto.',
          'A CD e o bônus de Ataque de Magia aparecem por classe, cada um com '
            + 'o atributo de conjuração da sua.',
          'A tela de Magias traz a lista, os truques e o limite de preparo de '
            + 'cada classe que conjura, com um seletor para alternar entre '
            + 'elas.',
          'Cada magia preparada sabe de qual classe é, e o contador de '
            + 'preparadas é o da classe ativa.',
          'A troca de magia do Descanso Longo vale por classe conjuradora, em '
            + 'modais separados que dizem de qual classe é cada troca.',
        ],
      },
      {
        grupo: '🎓 Proficiências',
        itens: [
          'Entrar numa classe nova concede o subconjunto reduzido de '
            + 'proficiências que o livro dá ao multiclasse, não o conjunto '
            + 'completo da classe inicial.',
          'O talento Conjurador Ritualista cresce junto com o personagem.',
        ],
      },
      {
        grupo: '🚧 O que ainda falta',
        itens: [
          'A troca de truque do Descanso Longo é uma só por personagem, mesmo '
            + 'com duas classes que conjuram: a ficha ainda não guarda de qual '
            + 'classe é cada truque conhecido.',
          'A lista de armas oferecida no modal de Maestria em Arma vem só da '
            + 'primeira classe do personagem.',
          'A ficha em PDF ainda não acompanha tudo que a multiclasse traz, e '
            + 'vai receber ajustes nas próximas versões.',
          'Multiclasse é um recurso novo e amplo. Se algo não bater com o '
            + 'livro, use o botão 🐛 para avisar — é o que faz a próxima '
            + 'versão sair melhor.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '❤️ Pontos de Vida',
        itens: [
          'A Resiliência Dracônica do Feiticeiro (subclasse Feitiçaria '
            + 'Dracônica) dava 2 Pontos de Vida A MAIS do que o livro concede: '
            + 'ela vale +N no nível N de Feiticeiro, e o app calculava N+2. '
            + 'TODO FEITICEIRO DRACÔNICO EXISTENTE VAI PERDER 2 PONTOS DE VIDA '
            + 'MÁXIMOS; o ajuste acontece sozinho ao abrir a ficha, sem nada '
            + 'para o jogador fazer.',
          'O livro garante no mínimo 1 Ponto de Vida POR NÍVEL, e o recálculo '
            + 'aplicava esse mínimo só ao total. Um personagem de Constituição '
            + 'muito baixa terminava com 1 Ponto de Vida em vez do que a regra '
            + 'concede — um Feiticeiro 5 com Constituição 1 dava 1 e passa a '
            + 'dar 5.',
        ],
      },
      {
        grupo: '⚔️ Ataques e salvaguardas',
        itens: [
          'A invocação Lâmina Sedenta do Bruxo concede Ataque Extra com a arma '
            + 'de pacto, e a ficha não a contava: um Bruxo 5 com a invocação '
            + 'mostrava 1 ataque em vez de 2. A Lâmina Devoradora (Bruxo 12) '
            + 'leva a 3 ataques, como o livro descreve.',
          'Mente Escorregadia (Ladino 15) passa a marcar de fato a '
            + 'proficiência em salvaguardas de Sabedoria e Carisma na grade da '
            + 'ficha. O texto da característica já aparecia; a grade nunca '
            + 'marcava nada.',
        ],
      },
      {
        grupo: '🖨️ Ficha impressa e PDF',
        itens: [
          'A ficha impressa sempre mostrava "0" de PV Temporário e sempre '
            + 'mostrava a reserva de Dados de Vida cheia, mesmo depois de '
            + 'gastar dados. Os dois campos passam a mostrar o valor real.',
          'O PDF sempre mostrava "0" de PV Temporário pelo mesmo motivo, e '
            + 'passa a mostrar o valor real.',
        ],
      },
    ],
  },
  {
    versao: '2.2.16',
    data: '2026-08-22',
    rotulo: 'Resplendor Sagrado',
    resumo: 'O botão que devolve o Resplendor Sagrado do Paladino do '
      + 'Juramento da Devoção voltou a funcionar.',
    correcoes: [
      {
        grupo: '🛡️ Paladino — Juramento da Devoção',
        itens: [
          'Restaurar o Resplendor Sagrado gastando um espaço de magia de '
            + '5º círculo não fazia nada: o clique falhava em silêncio e o '
            + 'espaço nunca era debitado. Agora o espaço é gasto e a '
            + 'característica volta a ficar disponível.',
        ],
      },
    ],
  },
  {
    versao: '2.2.15',
    data: '2026-08-22',
    rotulo: 'Atributos editáveis',
    resumo: 'O modo Manual voltou para a criação de personagem, e a ficha '
      + 'pronta ganhou uma edição livre de atributos — com o ajuste feito à '
      + 'mão ficando visível na própria caixa do atributo.',
    melhorias: [
      {
        grupo: '✏️ Modo Manual na criação',
        itens: [
          'A opção "Manual" da tela de atributos voltou a funcionar. Quem '
            + 'rola os dados na mesa, ou usa outro sistema para gerar os '
            + 'atributos, digita os seis valores direto — sem precisar do '
            + 'inspetor do navegador.',
          'Cada campo aceita de 1 até 20 menos o bônus do antecedente '
            + 'naquele atributo, de modo que o total nunca passa de 20.',
        ],
      },
      {
        grupo: '🖊️ Edição manual na ficha pronta',
        itens: [
          'O botão "Editar ficha" ganhou a opção "Edição manual (sem '
            + 'regras)": digite o valor final que o atributo deve ter, entre '
            + '1 e 20. O método usado na criação continua registrado, a um '
            + 'toque de distância.',
          'O que foi ajustado à mão aparece na ficha, embaixo do atributo, '
            + 'como "✏️ +1 manual" — e o detalhe completo (base, bônus de '
            + 'antecedente, nível e a parte manual) fica no toque sobre a '
            + 'marca.',
          'O ajuste manual sobrevive à subida de nível: o +1 do nível soma '
            + 'ao total sem virar +2 de marca manual.',
          'Editar Constituição move o PV máximo pela mesma regra do livro '
            + 'que a subida de nível já usava, e reverter a distribuição '
            + 'devolve os PV junto.',
        ],
      },
    ],
  },
  {
    versao: '2.2.14',
    data: '2026-08-21',
    rotulo: 'Truques, CD, salvaguardas',
    resumo: 'O contador de truques parou de cobrar os truques que o livro '
      + 'dá de graça, quem conjura pela subclasse voltou a ter CD de '
      + 'magia na ficha, e o Monge de nível 14 finalmente ficou '
      + 'proficiente em todas as salvaguardas.',
    correcoes: [
      {
        grupo: '✨ Contador de truques',
        itens: [
          'O truque do talento Telecinético deixou de contar no limite de '
            + 'truques da classe. Um Bardo de nível 4 com o talento via '
            + '"Truques 4 / 3" em vermelho, como se tivesse escolhido '
            + 'truque demais.',
          'O truque que o Mago Ilusionista ganha da subclasse também parou '
            + 'de contar — o livro diz, com todas as letras, que ele "não '
            + 'conta para o seu número de truques conhecidos".',
          'Mãos Mágicas do Trapaceiro Arcano continua contando, como antes: '
            + 'o livro a inclui nos três truques da subclasse.',
        ],
      },
      {
        grupo: '🎯 CD e ataque de magia',
        itens: [
          'Cavaleiro Místico e Trapaceiro Arcano passaram a mostrar "CD '
            + 'Magia" e "Atq. Magia" na ficha, na folha impressa e no PDF. '
            + 'Os dois conjuram desde o nível 3 e as caixas simplesmente '
            + 'não eram montadas para eles.',
          'A conta usa Inteligência, como o livro manda para as duas '
            + 'subclasses. Nenhuma ficha precisa ser refeita.',
        ],
      },
      {
        grupo: '🛡️ Salvaguardas do Monge',
        itens: [
          'Sobrevivente Disciplinado passou a conceder de fato a '
            + 'proficiência em todas as salvaguardas no nível 14. A ficha '
            + 'já mostrava o texto da característica, mas as salvaguardas '
            + 'continuavam sem o bônus de proficiência — só as duas da '
            + 'classe estavam marcadas.',
          'Vale na ficha, na folha impressa e no PDF, e vale para as '
            + 'fichas que já estão no nível 14 ou acima: a proficiência é '
            + 'calculada na hora, não precisa subir de nível de novo.',
        ],
      },
    ],
  },
  {
    versao: '2.2.13',
    data: '2026-08-20',
    rotulo: 'Nível 20, magias',
    resumo: 'O Monge de nível 20 voltou a ganhar os +4 em Destreza e '
      + 'Sabedoria, e quem tem magia por talento sem ser conjurador voltou '
      + 'a ver essas magias na ficha.',
    correcoes: [
      {
        grupo: '🧘 Nível 20 do Monge',
        itens: [
          'Corpo e Mente passou a somar os +4 em Destreza e Sabedoria, até '
            + 'o máximo de 25. A característica aparecia na ficha com o '
            + 'texto certo e não mexia em atributo nenhum.',
          'Fichas que já estão no nível 20 precisam refazer a última subida '
            + 'para receber o aumento — ele é aplicado no momento em que se '
            + 'sobe para o nível 20.',
        ],
      },
      {
        grupo: '✨ Magias vindas de talento',
        itens: [
          'A seção de Magias passou a aparecer para quem não é conjurador '
            + 'mas tem magia por outro caminho. Um Monge com Tocado Por '
            + 'Fadas tinha a magia escolhida e Passo Nebuloso guardadas na '
            + 'ficha, e a seção inteira não era montada — a ficha pulava de '
            + 'Traços de Espécie direto para o Inventário.',
          'Vale para Tocado Por Fadas, Tocado Pelas Sombras, Conjurador '
            + 'Ritualista, Telecinético e para as magias de legado de '
            + 'espécie. Nenhuma ficha precisa ser refeita: as magias já '
            + 'estavam gravadas, só não apareciam.',
        ],
      },
      {
        grupo: '🪟 Botão "+ Talento" da ficha',
        itens: [
          'A lista de talentos deixou de ficar aberta por cima da ficha '
            + 'depois de adicionar um talento que pede configuração '
            + '(atributo, magia, perícia). Ela continuava lá cobrindo tudo, '
            + 'e era preciso clicar em Cancelar para chegar à ficha que '
            + 'acabara de mudar.',
          'Cancelar a configuração continua devolvendo para a lista, e uma '
            + 'escolha faltando continua mantendo a tela aberta para você '
            + 'corrigir.',
        ],
      },
      {
        grupo: '📖 Texto das características',
        itens: [
          'Corpo e Mente (Monge) e Golpe de Sorte (Ladino) mostravam, '
            + 'coladas no fim da descrição, o título "Subclasses de …" e o '
            + 'parágrafo de abertura daquela seção do livro. Sobrou só o '
            + 'texto da característica.',
        ],
      },
    ],
  },
  {
    versao: '2.2.12',
    data: '2026-08-19',
    rotulo: 'Talentos de treinamento',
    resumo: 'Os talentos que dão treinamento com armadura, com armas '
      + 'Marciais e com Utensílios de Cozinheiro voltaram a dar de verdade. '
      + 'Antes eles entravam na lista de talentos e não mudavam mais nada '
      + 'na ficha.',
    correcoes: [
      {
        grupo: '🛡️ Treinamento que o talento promete',
        itens: [
          'Especialista em Armaduras Leves, Médias e Pesadas passaram a '
            + 'conceder o treinamento na ficha. Antes o talento era gravado '
            + 'e a linha "Armaduras:" continuava igual — um Mago com o '
            + 'talento seguia sem proficiência nenhuma, e cada peça de '
            + 'armadura continuava marcada como "Sem Prof" no inventário.',
          'Especialista em Armaduras Leves passou a dar também os Escudos, '
            + 'como o livro manda. Sem eles, Mestre em Escudos ficava '
            + 'inalcançável para toda classe que não nasce com escudo.',
          'A escada de talentos voltou a subir: pegar Armaduras Leves agora '
            + 'libera Armaduras Médias, que libera Pesadas. Antes ela travava '
            + 'no primeiro degrau, porque o pré-requisito olhava um campo '
            + 'diferente do que o talento preenchia.',
          'Treinamento com Armas Marciais e Chef tinham o mesmo defeito e '
            + 'foram corrigidos junto.',
          'O Bardo do Colégio da Bravura, que já recebia treinamento com '
            + 'armas Marciais, armadura Média e Escudos pela subclasse, '
            + 'voltou a poder usar isso como pré-requisito de talento.',
          'Fichas já salvas recebem o treinamento sozinhas ao abrir — não '
            + 'precisa refazer o personagem.',
        ],
      },
    ],
  },
  {
    versao: '2.2.11',
    data: '2026-08-19',
    rotulo: 'Pactos do Bruxo',
    resumo: 'Os três Pactos do Bruxo voltaram a ser o que a edição de 2024 diz '
      + 'que são: invocações místicas comuns. Dá para levar mais de um, '
      + 'limitado só pela quantidade de invocações do seu nível.',
    correcoes: [
      {
        grupo: '🔮 Mais de um Pacto, como manda o livro',
        itens: [
          'Marcar o Pacto do Tomo desmarcava sozinho o Pacto da Lâmina que '
            + 'você já tinha — sem aviso nenhum. Era a regra de 2014 (a '
            + '"Dádiva de Pacto", que mandava escolher UMA) sobrevivendo no '
            + 'app: em 2024 os três pactos são invocações como as outras, sem '
            + 'pré-requisito e sem exclusividade entre elas.',
          'As invocações que EXIGEM um pacto passaram a olhar tudo que você '
            + 'escolheu. Quem tinha Pacto da Corrente e Pacto da Lâmina ao '
            + 'mesmo tempo via a Lâmina Sedenta ser recusada com "requer Pacto '
            + 'da Lâmina", mesmo com a Lâmina em mãos.',
          'As dádivas dos DOIS pactos aparecem na ficha. Antes só valiam as do '
            + 'primeiro pacto da lista: quem tinha Corrente e Tomo perdia o '
            + 'Livro das Sombras da tela, junto com o botão de escolher os '
            + 'truques e rituais dele.',
          'Fichas antigas entram sozinhas no formato novo — o pacto que você '
            + 'já tinha escolhido continua onde estava, agora contado como a '
            + 'invocação que ele é.',
        ],
      },
    ],
  },
  {
    versao: '2.2.10',
    data: '2026-08-19',
    rotulo: 'Magias personalizadas',
    resumo: 'O gatilho da Reação e o marcador de Ritual das magias que você '
      + 'cadastra pararam de sumir, conjurar de graça voltou a valer os '
      + 'efeitos da magia, e o Campeão finalmente escolhe o Estilo de Luta '
      + 'do nível 7 pela ficha.',
    melhorias: [
      {
        grupo: '⚔️ Estilo de Luta Adicional (Campeão)',
        itens: [
          'O Campeão de nível 7 ganha outro Estilo de Luta, e agora dá para '
            + 'escolher (e trocar) direto na ficha, no próprio cartão da '
            + 'característica. Antes o cartão só mostrava o texto do livro: '
            + 'quem já estava no nível 7 não tinha onde escolher.',
          'O estilo escolhido vale de verdade: o Defensivo, por exemplo, '
            + 'passou a somar +1 de CA mesmo quando é o estilo ADICIONAL — '
            + 'antes só o primeiro estilo da lista contava.',
        ],
      },
      {
        grupo: '🛡️ Item personalizado: CA que o item DEFINE',
        itens: [
          'Campo novo "CA Base", ao lado do "Bônus CA". O bônus SOMA (+1, +2); '
            + 'a CA base DEFINE — é o número que a armadura da sua mesa traz '
            + 'escrito ("CA 20"). Antes só existia o campo de bônus, e digitar '
            + '20 ali somava 20 à sua CA em vez de fixá-la.',
          'A CA base é um piso: um item de CA base menor que a sua CA atual não '
            + 'piora nada. E escudo, Estilo de Luta Defensivo, bônus de itens e '
            + 'efeitos mágicos continuam somando por cima, como somam sobre '
            + 'armadura do livro.',
          'A CA base não soma Destreza (o número digitado é a CA, como nas '
            + 'armaduras Pesadas), e o campo existe igual no criador e na ficha.',
        ],
      },
      {
        grupo: '🎒 Item personalizado sem teto',
        itens: [
          'O bônus de CA e o de ataque de item personalizado não têm mais '
            + 'limite. Uma armadura lendária da sua mesa com CA 20 era '
            + 'recusada inteira pelo formulário (o limite era -5 a +5), e o '
            + 'item não chegava a ser gravado — daí a impressão de que a CA '
            + 'não estava sendo contada.',
          'Com o item gravado e EQUIPADO, o bônus entra na CA normalmente.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '✨ Magias personalizadas',
        itens: [
          'O gatilho da Reação sumia ao salvar: o campo aparecia, você '
            + 'escrevia, e o texto não era gravado em lugar nenhum. Agora o '
            + 'gatilho fica junto do tempo de conjuração ("Reação, quando..."), '
            + 'que é o formato que a própria tela de edição já sabia ler.',
          'O selo de Ritual não aparecia no grimório do Mago para magia que '
            + 'você mesmo cadastrou — e o botão de conjurar como Ritual também '
            + 'não. A tela só sabia reconhecer ritual das magias do acervo.',
          'Abrir uma magia personalizada de Ritual para editar desmarcava '
            + 'sozinho a caixa "Pode ser conjurada como Ritual", e salvar '
            + 'qualquer outra alteração apagava o Ritual.',
        ],
      },
      {
        grupo: '🪄 Conjurar sem gastar espaço',
        itens: [
          'A Maestria de Magias (nível 18) e a Assinatura Mágica (nível 20) do '
            + 'Mago só mostravam um aviso na tela: conjurar Armadura Arcana '
            + 'por elas não mexia na CA. Agora passam pelo mesmo caminho da '
            + 'conjuração normal — efeito, alvo e Concentração — sem gastar '
            + 'espaço de magia.',
        ],
      },
      {
        grupo: '🥋 Dado de Artes Marciais do Monge',
        itens: [
          'A ficha mostrava "d16" no lugar de "1d6" (e "d110" no nível 11): a '
            + 'leitura da tabela colava a quantidade nas faces do dado. O '
            + 'número errado também aparecia na cura da Integridade Corporal.',
        ],
      },
    ],
  },
  {
    versao: '2.2.9',
    data: '2026-08-19',
    rotulo: 'Rituais e preparo',
    resumo: 'Magias com o marcador Ritual agora podem ser conjuradas sem '
      + 'gastar espaço, e trocar magia passou a valer igual para toda classe: '
      + 'uma no descanso, quantas quiser ao subir de nível.',
    melhorias: [
      {
        grupo: '📜 Conjurar como Ritual',
        itens: [
          'As 31 magias com o marcador Ritual ganharam o botão "Ritual" na '
            + 'ficha, que conjura sem gastar espaço de magia. Antes isso só '
            + 'existia para magia que você mesmo tivesse cadastrado à mão: um '
            + 'Mago com Detectar Magia preparada tinha de gastar um espaço, ou '
            + 'não conjurava.',
          'O botão "Ritual" do grimório do Mago dizia "conjurar sem gastar '
            + 'espaço" e não conjurava nada — só mostrava um aviso na tela. '
            + 'Agora funciona de verdade.',
          'A Concentração vale igual na versão Ritual: o que muda é só o '
            + 'espaço de magia, que não é gasto.',
        ],
      },
      {
        grupo: '🏷️ Selos na escolha de magia',
        itens: [
          'Na tela de escolher magias, o selo "Conc." não aparecia em 79 '
            + 'opções que exigem Concentração, e o selo de componente caro '
            + 'faltava em outras 81 — sempre nas magias que têm mais de um '
            + 'marcador, como Detectar Magia (Concentração e Ritual).',
          'O selo de Concentração passou a vir da duração da própria magia, '
            + 'que é o que o livro imprime.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🎯 Avisos de Concentração',
        itens: [
          'Mover Terra exige Concentração e o app não avisava — você podia '
            + 'manter outra magia de Concentração ativa junto, o que o livro '
            + 'não permite.',
          'Projeção Astral, Criação, Sugestão em Massa e Piscar apareciam '
            + 'marcadas como Concentração sem precisarem.',
          'Pele-Casca ocupava a vaga de Concentração ao ser conjurada, '
            + 'bloqueando outra magia. A duração dela é "1 hora", sem '
            + 'Concentração nenhuma.',
        ],
      },
      {
        grupo: '🔢 Magia no círculo errado',
        itens: [
          'De Carne para Pedra é magia de 6º círculo e aparecia entre as de 5º '
            + 'para o Druida. Um Druida de nível 9 podia prepará-la dois '
            + 'níveis antes da hora.',
        ],
      },
      {
        grupo: '🔒 Magias que você sempre tem preparadas',
        itens: [
          'Um Mago de nível 18 ou 20 podia trocar fora, na subida de nível, as '
            + 'magias de Maestria de Magias e Assinatura Mágica — que o livro '
            + 'diz que ele sempre tem preparadas.',
          'Mãos Mágicas aparecia como truque trocável na subida de nível. O '
            + 'livro deixa trocar os truques da subclasse "exceto Mãos '
            + 'Mágicas", e o Descanso Longo já a protegia.',
          'As magias das Descobertas Mágicas do Colégio do Conhecimento '
            + 'estavam ocupando vagas do seu limite de preparadas. O livro diz '
            + 'que você sempre as tem preparadas, então elas não contam.',
          'A tela de subida de nível oferecia trocar essas magias, o que '
            + 'nenhuma delas permite.',
        ],
      },
      {
        grupo: '🌙 Trocar magia e truque: a mesma regra para todos',
        itens: [
          'A troca dependia da classe de um jeito que ninguém tinha decidido: '
            + 'Clérigo, Druida, Mago, Guardião e Paladino abriam a lista '
            + 'INTEIRA no Descanso Longo, e Bardo, Bruxo e Feiticeiro não '
            + 'tinham troca de magia nenhuma ali.',
          'Agora vale o mesmo para toda classe conjuradora: no Descanso Longo '
            + 'você troca UMA magia e UM truque.',
          'E ao subir de nível você troca QUANTAS quiser — magias e truques. '
            + 'Escolha uma troca, use o botão "+ Adicionar outra troca" e '
            + 'monte quantas precisar; cada uma aparece numa lista, com um '
            + '"desfazer". Antes o assistente aplicava uma só.',
          'A Memorizar Magia do Mago (nível 5) dizia trocar 1 magia preparada '
            + 'por outra do livro, e abria a lista inteira — dava para remontar '
            + 'tudo num Descanso Curto. Agora troca uma, como o texto diz.',
          'A janela de troca dizia "1 magia conhecida" mesmo para quem prepara '
            + 'magias, como o Guardião e o Paladino.',
          'Numa troca, o Mago podia acabar preparando magia que não está no '
            + 'livro dele. Agora a lista de substitutas vem do grimório, como '
            + 'já acontecia na subida de nível.',
        ],
      },
    ],
  },
  {
    versao: '2.2.8',
    data: '2026-08-18',
    rotulo: 'Traços por nível',
    resumo: 'O Draconato passa a ser avisado quando ganha o Voo Dracônico, e '
      + 'os traços de espécie mostram o texto do livro.',
    correcoes: [
      {
        grupo: '🐉 Avisos de traço de espécie',
        itens: [
          'Um Draconato que chegava ao nível 5 ganhava o Voo Dracônico, mas a '
            + 'tela de subida de nível não avisava nada — o traço só aparecia '
            + 'para quem abrisse a ficha depois e reparasse na lista.',
          'Agora ele é anunciado como já eram a Revelação Celestial do Aasimar '
            + '(nível 3) e a Forma Grande do Golias (nível 5).',
          'O aviso passou a mostrar o texto do livro. Antes, dois desses traços '
            + 'exibiam um resumo curto escrito à mão, que dizia menos do que a '
            + 'regra real.',
        ],
      },
    ],
  },
  {
    versao: '2.2.7',
    data: '2026-08-18',
    rotulo: 'Escolhas de subclasse',
    resumo: 'A subida de nível passou a pedir as escolhas que a sua subclasse '
      + 'exige, e a conceder o que ela dá de graça.',
    melhorias: [
      {
        grupo: '🎯 Escolhas que a subclasse exige',
        itens: [
          'Doze características de subclasse pediam uma escolha no livro e o '
            + 'app nunca perguntava nada: você terminava o nível sem aviso e '
            + 'sem o benefício. Agora a subida de nível mostra um card para '
            + 'cada uma, com as opções certas.',
          'Entre elas: as 3 perícias do Colégio do Conhecimento, a ferramenta '
            + 'e a perícia do Estudioso da Guerra, a perícia do Glamour '
            + 'Transcendental, o Estilo de Luta Adicional do Campeão, a Presa '
            + 'do Caçador, as Táticas Defensivas, o Companheiro Primal, o '
            + 'Aspecto dos Selvagens e a Afinidade Elemental.',
          'O Estilo de Luta Adicional do Campeão agora funciona de verdade: '
            + 'antes, mesmo escolhido, ele não aplicava efeito nenhum.',
        ],
      },
      {
        grupo: '🎁 O que a subclasse dá sem perguntar',
        itens: [
          'Cinco características concedem algo automaticamente no livro, e o '
            + 'app não concedia: Treinamento Marcial (Colégio da Bravura), '
            + 'Implementos de Misericórdia, Ferramentas de Assassino, Mente de '
            + 'Ferro (Vigilante das Sombras) e Ilusões Aprimoradas.',
          'Agora as proficiências e o truque entram na ficha ao subir de nível, '
            + 'sem você precisar fazer nada.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '📋 Habilidades na seção certa da ficha',
        itens: [
          'Trinta e cinco características apareciam na seção errada da ficha. '
            + 'Ataque Extra, Maestria em Arma e Defesa sem Armadura estavam em '
            + '"Habilidades Ativas" mesmo sem custar nada; Esquiva Sobrenatural, '
            + 'Queda Lenta e Golpe Astuto estavam em "Passivas" mesmo custando '
            + 'sua Reação ou dados.',
          'Algumas ainda ganhavam um botão de uso que o livro não prevê: a '
            + 'Fúria Implacável do Bárbaro mostrava "Usar / Esgotado" com 2 '
            + 'usos, e a Maestria em Arma exibia selo de "recarrega no Descanso '
            + 'Longo" — nenhuma das duas se esgota.',
        ],
      },
      {
        grupo: '🌿 Magias do Círculo da Terra',
        itens: [
          'Um Druida do Círculo da Terra recebia as magias dos QUATRO terrenos '
            + 'somadas — 24 magias até o nível 9, onde o livro concede 6 — e '
            + 'nunca era perguntado qual terreno havia escolhido.',
          'Agora o app pergunta o terreno na subida de nível e concede só as '
            + 'magias daquele terreno.',
        ],
      },
    ],
  },
  {
    versao: '2.2.6',
    data: '2026-08-18',
    rotulo: 'Magias de subclasse',
    resumo: 'Quatro subclasses que nunca recebiam as magias concedidas pelo '
      + 'livro passaram a recebê-las.',
    correcoes: [
      {
        grupo: '🌙 Magias que a subclasse concede',
        itens: [
          'Um Druida de Círculo da Lua, do Mar ou das Estrelas, e um Guardião '
            + 'Vigilante das Sombras, nunca recebiam as magias que a própria '
            + 'subclasse concede — chegavam ao nível 20 sem nenhuma delas.',
          'Agora as magias entram na ficha no nível certo: o Círculo da Lua '
            + 'recebe Curar Ferimentos, Fagulha Estelar e Raio Lunar já no '
            + 'nível 3, e assim por diante em cada nível de concessão.',
          'O Paladino de Juramento da Vingança era a única das quatro trilhas '
            + 'que não listava as magias do juramento no resumo da subida de '
            + 'nível; agora aparece como as outras três.',
        ],
      },
    ],
  },
  {
    versao: '2.2.5',
    data: '2026-08-18',
    rotulo: 'Descanso do Paladino',
    resumo: 'O Paladino volta a recuperar os recursos da sua subclasse no '
      + 'descanso — três das quatro trilhas de Juramento nunca recuperavam.',
    correcoes: [
      {
        grupo: '🛡️ Recursos de Juramento no descanso',
        itens: [
          'Um Paladino de Juramento da Glória, da Devoção ou da Vingança '
            + 'gastava os recursos da subclasse e o descanso não os '
            + 'devolvia: o contador continuava marcando tudo como gasto e o '
            + 'botão seguia desabilitado, por mais que você descansasse.',
          'Afetava Defesa Gloriosa e Lenda Viva (Glória), Resplendor Sagrado '
            + 'e Arma Sagrada (Devoção) e Anjo Vingador (Vingança). Juramento '
            + 'dos Anciões era a única trilha que funcionava.',
          'Agora as quatro trilhas recuperam normalmente, no Descanso Curto e '
            + 'no Longo. Se o seu Paladino estava com recursos presos como '
            + 'gastos, basta descansar uma vez para eles voltarem.',
        ],
      },
    ],
  },
  {
    versao: '2.2.4',
    data: '2026-08-18',
    rotulo: 'Relatar problemas',
    resumo: 'Relato de problemas agora pelo GitHub, e fichas recebidas de '
      + 'outras pessoas passaram a ser tratadas com segurança.',
    melhorias: [
      {
        grupo: '🐛 Relatar problema pelo GitHub',
        itens: [
          'O botão 🐛 do topo agora abre os formulários do projeto no '
            + 'GitHub: um para relatar problema e outro para sugerir '
            + 'melhoria. O formulário já pergunta o que costuma faltar '
            + '(o que você fez, o que esperava, qual aparelho).',
          'O link já vai com a sua versão preenchida — você não precisa '
            + 'procurar o número no topo da tela.',
          'Dá para ver o que já foi relatado antes de abrir um relato novo, '
            + 'e comentar no de alguém em vez de repetir.',
          'Quem não tem conta no GitHub continua com os contatos pelo '
            + 'Reddit, no mesmo lugar.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🔒 Fichas recebidas de outras pessoas',
        itens: [
          'Um personagem importado podia trazer, escondido nos campos de '
            + 'texto — nome, aparência, notas, descrição de item, foto —, '
            + 'conteúdo que o app interpretava como parte da própria '
            + 'página em vez de como texto.',
          'Agora todo campo preenchido por você (ou por quem te mandou a '
            + 'ficha) aparece como texto, e só. Nada muda no que você vê: '
            + 'os textos continuam iguais.',
          'Isso vale na tela inicial, na ficha, na edição, na criação de '
            + 'personagem e no inventário.',
        ],
      },
      {
        grupo: '🧭 Endereços inválidos',
        itens: [
          'Alguns endereços digitados à mão deixavam a tela em branco em '
            + 'vez de mostrar "Página não encontrada". Agora caem na tela '
            + 'de erro, como deveriam.',
        ],
      },
    ],
  },
  {
    versao: '2.2.3',
    data: '2026-08-17',
    rotulo: 'Foto no PDF',
    resumo: 'A foto do personagem no PDF e na impressão, e os recursos do '
      + 'Mago à vista na ficha.',
    melhorias: [
      {
        grupo: '🖼️ Foto na ficha impressa e no PDF',
        itens: [
          'A foto que você carrega na ficha agora sai no PDF do botão '
            + '"Gerar PDF", ao lado do nome, no cabeçalho.',
          'Sai também na impressão direta do navegador, no mesmo lugar.',
          'Quem não tem foto continua com o cabeçalho como era, sem moldura '
            + 'vazia ocupando espaço.',
        ],
      },
      {
        grupo: '📖 Recursos do Mago à vista',
        itens: [
          'O painel do topo da ficha passou a mostrar QUAIS magias você '
            + 'escolheu para Maestria de Magias e Assinatura Mágica — antes '
            + 'os botões diziam só "Assinatura 1" e "Assinatura 2", e a '
            + 'escolha ficava escondida dentro do card recolhido.',
          'A Maestria de Magias ganhou os botões para conjurar as duas magias '
            + 'sem gastar espaço, à vontade. Antes só existia uma frase '
            + 'explicando a regra.',
          'Quando ainda não há magia escolhida, o painel avisa e leva direto '
            + 'para a tela de escolha.',
        ],
      },
    ],
  },
  {
    versao: '2.2.2',
    data: '2026-08-17',
    rotulo: 'Mago e Bárbaro',
    resumo: 'Correções da 2.2.1: as duas assinaturas mágicas do Mago, e a '
      + 'reserva de d12 do Bárbaro Fanático voltando no Descanso Longo.',
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Assinatura Mágica: dava para marcar a MESMA magia nas duas vagas, '
            + 'e o resultado ficava com uma assinatura só — parecia que o app '
            + 'deixava escolher apenas 1. Agora, ao escolher uma magia, ela '
            + 'fica bloqueada na outra vaga.',
          'Bárbaro Trilha do Fanático: a reserva de d12 do Campeão dos Deuses '
            + 'não voltava em Descanso Longo nenhum. Como o app também não '
            + 'tinha outro jeito de recuperar esses dados, na prática a '
            + 'reserva era de uso único por personagem.',
        ],
      },
    ],
  },
  {
    versao: '2.2.1',
    data: '2026-08-16',
    rotulo: 'Subclasses conjuradoras',
    resumo: 'O Trapaceiro Arcano e o Cavaleiro Místico finalmente recebem '
      + 'magias e espaços ao chegar no nível 3.',
    melhorias: [
      {
        grupo: '✋ Mãos Mágicas automática',
        itens: [
          'O Trapaceiro Arcano recebe Mãos Mágicas junto com a Conjuração, '
            + 'como manda o livro, e escolhe só os outros 2 truques. Ela '
            + 'conta no seu limite de truques e não pode ser trocada.',
        ],
      },
      {
        grupo: '📖 Mago: as magias agora são escolhidas',
        itens: [
          'Assinatura Mágica (nível 20) pergunta QUAIS são as suas duas '
            + 'magias de 3º círculo. Antes havia só os botões "Assinatura 1" '
            + 'e "Assinatura 2", sem nunca escolher a magia; agora cada botão '
            + 'tem o nome da sua magia.',
          'Maestria de Magias (nível 18) pede a magia de 1º e a de 2º círculo '
            + 'do seu livro (só as de tempo de conjuração "Ação", como o livro '
            + 'exige). Antes não pedia nada.',
          'As magias das duas características entram como sempre preparadas e '
            + 'não ocupam vaga do seu limite de magias preparadas.',
          'Memorizar Magia (nível 5) aparece no Descanso Curto, com o botão '
            + 'para trocar 1 magia preparada por outra do seu livro. Antes era '
            + 'só um texto na ficha.',
        ],
      },
      {
        grupo: '🩹 Fichas que já estavam sem magia',
        itens: [
          'Quem já tinha subido para o nível 3 e ficou sem nada agora vê, na '
            + 'seção Magias, quantas vagas de truque e de magia conhecida '
            + 'estão em aberto, com um botão para escolher cada uma.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Ao escolher Trapaceiro Arcano ou Cavaleiro Místico no nível 3, a '
            + 'subida de nível não mostrava nenhuma tela de magias: o '
            + 'personagem chegava ao nível 3 sem truque e sem magia nenhuma. '
            + 'Agora a tela aparece assim que a subclasse é escolhida, já com '
            + 'a lista de Mago.',
          'O Trapaceiro Arcano não ganhava espaço de magia nenhum ao subir de '
            + 'nível, e o Cavaleiro Místico só ganhava a partir do nível 4.',
          'No modal "Consultar Magias" do Trapaceiro Arcano, os contadores '
            + 'mostravam "0/0" e a lista inteira aparecia bloqueada.',
          'O botão "Definir Maestrias" do Ladino não abria nada (nem pela '
            + 'ficha, nem pelo "Trocar Maestrias" do Descanso Longo): a tela '
            + 'quebrava ao ler as propriedades da arma.',
          'A lista de maestrias do Ladino deixava de fora as armas Marciais '
            + 'de propriedade Leve, como a Besta de Mão, que ele tem '
            + 'proficiência para usar.',
        ],
      },
    ],
  },
  {
    versao: '2.2.0',
    data: '2026-08-14',
    rotulo: 'Seletor de itens',
    resumo: 'A tela de adicionar item ficou igual na criação e na ficha — e as '
      + 'duas ganharam o que só uma tinha.',
    melhorias: [
      {
        grupo: '🎒 Uma tela só para adicionar item',
        itens: [
          'Na criação de personagem, os botões "+ Arma", "+ Armadura" e '
            + '"+ Item" viraram um só: "+ Item", com as categorias Armas, '
            + 'Armaduras, Consumíveis, Munição e Equipamento — a mesma tela '
            + 'que a ficha já usava.',
          'Munição (flechas, virotes, agulhas, balas) agora existe na criação. '
            + 'Antes não havia como adicionar nenhuma antes de terminar o '
            + 'personagem.',
          'Dá para gastar o ouro inicial durante a criação: o "💰 Comprar" '
            + 'desconta da carteira. Ele começa desligado.',
          'Na criação, agora dá para escolher a quantidade, e itens repetidos '
            + 'se agrupam em vez de virar várias linhas.',
        ],
      },
      {
        grupo: '🔎 Achar o item certo ficou mais fácil',
        itens: [
          'A ficha ganhou o filtro de armas (Todas, Proficientes, Simples, '
            + 'Marcial), que só existia na criação.',
          'As armaduras ganharam filtro por tipo (Leve, Média, Pesada) nas '
            + 'duas telas.',
          'Armadura que exige mais Força do que você tem agora aparece '
            + 'marcada com um aviso — em vez de você descobrir depois. '
            + 'Continua sendo possível pegá-la.',
          'A busca deixou de olhar só o nome: procurar por "acuidade", '
            + '"versátil" ou "1d8" agora encontra.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'As 20 flechas do equipamento inicial do Guardião e do Ladino '
            + 'entravam sem peso e não contavam na sua carga.',
          'Na criação, itens do inventário mostravam menos detalhe que na '
            + 'ficha: escudo aparecia sem a CA e arma sem as propriedades.',
        ],
      },
    ],
  },
  {
    versao: '2.1.1',
    data: '2026-08-13',
    rotulo: 'Talentos na ficha',
    resumo: 'Talento adicionado pelo "+ Talento" passa a valer na hora, e '
      + 'conjuradores podem trocar truque e magia em mais situações.',
    melhorias: [
      {
        grupo: '🔄 Trocar truque e magia',
        itens: [
          'No Descanso Longo, qualquer classe conjuradora agora pode trocar '
            + '1 truque por outro da lista da classe. Antes essa troca só '
            + 'existia na subida de nível.',
          'Ao subir de nível, a troca de 1 magia passou a aparecer também '
            + 'para Clérigo, Druida, Guardião, Mago e Paladino, e para o '
            + 'Cavaleiro Místico e o Trapaceiro Arcano. Antes era só para '
            + 'Bardo, Bruxo e Feiticeiro.',
          'O Mago troca a magia dentro do próprio grimório — não dá para '
            + 'preparar uma magia que não está no livro dele.',
        ],
      },
      {
        grupo: '✋ Telecinético',
        itens: [
          'Quem já conhece Mãos Mágicas e pega o talento Telecinético agora '
            + 'escolhe outro truque da lista de Mago no lugar. Antes o '
            + 'talento não concedia truque nenhum a esse personagem — o caso '
            + 'mais comum é o Trapaceiro Arcano, que já vem com Mãos Mágicas.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'Talento adicionado pelo botão "+ Talento" da ficha não aplicava '
            + 'nenhum efeito até recarregar a página. O Alerta não somava o '
            + 'bônus na Iniciativa; o mesmo valia para a CA (Mestre em '
            + 'Armaduras Médias), o deslocamento (Velocista, Dádiva da '
            + 'Velocidade), a maestria extra do Mestre das Armas, o painel do '
            + 'Sortudo e as CDs de Envenenador e Telecinético.',
          'Em listas longas dentro de uma janela — o "Adicionar Talento", por '
            + 'exemplo — o círculo de seleção de um card aparecia solto por '
            + 'cima dos botões Cancelar/Adicionar e do "X" de fechar. Além de '
            + 'feio, o toque nesse ponto não chegava ao botão.',
        ],
      },
    ],
  },
  {
    versao: '2.1.0',
    data: '2026-08-13',
    rotulo: 'Cards de escolha',
    resumo: 'Todas as escolhas viraram cards: dá para ler o que cada opção faz '
      + 'antes de escolher.',
    melhorias: [
      {
        grupo: '🎴 Escolher ficou mais fácil',
        itens: [
          'Talentos, estilos de luta, maestrias, manobras, magias e truques '
            + 'agora aparecem em cards, com o nome por extenso e um resumo. '
            + 'Antes eram listas e caixinhas sem explicação.',
          'Cada card tem "ver detalhes", que abre a descrição completa numa '
            + 'janela — sem empurrar o resto da tela para baixo.',
          'Listas grandes ganharam busca e filtros rápidos.',
          'Ao escolher perícia, agora aparece o atributo que ela usa.',
          'Os botões de cancelar e confirmar ficam fixos no rodapé, sem '
            + 'precisar rolar até o fim.',
          'Na subida de nível, escolher um talento recolhe a lista e deixa à '
            + 'vista o que ainda falta preencher.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Correções',
        itens: [
          'O talento Conjurador Ritualista não deixava escolher as magias '
            + 'rituais: a lista aparecia vazia e não dava para concluir.',
          '"Ver detalhes" às vezes abria mais de uma janela ao mesmo tempo.',
        ],
      },
    ],
  },
  {
    versao: '2.0.1',
    data: '2026-08-12',
    rotulo: 'Perícias na criação',
    resumo: 'Corrige a criação de personagem quando a classe e o antecedente '
      + 'disputam as mesmas perícias.',
    melhorias: [],
    correcoes: [
      {
        grupo: '🐛 Criação de personagem',
        itens: [
          'A criação podia travar de vez na etapa de atributos: quando as '
            + 'escolhas do antecedente tomavam as perícias de que a classe '
            + 'ainda precisava, sobravam menos opções do que o exigido e o '
            + 'botão de avançar nunca aceitava. Acontecia, por exemplo, com '
            + 'Clérigo e o antecedente Nobre, e não havia nada na tela '
            + 'explicando o motivo — só trocar de antecedente resolvia.',
          'A mesma perícia podia entrar duas vezes na ficha, uma pela classe e '
            + 'outra pelo antecedente, desperdiçando uma das escolhas da '
            + 'classe. A lista de perícias da classe agora só oferece o que '
            + 'você ainda não tem.',
          'As escolhas livres (talento Habilidoso, Hábil do Humano e Memória '
            + 'Kenku) deixaram de oferecer a última perícia de que a lista da '
            + 'classe ainda precisa, para que a classe nunca fique sem opções.',
          'O talento Habilidoso concedido por um antecedente oferecia as '
            + 'próprias perícias daquele antecedente (História e Persuasão, no '
            + 'Nobre), deixando gastar uma das três escolhas sem ganhar nada.',
          'As perícias do antecedente passaram a entrar na ficha assim que o '
            + 'antecedente é confirmado; antes só entravam depois que o '
            + 'jogador marcasse alguma perícia da classe.',
        ],
      },
    ],
  },
  {
    versao: '2.0.0',
    data: '2026-08-08',
    rotulo: 'Primeira versão',
    resumo: 'Primeira versão com numeração própria. Reúne tudo que mudou desde '
      + 'a reorganização interna do site.',
    melhorias: [
      {
        grupo: '✨ Confiabilidade das regras',
        itens: [
          'O site passou a ser conferido automaticamente contra o livro, e não '
            + 'só comparado com a versão antiga — erros que existiam nos dois '
            + 'lados passaram a aparecer.',
          'A conferência cobre talentos, antecedentes, as fórmulas da ficha e '
            + 'as 12 classes nos 20 níveis, sem amostragem.',
        ],
      },
      {
        grupo: '📴 Uso offline',
        itens: [
          'Todos os módulos do site passaram a ficar disponíveis offline. '
            + 'Antes, só 18,3% ficavam, e o site podia falhar sem internet.',
        ],
      },
      {
        grupo: '🧭 Notas de versão',
        itens: [
          'O site passou a ter numeração própria, controlada manualmente, e '
            + 'esta tela de notas para acompanhar o que muda a cada versão.',
        ],
      },
    ],
    correcoes: [
      {
        grupo: '🐛 Talentos',
        itens: [
          'Habilidoso, Artifista e Músico não abriam as opções de escolha ao '
            + 'serem adicionados pelo botão "+ Talento" da ficha — o talento '
            + 'era gravado sem conceder nenhuma proficiência.',
          'Mestre das Armas não oferecia a escolha de arma que o livro exige.',
          'Adepto Elemental oferecia tipos de dano com nomes errados '
            + '(Frio/Fogo/Trovão no lugar de Gélido/Ígneo/Trovejante).',
          'Analítico oferecia Medicina no lugar de Percepção.',
          'Adepto Elemental, Analítico e Mente Aguçada deixavam concluir a '
            + 'subida de nível sem preencher a escolha obrigatória.',
          'Talentos deixaram de reoferecer escolhas que não concederiam nada '
            + '— proficiência que o personagem já tem, por exemplo.',
        ],
      },
      {
        grupo: '🐛 Antecedentes',
        itens: [
          'A ferramenta ou instrumento concedido pelo antecedente nunca virava '
            + 'proficiência de verdade no personagem.',
          'O item do pacote de equipamento descrito como "o mesmo que acima" '
            + 'entrava no inventário com esse texto, em vez da ferramenta que '
            + 'o jogador escolheu.',
        ],
      },
      {
        grupo: '🐛 Classes e subida de nível',
        itens: [
          'O Guerreiro agora pode trocar o Estilo de Luta ao subir de nível, '
            + 'como o livro permite.',
          'O Ladino recebe a Especialização em mais duas perícias no nível 6.',
          'O Ladino passou a ter proficiência com armas Marciais de propriedade '
            + 'Leve, e não só Acuidade — na prática, a Besta de Mão deixou de '
            + 'aparecer como "Sem Prof".',
          'O Clérigo Taumaturgo e o Druida Xamã recebem o truque extra também '
            + 'na ficha e no grimório; antes a ficha mostrava "Truques: 4/3" e '
            + 'bloqueava a escolha.',
          'O card de subida de nível e a ficha do Clérigo no nível 3 exibiam '
            + '"Subclasse de Clérigo"; o texto correto (como na tabela do '
            + 'livro) é "Subclasse Clérigo".',
        ],
      },
      {
        grupo: '🐛 Estilos de Luta',
        itens: [
          'Cinco dos dez Estilos de Luta não mostravam efeito nenhum na ficha, '
            + 'porque o nome gravado e o nome exibido eram vocabulários '
            + 'diferentes.',
          'Combate com Armas Grandes exibia a regra antiga ("re-rolar 1 ou 2") '
            + 'em vez da atual ("tratar 1 ou 2 como 3").',
          'Combate com Armas Grandes e Combate com Duas Armas não indicavam o '
            + 'benefício em arma nenhuma da ficha.',
          'Luta às Cegas descrevia um alcance que o livro não concede.',
        ],
      },
      {
        grupo: '🐛 Magias',
        itens: [
          'O Mago deixava de conseguir copiar magias de círculos mais altos '
            + 'para o grimório quando o 1º e o 2º círculo já somavam muitas '
            + 'opções — o círculo simplesmente não aparecia na lista, mesmo '
            + 'com espaço de magia disponível para ele.',
        ],
      },
    ],
  },
];
