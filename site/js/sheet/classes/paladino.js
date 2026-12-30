// ============================================================
// Progressao e recursos do Paladino
//
// Consultado pela ficha, pelos descansos e pelas habilidades ativas.
// Extraido de site/js/pages/sheet.js sem alteracao de comportamento.
// ============================================================
import { atributoEfetivo } from '../../regras-atributos.js';
import { calcMod } from '../../utils.js';
import { char } from '../estado.js';
import { temClasse, nivelNa, subclasseDe } from '../../regras-multiclasse.js';
import { dadosDe } from '../contexto-classe.js';

// ============================================================
// Progressão e recursos do Paladino
// ============================================================
function getProgressaoPaladino() {
  // temClasse/dadosDe/nivelNa: o portao e a leitura da tabela tem de ser
  // da classe Paladino, mesmo quando ela nao e a inicial do personagem.
  const dados = dadosDe('Paladino');
  if (!temClasse(char, 'Paladino') || !dados?.tabela_caracteristicas) return null;
  const row = dados.tabela_caracteristicas.find(
    r => parseInt(r['Nível']) === (nivelNa(char, 'Paladino') || 1));
  if (!row) return null;
  const cdStr = String(row['Canalizar Divindade'] || '—');
  const canalizarMax = parseInt(cdStr) || 0;
  return { canalizarMax };
}

export function getEstadoRecursosPaladino() {
  if (!temClasse(char, 'Paladino')) return null;
  if (!char.recursos) char.recursos = {};
  if (!char.recursos.paladino) {
    char.recursos.paladino = {
      maos_consagradas_gastos: 0,
      canalizar_divindade_usos_gastos: 0
    };
  }

  const r = char.recursos.paladino;
  if (typeof r.maos_consagradas_gastos !== 'number') r.maos_consagradas_gastos = 0;
  if (typeof r.canalizar_divindade_usos_gastos !== 'number') r.canalizar_divindade_usos_gastos = 0;

  const nivel = nivelNa(char, 'Paladino') || 1;
  const prog = getProgressaoPaladino() || { canalizarMax: 0 };

  // Mãos Consagradas: reserva = 5 × nível
  const maosMax = 5 * nivel;
  const maosAtuais = Math.max(0, maosMax - r.maos_consagradas_gastos);

  // Canalizar Divindade (nível 3+)
  const canalizarMax = prog.canalizarMax;
  const canalizarDisponiveis = Math.max(0, canalizarMax - r.canalizar_divindade_usos_gastos);

  // Aura de Proteção (nível 6+)
  const modCar = Math.max(1, calcMod(atributoEfetivo(char, 'carisma')));
  const auraProtecaoAtiva = nivel >= 6;
  const auraRaio = nivel >= 18 ? 9 : 3;

  // Aura de Coragem (nível 10+)
  const auraCoragemAtiva = nivel >= 10;

  // Aura de Devoção (Juramento da Devoção, nível 7+)
  // subclasseDe em vez do espelho char.subclasse: o espelho aponta para a
  // subclasse da classe INICIAL -- um Guerreiro 3/Paladino 9 com Juramento
  // da Devoção perdia a Aura de Devoção em silencio.
  const auraDevocaoAtiva = subclasseDe(char, 'Paladino') === 'Juramento da Devoção' && nivel >= 7;

  // Golpes Radiantes (nível 11+)
  const golpesRadiantesAtivo = nivel >= 11;

  // Toque Restaurador (nível 14+)
  const toqueRestauradorAtivo = nivel >= 14;

  return {
    nivel,
    maosMax,
    maosAtuais,
    maosGastos: r.maos_consagradas_gastos,
    canalizarMax,
    canalizarDisponiveis,
    canalizarGastos: r.canalizar_divindade_usos_gastos,
    auraProtecaoAtiva,
    auraRaio,
    bonusAura: modCar,
    auraCoragemAtiva,
    auraDevocaoAtiva,
    golpesRadiantesAtivo,
    toqueRestauradorAtivo
  };
}

/** Usos da Defesa Gloriosa (mod. de Carisma, mínimo 1), sem gravar. */
export function usosDefesaGloriosa() {
  const max = Math.max(1, calcMod(atributoEfetivo(char, 'carisma')));
  const gastos = char.recursos?.paladino?.subclasses?.gloria?.defesa_gloriosa_usos_gastos || 0;
  return { max, disponiveis: Math.max(0, max - gastos) };
}