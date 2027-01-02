// ============================================================
// Criação de personagem: passos que existem para o personagem e o que
// falta em cada um.
//
// Regra pura: recebe o estado e o catálogo (creator/catalogo.js). A lista
// de pendências é o que bloqueia o passo e o que a linha "Falta" mostra.
// ============================================================
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES, POINT_BUY_CUSTOS, POINT_BUY_TOTAL } from './dados-classes.js';
import {
  INICIADO, casarInstancias, classeDe, comoLista, dadosDoAntecedente, escolhasDaClasse, limiteDeTruques,
  origensIniciadoEmMagia,
} from './regras-criacao-troca.js';
import { nivelNa } from './regras-multiclasse.js';

/** Passos da criação; a posição na lista é o `data-step` da trilha. */
export const PASSOS = [
  { id: 'classe', label: 'Classe' },
  { id: 'especie', label: 'Espécie' },
  { id: 'antecedente', label: 'Antecedente' },
  { id: 'atributos', label: 'Atributos' },
  { id: 'equipamento', label: 'Equipamento' },
  { id: 'magias', label: 'Magias' },
  { id: 'detalhes', label: 'Detalhes' },
];

const ATRIBUTO_MAXIMO = 20;
// Sem a lista de antecedentes, a tela mostra só o botão de recarregar.
const ALVO_ANTECEDENTE = '#btn-alterar-antecedente, #btn-recarregar-antecedentes';
const TEM_OPCOES = /Escolha\s+[A-Z]/i;
const PEDE_INSTRUMENTO = /instrumento musical à sua escolha/i;

/** Monta uma pendência: texto curto da linha, seletor do ponto, mensagem completa e a aba do passo, se houver. */
function pendencia(texto, alvo, mensagem, aba) {
  return { texto, alvo, mensagem, ...(aba ? { aba } : {}) };
}

/** Pendência de uma aba de magias da classe: o alvo é a própria aba. */
function naAba(texto, aba, mensagem) {
  return pendencia(texto, `#tabs-magias [data-aba="${aba}"]`, mensagem, aba);
}

/** Quantidade com a palavra no singular ou no plural: "1 truque", "3 truques". */
function contar(qtd, singular, plural = `${singular}s`) {
  return `${qtd} ${qtd === 1 ? singular : plural}`;
}

/** Nível do personagem na classe dele. */
function nivelDaClasse(personagem) {
  return nivelNa(personagem, classeDe(personagem)) || 1;
}

/** True se a classe conjura e pode ter magia a escolher; sem a tabela dela não dá para saber, e o passo fica. */
function classeTemMagia(personagem, catalogo) {
  if (!catalogo.classes[classeDe(personagem)]?.conjurador) return false;
  if (!catalogo.classeData?.tabela_caracteristicas) return true;
  return limiteDeTruques(personagem, catalogo) > 0
    || catalogo.limitesMagia(nivelDaClasse(personagem)).preparadas > 0;
}

/**
 * Índices em PASSOS dos passos que existem para o personagem. Magias só existe para quem
 * tem magia da classe ou Iniciado em Magia; sem classe escolhida, existem todos.
 */
export function passosDaCriacao({ personagem }, catalogo) {
  const temMagias = !classeDe(personagem) || classeTemMagia(personagem, catalogo)
    || origensIniciadoEmMagia(personagem).length > 0;
  return PASSOS.map((_, i) => i).filter((i) => PASSOS[i].id !== 'magias' || temMagias);
}

/** Classe e as escolhas dela disponíveis no nível. */
function pendenciasClasse({ personagem: p }, catalogo) {
  if (!classeDe(p)) return [pendencia('classe', '#grid-classes', 'Selecione uma classe')];
  return escolhasDaClasse(p, catalogo).flatMap(([chave, { titulo, maxEscolhas }]) => {
    const feitas = comoLista(p.escolhas_classe?.[chave]).length;
    if (feitas >= maxEscolhas) return [];
    return [pendencia(maxEscolhas > 1 ? `${titulo} (${feitas} de ${maxEscolhas})` : titulo,
      '#btn-alterar-classe', `Selecione ${maxEscolhas} opção(ões) de ${titulo}`)];
  });
}

