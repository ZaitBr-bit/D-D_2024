// ============================================================
// A tabela "Magias Preparadas por Classe" do livro, e a regra das magias
// sempre preparadas.
//
// Magias.md:19-28 -- tabela com duas colunas por classe: "Altere Quando
// Você…" e "Número de Magias". São as duas únicas variáveis da regra.
//
// ATENÇÃO AO LER ESTE ARQUIVO: desde 2026-08-19 o app NÃO segue esta tabela,
// e isso é decisão do dono do produto, não bug. A regra que o app aplica está
// em DECISAO_PRODUTO, mais abaixo, e cada diferença entre as duas está
// declarada em AFASTAMENTOS_DO_LIVRO com o motivo. A tabela do livro continua
// aqui porque é ela que dá sentido à comparação -- sem ela, "o app faz X"
// seria o oráculo medindo a própria saída.
//
// Magias.md:41 -- "Se você também tiver uma lista de magias preparadas que
// pode alterar, uma magia que você sempre tem preparada não conta no número
// de magias dessa lista."
// ============================================================

/**
 * Quando e quantas magias preparadas cada classe pode trocar.
 *
 * `ocasiao`: 'nivel' (Avança um nível) ou 'descanso-longo' (Termina um
 * Descanso Longo) -- as duas únicas formas que a tabela usa.
 * `quantas`: 'uma' ou 'qualquer' -- idem.
 */
export const TROCA_POR_CLASSE = [
  // Classe de expansão: fonte é dados/tasha/artifice/classe.json ("Alterando suas Magias Preparadas").
  { classe: 'Artífice', ocasiao: 'descanso-longo', quantas: 'qualquer', livro: 'Tasha: Artífice, Alterando suas Magias Preparadas' },
  { classe: 'Bardo', ocasiao: 'nivel', quantas: 'uma', livro: 'Magias.md:21' },
  { classe: 'Bruxo', ocasiao: 'nivel', quantas: 'uma', livro: 'Magias.md:22' },
  { classe: 'Clérigo', ocasiao: 'descanso-longo', quantas: 'qualquer', livro: 'Magias.md:23' },
  { classe: 'Druida', ocasiao: 'descanso-longo', quantas: 'qualquer', livro: 'Magias.md:24' },
  { classe: 'Feiticeiro', ocasiao: 'nivel', quantas: 'uma', livro: 'Magias.md:25' },
  { classe: 'Guardião', ocasiao: 'descanso-longo', quantas: 'uma', livro: 'Magias.md:26' },
  { classe: 'Mago', ocasiao: 'descanso-longo', quantas: 'qualquer', livro: 'Magias.md:27' },
  { classe: 'Paladino', ocasiao: 'descanso-longo', quantas: 'uma', livro: 'Magias.md:28' },
];

/**
 * A REGRA QUE O APP APLICA (decisão do dono do produto, 2026-08-19),
 * transcrita aqui à mão a partir da decisão -- NÃO lida de
 * `site/js/regras-preparo-magias.js`. Ler do app faria este catálogo
 * concordar com ele por construção, e o motor deixaria de medir qualquer
 * coisa.
 *
 * A decisão, na íntegra:
 *   - Descanso Longo: toda classe conjuradora troca UMA magia e UM truque.
 *   - Subida de nível: troca QUANTAS quiser, magias e truques.
 *   - Nas duas, o que o personagem sempre tem preparado fica de fora.
 *
 * O sujeito de cada linha abaixo é a CLASSE, não o personagem: um
 * personagem com duas classes conjuradoras (ex.: Clérigo 5/Druida 5) aplica
 * esta linha duas vezes, uma por classe -- duas trocas de MAGIA, não uma só.
 * Isto não é uma decisão nova; é a mesma tabela, lida por classe, para cada
 * classe que o personagem tem (`site/js/regras-preparo-magias.js:
 * trocasDoDescansoLongo`).
 *
 * ISTO VALE SÓ PARA MAGIA. A troca de TRUQUE continua sendo UMA por
 * PERSONAGEM, não uma por classe -- mesmo quando ele tem duas ou mais
 * classes conjuradoras que concedem truque. O motivo é a ausência do campo
 * `classe` em `char.magias_conhecidas[]` (os truques): sem ele, dois modais
 * de troca (um por classe) mostrariam as MESMAS candidatas, cada um dizendo
 * ser de uma classe diferente -- o defeito oposto ao que a troca por classe
 * existe para consertar. A limitação está documentada no docblock de
 * `mostrarTrocaTruque` (site/js/sheet/grimorio.js) e a dívida em
 * docs/PERGUNTAS-PENDENTES.txt. Este catálogo NÃO tem um eixo de "truque" ao
 * lado de `descansoLongo`/`nivel` -- decisão registrada no relatório da
 * Tarefa 5 (.superpowers/sdd/2026-08-29-troca-por-classe-descanso/
 * task-5-report.md): o afastamento aqui não é "quantas trocas por classe"
 * (isso continua "uma", igual à magia) e sim "aplicado por classe ou por
 * personagem", uma pergunta de COMPOSIÇÃO entre classes que a chave
 * `<classe>|<eixo>` de `AFASTAMENTOS_DO_LIVRO` não consegue expressar sem
 * estrutura nova.
 */
