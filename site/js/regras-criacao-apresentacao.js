// ============================================================
// Marcas e textos dos passos da criação. Regras puras: sem DOM.
// ============================================================
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES } from './dados-classes.js';
import { DENOMINACOES } from './moedas.js';
import { PASSOS, instanciasDoIniciado, passosDaCriacao } from './regras-criacao-pendencias.js';
import { classeDe, comoLista, dadosDoAntecedente, limiteDeTruques, nomeBaseTalento } from './regras-criacao-troca.js';
import { nivelNa } from './regras-multiclasse.js';
import { calcMod, calcPVNivel1 } from './utils.js';

/**
 * True se o antecedente aumenta o atributo primário da classe.
 * "A e B" exige os dois atributos; "A ou B" aceita um deles.
 */
export function antecedenteBomPara(antecedente, infoClasse) {
  const primario = infoClasse?.atributo_primario;
  if (!antecedente?.valores_atributo || !primario) return false;
  const valores = antecedente.valores_atributo.split(',').map((x) => x.trim());
  /** True se o antecedente aumenta o atributo. */
  const tem = (atributo) => valores.includes(atributo);
  return primario.includes(' ou ') ? primario.split(' ou ').some(tem) : primario.split(' e ').every(tem);
}

/** Lista em texto corrido: "A", "A e B" ou "A, B e C". */
export function enumerar(itens) {
  return itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

/** Frase "X já vem de ..." ou "X, Y e Z já vêm de ..."; `origem` traz a preposição. */
function frase(pericias, origem) {
  return `${enumerar(pericias)} já ${pericias.length === 1 ? 'vem' : 'vêm'} ${origem}.`;
}

/** Escudo: o do pacote inicial tem tipo 'armadura' e o da loja, tipo 'escudo'. */
function ehEscudo(item) {
  return item.nome === 'Escudo' || item.dados?.categoria === 'Escudo';
}

/** Aviso de que há armadura no inventário e nenhuma está vestida; vazio nos outros casos. */
export function avisoArmadura(inventario) {
  const armaduras = (inventario || []).filter((item) => item.tipo === 'armadura' && !ehEscudo(item));
  if (!armaduras.length || armaduras.some((item) => item.equipado)) return '';
  const nomes = enumerar(armaduras.map((item) => item.nome));
  return `Você leva ${nomes}, mas não está vestindo${armaduras.length > 1 ? ' nenhuma' : ''}.`;
}

/** Moedas diferentes de zero, da platina ao cobre: "2 PL e 18 PO"; carteira vazia é "0 PO". */
export function textoDasMoedas(moedas) {
  const partes = DENOMINACOES.filter((tipo) => moedas?.[tipo]).map((tipo) => `${moedas[tipo]} ${tipo.toUpperCase()}`);
  return enumerar(partes) || '0 PO';
}

/**
 * Frases que dizem de onde vem cada perícia que não é da classe: antecedente, espécie e talento.
 * Talentos com o mesmo nome dividem a frase; ferramentas ficam fora.
 *
 * @param {{personagem: object, escolhas: object}} estado
 * @param {{escolhasEspecie: object, pericias: string[]}} catalogo
 * @returns {string[]} Uma frase por fonte que concede perícia.
 */
export function origemDasPericias({ personagem: p, escolhas }, { escolhasEspecie, pericias }) {
  const traco = escolhasEspecie[p.especie]?.pericia;
  const fontes = [
    [comoLista(escolhas.pericias_antecedente), `do ${p.antecedente}`],
    [comoLista(traco && p[traco.campo]), `de ${traco?.traco}`],
  ];
  const porTalento = new Map();
  for (const contexto of ['antecedente', 'versatil']) {
    const talento = nomeBaseTalento(p[`talento_${contexto}`]);
    const ganhas = (p.escolhas_talento?.[contexto] || []).filter((x) => pericias.includes(x));
    if (talento && ganhas.length) porTalento.set(talento, [...(porTalento.get(talento) || []), ...ganhas]);
  }
  for (const [talento, ganhas] of porTalento) fontes.push([ganhas, `do talento ${talento}`]);

  return fontes.filter(([lista]) => lista.length).map(([lista, origem]) => frase([...new Set(lista)], origem));
}

/** Nomes das magias da lista gravada; lista ausente ou de outro tipo não tem nenhum. */
function nomesDe(lista) {
  return (Array.isArray(lista) ? lista : []).map((m) => m?.nome).filter(Boolean);
}

/**
 * Abas do passo Magias, na ordem da tela: uma por escolha que existe para o personagem.
 *
 * @param {{personagem: object}} estado
 * @param {object} catalogo Catálogo com os dados da classe (creator/catalogo.js).
 * @returns {{id: string, rotulo: string, feitas: number, total: number, nomes: string[]}[]}
 */
export function abasDeMagias({ personagem: p }, catalogo) {
  const abas = [];
  /** Acrescenta a aba, se há o que escolher nela. */
  const aba = (id, rotulo, total, nomes) => {
    if (total > 0) abas.push({ id, rotulo, feitas: nomes.length, total, nomes });
  };

  const classe = classeDe(p);
  if (catalogo.classes[classe]?.conjurador && catalogo.classeData?.tabela_caracteristicas) {
    const nivel = nivelNa(p, classe) || 1;
    const { preparadas } = catalogo.limitesMagia(nivel);
    const truques = (Array.isArray(p.magias_conhecidas) ? p.magias_conhecidas : []).filter((m) => m?.circulo === 0);
    aba('truques', 'Truques', limiteDeTruques(p, catalogo), nomesDe(truques));
    const grimorio = nivel === 1 ? catalogo.grimorioInicial[classe] : 0;
    if (grimorio) {
      aba('grimorio', 'Grimório', grimorio, nomesDe(p.grimorio));
      aba('preparadas', 'Preparadas', preparadas, nomesDe(p.magias_preparadas));
    } else {
      aba('magias', 'Magias', preparadas, nomesDe(p.magias_preparadas));
    }
  }

  const instancias = instanciasDoIniciado(p);
  instancias.forEach((im, i) => aba(`talento-${i}`, instancias.length > 1 ? `Talento ${i + 1}` : 'Talento',
    3, [...(im.truques || []), im.magia].filter(Boolean)));
  return abas;
}

/**
 * PV do personagem criado: dado de vida e Constituição, mais os bônus de Anão e de Vigoroso.
 *
 * @param {object} p Personagem em criação.
 * @param {{classes: object}} catalogo
 * @returns {{total: number, anao: number, vigoroso: number}} Tudo 0 sem classe.
 */
export function pvInicial(p, catalogo) {
  const info = catalogo.classes[classeDe(p)];
  if (!info) return { total: 0, anao: 0, vigoroso: 0 };
  const nivel = p.nivel || 1;
  const anao = p.especie === 'Anão' ? nivel : 0;
  const vigoroso = (p.talentos || []).some((t) => nomeDoTalento(t) === 'Vigoroso') ? nivel * 2 : 0;
  // atributo-base: na criação não há item nem efeito, então vale o valor-base.
  const total = calcPVNivel1(info.dado_vida, calcMod(p.atributos.constituicao)) + anao + vigoroso;
  return { total, anao, vigoroso };
}

/** Nome do talento gravado como texto ou como objeto. */
function nomeDoTalento(talento) {
  return typeof talento === 'string' ? talento : talento?.nome;
}

/** Quem é o personagem em uma linha: "Aasimar Mago, Sábio. PV 8". */
export function linhaDoPersonagem({ personagem: p }, catalogo) {
  const quem = [[p.especie, classeDe(p)].filter(Boolean).join(' '), p.antecedente].filter(Boolean).join(', ');
  return `${quem}. PV ${pvInicial(p, catalogo).total}`;
}

/** Junta as partes preenchidas de uma linha do resumo. */
function juntar(partes, separador = '; ') {
  return partes.filter(Boolean).join(separador);
}

/** Classe, com a subclasse e as escolhas dela entre parênteses. */
function resumoClasse({ personagem: p }) {
  const escolhas = juntar([p.subclasse, ...Object.values(p.escolhas_classe || {}).flatMap(comoLista)], ', ');
  return juntar([classeDe(p), escolhas && `(${escolhas})`], ' ');
}

/** Espécie, traço e o que ela deixou escolher: perícia, ferramenta e talento. */
function resumoEspecie({ personagem: p }, catalogo) {
  const { pericia, ferramenta } = catalogo.escolhasEspecie[p.especie] || {};
  const escolhas = [
    ...comoLista(pericia && p[pericia.campo]), ferramenta && p[ferramenta.campo], p.talento_versatil,
  ];
  return juntar([p.especie, comoLista(p.tracos_escolhidos).join(', '), juntar(escolhas, ', ')]);
}

/** Antecedente, ferramenta dele e os talentos do personagem. */
function resumoAntecedente({ personagem: p }, catalogo) {
  const escolha = catalogo.escolhasAntecedente[p.antecedente];
  const ferramenta = escolha ? p.escolhas_antecedente?.[escolha.campo]
    : dadosDoAntecedente(p, catalogo)?.ferramentas;
  return juntar([p.antecedente, ferramenta, (p.talentos || []).map(nomeDoTalento).join(', ')]);
}

/** Os seis atributos, o PV e as perícias da classe. */
function resumoAtributos({ personagem: p, escolhas }, catalogo) {
  // atributo-base: na criação não há item nem efeito, então vale o valor-base.
  const valores = ATRIBUTOS_KEYS.map((k) => `${ATRIBUTOS_NOMES[k].slice(0, 3)} ${p.atributos[k]}`).join(', ');
  return juntar([`${valores}. PV ${pvInicial(p, catalogo).total}`, comoLista(escolhas.pericias_classe_sel).join(', ')]);
}

/** Armadura e escudo vestidos, aviso de armadura guardada, quantidade de itens e dinheiro. */
function resumoEquipamento({ personagem: p }) {
  const inventario = p.inventario || [];
  const vestidos = inventario.filter((i) => i.equipado && (i.tipo === 'armadura' || i.tipo === 'escudo'));
  const itens = { 0: 'nenhum item', 1: '1 item' }[inventario.length] || `${inventario.length} itens`;
  return juntar([
    vestidos.map((i) => i.nome).join(', '), avisoArmadura(inventario).replace(/\.$/, ''), itens,
    textoDasMoedas(p.moedas),
  ]);
}

/** Nomes escolhidos em cada aba de magias; a do talento leva a lista e o atributo. */
function resumoMagias(estado, catalogo) {
  const instancias = instanciasDoIniciado(estado.personagem);
  return juntar(abasDeMagias(estado, catalogo).map(({ id, rotulo, nomes }) => {
    const im = id.startsWith('talento-') ? instancias[Number(id.split('-')[1])] : null;
    const detalhe = im ? juntar([im.lista, ATRIBUTOS_NOMES[im.atributo]], ', ') : '';
    return `${rotulo}${detalhe ? ` (${detalhe})` : ''}: ${nomes.join(', ') || 'a escolher'}`;
  }));
}

const RESUMOS = {
  classe: resumoClasse,
  especie: resumoEspecie,
  antecedente: resumoAntecedente,
  atributos: resumoAtributos,
  equipamento: resumoEquipamento,
  magias: resumoMagias,
};

/**
 * Uma linha por passo que existe para o personagem, na ordem da trilha, sem Detalhes.
 *
 * @param {{personagem: object, escolhas: object}} estado
 * @param {object} catalogo Catálogo com os dados da classe (creator/catalogo.js).
 * @returns {{passo: number, rotulo: string, valor: string}[]} `passo` é o índice em PASSOS.
 */
export function resumoDoPersonagem(estado, catalogo) {
  return passosDaCriacao(estado, catalogo)
    .filter((passo) => RESUMOS[PASSOS[passo].id])
    .map((passo) => ({
      passo, rotulo: PASSOS[passo].label, valor: RESUMOS[PASSOS[passo].id](estado, catalogo) || 'a escolher',
    }));
}