/** Escolhas que o talento exige (Habilidoso e semelhantes), no contexto 'versatil' ou 'antecedente'. */
function pendenciasTalento(p, contexto, talento, alvo, catalogo) {
  const total = catalogo.numEscolhasTalento(talento);
  const faltam = total - comoLista(p.escolhas_talento?.[contexto]).length;
  if (faltam <= 0) return [];
  return [pendencia(`${contar(faltam, 'escolha')} de ${talento}`, alvo,
    `Selecione todas as ${total} escolhas de ${talento}`)];
}

/** Espécie, traço e o que ela deixa escolher: perícia, ferramenta e talento. */
function pendenciasEspecie({ personagem: p }, catalogo) {
  // Sem a lista de espécies, a tela mostra só o botão de recarregar, mesmo com espécie escolhida.
  if (!p.especie) return [pendencia('espécie', '#grid-especies, #btn-recarregar-especies', 'Selecione uma espécie')];
  const alvo = '#btn-alterar-especie, #btn-recarregar-especies';
  const lista = [];
  const traco = catalogo.tracosEspecie[p.especie];
  if (traco && comoLista(p.tracos_escolhidos).length < traco.maxEscolhas) {
    lista.push(pendencia(traco.titulo, alvo, `Selecione ${traco.maxEscolhas} traço(s) de ${traco.titulo}`));
  }
  const { pericia, ferramenta, talento } = catalogo.escolhasEspecie[p.especie] || {};
  const faltam = pericia ? pericia.qtd - comoLista(p[pericia.campo]).length : 0;
  if (faltam > 0) {
    lista.push(pendencia(`${contar(faltam, 'perícia')} de ${pericia.traco}`, alvo, pericia.qtd > 1
      ? `Selecione as ${pericia.qtd} perícias de ${pericia.traco}` : `Selecione a perícia de ${pericia.traco}`));
  }
  if (ferramenta && !p[ferramenta.campo]) {
    lista.push(pendencia(`ferramenta de ${ferramenta.traco}`, alvo, `Selecione a ferramenta de ${ferramenta.traco}`));
  }
  if (talento && !p.talento_versatil) {
    lista.push(pendencia(`talento de ${talento.traco}`, alvo, `Selecione um Talento de Origem (${talento.traco})`));
  }
  return [...lista, ...pendenciasTalento(p, 'versatil', p.talento_versatil, alvo, catalogo)];
}

/** Modo do bônus do antecedente: o gravado ou, sem ele, o que os valores escolhidos indicam. */
function modoDoBonus(escolhas) {
  if (escolhas.modo_bonus) return escolhas.modo_bonus;
  return !escolhas.bonus2 && !escolhas.bonus1 && escolhas.bonus111?.length ? '1-1-1' : '2-1';
}

/** Bônus de atributos do antecedente: os dois modos somam 3. */
function pendenciasBonus({ personagem: p, escolhas }, catalogo) {
  const valores = Object.values(p.bonus_antecedente || {});
  const total = valores.reduce((soma, v) => soma + v, 0);
  if (total >= 3) return [];
  const mensagem = 'Distribua os bônus de atributos do antecedente (+2/+1 ou +1/+1/+1)';
  // Sem os dados do antecedente, a tela não desenha os campos do bônus.
  const alvo = (campo) => (dadosDoAntecedente(p, catalogo) ? campo : ALVO_ANTECEDENTE);
  if (!total) return [pendencia('bônus de atributos', alvo('#antecedente-distribuicao'), mensagem)];
  if (modoDoBonus(escolhas) === '1-1-1') {
    return [pendencia(`mais ${contar(3 - total, 'atributo')} com +1`, alvo('#dist-atributos'), mensagem)];
  }
  return [valores.includes(2)
    ? pendencia('escolher o +1', alvo('#bonus-1'), mensagem)
    : pendencia('escolher o +2', alvo('#bonus-2'), mensagem)];
}

