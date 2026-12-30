// ============================================================
// Ficha: liga as regras de números da Forma Selvagem ao personagem aberto.
// A cópia "em jogo" é só de leitura: nunca é gravada nem passada a quem grava.
// ============================================================
import { lerBlocoFera } from '../regras-bloco-fera.js';
import { estadoFormaSelvagem } from '../regras-forma-selvagem.js';
import { personagemEmJogo } from '../regras-numeros-forma.js';
import { escHtml } from '../utils.js';
import { getDeslocamentoFinal } from './combate.js';
import { char, emSomenteLeitura } from './estado.js';
import { criaturasApendice } from './familiar.js';

const FISICOS = ['forca', 'destreza', 'constituicao'];

/** Forma ativa com a criatura, o bloco e a cópia em jogo; null fora da forma, sem a Fera nos dados ou em somente leitura. */
export function formaEmJogo() {
  const estado = !emSomenteLeitura() && estadoFormaSelvagem(char);
  const criatura = estado && criaturasApendice().find((c) => c.nome === estado.forma);
  if (!criatura) return null;
  const bloco = lerBlocoFera(criatura);
  return { criatura, bloco, p: personagemEmJogo(char, bloco) };
}

/** Personagem cujos números a tela mostra: a cópia em forma, senão o real. */
export function personagemDaTela() {
  return formaEmJogo()?.p ?? char;
}

/** Selo "Fera"; o toque mostra a explicação (ligado por setupEventosVantagemDesvantagem). */
export function seloFera(explicacao) {
  return `<span class="selo-fera" data-vd-info="${escHtml(explicacao)}">Fera</span>`;
}

/** Se o resultado de perícia ou salvaguarda em forma veio da Fera: bloco, atributo físico ou proficiência só dela. */
export function veioDaFera(chaveAtributo, resultado, proficienteProprio) {
  return resultado.doBloco || FISICOS.includes(chaveAtributo) || (resultado.proficiente && !proficienteProprio);
}

/** Velocidades extras sem o parêntese externo: "12 metros, Escalada 9m". */
export function semParenteseExterno(deslocamento) {
  return deslocamento.replace(/\s*\((.*)\)$/, ', $1');
}

/** Texto do deslocamento na forma, com todas as velocidades da Fera e sem sobrecarga. */
export function deslocamentoEmForma(forma) {
  return getDeslocamentoFinal(forma.bloco.deslocamento, forma.p, {
    velocidades: forma.bloco.velocidades, ignorarSobrecarga: true,
  });
}
