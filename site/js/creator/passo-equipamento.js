// ============================================================
// Passo 5: equipamento inicial e inventario
// Pacotes da classe e do antecedente, o que o personagem leva, item em popup
// e o bloco de compra, moedas e peso.
// ============================================================
import { getClasse } from '../db.js';
import { DENOMINACOES, ICONE_MOEDA, adicionarMoeda, criarCarteiraVazia, removerQuantidadeMoeda } from '../moedas.js';
import { abrirModal, escHtml, fecharModalTodos, fmtPeso, getCapacidadeCarga, getPesoTotalInventario, mdParaHtml, semAcento, toast } from '../utils.js';
import { tamanhoParaCarga } from '../regras-carga.js';
import { ANTECEDENTES_ESCOLHAS, KITS_EXPANSAO } from './comum.js';
import { aoMudarCriacao, dadosCache, personagem } from './wizard.js';
import { temProficienciaArma, temProficienciaArmadura } from '../regras-equipamento.js';
import { abrirSeletorItens, carregarDadosEquipSheet } from '../itens-seletor.js';
import { avisoArmadura, textoDasMoedas } from '../regras-criacao-apresentacao.js';
import { montarSeletor } from '../ui-opcoes.js';
import { desenharMantendoBlocos } from './blocos.js';
import { cardsInfoHtml, ligarCardsInfo } from './escolha-topo.js';

// Preferencia do toggle "Comprar" DENTRO do criador. Deliberadamente uma
// variavel de modulo, e nao localStorage: guardar no localStorage faria o
// criador lembrar entre personagens, contra a decisao de nascer desligado;
// e resetar a cada abertura do modal obrigaria a religar o toggle a cada
// item, ja que o modal fecha depois de cada adicao. Assim comeca desligada
// em cada carga da pagina e sobrevive enquanto se compra.
let _comprarAtivoCriador = false;

// ============================================================
// PASSO 5: EQUIPAMENTO
// ============================================================

// Função para parsear opções de equipamento (A, B, C, etc)
// Exportada para o oráculo `equipamento-inicial-acervo.test.mjs` varrer o
// pacote inicial de todas as classes e antecedentes com o MESMO parser que
// o criador usa.
export function parseEquipamentoOpcoes(texto) {
  if (!texto) return null;
  // Formato: "Escolha A ou B: (A) item1, item2, 10 PO; ou (B) 50 PO"
  // Ou: "Escolha A, B ou C: (A) ...; (B) ...; ou (C) ..."
  const match = texto.match(/Escolha ([A-Z])(?:,?\s*([A-Z]))?\s*ou\s*([A-Z]):/i);
  if (!match) return null;

  const opcoes = [];
  const letras = [match[1], match[2], match[3]].filter(Boolean);

  for (const letra of letras) {
    // Regex para extrair conteúdo de cada opção
    const regex = new RegExp(`\\(${letra}\\)\\s*([^;]+?)(?:;|$|ou \\([A-Z]\\))`, 'i');
    const m = texto.match(regex);
    if (m) {
      const conteudo = m[1].trim().replace(/;?\s*$/, '');
      // Extrair moeda se houver (qualquer uma das 5 denominacoes)
      const moedaMatch = conteudo.match(/(\d+)\s*(PC|PP|PE|PO|PL)$/i);
      const moedaQtd = moedaMatch ? parseInt(moedaMatch[1]) : 0;
      const moedaTipo = moedaMatch ? moedaMatch[2].toLowerCase() : 'po';
      // Extrair itens (tudo antes da moeda ou todo conteúdo se for só moeda)
      // Remove também a conjuncao " e" residual antes do valor (ex: "Kit de Artista e 19 PO" -> "Kit de Artista")
      let itensStr = moedaMatch ? conteudo.replace(/,?\s*e?\s*\d+\s*(PC|PP|PE|PO|PL)$/i, '').trim() : conteudo;
      // Se for só moeda (sem itens), marcar como opção de dinheiro
      const apenasOuro = !itensStr || itensStr.length < 3;
      opcoes.push({
        letra,
        conteudo: conteudo,
        itens: apenasOuro ? [] : itensStr.split(',').map(i => i.trim()).filter(Boolean),
        moedaTipo,
        moedaQtd,
        apenasOuro
      });
    }
  }

  return opcoes.length > 0 ? opcoes : null;
}

// Instrumentos oferecidos no dropdown do PASSO DA CLASSE (Bardo).
//
// EXPORTADA porque era uma const local dentro de renderStepEquipamento e,
// por isso, invisivel para a varredura de equipamento-inicial-acervo.test.mjs
// -- que media as outras duas listas de instrumento do app
// (INSTRUMENTOS_MUSICAIS e ANTECEDENTES_ESCOLHAS['Artista']) e nao esta.
// As TRES divergem entre si e do livro: esta nao usa acento nenhum
// ('Alaude', 'Oboe') e escreve 'Flauta de Pa' onde o livro traz 'Flauta de
// Pan' e o antecedente traz 'Flauta de Pã'. Nenhum instrumento tem entrada
// propria no acervo (o livro so os lista na prosa "**Variantes:**"), entao
// hoje todos caem no ramo generico -- divida declarada no oraculo.
export const INSTRUMENTOS_PASSO_CLASSE = [
  'Alaude', 'Corne', 'Flauta', 'Flauta de Pa', 'Gaita de Foles',
  'Harpa', 'Lira', 'Oboe', 'Tambor', 'Violino'
];

// Conectivos que a camada do LIVRO usa e a do DADO omite: o pacote inicial
// do antecedente diz "Roupas de Viagem", a tabela de Equipamento de
// Aventura grava "Roupas, Viagem" (convencao de indice, substantivo
// primeiro). "e"/"ou" NAO entram nesta lista: sao parte do nome em
// "Roldana e Polias" e "Estojo, Mapa ou Pergaminho".
const CONECTIVOS_NOME_ITEM = new Set(['de', 'da', 'do', 'das', 'dos']);

/** Reduz uma palavra ao singular (ex: "Roupas" -> "roupa", "Grilhões" -> "grilhao") */
function singularizarPalavra(palavra) {
  if (/oes$/.test(palavra)) return palavra.replace(/oes$/, 'ao');
  if (/s$/.test(palavra)) return palavra.replace(/s$/, '');
  return palavra;
}

