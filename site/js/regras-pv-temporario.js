// ============================================================
// PV máximo temporário. Sem DOM e sem ler `char`.
// pv_max_override - pv_override_excedente = temporário que a ficha teria sem a opção de limite.
// ============================================================
import { limitarAtributo } from './regras-atributos.js';
import { calcMod } from './utils.js';

/** PV que a Constituição-base acima de 30 acrescenta ao máximo quando o limite é ignorado. */
export function excedentePvDaBase(personagem) {
  // atributo-base: o PV máximo contém a base; o item entra pelo bônus próprio.
  const con = Number(personagem.atributos?.constituicao) || 10;
  const modCom = (ligado) => calcMod(limitarAtributo({ config: { ignora_limite_atributo: ligado } }, con));
  return (modCom(true) - modCom(false)) * (personagem.nivel || 1);
}

/** Parte do `pv_max` gravado que só existe com a opção marcada (base e item acima de 30). */
function excedentePvMaximo(personagem) {
  if (personagem.pv_con_sem_limite !== true) return 0;
  const doItem = personagem.bonus_pv_itens_con_aplicado || 0;
  return excedentePvDaBase(personagem) + doItem - (personagem.bonus_pv_itens_con_limitado ?? doItem);
}

/** Remove o PV máximo temporário e o excedente dele. */
export function limparPvMaxTemporario(personagem) {
  delete personagem.pv_max_override;
  delete personagem.pv_override_excedente;
}

/** Remove o temporário que, pelos valores limitados a 30, não supera mais o PV máximo. */
export function removerTemporarioSuperado(personagem) {
  const limitado = personagem.pv_max_override - (personagem.pv_override_excedente || 0);
  if (limitado <= personagem.pv_max - excedentePvMaximo(personagem)) limparPvMaxTemporario(personagem);
}

/**
 * Diz se o temporário acompanha a opção de limite: já tem excedente registrado ou, com a opção
 * desmarcada no cálculo gravado, é só o PV máximo mais os bônus de magia ativos.
 */
export function temporarioAcompanhaLimite(personagem) {
  if (!personagem.pv_max_override) return false;
  if (personagem.pv_override_excedente !== undefined) return true;
  if (personagem.pv_con_sem_limite === true) return false;
  const bonus = (personagem.efeitos_magicos || [])
    .filter((e) => e?.tipo === 'bonus_pv_max')
    .reduce((soma, e) => soma + (Number(e.valor) || 0), 0);
  return bonus > 0 && personagem.pv_max_override === personagem.pv_max + bonus;
}

/** Iguala o excedente registrado ao atual e move o temporário junto; sem registro, não altera nada. */
export function atualizarExcedenteTemporario(personagem) {
  if (!personagem.pv_max_override || personagem.pv_override_excedente === undefined) return;
  const atual = excedentePvMaximo(personagem);
  personagem.pv_max_override += atual - personagem.pv_override_excedente;
  personagem.pv_override_excedente = atual;
}

/**
 * Registra o excedente do temporário que acompanha a opção marcada, ou o desconta quando a opção
 * está desmarcada. `acompanha` é o resultado de temporarioAcompanhaLimite antes da sincronização.
 */
export function sincronizarExcedenteTemporario(personagem, acompanha) {
  if (!personagem.pv_max_override) { delete personagem.pv_override_excedente; return; }
  if (personagem.pv_con_sem_limite !== true) {
    personagem.pv_max_override -= personagem.pv_override_excedente || 0;
    delete personagem.pv_override_excedente;
    return;
  }
  if (!acompanha) return;
  personagem.pv_override_excedente ??= 0;
  atualizarExcedenteTemporario(personagem);
}

/** Define o PV máximo digitado, absoluto. Igual ao `pv_max` remove o temporário; repetir o atual não muda nada. */
export function definirPvMaxTemporario(personagem, valor) {
  if (valor === personagem.pv_max) { limparPvMaxTemporario(personagem); return; }
  if (valor === personagem.pv_max_override) return;
  personagem.pv_max_override = valor;
  delete personagem.pv_override_excedente;
}

/** Soma ao PV máximo temporário e ao PV atual o bônus de uma magia. */
export function aplicarBonusPvMax(personagem, bonus) {
  if (!personagem.pv_max_override) {
    personagem.pv_max_override = personagem.pv_max;
    delete personagem.pv_override_excedente;
    // Registrado mesmo zerado: o temporário passa a acompanhar item ou CON que supere 30 depois.
    if (personagem.pv_con_sem_limite === true) personagem.pv_override_excedente = excedentePvMaximo(personagem);
  }
  personagem.pv_max_override += bonus;
  personagem.pv_atual = (personagem.pv_atual || 0) + bonus;
}

/** Desconta do temporário o bônus dos efeitos `bonus_pv_max` informados e limita o PV atual. */
export function removerBonusPvMax(personagem, efeitos) {
  for (const efeito of efeitos || []) {
    if (efeito?.tipo !== 'bonus_pv_max' || !personagem.pv_max_override) continue;
    personagem.pv_max_override -= efeito.valor || 0;
    removerTemporarioSuperado(personagem);
    personagem.pv_atual = Math.min(personagem.pv_atual, personagem.pv_max_override || personagem.pv_max);
  }
}
