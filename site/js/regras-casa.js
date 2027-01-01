// ============================================================
// Regras da casa do personagem (`char.config`). Sem DOM e sem ler `char`.
// ============================================================
import { aplicarPvRetroativoPorCon, modConBase, modConEmJogo, sincronizarBonusPvNivel } from './levelup.js';
import { LIMITE_PADRAO_ATRIBUTO } from './regras-atributos.js';
import { aplicarEdicao, consolidarEdicoesAtributos, registrarAjusteManualAtributos } from './ficha-edicoes.js';
import { calcMod } from './utils.js';

/**
 * Marca ou desmarca "Ignorar limite padrão dos atributos (30)" e recalcula o PV máximo.
 * Quem estava com PV cheio continua cheio; os demais só são limitados ao novo máximo.
 */
export function definirIgnorarLimite(personagem, ligado) {
  sincronizarBonusPvNivel(personagem);
  const cheio = personagem.pv_atual > 0 && personagem.pv_atual >= (personagem.pv_max_override || personagem.pv_max);
  if (!personagem.config) personagem.config = {};
  personagem.config.ignora_limite_atributo = !!ligado;
  sincronizarBonusPvNivel(personagem);
  if (cheio) personagem.pv_atual = personagem.pv_max_override || personagem.pv_max;
}

/** Soma `pv` aos PV que redistribuições não contaram no máximo (`pv_con_nao_contado`); zero apaga o campo. */
function registrarPvNaoContado(personagem, pv) {
  const total = (personagem.pv_con_nao_contado || 0) + pv;
  if (total) personagem.pv_con_nao_contado = total;
  else delete personagem.pv_con_nao_contado;
}

/** Apaga o registro de PV não contados e devolve quantos eram. */
function retirarPvNaoContado(personagem) {
  const pv = personagem.pv_con_nao_contado || 0;
  delete personagem.pv_con_nao_contado;
  return pv;
}

/**
 * Executa `aplicar` e ajusta o PV. Com CON-base acima de 30 antes ou depois, usa os modificadores
 * limitados; senão, só desfaz o ajuste manual. `deltaManualCon` numérico indica reversão.
 */
export function ajustarPvDaRedistribuicao(personagem, aplicar, deltaManualCon = null) {
  // atributo-base: o corte em 30 que decide o ajuste de PV é sobre o valor real, sem item.
  const conBase = () => Number(personagem.atributos?.constituicao ?? 10);
  const conAntes = conBase();
  const reversao = deltaManualCon !== null;
  const entrada = () => personagem.edicoes?.campos?.atributos;
  // Lido antes: a reversão apaga a entrada.
  const contado = entrada()?.pv_contado === true;
  const modAntes = modConBase(personagem);
  const modJogoAntes = modConEmJogo(personagem);
  const retorno = aplicar();
  if (!(personagem.pv_max > 0) || retorno === false) return retorno;
  const nivel = personagem.nivel || 1;
  const acima = conAntes > LIMITE_PADRAO_ATRIBUTO || conBase() > LIMITE_PADRAO_ATRIBUTO;
  let modDepois = modConBase(personagem);
  let pvExtra = 0;
  if (acima || (reversao && contado)) {
    // A reversão devolve também os PV que as redistribuições até 30 deixaram de fora.
    if (reversao) pvExtra = retirarPvNaoContado(personagem);
    // Redistribuição que moveu PV: a reversão não pode descontar o ajuste manual inteiro.
    else if (entrada()) entrada().pv_contado = true;
  } else {
    modDepois = deltaManualCon ? calcMod(conAntes - deltaManualCon) : modAntes;
    // Reversão sem registro: ficha redistribuída antes de o campo existir; nada a anotar.
    if (!reversao || personagem.pv_con_nao_contado !== undefined) {
      registrarPvNaoContado(personagem, (modConBase(personagem) - modDepois) * nivel);
    }
  }
  aplicarPvRetroativoPorCon(personagem, modAntes, modDepois, { antes: modJogoAntes, depois: modConEmJogo(personagem) }, pvExtra);
  return retorno;
}

/**
 * Grava os totais da edição manual de atributos, marca o ajuste e move o PV máximo.
 * Usada no Salvar e na prévia de PV (sobre uma cópia).
 */
export function aplicarAtributosManuais(personagem, proposta) {
  const antes = { ...personagem.atributos };
  const deltas = Object.fromEntries(Object.keys(proposta).map(k => [k, proposta[k] - (antes[k] ?? 0)]));
  if (!Object.values(deltas).some(d => d !== 0)) return;
  const modAntes = modConBase(personagem);
  const modJogoAntes = modConEmJogo(personagem);
  consolidarEdicoesAtributos(personagem);
  aplicarEdicao(personagem, 'atributos', { ...proposta });
  registrarAjusteManualAtributos(personagem, deltas);
  consolidarEdicoesAtributos(personagem);
  // Só o PV é persistido; o resto da ficha é calculado no render.
  if (personagem.pv_max > 0) {
    aplicarPvRetroativoPorCon(personagem, modAntes, modConBase(personagem), { antes: modJogoAntes, depois: modConEmJogo(personagem) });
  }
}

/** PV máximo que a ficha teria com a opção em `ligado`, calculado em uma cópia. */
export function pvMaximoComLimite(personagem, ligado) {
  const copia = structuredClone(personagem);
  definirIgnorarLimite(copia, ligado);
  return copia.pv_max;
}