/**
 * Chave de casamento de um nome de item entre a camada do livro (pacote
 * inicial de classes e antecedentes) e a do dado (o acervo).
 *
 * Aplicada aos DOIS lados, ela absorve as tres divergencias de escrita que
 * existem entre as camadas -- acento, a virgula da convencao de indice e o
 * conectivo, e o plural. TODAS as palavras restantes continuam na chave, de
 * proposito: e isso que impede "Roupas Finas" de casar com "Roupas de
 * Viagem" ou "Balde de Ferro" com "Balde". Reduzir o nome ao primeiro
 * substantivo casaria itens diferentes, que e um defeito pior que o que
 * esta funcao conserta (issue #43).
 */
function chaveNomeItem(nome) {
  return semAcento(String(nome || ''))
    .replace(/[,;.]/g, ' ')
    .split(/\s+/)
    .filter(palavra => palavra && !CONECTIVOS_NOME_ITEM.has(palavra))
    .map(singularizarPalavra)
    .filter(Boolean)
    .join(' ');
}

/** Remove o qualificador entre parenteses no fim do nome ("Foco Arcano (orbe)" -> "Foco Arcano") */
function semQualificador(nome) {
  return String(nome || '').replace(/\s*\([^()]*\)\s*$/, '').trim();
}

/**
 * Resolve "Categoria (Forma)" para a VARIANTE nomeada da categoria.
 *
 * "Foco Arcano" e "Foco Druidico" entram na tabela de equipamento com peso
 * "Varia" -- que `parsePeso` le como 0 kg. O peso de verdade e por forma,
 * numa tabela propria do livro: Cajado 2 kg, Orbe 1,5 kg, Cristal 0,5 kg,
 * Ramo de visco "—". Os pacotes de classe pedem a forma por extenso ("Foco
 * Arcano (Cajado)" no Mago, "(orbe)" no Bruxo, "(cristal)" no Feiticeiro),
 * entao da para entregar a variante certa em vez da entrada generica.
 * Sem isto, "foco arcano cajado" -- citado por escrito na issue #43 --
 * continuaria pesando zero mesmo depois do conserto do casamento.
 *
 * A forma casa por chave exata ou, se nao houver, por PREFIXO com resultado
 * UNICO dentro da propria categoria -- o livro chama o cajado druidico de
 * "Cajado de madeira (tambem um Bastao)" e a Druida pede so "Cajado". O
 * prefixo so e aceito quando uma unica variante da categoria comeca por
 * ele; com duas, nao ha como saber qual, e nenhuma e devolvida.
 */
function acharVarianteDeFoco(focos, nomeItem) {
  if (!Array.isArray(focos) || focos.length === 0) return null;
  const comQualificador = String(nomeItem || '').match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (!comQualificador) return null;
  const chaveCategoria = chaveNomeItem(comQualificador[1]);
  const chaveForma = chaveNomeItem(comQualificador[2]);
  if (!chaveCategoria || !chaveForma) return null;

  const daCategoria = focos.filter(f => chaveNomeItem(f.categoria) === chaveCategoria);
  if (daCategoria.length === 0) return null;

  // O nome da variante tambem pode trazer parenteses ("Cajado (tambem um
  // Bastao)") -- o que interessa e a parte antes deles.
  const chaveDe = (f) => chaveNomeItem(semQualificador(f.nome));
  const exata = daCategoria.find(f => chaveDe(f) === chaveForma);
  if (exata) return exata;

  const porPrefixo = daCategoria.filter(f => chaveDe(f).startsWith(`${chaveForma} `));
  return porPrefixo.length === 1 ? porPrefixo[0] : null;
}

/** Todas as chaves de nome do acervo inteiro, para guardar a regra de apelido abaixo */
function chavesDoAcervo(acervo) {
  const chaves = new Set();
  for (const lista of [acervo.armas, acervo.armaduras, acervo.equipAvent,
                       acervo.municao, acervo.ferramentas, acervo.focos]) {
    for (const entrada of lista || []) chaves.add(chaveNomeItem(entrada?.nome || ''));
  }
  return chaves;
}

/**
 * Indice de APELIDOS da convencao de virgula do acervo.
 *
 * A tabela de Equipamento de Aventura guarda "Roupas, Fantasia"
 * (substantivo primeiro, para ordenar por "Roupas"), mas o LIVRO chama o
 * mesmo item de "Fantasia" -- e assim ele aparece no pacote do Charlatao e
 * do Artista. O apelido e o nome sem o primeiro substantivo.
 *
 * DOIS guardas, porque a regra e a mais perigosa das tres -- e a unica que
 * DESCARTA uma palavra, enquanto `chaveNomeItem` preserva todas:
 *   1. um apelido que JA E o nome de outro item do acervo nao vale.
 *      "Balas, Funda" apelidaria "funda", que e a arma Funda. Hoje a ordem
 *      das buscas ja evitaria o estrago sozinha (armas e consultada antes
 *      da lista de equipamento/municao, e "Funda" casa exato la), mas essa
 *      protecao e acidental: some se alguem trocar a ordem, ou se um
 *      componente de KITS_EXPANSAO passar a chamar "Funda" -- o ramo de
 *      kit consulta `equipAvent` direto, sem passar por armas. O guarda
 *      torna a regra segura independente da ordem;
 *   2. um apelido disputado por duas entradas nao vale para nenhuma.
 */
function indiceApelidos(lista, chavesProibidas) {
  const apelidos = new Map();
  const disputados = new Set();
  for (const entrada of lista) {
    const nome = entrada?.nome || '';
    if (!nome.includes(',')) continue;
    const palavras = chaveNomeItem(nome).split(' ');
    if (palavras.length < 2) continue;
    const apelido = palavras.slice(1).join(' ');
    if (!apelido || chavesProibidas.has(apelido)) continue;
    if (apelidos.has(apelido)) { disputados.add(apelido); continue; }
    apelidos.set(apelido, entrada);
  }
  for (const apelido of disputados) apelidos.delete(apelido);
  return apelidos;
}

