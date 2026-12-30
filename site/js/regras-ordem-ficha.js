// ============================================================
// Ordem dos blocos do turno na ficha. Funções puras, sem DOM.
// ============================================================
import { CLASSES_INFO } from './dados-classes.js';
import { SUBCLASSES_CONJURADORAS } from './regras-conjuracao-subclasse.js';
import { podeConjurarEmForma } from './regras-forma-selvagem.js';
import { conjuraPorAlgumaClasse } from './regras-multiclasse-conjuracao.js';
import { classesDe, nivelNa, subclasseDe } from './regras-multiclasse.js';

const ORDENS = {
  conjurador: ['magias', 'emCampo', 'ataques', 'recursos'],
  misto: ['ataques', 'emCampo', 'magias', 'recursos'],
  marcial: ['ataques', 'emCampo', 'recursos', 'magias'],
};

// Força da conjuração da classe: plena ou pacto 3, meia 2, um terço com subclasse 1, demais 0.
function forcaConjuracao({ classe, subclasse }) {
  const categoria = CLASSES_INFO[classe]?.categoria_conjuracao;
  if (categoria === 'plena' || categoria === 'pacto') return 3;
  if (categoria === 'meia') return 2;
  return categoria === 'um_terco_subclasse' && SUBCLASSES_CONJURADORAS.includes(subclasse) ? 1 : 0;
}

/**
 * Classe de maior nível; no empate, a de conjuração mais forte e depois a adquirida primeiro.
 * @returns {{classe: string, subclasse: string, nivel: number, ordem: number}|null}
 */
export function classePrincipal(p) {
  return classesDe(p).sort((a, b) =>
    b.nivel - a.nivel || forcaConjuracao(b) - forcaConjuracao(a) || a.ordem - b.ordem)[0] || null;
}

/**
 * Perfil que decide a ordem da ficha. Forma Selvagem sem conjuração vale como marcial.
 * @returns {'conjurador'|'misto'|'marcial'}
 */
export function perfilDaFicha(p) {
  if (!podeConjurarEmForma(p, subclasseDe(p, 'Druida'), nivelNa(p, 'Druida'))) return 'marcial';
  const principal = classePrincipal(p);
  if (principal && forcaConjuracao(principal) === 3) return 'conjurador';
  return conjuraPorAlgumaClasse(p) ? 'misto' : 'marcial';
}

/** Chaves dos blocos do turno, na ordem do perfil. */
export function ordemDosBlocos(perfil) {
  return [...ORDENS[perfil]];
}
