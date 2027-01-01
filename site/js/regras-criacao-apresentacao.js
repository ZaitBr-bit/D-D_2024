// ============================================================
// Marcas e textos dos primeiros passos da criação. Regras puras: sem DOM.
// ============================================================
import { comoLista, nomeBaseTalento } from './regras-criacao-troca.js';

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

/** Frase "X já vem de ..." ou "X, Y e Z já vêm de ..."; `origem` traz a preposição. */
function frase(pericias, origem) {
  if (pericias.length === 1) return `${pericias[0]} já vem ${origem}.`;
  return `${pericias.slice(0, -1).join(', ')} e ${pericias.at(-1)} já vêm ${origem}.`;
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