/**
 * Acha na lista do acervo a entrada cujo nome casa com `nome` (ou com um
 * dos nomes `alternativos`).
 *
 * Tres tentativas, da mais exigente para a mais frouxa, e a ordem importa:
 *   1. o nome COMPLETO -- senao "Cantil (cheio)", que existe assim no
 *      acervo, perderia o proprio par para a tentativa 2;
 *   2. sem o qualificador entre parenteses ("Foco Arcano (orbe)");
 *   3. o apelido da convencao de virgula ("Fantasia" -> "Roupas,
 *      Fantasia"), so quando `chavesProibidas` e informado.
 */
function acharPorNome(lista, nome, alternativas = [], chavesProibidas = null) {
  if (!Array.isArray(lista) || lista.length === 0) return null;
  const candidatos = [nome, ...alternativas].filter(Boolean);
  const tentativas = [
    candidatos,
    candidatos.map(semQualificador).filter((n, i) => n && n !== candidatos[i])
  ];
  for (const grupo of tentativas) {
    if (grupo.length === 0) continue;
    const chaves = new Set(grupo.map(chaveNomeItem));
    const achado = lista.find(e => chaves.has(chaveNomeItem(e.nome || '')));
    if (achado) return achado;
  }
  if (chavesProibidas) {
    const apelidos = indiceApelidos(lista, chavesProibidas);
    if (apelidos.size > 0) {
      for (const candidato of candidatos) {
        const achado = apelidos.get(chaveNomeItem(candidato));
        if (achado) return achado;
      }
    }
  }
  return null;
}

/**
 * Monta as entradas de inventário de uma opção de equipamento inicial.
 *
 * PURA de propósito: não toca `personagem`, `dadosCache` nem o DOM. O
 * acervo e as escolhas já resolvidas do jogador entram por parâmetro, e é
 * isso que permite ao oráculo `equipamento-inicial-acervo.test.mjs` varrer
 * o pacote inicial das 12 classes e de todos os antecedentes chamando a
 * MESMA função que o criador chama -- em vez de reimplementar o casamento
 * dentro do teste, que só provaria que o teste concorda consigo mesmo.
 *
 * `acervo`: { armas, armaduras, equipAvent, municao, ferramentas }.
 * `escolhas`: { instrumento, escolhasAntecedente }.
 */
export function montarItensEquipamentoInicial(opcao, tipoOrigem, nomeOrigem, acervo = {}, escolhas = {}) {
  const montados = [];
  if (!opcao || opcao.apenasOuro) return montados;

  // Calculado uma vez: guarda a regra de apelido de `acharPorNome` contra
  // entregar um item quando o apelido e o nome real de OUTRO item.
  const chavesProibidas = chavesDoAcervo(acervo);

  // Processar cada item da opção
  for (let itemStr of opcao.itens || []) {
    // Resolver itens com "à sua escolha" - substituir por escolha do jogador se disponivel
    if (/à sua escolha/i.test(itemStr)) {
      // Para instrumentos musicais, usar o instrumento escolhido (do antecedente Artista ou escolha da classe)
      if (/instrumento musical/i.test(itemStr)) {
        // Sem escolha feita, cai no "Instrumento Musical" generico do acervo
        itemStr = escolhas.instrumento || 'Instrumento Musical';
      } else {
        // Outros itens "à sua escolha" - remover sufixo
        itemStr = itemStr.replace(/\s*à sua escolha/i, '').trim();
      }
    } else if (/\((?:a mesma|o mesmo)\s+que\s+acima\)/i.test(itemStr)) {
      // Pacote de equipamento do antecedente referenciando a própria ferramenta/
      // instrumento/kit escolhido na seção "Ferramentas" do antecedente (ex.:
      // Artesão: "Ferramentas de Artesão (a mesma que acima)"). Resolver para a
      // escolha real do jogador (personagem.escolhas_antecedente, o mesmo campo
      // que o popup do antecedente grava) em vez de deixar o marcador de texto
      // virar item genérico no inventário. Só o pacote do ANTECEDENTE usa esse
      // marcador -- tipoOrigem é 'antecedente' nesse caso.
      const antEscolha = tipoOrigem === 'antecedente' ? ANTECEDENTES_ESCOLHAS[nomeOrigem] : null;
      const escolhida = antEscolha ? escolhas.escolhasAntecedente?.[antEscolha.campo] : null;
      itemStr = escolhida || itemStr.replace(/\s*\((?:a mesma|o mesmo)\s+que\s+acima\)/i, '').trim();
    }

    // Verificar se tem quantidade (ex: "2 Adagas", "20 Flechas")
    const qtyMatch = itemStr.match(/^(\d+)\s+(.+)$/);
    // Verificar formato "Nome (X unidades)" (ex: "Óleo (3 frascos)", "Pergaminho (10 folhas)")
    const qtyParenMatch = !qtyMatch ? itemStr.match(/^(.+?)\s*\((\d+)\s+\w+\)$/) : null;
    const quantidade = qtyMatch ? parseInt(qtyMatch[1]) : (qtyParenMatch ? parseInt(qtyParenMatch[2]) : 1);
    const nomeItem = qtyMatch ? qtyMatch[2] : (qtyParenMatch ? qtyParenMatch[1].trim() : itemStr);

    // Expandir kits que sao colecoes de itens (ex: Kit de Sacerdote -> seus itens individuais)
    const kitConteudo = KITS_EXPANSAO[nomeItem];
    if (kitConteudo) {
      for (const comp of kitConteudo) {
        const equipComp = acharPorNome(acervo.equipAvent, comp.nome, [], chavesProibidas);
        if (equipComp) {
          montados.push({
            nome: equipComp.nome,
            tipo: 'equipamento',
            quantidade: comp.qtd,
            equipado: false,
            dados: { custo: equipComp.custo, peso: equipComp.peso, tipo_uso: equipComp.tipo_uso || '', descricao: equipComp.descricao || '' },
            origemTipo: tipoOrigem,
            origemNome: nomeOrigem
          });
        } else {
          // Fallback: item nao encontrado no banco, adicionar como generico
          montados.push({
            nome: comp.nome,
            tipo: 'generico',
            quantidade: comp.qtd,
            equipado: false,
            dados: {},
            origemTipo: tipoOrigem,
            origemNome: nomeOrigem
          });
        }
      }
      continue;
    }

    // Variante nomeada de foco ("Foco Arcano (Cajado)"): tem de ser tentada
    // ANTES das buscas por nome, senao `semQualificador` casaria com a
    // entrada generica "Foco Arcano" e o item voltaria a pesar "Varia".
    const foco = acharVarianteDeFoco(acervo.focos, nomeItem);
    if (foco) {
      montados.push({
        nome: `${foco.categoria} (${semQualificador(foco.nome)})`,
        tipo: 'equipamento',
        quantidade,
        equipado: false,
        dados: { custo: foco.custo, peso: foco.peso, tipo_uso: '', descricao: '' },
        origemTipo: tipoOrigem,
        origemNome: nomeOrigem
      });
      continue;
    }

    // Tentar encontrar nos dados de armas
    const arma = acharPorNome(acervo.armas, nomeItem, [], chavesProibidas);
    if (arma) {
      montados.push({
        nome: arma.nome,
        tipo: 'arma',
        quantidade,
        equipado: false,
        dados: { dano: arma.dano, propriedades: arma.propriedades, tipo_arma: arma.tipo, categoria: arma.categoria, maestria: arma.maestria, peso: arma.peso, custo: arma.custo },
        origemTipo: tipoOrigem,
        origemNome: nomeOrigem
      });
      continue;
    }

    // Tentar encontrar nas armaduras (o acervo grava "Couro"; o pacote da
    // classe diz "Armadura de Couro" -- daí o nome alternativo sem prefixo)
    const armadura = acharPorNome(acervo.armaduras, nomeItem, [nomeItem.replace(/^Armadura de /i, '')], chavesProibidas);
    if (armadura) {
      montados.push({
        nome: armadura.nome,
        tipo: 'armadura',
        quantidade,
        equipado: false,
        dados: { ca: armadura.ca, categoria: armadura.categoria, requisito_forca: armadura.requisito_forca, furtividade: armadura.furtividade, peso: armadura.peso, custo: armadura.custo },
        origemTipo: tipoOrigem,
        origemNome: nomeOrigem
      });
      continue;
    }

    // Tentar encontrar em equipamento de aventura, na municao E nas ferramentas.
    // `municao` e lista SEPARADA de proposito -- fundi-las faria a categoria
    // "Equipamento" do seletor listar as flechas duas vezes --, mas para
    // resolver o nome do pacote inicial as duas valem igual: "20 Flechas" do
    // Guardiao e do Ladino so casa na de municao. `ferramentas` entrou pelo
    // mesmo motivo (issue #43): "Ferramentas de Ladrao" do pacote do Ladino so
    // tem peso na tabela de ferramentas.
    const baseItens = [
      ...(acervo.equipAvent || []),
      ...(acervo.municao || []),
      ...(acervo.ferramentas || [])
    ];
    const equip = acharPorNome(baseItens, nomeItem, [], chavesProibidas);
    if (equip) {
      montados.push({
        nome: equip.nome,
        tipo: 'equipamento',
        quantidade,
        equipado: false,
        dados: { custo: equip.custo, peso: equip.peso, tipo_uso: equip.tipo_uso || '', descricao: equip.descricao || '' },
        origemTipo: tipoOrigem,
        origemNome: nomeOrigem
      });
      continue;
    }

    // Item não encontrado - adicionar como item genérico
    montados.push({
      nome: nomeItem,
      tipo: 'generico',
      quantidade,
      equipado: false,
      dados: {},
      origemTipo: tipoOrigem,
      origemNome: nomeOrigem
    });
  }

  return montados;
}