/** Antecedente, ferramenta dele, escolhas do talento e bônus de atributos. */
function pendenciasAntecedente(estado, catalogo) {
  const p = estado.personagem;
  if (!p.antecedente) {
    return [pendencia('antecedente', '#grid-antecedentes, #btn-recarregar-antecedentes', 'Selecione um antecedente')];
  }
  const alvo = ALVO_ANTECEDENTE;
  const escolha = catalogo.escolhasAntecedente[p.antecedente];
  return [
    ...(escolha && !p.escolhas_antecedente?.[escolha.campo]
      ? [pendencia(escolha.titulo, alvo, `Selecione ${escolha.titulo}`)] : []),
    ...pendenciasTalento(p, 'antecedente', p.talento_antecedente, alvo, catalogo),
    ...pendenciasBonus(estado, catalogo),
  ];
}

/** Valores dos atributos, conforme o método; sem método gravado, vale o Conjunto Padrão. */
function pendenciasValores({ personagem: p, escolhas: e }) {
  const modo = e.attrMode || 'standard';
  if (modo === 'standard') {
    const vagos = ATRIBUTOS_KEYS.filter((k) => e.stdAssign?.[k] === undefined);
    if (!vagos.length) return [];
    return [pendencia(contar(vagos.length, 'atributo'), `[data-attr-key="${vagos[0]}"]`,
      `Distribua todos os valores do Conjunto Padrão (${6 - vagos.length}/6 atribuídos)`)];
  }
  if (modo === 'pointbuy') {
    const custo = ATRIBUTOS_KEYS.reduce((soma, k) => soma + (POINT_BUY_CUSTOS[e.pbValues?.[k] ?? 8] || 0), 0);
    const restante = POINT_BUY_TOTAL - custo;
    if (restante > 0) {
      return [pendencia(`gastar ${contar(restante, 'ponto')}`, '[data-pb-key][data-dir="+1"]:not([disabled])',
        `Gaste todos os pontos de Compra de Pontos (${restante} restantes)`)];
    }
    if (restante < 0) {
      return [pendencia(`tirar ${contar(-restante, 'ponto')}`, '[data-pb-key][data-dir="-1"]:not([disabled])',
        'Você excedeu o limite de pontos na Compra de Pontos')];
    }
  }
  if (modo === 'rolagem') {
    const vagos = ATRIBUTOS_KEYS.filter((k) => e.rolagemValores?.[k] === undefined);
    if (!vagos.length) return [];
    return [pendencia(`rolar ${contar(vagos.length, 'atributo')}`, `[data-rolar-key="${vagos[0]}"]`,
      `Role os dados para todos os atributos (${6 - vagos.length}/6 rolados)`)];
  }
  if (modo === 'manual') {
    return ATRIBUTOS_KEYS
      .filter((k) => (p.atributos_base?.[k] ?? 10) + (p.bonus_antecedente?.[k] || 0) > ATRIBUTO_MAXIMO)
      .map((k) => pendencia(`${ATRIBUTOS_NOMES[k]} passa de ${ATRIBUTO_MAXIMO}`, `[data-manual-key="${k}"]`,
        `${ATRIBUTOS_NOMES[k]} passa de ${ATRIBUTO_MAXIMO} com o bônus do antecedente`));
  }
  return [];
}

/** Valores dos atributos e perícias da classe. */
function pendenciasAtributos(estado, catalogo) {
  const total = catalogo.classes[classeDe(estado.personagem)]?.num_pericias || 0;
  const feitas = (estado.escolhas.pericias_classe_sel || []).length;
  return [
    ...pendenciasValores(estado),
    ...(feitas < total ? [pendencia(contar(total - feitas, 'perícia'), '#pericias-content',
      `Selecione ${total} perícias da classe (${feitas} selecionadas)`)] : []),
  ];
}

/** Opção do pacote da classe e do antecedente, quando o livro dá escolha, e instrumento do pacote. */
function pendenciasEquipamento({ personagem: p }, catalogo) {
  const daClasse = catalogo.classeData?.tracos_basicos?.['Equipamento Inicial'] || '';
  const doAntecedente = dadosDoAntecedente(p, catalogo)?.equipamento?.replace(/\*/g, '') || '';
  const lista = [];
  if (TEM_OPCOES.test(daClasse) && !p.escolha_equip_classe) {
    lista.push(pendencia('equipamento da classe', '[data-equip-tipo="classe"]',
      'Selecione o equipamento inicial da classe'));
  }
  if (PEDE_INSTRUMENTO.test(daClasse) && !p.instrumento_classe_escolhido) {
    lista.push(pendencia('instrumento', '#escolha-instrumento-classe',
      'Escolha um Instrumento Musical para o equipamento da classe'));
  }
  if (TEM_OPCOES.test(doAntecedente) && !p.escolha_equip_antecedente) {
    lista.push(pendencia('equipamento do antecedente', '[data-equip-tipo="antecedente"]',
      'Selecione o equipamento do antecedente'));
  }
  return lista;
}

