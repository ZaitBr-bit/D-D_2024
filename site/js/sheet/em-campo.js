// ============================================================
// Ficha: card "Em campo", com os companheiros do Artífice, os mortos-vivos
// e o familiar.
// ============================================================
import { renderSecaoCompanheirosArtifice } from './companheiros-artifice.js';
import { renderSecaoFamiliar } from './familiar.js';
import { renderSecaoMortosVivos } from './necromante.js';

/**
 * Card "Em campo". O subtítulo de cada grupo só aparece quando há mais de um.
 * @returns {string} HTML do card; vazio quando nenhum grupo existe.
 */
export function renderSecaoEmCampo() {
  const grupos = [
    ['Companheiros do Artífice', renderSecaoCompanheirosArtifice()],
    ['Mortos-Vivos', renderSecaoMortosVivos()],
    ['Familiar', renderSecaoFamiliar()],
  ].filter(([, html]) => html);
  if (!grupos.length) return '';
  return `
    <div class="card" id="card-em-campo">
      <div class="card-header"><h2>Em campo</h2></div>
      ${grupos.map(([titulo, html]) => `${grupos.length > 1 ? `<h3 class="campo-grupo">${titulo}</h3>` : ''}${html}`).join('')}
    </div>`;
}