/** Itens da opção do pacote com as escolhas de instrumento e de ferramenta do personagem `p`. */
function itensDoPacote(opcao, tipo, nomeOrigem, p, acervo) {
  return montarItensEquipamentoInicial(opcao, tipo, nomeOrigem, acervo, {
    instrumento: p.instrumento_classe_escolhido || p.instrumento_escolhido,
    escolhasAntecedente: p.escolhas_antecedente
  });
}

/** Substitui no inventário todos os itens do pacote de `tipo` pelos da opção nova. */
function trocarItensDoPacote(opcao, tipo, nomeOrigem) {
  personagem.inventario = [
    ...personagem.inventario.filter(item => !(item.origemTipo === tipo && item.origemNome === nomeOrigem)),
    ...itensDoPacote(opcao, tipo, nomeOrigem, personagem, dadosCache)
  ];
}

/** Tira da carteira o dinheiro da opção anterior do pacote (se houver) e soma o da nova. */
function trocarDinheiroDoPacote(anterior, nova) {
  if (anterior?.moedaQtd > 0) {
    const { sucesso, moedas } = removerQuantidadeMoeda(personagem.moedas, anterior.moedaTipo, anterior.moedaQtd);
    personagem.moedas = sucesso ? moedas : criarCarteiraVazia();
    if (!sucesso) toast('Parte do dinheiro do pacote anterior já foi gasta: a carteira foi zerada antes de somar o novo.', 'info');
  }
  if (nova.moedaQtd > 0) personagem.moedas = adicionarMoeda(personagem.moedas, nova.moedaTipo, nova.moedaQtd);
}

/**
 * Troca no inventário de `p` só os itens que mudam entre duas montagens do mesmo pacote.
 * Quantidade e "equipado" continuam; item que o jogador removeu não volta.
 */
function trocarItensAlterados(p, antes, depois) {
  antes.forEach((antigo, i) => {
    if (antigo.nome === depois[i].nome) return;
    const indice = p.inventario.findIndex(item => item.origemTipo === antigo.origemTipo && item.nome === antigo.nome);
    if (indice < 0) return;
    const { quantidade, equipado } = p.inventario[indice];
    p.inventario[indice] = { ...depois[i], quantidade, equipado };
  });
}

/** Atualiza em `p` o item do pacote do antecedente que cita a ferramenta escolhida, sem mexer no dinheiro. */
export function trocarItemDaFerramenta(p, escolhasAntes, acervo) {
  const texto = dadosCache.antecedentes?.find(a => a.nome === p.antecedente)?.equipamento?.replace(/\*/g, '');
  const opcao = parseEquipamentoOpcoes(texto)?.find(o => o.letra === p.escolha_equip_antecedente);
  if (!opcao) return;
  const montar = (dono) => itensDoPacote(opcao, 'antecedente', p.antecedente, dono, acervo);
  trocarItensAlterados(p, montar({ ...p, escolhas_antecedente: escolhasAntes }), montar(p));
}