export const DECISAO_PRODUTO = [
  { classe: 'Artífice', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Bardo', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Bruxo', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Clérigo', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Druida', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Feiticeiro', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Guardião', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Mago', descansoLongo: 'uma', nivel: 'todas' },
  { classe: 'Paladino', descansoLongo: 'uma', nivel: 'todas' },
];

/**
 * Cada afastamento da tabela do livro, com o motivo. O motor exige que TODA
 * diferença entre `TROCA_POR_CLASSE` e `DECISAO_PRODUTO` apareça aqui -- é o
 * que separa "decidimos isso" de "ninguém percebeu".
 *
 * A chave é `<classe>|<eixo>`, com eixo em { 'descanso-longo', 'nivel' }.
 */
export const AFASTAMENTOS_DO_LIVRO = {
  'Artífice|descanso-longo':
    'Mesmo caso do Clérigo: o livro dá "Qualquer uma" e o app dá UMA, mais restritivo. Decisão do ' +
    'dono do produto (2026-08-19).',
  'Bardo|descanso-longo':
    'O livro dá a ocasião "Avança um nível" e não prevê troca no Descanso Longo. O app oferece ' +
    'UMA troca aqui, como conveniência A MAIS -- a troca por nível continua existindo. Decisão ' +
    'do dono do produto (2026-08-19): a regra de troca é a mesma para toda classe conjuradora.',
  'Bruxo|descanso-longo':
    'Mesmo caso do Bardo: o livro dá "Avança um nível", e o app acrescenta UMA troca no Descanso ' +
    'Longo sem tirar a do nível. Decisão do dono do produto (2026-08-19).',
  'Feiticeiro|descanso-longo':
    'Mesmo caso do Bardo: o livro dá "Avança um nível", e o app acrescenta UMA troca no Descanso ' +
    'Longo sem tirar a do nível. Decisão do dono do produto (2026-08-19).',
  'Clérigo|descanso-longo':
    'O livro dá "Qualquer uma" no Descanso Longo, e o app dá UMA. É mais RESTRITIVO que o livro. ' +
    'Decisão do dono do produto (2026-08-19): remontar a lista inteira passou a ser da subida de ' +
    'nível, e o descanso ficou uniforme em uma troca para todo mundo.',
  'Druida|descanso-longo':
    'Mesmo caso do Clérigo: o livro dá "Qualquer uma" e o app dá UMA, mais restritivo. Decisão do ' +
    'dono do produto (2026-08-19).',
  'Mago|descanso-longo':
    'Mesmo caso do Clérigo: o livro dá "Qualquer uma" e o app dá UMA, mais restritivo. Decisão do ' +
    'dono do produto (2026-08-19). Não confundir com Memorizar Magia (nível 5), que é do Descanso ' +
    'CURTO e vem do texto da característica, não desta tabela.',
  'Bardo|nivel':
    'O livro dá "Uma" ao avançar de nível, e o app deixa trocar QUANTAS quiser. Decisão do dono ' +
    'do produto (2026-08-19): a subida de nível é a ocasião de remontar a lista.',
  'Bruxo|nivel':
    'Mesmo caso do Bardo: o livro dá "Uma" no nível e o app deixa trocar quantas quiser. Decisão ' +
    'do dono do produto (2026-08-19).',
  'Feiticeiro|nivel':
    'Mesmo caso do Bardo: o livro dá "Uma" no nível e o app deixa trocar quantas quiser. Decisão ' +
    'do dono do produto (2026-08-19).',
  'Clérigo|nivel':
    'O livro não prevê troca ao avançar de nível para esta classe -- a ocasião dele é o Descanso ' +
    'Longo. O app oferece, e sem limite de quantidade. Decisão do dono do produto (2026-08-19), ' +
    'que substitui a de 2026-08-13 (quando a troca de nível foi aberta a toda classe conjuradora).',
  'Druida|nivel':
    'Mesmo caso do Clérigo: o livro não prevê a ocasião, e o app oferece sem limite. Decisão do ' +
    'dono do produto (2026-08-19).',
  'Guardião|nivel':
    'Mesmo caso do Clérigo: o livro não prevê a ocasião, e o app oferece sem limite. Decisão do ' +
    'dono do produto (2026-08-19).',
  'Artífice|nivel':
    'Mesmo caso do Clérigo: o livro não prevê a ocasião, e o app oferece sem limite. Decisão do ' +
    'dono do produto (2026-08-19).',
  'Mago|nivel':
    'Mesmo caso do Clérigo: o livro não prevê a ocasião, e o app oferece sem limite. Decisão do ' +
    'dono do produto (2026-08-19).',
  'Paladino|nivel':
    'Mesmo caso do Clérigo: o livro não prevê a ocasião, e o app oferece sem limite. Decisão do ' +
    'dono do produto (2026-08-19).',
};


/**
 * Origens de magia que o app trata como ISENTAS do limite de preparadas, por
 * PAPEL. A distinção é real e não deriva: a lista de TRUQUE usa `especie`
 * (truque concedido pela espécie) onde a de MAGIA usa `dominio` (magia de
 * domínio de subclasse) -- são coisas diferentes, em campos diferentes do
 * personagem (`magias_conhecidas` × `magias_preparadas`).
 *
 * O motor não transcreve o conteúdo esperado destas listas: ele exige que
 * todas as cópias do MESMO papel sejam idênticas entre si. Transcrever o
 * conteúdo aqui criaria uma décima primeira cópia -- exatamente o problema
 * que este catálogo existe para medir.
 */
export const PAPEIS_LISTA_ORIGEM = {
  // `assinatura_magica` (Mago nível 20) só existe na lista de MAGIA. `dominio` serviu de marcador
  // até a lista de TRUQUE passar a trazê-lo também (truque concedido por subclasse).
  magia: { marcador: 'assinatura_magica', descricao: 'isentas do limite de magias PREPARADAS' },
  truque: { marcador: 'especie', descricao: 'truques que não podem ser trocados' },
};

/**
 * Cópias que existem de propósito e NÃO precisam bater com as do seu papel.
 * Cada uma com o motivo escrito -- mesmo contrato de `EXCECOES` em
 * recursos-restaurados.test.mjs: exceção sem motivo é lacuna disfarçada.
 */
export const EXCECOES_LISTA_ORIGEM = {
  // A exceção 'levelup-flow.js:466' vivia aqui, descrita como "lista de um item
  // só (`dominio`), usada para outra pergunta". A descrição estava ERRADA, e o
  // erro era do instrumento: aquela lista era `['dominio', ...origensEspeciais]`
  // -- espalhava a lista de TRUQUE --, e o extrator, que só colhia strings entre
  // aspas, enxergava `['dominio']`. Era a MESMA pergunta, respondida com a lista
  // errada. Corrigida na Correção B (2026-08-19), junto com a cegueira do
  // extrator, que hoje registra os `...espalha` e tem asserção própria.
  // Linha 110 (era 94 antes da migração do truque concedido por subclasse em migracoes.js; era 93 antes das importações do
  // Necromante; era 68 antes da Tarefa 3, sub-projeto "tela magias por
  // classe" -- migrarSlotsMagiaLivre passou a derivar a superfície de
  // conjuração ativa de classes[] em vez dos espelhos char.classe/
  // classeData/char.nivel, o que deslocou o resto da função; de 108 pelo import de migrarTabelasItensMagicos, 3.3.6).
  'sheet/migracoes.js:110': 'Migração de dado legado: classifica origens de personagens ' +
    'salvos por versões antigas do app, incluindo `telecinetico`, que nenhuma das listas ' +
    'vivas usa. Não governa o limite de nenhum personagem novo.',
  // Linha 294 (era 295 antes da revisão final #105/#61 -- os docblocks de
  // truquesPorClasse e ORIGENS_CONCEDIDAS_POR_TABELA ganharam linhas para
  // corrigir dois fatos que ficaram desatualizados, achado Minor m1,
  // deslocando o resto do arquivo em 1 linha).
  'regras-magia-classe.js:294': 'ORIGENS_CONCEDIDAS_POR_TABELA (issues #105/#61): lista das ' +
    'origens de CONCESSÃO com classe dona descobrível pelas tabelas de subclasse (domínio, ' +
    'sempre preparada, truque fixo de subclasse), usada por classeDaMagiaConcedida e por ' +
    'migrarMagiaClasse para carimbar `classe` na entrada. Contém `dominio` por coincidência de ' +
    'valor, não por responder a mesma pergunta: não decide se a origem é isenta do limite de ' +
    'magias preparadas.',
};
