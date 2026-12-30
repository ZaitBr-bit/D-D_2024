// ============================================================
// Números do personagem em Forma Selvagem. Sem DOM.
// Os cálculos da ficha rodam sobre uma cópia "em jogo" que nunca é salva.
// ============================================================
import { PERICIAS, ATRIBUTOS_NOMES, ATRIBUTO_NOME_PARA_KEY } from './dados-classes.js';
import { calcCA, calcMod, calcBonusPericia, bonusProficiencia } from './utils.js';
import { atributoEfetivo } from './regras-atributos.js';
import { nivelNa, subclasseDe, nivelTotal } from './regras-multiclasse.js';
import { ehProficienteEmSalvaguarda } from './regras-salvaguardas.js';
import { somaEfeitos } from './regras-itens-magicos.js';
import { ehArmaDeAtaque, ehItemDeMao, ehEscudoItem } from './regras-ataque.js';
import { circuloDoItemPergaminho } from './regras-pergaminho.js';
import { caNaForma, equipamentoDaForma, SUBCLASSE_LUA } from './regras-forma-selvagem.js';
import { lerBlocoFera } from './regras-bloco-fera.js';

const FISICOS = ['forca', 'destreza', 'constituicao'];

export { equipamentoDaForma };

/** Se o item precisa das mãos e não conta em forma: arma, escudo, item de mão ou pergaminho. */
export function exigeMaos(item) {
  return ehArmaDeAtaque(item) || ehItemDeMao(item) || ehEscudoItem(item) || circuloDoItemPergaminho(item) !== null;
}

/** Itens que têm efeito na forma: nenhum se fundido; em uso, sem os que exigem mãos. */
function itensQueContam(p) {
  if (equipamentoDaForma(p) !== 'usado') return [];
  return (p.inventario || []).filter((i) => !exigeMaos(i));
}

/**
 * Cópia rasa do personagem em forma: físicos e perícias da Fera, sem espécie,
 * só com os itens que contam.
 * @param {object} p Personagem real, não alterado.
 * @param {object} bloco BlocoFera.
 * @returns {object}
 */
export function personagemEmJogo(p, bloco) {
  return {
    ...p,
    atributos: { // atributo-base: a cópia troca o valor-base físico pelo da Fera
      ...p.atributos, // atributo-base: mentais continuam os do personagem
      ...Object.fromEntries(FISICOS.map((k) => [k, bloco.atributos[k].valor])),
    },
    especie: '',
    tracos_escolhidos: [],
    ca_alternativa_escolhida: null,
    inventario: itensQueContam(p),
    pericias_proficientes: [...new Set([...(p.pericias_proficientes || []), ...Object.keys(bloco.pericias)])],
  };
}

/** CA em forma: a maior entre a da Fera (ou do Círculo da Lua) e as do personagem, mais os bônus. */
export function caEmForma(p, criatura, passivos = null) {
  const copia = personagemEmJogo(p, lerBlocoFera(criatura));
  const modSab = calcMod(atributoEfetivo(copia, 'sabedoria'));
  return calcCA(copia, passivos, { caBaseMinima: caNaForma(criatura, subclasseDe(p, 'Druida'), modSab) });
}

/**
 * Perícia em forma: vale o maior entre a conta do personagem e o bloco; efeitos mágicos somam depois.
 * @returns {{bonus: number, proficiente: boolean, doBloco: boolean}}
 */
export function periciaEmForma(p, bloco, nome, opcoes = {}) {
  const copia = personagemEmJogo(p, bloco);
  const efeitos = (copia.efeitos_magicos || [])
    .filter((e) => e.tipo === 'bonus_pericia' && typeof e.bonus === 'number' && e.pericia === nome)
    .reduce((soma, e) => soma + e.bonus, 0);
  const proprio = calcBonusPericia(copia, nome, opcoes) - efeitos;
  const daFera = bloco.pericias[nome];
  const doBloco = daFera > proprio && PERICIAS.some((x) => x.nome === nome);
  return {
    bonus: (doBloco ? daFera : proprio) + efeitos,
    proficiente: copia.pericias_proficientes.includes(nome),
    doBloco,
  };
}

/** Passiva em forma: 10 + a perícia em forma. `opcoes` leva a Fúria e a Força Primordial. */
export function passivaEmForma(p, bloco, nome, opcoes = {}) {
  return 10 + periciaEmForma(p, bloco, nome, opcoes).bonus;
}

/**
 * Salvaguarda em forma, proficiente se o personagem ou a Fera for; vale o maior entre a conta e o bloco.
 * @returns {{bonus: number, proficiente: boolean, doBloco: boolean}}
 */
export function salvaguardaEmForma(p, bloco, chave) {
  const copia = personagemEmJogo(p, bloco);
  const daFera = bloco.atributos[chave]; // atributo-base: valor do bloco da Fera, não do personagem
  const proficiente = ehProficienteEmSalvaguarda(copia, ATRIBUTOS_NOMES[chave]) || daFera.sg > daFera.mod;
  let proprio = calcMod(atributoEfetivo(copia, chave));
  if (proficiente) proprio += bonusProficiencia(nivelTotal(p));
  // Vigor Aumentado (Círculo da Lua 6): soma opcional, por isso nunca negativa.
  if (chave === ATRIBUTO_NOME_PARA_KEY['Constituição'] && subclasseDe(p, 'Druida') === SUBCLASSE_LUA && nivelNa(p, 'Druida') >= 6) {
    proprio += Math.max(0, calcMod(atributoEfetivo(copia, 'sabedoria')));
  }
  const doBloco = daFera.sg > proprio;
  return { bonus: (doBloco ? daFera.sg : proprio) + somaEfeitos(copia, 'salvaguarda'), proficiente, doBloco };
}

/** Textos dos danos extras que o druida pode somar aos ataques da forma. */
export function lembretesDeAtaque(p) {
  const nivel = nivelNa(p, 'Druida');
  const lua = subclasseDe(p, 'Druida') === SUBCLASSE_LUA;
  const lembretes = [];
  if (nivel >= 7) {
    lembretes.push(`Ataque Primal: uma vez por turno, ao acertar, +${nivel >= 15 ? '2d8' : '1d8'} de dano Elétrico, Gélido, Ígneo ou Trovejante (se você escolheu Ataque Primal).`);
  }
  if (lua && nivel >= 6) lembretes.push('Radiância Lunar: cada ataque pode causar o dano normal ou Radiante, à sua escolha ao acertar.');
  if (lua && nivel >= 14) lembretes.push('Radiância Lunar Aprimorada: uma vez por turno, +2d10 de dano Radiante ao acertar um ataque.');
  return lembretes;
}