/** Carrega os dados do passo Equipamento e desenha a tela. */
export async function renderStepEquipamento(el) {
  const classeData = dadosCache.classeData || await getClasse(personagem.classe);

  // Equipamento inicial da classe (chave "Equipamento Inicial" em tracos_basicos) e do antecedente.
  const equipClasse = classeData?.tracos_basicos?.['Equipamento Inicial'] || '';
  const antecedente = dadosCache.antecedentes?.find(a => a.nome === personagem.antecedente);
  const equipAntecedente = antecedente?.equipamento?.replace(/\*/g, '') || '';

  // Carregador compartilhado com a ficha (itens-seletor.js). Sem `municao`, `ferramentas` e `focos`
  // no cache, os itens do pacote entram sem peso (issue #43).
  const dadosEquip = await carregarDadosEquipSheet();
  dadosCache.armas = dadosEquip.armas;
  dadosCache.armaduras = dadosEquip.armaduras;
  dadosCache.equipAvent = dadosEquip.equipAvent;
  dadosCache.municao = dadosEquip.municao;
  dadosCache.ferramentas = dadosEquip.ferramentas;
  dadosCache.focos = dadosEquip.focos;
  // O popup do item lê as propriedades das armas de forma síncrona.
  dadosCache.propriedadesArmas = dadosEquip.propriedadesArmas;

  desenharEquipamento(el, {
    classe: { texto: equipClasse, opcoes: parseEquipamentoOpcoes(equipClasse), nome: personagem.classe },
    antecedente: {
      texto: equipAntecedente, opcoes: parseEquipamentoOpcoes(equipAntecedente), nome: personagem.antecedente,
    },
  });
}

/** Opções do pacote em uma linha cada; texto do livro sem opções vira parágrafo. */
function pacoteHtml(titulo, tipo, { texto, opcoes, nome }, escolha) {
  if (!texto) return '';
  const corpo = !opcoes
    ? `<p class="equip-texto">${escHtml(texto.replace(/\*/g, ''))}</p>`
    : `<div class="equip-opcoes">
        ${opcoes.map(op => `
          <button type="button" id="equip-${tipo}-${op.letra}" class="opcao-card equip-opcao ${escolha === op.letra ? 'selecionada' : ''}"
                  data-equip-tipo="${tipo}" data-equip-letra="${op.letra}" aria-pressed="${escolha === op.letra}">
            <span class="equip-letra">${op.letra}</span>
            <span>${op.apenasOuro
              ? `<strong>${op.moedaQtd} ${op.moedaTipo.toUpperCase()}</strong> (apenas dinheiro)`
              : escHtml(op.conteudo.replace(/\*/g, ''))}</span>
          </button>`).join('')}
      </div>
      ${escolha ? '' : '<p class="equip-falta">Selecione uma opção acima para adicionar ao inventário</p>'}`;
  return `<h4 class="equip-titulo">${titulo}: ${escHtml(nome)}</h4>${corpo}`;
}

/** Bloco recolhido com a Loja, o item customizado, a carteira, o peso e a regra de sobrecarga. */
function comprarHtml() {
  const peso = getPesoTotalInventario(personagem.inventario || []);
  const capacidade = getCapacidadeCarga(personagem.atributos?.forca || 0,
    tamanhoParaCarga(personagem.tamanho, personagem.especie).tamanho);
  return `
    <details class="card card-recolhivel equip-comprar" data-details-id="criador-comprar">
      <summary class="card-recolhivel-titulo">
        <span>Comprar ou adicionar itens</span>
        <span class="equip-opcional">opcional <span class="card-recolhivel-chevron">&#9660;</span></span>
      </summary>
      <div class="equip-comprar-botoes">
        <button type="button" class="btn btn-sm btn-accent" id="btn-add-item">Loja</button>
        <button type="button" class="btn btn-sm btn-secondary" id="btn-add-custom">+ Custom</button>
      </div>
      <h4 class="equip-titulo">Carteira</h4>
      <div class="equip-carteira">
        ${DENOMINACOES.map(tipo => `
          <div class="form-group">
            <label class="form-label" for="input-moeda-${tipo}">${ICONE_MOEDA[tipo]} ${tipo.toUpperCase()}</label>
            <input type="number" class="form-input" id="input-moeda-${tipo}" value="${escHtml(personagem.moedas[tipo] || 0)}" min="0">
          </div>`).join('')}
      </div>
      <div class="equip-peso" id="equip-peso">Peso: <strong>${fmtPeso(peso)}</strong> / ${fmtPeso(capacidade)} kg</div>
      <label class="form-check equip-sobrecarga">
        <input type="checkbox" id="cfg-sobrecarga-creator" ${personagem.config?.sobrecarga_afeta_deslocamento ? 'checked' : ''}>
        <span>Sobrecarga de peso reduz o Deslocamento</span>
      </label>
      <p class="equip-ajuda">Opcional. Se ligado, carregar peso acima da capacidade máxima limita o Deslocamento a 1,5 m.
        Pode ser alterado depois no setor Inventário da ficha.</p>
    </details>`;
}

