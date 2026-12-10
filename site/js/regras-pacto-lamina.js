// ============================================================
// Regras puras da arma do Pacto da Lâmina (Bruxo): vínculo, conjuração,
// atributo do ataque e tipo de dano. Sem DOM; o personagem vem por parâmetro.
// ============================================================
import { calcMod } from './utils.js';
import { atributoEfetivo } from './regras-atributos.js';
import { ehArmaDeAtaque, maosEmUso, maosOcupadas, maosTotais } from './regras-ataque.js';

/** Tipos de dano que a arma do pacto pode causar no lugar do normal. */
export const TIPOS_DANO_PACTO = ['Necrótico', 'Psíquico', 'Radiante'];

/** Origem gravada no item criado por "Conjurar arma"; some do inventário ao trocar ou encerrar o vínculo. */
export const ORIGEM_PACTO_LAMINA = 'pacto_lamina';

/** Item do inventário marcado como arma do pacto, ou null. */
export function armaDoPacto(p) {
  return (p?.inventario || []).find(i => i?.dados?.arma_pacto === true) || null;
}

/** Indica se o personagem tem a invocação Pacto da Lâmina (fonte: `recursos.bruxo.invocacoes`). */
export function temPactoLamina(p) {
  return (p?.recursos?.bruxo?.invocacoes || []).some(i => (typeof i === 'string' ? i : i?.nome) === 'Pacto da Lâmina');
}

/** Indica se o item é a arma do pacto em vigor: marcada no item e o personagem ainda tem o Pacto da Lâmina. */
export function armaPactoAtiva(p, item) {
  return item?.dados?.arma_pacto === true && temPactoLamina(p);
}

/** Arma mágica: arma de ataque com `dados.magico_id` (acervo) ou com bônus de ataque diferente de zero (personalizada). */
export function armaEhMagica(item) {
  if (!ehArmaDeAtaque(item)) return false;
  return !!item.dados?.magico_id || (parseInt(item.dados?.bonus_ataque) || 0) !== 0;
}

/** Desfaz o vínculo atual: tira a marca e remove do inventário a arma conjurada; devolve true se removeu uma conjurada. */
export function encerrarVinculoPacto(p) {
  const anterior = armaDoPacto(p);
  if (!anterior) return false;
  delete anterior.dados.arma_pacto;
  delete anterior.dados.tipo_dano_pacto;
  if (anterior.origem?.tipo === ORIGEM_PACTO_LAMINA) {
    p.inventario = p.inventario.filter(i => i !== anterior);
    return true;
  }
  return false;
}

/** Vincula uma arma mágica (ou a conjurada pelo pacto) como arma do pacto; recusa as demais e devolve se vinculou. */
export function vincularArmaPacto(p, item) {
  if (!item) return false;
  if (item.origem?.tipo !== ORIGEM_PACTO_LAMINA && !armaEhMagica(item)) return false;
  if (!item.dados) item.dados = {};
  // Revincular a arma já vinculada não pode removê-la do inventário (conjurada).
  if (armaDoPacto(p) === item) return true;
  encerrarVinculoPacto(p);
  item.dados.arma_pacto = true;
  return true;
}

/** Conjura uma arma do catálogo e vincula; nasce equipada só se as mãos comportam. Devolve o item. */
export function conjurarArmaPacto(p, armaCatalogo) {
  const item = {
    nome: armaCatalogo.nome,
    tipo: 'arma',
    quantidade: 1,
    equipado: false,
    dados: { ...armaCatalogo },
    origem: { tipo: ORIGEM_PACTO_LAMINA },
  };
  encerrarVinculoPacto(p);
  item.equipado = maosEmUso(p) + maosOcupadas(item) <= maosTotais(p);
  p.inventario = [item, ...(p.inventario || [])];
  item.dados.arma_pacto = true;
  return item;
}

/**
 * Atributo do ataque da arma do pacto: Carisma quando o modificador dele é estritamente
 * maior que o do atributo padrão; senão o padrão.
 */
export function atributoArmaPacto(p, item, atributoPadrao) {
  const modCar = calcMod(atributoEfetivo(p, 'carisma'));
  const modPadrao = calcMod(atributoEfetivo(p, atributoPadrao));
  return modCar > modPadrao ? 'carisma' : atributoPadrao;
}

/** Troca o tipo de dano da primeira expressão "NdX Tipo" pelo escolhido; sem escolha ou sem dados no texto, devolve o texto. */
export function danoComTipoPacto(dano, tipo) {
  if (!tipo || !TIPOS_DANO_PACTO.includes(tipo)) return dano;
  return String(dano || '').replace(/(\d+d\d+(?:\s*[+-]\s*\d+)?\s+)[A-Za-zÀ-ú]+/, `$1${tipo}`);
}
