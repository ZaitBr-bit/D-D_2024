// ============================================================
// Ficha: liga as regras de números da Forma Selvagem ao personagem aberto.
// A cópia "em jogo" é só de leitura: nunca é gravada nem passada a quem grava.
// ============================================================
import { lerBlocoFera } from '../regras-bloco-fera.js';
import { estadoFormaSelvagem } from '../regras-forma-selvagem.js';
import { caEmForma, personagemEmJogo } from '../regras-numeros-forma.js';
import { calcCA, escHtml, getDeslocamento } from '../utils.js';
import { getDeslocamentoFinal, getModIniciativa } from './combate.js';
import { char, especiesCache, passivosTalentosCache } from './estado.js';
import { criaturasApendice } from './familiar.js';

const FISICOS = ['forca', 'destreza', 'constituicao'];

/** Forma ativa com a criatura, o bloco e a cópia em jogo; null fora da forma ou sem a Fera nos dados. */
export function formaEmJogo() {
  const estado = estadoFormaSelvagem(char);
  const criatura = estado && criaturasApendice().find((c) => c.nome === estado.forma);
  if (!criatura) return null;
  const bloco = lerBlocoFera(criatura);
  return { criatura, bloco, p: personagemEmJogo(char, bloco) };
}

/** Nome da forma ativa que não existe nos dados; '' fora da forma ou com a Fera presente. */
export function formaIndisponivel() {
  const nome = estadoFormaSelvagem(char)?.forma;
  return nome && !criaturasApendice().some((c) => c.nome === nome) ? nome : '';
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

/** CA, iniciativa e deslocamento que valem agora, na forma ou fora dela. */
export function numerosDeCombate(forma = formaEmJogo()) {
  if (forma) {
    return {
      ca: caEmForma(char, forma.criatura, passivosTalentosCache),
      iniciativa: getModIniciativa(forma.p, { base: forma.bloco.iniciativa }),
      deslocamento: deslocamentoEmForma(forma),
    };
  }
  const especie = especiesCache?.especies?.find((e) => e.nome === char.especie);
  return {
    ca: calcCA(char, passivosTalentosCache),
    iniciativa: getModIniciativa(),
    deslocamento: getDeslocamentoFinal(especie ? getDeslocamento(especie.texto_completo) : '9 metros'),
  };
}