/** Magias de 1º círculo do grimório (`total`) e as preparadas, que têm de estar nele. */
function pendenciasGrimorio(p, total, preparadas) {
  const grimorio = Array.isArray(p.grimorio) ? p.grimorio : [];
  const escolhidas = p.magias_preparadas || [];
  const lista = [];
  const validas = grimorio.filter((m) => Number(m?.circulo) === 1).length;
  const mensagem = `Selecione ${total} magias de 1º círculo para o grimório (${grimorio.length} selecionadas)`;
  if (validas < total) lista.push(naAba(`${total - validas} do grimório`, 'grimorio', mensagem));
  else if (grimorio.length > total) lista.push(naAba(`tirar ${grimorio.length - total} do grimório`, 'grimorio', mensagem));

  const noGrimorio = escolhidas.filter((m) => m?.nome && grimorio.some((g) => g?.nome === m.nome)).length;
  const mensagemPreparadas = escolhidas.length < preparadas
    ? `Selecione ${preparadas} magias (${escolhidas.length} selecionadas)`
    : `Selecione ${preparadas} magias preparadas que também estejam no grimório`;
  if (noGrimorio < preparadas) {
    lista.push(naAba(contar(preparadas - noGrimorio, 'preparada'), 'preparadas', mensagemPreparadas));
  } else if (escolhidas.length > preparadas) {
    lista.push(naAba(`tirar ${contar(escolhidas.length - preparadas, 'preparada')}`, 'preparadas', mensagemPreparadas));
  }
  return lista;
}

/** Truques, grimório e magias da classe. */
function pendenciasMagiasDaClasse(p, catalogo) {
  const nivel = nivelDaClasse(p);
  const truques = limiteDeTruques(p, catalogo);
  const { preparadas } = catalogo.limitesMagia(nivel);
  const lista = [];
  const truquesFeitos = (p.magias_conhecidas || []).filter((m) => m.circulo === 0).length;
  if (truquesFeitos < truques) {
    lista.push(naAba(contar(truques - truquesFeitos, 'truque'), 'truques',
      `Selecione ${truques} truques (${truquesFeitos} selecionados)`));
  }
  const grimorio = nivel === 1 ? catalogo.grimorioInicial[classeDe(p)] : 0;
  if (grimorio) return [...lista, ...pendenciasGrimorio(p, grimorio, preparadas)];

  const feitas = (p.magias_preparadas || []).length;
  if (feitas < preparadas) {
    lista.push(naAba(contar(preparadas - feitas, 'magia'), 'magias',
      `Selecione ${preparadas} magias (${feitas} selecionadas)`));
  }
  return lista;
}

/**
 * Uma instância por Iniciado em Magia, sem alterar o personagem. Lista fixa do antecedente:
 * a tela troca a gravada por ela e descarta as magias da outra lista.
 */
export function instanciasDoIniciado(p) {
  const origens = origensIniciadoEmMagia(p);
  return casarInstancias(p.iniciado_em_magia_instancias, origens).map((im, i) => {
    const { listaFixa } = origens[i];
    return listaFixa && im?.lista !== listaFixa ? { atributo: im?.atributo, lista: listaFixa } : im || {};
  });
}