/** Desenha o passo com os pacotes já lidos e liga os eventos; serve também para redesenhar. */
function desenharEquipamento(el, pacotes) {
  /** Redesenha o passo depois de uma mudança. */
  const redesenhar = () => {
    if (el.isConnected) desenharEquipamento(el, pacotes);
  };
  const { classe, antecedente } = pacotes;
  const pedeInstrumento = /instrumento musical à sua escolha/i.test(classe.texto);
  const aviso = avisoArmadura(personagem.inventario);

  desenharMantendoBlocos(el, `
    <div class="criador-equipamento">
      <h3 class="escolha-titulo">Equipamento</h3>
      <div class="criador-colunas">
        <div class="criador-principal">
          ${pacoteHtml('Da classe', 'classe', classe, personagem.escolha_equip_classe)}
          ${pedeInstrumento ? `
            <h4 class="equip-titulo">Instrumento musical da classe</h4>
            <div id="escolha-instrumento-classe" class="equip-instrumento"></div>` : ''}
          ${pacoteHtml('Do antecedente', 'antecedente', antecedente, personagem.escolha_equip_antecedente)}
        </div>
        <div class="criador-lateral">
          <div class="card equip-leva">
            <div class="card-header"><h3>O que você leva</h3><strong id="equip-dinheiro">${escHtml(textoDasMoedas(personagem.moedas))}</strong></div>
            ${aviso ? `<p class="equip-aviso">${escHtml(aviso)}</p>` : ''}
            <div id="lista-inventario">${renderListaInventario()}</div>
          </div>
          ${comprarHtml()}
        </div>
      </div>
    </div>`);

  if (pedeInstrumento) montarInstrumento(el.querySelector('#escolha-instrumento-classe'), classe, redesenhar);

  el.querySelector('#cfg-sobrecarga-creator').addEventListener('change', (e) => {
    if (!personagem.config) personagem.config = {};
    personagem.config.sobrecarga_afeta_deslocamento = e.target.checked;
  });

  // Seleção da opção do pacote.
  el.querySelectorAll('[data-equip-tipo]').forEach(card => {
    card.addEventListener('click', () => {
      const tipo = card.dataset.equipTipo;
      const letra = card.dataset.equipLetra;
      const { opcoes, nome } = pacotes[tipo];
      const opcao = opcoes?.find(o => o.letra === letra);
      if (!opcao) return;
      const letraAnterior = tipo === 'classe' ? personagem.escolha_equip_classe : personagem.escolha_equip_antecedente;
      // Reescolher a mesma opção só repõe os itens: o dinheiro dela já está na carteira.
      if (letraAnterior !== letra) trocarDinheiroDoPacote(opcoes.find(o => o.letra === letraAnterior), opcao);
      if (tipo === 'classe') personagem.escolha_equip_classe = letra;
      else personagem.escolha_equip_antecedente = letra;
      trocarItensDoPacote(opcao, tipo, nome);
      redesenhar();
    });
  });

  DENOMINACOES.forEach(tipo => {
    el.querySelector(`#input-moeda-${tipo}`).addEventListener('input', (e) => {
      personagem.moedas[tipo] = Math.max(0, parseInt(e.target.value) || 0);
      el.querySelector('#equip-dinheiro').textContent = textoDasMoedas(personagem.moedas);
    });
  });

  el.querySelector('#btn-add-item').addEventListener('click', () => abrirSeletorItens({
    personagem,
    lerComprarAtivo: () => _comprarAtivoCriador,
    salvarComprarAtivo: (ativo) => { _comprarAtivoCriador = ativo; },
    aoAdicionar: redesenhar,
  }));
  el.querySelector('#btn-add-custom').addEventListener('click', () => mostrarFormCustomItem(redesenhar));

  setupEventosInventario(el, redesenhar);
}

/** Cards dos instrumentos da classe; desmarcar grava null. */
function montarInstrumento(caixa, pacote, redesenhar) {
  let montado = false;
  montarSeletor(caixa, {
    opcoes: INSTRUMENTOS_PASSO_CLASSE.map(nome => ({ id: nome, nome })),
    max: 1,
    selecionadas: [personagem.instrumento_classe_escolhido],
    aoMudar: ([escolhido = null]) => {
      // A chamada da montagem não é escolha: instrumento fora da lista viraria null.
      if (!montado) return;
      const opcao = pacote.opcoes?.find(o => o.letra === personagem.escolha_equip_classe);
      const montar = () => (opcao ? itensDoPacote(opcao, 'classe', pacote.nome, personagem, dadosCache) : []);
      const antes = montar();
      personagem.instrumento_classe_escolhido = escolhido;
      trocarItensAlterados(personagem, antes, montar());
      redesenhar();
    },
  });
  montado = true;
}

/** Renderiza a lista completa do inventário com equipados primeiro */
function renderListaInventario() {
  if (personagem.inventario.length === 0) return '<p class="equip-vazio">Nenhum item adicionado</p>';

  /** Seção da lista com os itens que passam no filtro, guardando o índice original de cada um. */
  const secao = (titulo, filtro) => {
    const linhas = personagem.inventario.map((item, idx) => (filtro(item) ? renderItemInventario(item, idx) : ''))
      .join('');
    return linhas ? `<div class="inv-secao-titulo"><span>${titulo}</span></div>${linhas}` : '';
  };
  return secao('Equipados', item => item.equipado) + secao('Mochila', item => !item.equipado);
}

/** Selo de proficiência de arma, armadura ou escudo; vazio quando não se aplica. */
function seloProficiencia(item) {
  const categoria = soTexto(item.dados?.categoria);
  if (!item.dados?.categoria) return '';
  let prof;
  if (item.tipo === 'arma') prof = temProficienciaArma(personagem, { categoria, propriedades: soTexto(item.dados.propriedades) });
  else if (item.tipo === 'armadura' || item.tipo === 'escudo') {
    prof = temProficienciaArmadura(personagem, { categoria, nome: soTexto(item.nome) });
  } else return '';
  return prof ? '<span class="badge badge-prof-sm">Prof</span>' : '<span class="badge badge-no-prof-sm">Sem Prof</span>';
}

/** True se o item tem o botão Equipar na própria linha; os demais só no popup. */
function equipaNaLinha(item) {
  return ['arma', 'armadura', 'escudo', 'customizado'].includes(item.tipo);
}

/** Botão Equipar ou Equipado do item de índice `idx`. */
function botaoEquiparHtml(item, idx, id) {
  return `<button type="button" id="${id}" class="btn btn-sm equip-botao ${item.equipado ? 'btn-success' : 'btn-outline'}"
    data-equip-idx="${idx}" aria-pressed="${!!item.equipado}">${item.equipado ? 'Equipado ✓' : 'Equipar'}</button>`;
}

