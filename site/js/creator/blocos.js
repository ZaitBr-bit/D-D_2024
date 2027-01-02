// ============================================================
// Blocos recolhíveis dos passos da criação: redesenhar a tela (ou voltar ao
// passo) mantém o que o jogador abriu.
// ============================================================

// `data-details-id` dos blocos abertos.
const abertos = new Set();

/** Esquece os blocos abertos; chamada ao abrir a criação. */
export function esquecerBlocos() {
  abertos.clear();
}

/** Anota se o bloco está aberto. */
function anotar(bloco) {
  if (bloco.open) abertos.add(bloco.dataset.detailsId);
  else abertos.delete(bloco.dataset.detailsId);
}

/**
 * Troca o conteúdo de `el` mantendo os blocos abertos, a rolagem e o foco no elemento de mesmo id.
 *
 * @param {HTMLElement} el Conteúdo do passo.
 * @param {string} html Conteúdo novo, já escapado.
 */
export function desenharMantendoBlocos(el, html) {
  const redesenho = el.childElementCount > 0;
  const rolagem = window.scrollY;
  const foco = el.contains(document.activeElement) ? document.activeElement.id : '';
  el.querySelectorAll('details[data-details-id]').forEach(anotar);

  el.innerHTML = html;

  el.querySelectorAll('details[data-details-id]').forEach((bloco) => {
    bloco.open = abertos.has(bloco.dataset.detailsId);
    bloco.addEventListener('toggle', () => anotar(bloco));
  });
  if (foco) el.querySelector(`#${CSS.escape(foco)}`)?.focus({ preventScroll: true });
  // No primeiro desenho do passo, quem rola ao topo é o wizard.
  if (redesenho) window.scrollTo({ top: rolagem, behavior: 'instant' });
}