/** Escolhas de cada Iniciado em Magia; com dois, o texto diz de qual se fala. */
function pendenciasIniciado(p, catalogo) {
  const instancias = instanciasDoIniciado(p);

  return instancias.flatMap((im, i) => {
    const numero = instancias.length > 1 ? ` (${i + 1})` : '';
    const rotulo = `${INICIADO}${numero}`;
    const truques = (im.truques || []).length;
    // As abas só existem depois de escolhida a lista.
    const aba = (nome) => (im.lista ? `#tabs-im-${i} [data-im-tab="${nome}"]` : `#im-magias-area-${i}`);
    const lista = [];
    /** Pendência da aba deste talento. */
    const doTalento = (texto, alvo, mensagem) => pendencia(texto, alvo, mensagem, `talento-${i}`);
    if (!im.lista) {
      lista.push(doTalento(`lista do talento${numero}`, `#im-lista-${i}`, `${rotulo}: selecione a lista de magias`));
    } else if (instancias.slice(0, i).some((outra) => outra.lista === im.lista)) {
      lista.push(doTalento(`outra lista no talento${numero}`, `#im-lista-${i}`,
        `${INICIADO}: cada instância deve usar uma lista de magias diferente`));
    }
    if (!im.atributo) {
      lista.push(doTalento(`atributo do talento${numero}`, `#im-atributo-${i}`,
        `${rotulo}: selecione o atributo de conjuração`));
    }
    if (truques < 2) {
      lista.push(doTalento(`${contar(2 - truques, 'truque')} do talento${numero}`, aba('truques'),
        `${rotulo}: selecione 2 truques`));
    }
    if (!im.magia) {
      lista.push(doTalento(`1 magia do talento${numero}`, aba('c1'), `${rotulo}: selecione 1 magia de 1o círculo`));
    }
    if (lista.length) return lista;
    const { valido, erro } = catalogo.validarTalento({}, INICIADO, { iniciado_em_magia: im });
    return valido ? [] : [doTalento(`rever o talento${numero}`, `#im-lista-${i}`, `${rotulo}: ${erro}`)];
  });
}

/** Magias da classe conjuradora e do Iniciado em Magia. */
function pendenciasMagias({ personagem: p }, catalogo) {
  if (!catalogo.classes[classeDe(p)]?.conjurador) return pendenciasIniciado(p, catalogo);
  // Sem a tabela da classe os limites não são conhecidos: nada é cobrado neste passo.
  if (!catalogo.classeData?.tabela_caracteristicas) return [];
  return [...pendenciasMagiasDaClasse(p, catalogo), ...pendenciasIniciado(p, catalogo)];
}

/** Nome e idiomas adicionais da origem. */
function pendenciasDetalhes({ personagem: p }, catalogo) {
  const lista = [];
  const nome = (p.nome || '').trim();
  if (!nome || nome === 'Sem Nome') lista.push(pendencia('nome', '#det-nome', 'Informe o nome do personagem'));
  const regra = catalogo.regraIdiomas(p.antecedente, p.especie);
  const feitos = new Set((p.idiomas || [])
    .filter((i) => regra.opcoes.includes(i) && !regra.obrigatorios.includes(i))).size;
  if (feitos < regra.maxAdicionais) {
    lista.push(pendencia(contar(regra.maxAdicionais - feitos, 'idioma'), '#det-idiomas-grid',
      `Selecione ${regra.maxAdicionais} idiomas adicionais (${feitos} selecionados)`));
  }
  return lista;
}

const REGRAS = {
  classe: pendenciasClasse,
  especie: pendenciasEspecie,
  antecedente: pendenciasAntecedente,
  atributos: pendenciasAtributos,
  equipamento: pendenciasEquipamento,
  magias: pendenciasMagias,
  detalhes: pendenciasDetalhes,
};

/**
 * O que falta no passo, na ordem da tela. Lista vazia libera o passo.
 *
 * @param {string} id Id do passo em PASSOS.
 * @param {{personagem: object, escolhas: object}} estado Não é alterado.
 * @param {object} catalogo Tabelas e dados do livro (creator/catalogo.js).
 * @returns {{texto: string, alvo: string, mensagem: string, aba?: string}[]} `alvo` é o seletor CSS do
 *   ponto que falta; `aba`, a aba do passo Magias que o contém.
 */
export function pendenciasDoPasso(id, estado, catalogo) {
  return REGRAS[id](estado, catalogo);
}

/** Linha acima dos botões: "Falta: a, b" ou, sem pendência, o texto `completo`. */
export function linhaDePendencias(lista, completo = 'Tudo certo neste passo') {
  return lista.length ? `Falta: ${lista.map((p) => p.texto).join(', ')}` : completo;
}