/** Linha do inventário: alça, nome com quantidade e selo, e o botão Equipar quando o tipo o tem. */
function renderItemInventario(item, idx) {
  return `
    <div class="inv-item equip-linha ${item.equipado ? 'inv-item-equipado' : ''}" data-idx="${idx}" draggable="true">
      <div class="inv-drag-handle" title="Arrastar para reordenar">&#9776;</div>
      <button type="button" class="equip-item" data-info-inv="${idx}" title="Ver detalhes">
        <span class="inv-item-nome">${escHtml(item.nome)}${item.quantidade > 1 ? ` <span class="equip-vezes">×${escHtml(item.quantidade)}</span>` : ''}</span>
        ${seloProficiencia(item)}
      </button>
      ${equipaNaLinha(item) ? botaoEquiparHtml(item, idx, `equipar-${idx}`) : ''}
    </div>`;
}

/** Liga os botões Equipar, o toque no nome e o arraste das linhas. */
function setupEventosInventario(containerEl, redesenhar) {
  containerEl.querySelectorAll('#lista-inventario [data-equip-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = personagem.inventario[Number(btn.dataset.equipIdx)];
      if (!item) return;
      item.equipado = !item.equipado;
      redesenhar();
    });
  });

  containerEl.querySelectorAll('[data-info-inv]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = personagem.inventario[Number(btn.dataset.infoInv)];
      if (item) mostrarDetalheItem(item, redesenhar);
    });
  });

  setupDragDropInventario(containerEl, redesenhar);
}

/** Configura drag-and-drop no inventário */
function setupDragDropInventario(containerEl, redesenhar) {
  const listaEl = containerEl.querySelector('#lista-inventario');
  if (!listaEl) return;

  let dragIdx = null;

  listaEl.querySelectorAll('.inv-item[draggable]').forEach(el => {
    el.addEventListener('dragstart', (e) => {
      dragIdx = parseInt(el.dataset.idx);
      el.classList.add('inv-item-dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    el.addEventListener('dragend', () => {
      el.classList.remove('inv-item-dragging');
      listaEl.querySelectorAll('.inv-item').forEach(item => item.classList.remove('inv-item-dragover'));
      dragIdx = null;
    });

    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      el.classList.add('inv-item-dragover');
    });

    el.addEventListener('dragleave', () => {
      el.classList.remove('inv-item-dragover');
    });

    el.addEventListener('drop', (e) => {
      e.preventDefault();
      const dropIdx = parseInt(el.dataset.idx);
      if (dragIdx !== null && dragIdx !== dropIdx) {
        // Mover item na posição
        const [item] = personagem.inventario.splice(dragIdx, 1);
        personagem.inventario.splice(dropIdx, 0, item);

        redesenhar();
        // Arrastar não gera click, input nem change.
        aoMudarCriacao();
      }
    });
  });
}

/** Popup do item customizado. */
function mostrarFormCustomItem(redesenhar) {
  const html = `
    <div class="form-group">
      <label class="form-label">Nome do Item</label>
      <input type="text" class="form-input" id="custom-nome" placeholder="Ex: Espada do Destino">
    </div>
    <div class="form-group">
      <label class="form-label">Descrição</label>
      <textarea class="form-textarea" id="custom-desc" placeholder="Descrição do item..."></textarea>
    </div>
    <div class="row gap-1">
      <div class="col">
        <label class="form-label">Bônus CA</label>
        <input type="number" class="form-input" id="custom-ca" value="0">
        <div style="font-size:0.65rem;color:var(--text-muted)">soma na CA quando equipado</div>
      </div>
      <div class="col">
        <label class="form-label">CA Base</label>
        <input type="number" class="form-input" id="custom-ca-base" placeholder="—" min="0" step="1">
        <div style="font-size:0.65rem;color:var(--text-muted)">define a CA (ex.: 20). Não soma Destreza</div>
      </div>
      <div class="col">
        <label class="form-label">Dano</label>
        <input type="text" class="form-input" id="custom-dano" placeholder="Ex: 1d8+2 Cortante">
      </div>
      <div class="col">
        <label class="form-label">Bônus Ataque</label>
        <input type="number" class="form-input" id="custom-ataque" value="0">
      </div>
    </div>
    <div class="form-group" style="margin-top:8px">
      <label class="form-label">Peso (opcional)</label>
      <input type="number" class="form-input" id="custom-peso" placeholder="0" min="0" step="0.1" style="max-width:140px">
      <div style="font-size:0.65rem;color:var(--text-muted)">em kg (ex: 0,5)</div>
    </div>
  `;

  abrirModal('Item Customizado', html,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-salvar-custom">Adicionar</button>'
  );

  document.getElementById('btn-salvar-custom')?.addEventListener('click', () => {
    const nome = document.getElementById('custom-nome')?.value?.trim();
    if (!nome) { toast('Informe um nome', 'error'); return; }

    const _pesoRaw = document.getElementById('custom-peso')?.value?.trim() || '';
    const _pesoNum = _pesoRaw ? parseFloat(_pesoRaw.replace(',', '.')) : 0;
    personagem.inventario.push({
      nome: nome,
      tipo: 'customizado',
      quantidade: 1,
      equipado: false,
      descricao: document.getElementById('custom-desc')?.value || '',
      dados: {
        bonus_ca: document.getElementById('custom-ca')?.value || '0',
        // Mesmo campo, mesma semantica e mesmo nome do formulario da FICHA
        // (sheet/inventario.js): o criador e a ficha ja divergiram uma vez
        // neste item (os tetos de bonus so existiam num dos dois).
        ca_base: (document.getElementById('custom-ca-base')?.value || '').trim(),
        dano: document.getElementById('custom-dano')?.value || '',
        bonus_ataque: document.getElementById('custom-ataque')?.value || '0',
        peso: (_pesoNum > 0 ? `${fmtPeso(_pesoNum)} kg` : '')
      }
    });
    window.fecharModal();
    redesenhar();
  });
}

/** Devolve `valor` se for texto; senão, texto vazio. Rascunho alterado à mão pode trazer outro tipo. */
function soTexto(valor) {
  return typeof valor === 'string' ? valor : '';
}

/** Custo e peso do item; vazio quando não há nenhum dos dois. */
function custoPesoHtml(d) {
  if (!d.custo && !d.peso) return '';
  return `<p><strong>Custo:</strong> ${escHtml(d.custo || '—')} | <strong>Peso:</strong> ${escHtml(d.peso || '—')}</p>`;
}

/** Linha "rótulo: valor" do popup; vazio quando não há valor. */
function linhaHtml(rotulo, valor) {
  return valor ? `<p><strong>${rotulo}:</strong> ${escHtml(valor)}</p>` : '';
}

/** Dados e descrição do item e os cards das propriedades da arma. */
function dadosDoItemHtml(item) {
  const d = item.dados || {};
  const propriedades = [];
  let html = '';
  let maestria = null;

  if (item.tipo === 'arma') {
    html += linhaHtml('Categoria', d.categoria) + linhaHtml('Dano', d.dano) + linhaHtml('Propriedades', d.propriedades)
      + linhaHtml('Maestria', d.maestria) + custoPesoHtml(d);
    const acervo = dadosCache.propriedadesArmas || [];
    /** Entrada do acervo de propriedades com o nome, sem acento nem caixa. */
    const achar = (nome) => acervo.find(p => semAcento(p.nome).toLowerCase() === semAcento(nome).toLowerCase());
    if (d.propriedades) {
      for (const nome of soTexto(d.propriedades).split(',').map(p => p.trim().replace(/\s*\(.*\)/, ''))) {
        const prop = achar(nome);
        if (prop) propriedades.push({ nome: prop.nome, detalhe: `<div class="md-content">${mdParaHtml(prop.descricao)}</div>` });
      }
      maestria = d.maestria ? achar(soTexto(d.maestria)) : null;
    }
  } else if (item.tipo === 'armadura' || item.tipo === 'escudo') {
    html += linhaHtml('Categoria', d.categoria) + linhaHtml('Classe de Armadura', d.ca)
      + linhaHtml('Requisito de Força', d.requisito_forca !== '—' && d.requisito_forca)
      + linhaHtml('Furtividade', d.furtividade !== '—' && d.furtividade) + custoPesoHtml(d);
  } else {
    if (d.tipo_uso === 'consumivel') html += '<p><span class="badge equip-consumivel">Consumível</span></p>';
    html += custoPesoHtml(d);
  }

  const descricao = soTexto(d.descricao || item.descricao);
  if (descricao) html += `<div class="md-content equip-descricao">${mdParaHtml(descricao)}</div>`;
  if (propriedades.length) {
    html += `<div class="section-divider mt-1"><span>Propriedades</span></div>${cardsInfoHtml(propriedades)}`;
  }
  if (maestria) {
    html += `<div class="section-divider mt-1"><span>Maestria: ${escHtml(d.maestria)}</span></div>
      <div class="md-content">${mdParaHtml(maestria.descricao)}</div>`;
  }
  return { html: html || '<p class="equip-vazio">Sem informações adicionais disponíveis.</p>', propriedades };
}

/** Tira o item do inventário; sem efeito se ele já saiu. */
function removerItem(item) {
  const indice = personagem.inventario.indexOf(item);
  if (indice >= 0) personagem.inventario.splice(indice, 1);
}

/** Popup do item: dados, quantidade, Equipar (tipos sem botão na linha) e Remover. */
function mostrarDetalheItem(item, redesenhar) {
  // Enter repetido no nome não empilha outro popup.
  if (document.getElementById('modal-overlay').style.display === 'flex') return;
  const idx = personagem.inventario.indexOf(item);
  const { html, propriedades } = dadosDoItemHtml(item);

  abrirModal(item.nome, `
    <div class="equip-popup">
      ${html}
      <div class="equip-qtd">
        <strong>Quantidade</strong>
        <button type="button" class="btn btn-sm btn-secondary" data-qty-minus-inv="${idx}" aria-label="Diminuir quantidade">−</button>
        <span class="equip-qtd-valor">${escHtml(item.quantidade ?? 1)}</span>
        <button type="button" class="btn btn-sm btn-secondary" data-qty-plus-inv="${idx}" aria-label="Aumentar quantidade">+</button>
      </div>
      ${equipaNaLinha(item) ? '' : botaoEquiparHtml(item, idx, 'equipar-popup')}
      <button type="button" class="btn btn-sm btn-danger equip-remover" data-remover-idx="${idx}">Remover item</button>
    </div>`);

  const corpo = document.querySelector('#modal-corpo .equip-popup');
  ligarCardsInfo(corpo, propriedades);

  /** Muda a quantidade; em zero, remove o item e fecha o popup. */
  const mudarQuantidade = (delta) => {
    const nova = (item.quantidade ?? 1) + delta;
    if (nova <= 0) {
      removerItem(item);
      fecharModalTodos();
    } else {
      item.quantidade = nova;
      corpo.querySelector('.equip-qtd-valor').textContent = nova;
    }
    redesenhar();
  };
  corpo.querySelector('[data-qty-plus-inv]').addEventListener('click', () => mudarQuantidade(1));
  corpo.querySelector('[data-qty-minus-inv]').addEventListener('click', () => mudarQuantidade(-1));

  corpo.querySelector('[data-equip-idx]')?.addEventListener('click', (e) => {
    item.equipado = !item.equipado;
    e.currentTarget.textContent = item.equipado ? 'Equipado ✓' : 'Equipar';
    e.currentTarget.classList.toggle('btn-success', item.equipado);
    e.currentTarget.classList.toggle('btn-outline', !item.equipado);
    e.currentTarget.setAttribute('aria-pressed', String(item.equipado));
    redesenhar();
  });

  corpo.querySelector('[data-remover-idx]').addEventListener('click', () => {
    // O foco continua no botão: um segundo Enter não abre outra confirmação.
    if (document.querySelector('.sub-modal-overlay .equip-confirmacao')) return;
    abrirModal('Remover Item', `
      <p class="equip-confirmacao">Deseja realmente remover <strong>${escHtml(item.nome)}</strong>${item.quantidade > 1 ? ` (x${escHtml(item.quantidade)})` : ''} do inventário?</p>
    `, `
      <button class="btn btn-danger" id="btn-confirmar-rem-inv">Remover</button>
      <button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
    `);
    const confirmacao = [...document.querySelectorAll('.sub-modal-overlay')].at(-1);
    confirmacao.querySelector('#btn-confirmar-rem-inv').addEventListener('click', () => {
      removerItem(item);
      fecharModalTodos();
      redesenhar();
    });
  });
}
