// ============================================================
// Duas colunas da ficha: liga .lateral-fixa quando a coluna direita
// cabe na janela. O estilo das colunas fica no app.css.
// ============================================================

// Sobra mínima entre o fim da coluna e o fim da janela.
const FOLGA = 16;

let _observador = null;
let _aoRedimensionar = null;

/** Liga ou desliga a coluna fixa conforme a altura livre abaixo da faixa de atalhos. */
function ajustar(lateral) {
  const faixa = document.getElementById('ficha-atalhos');
  if (!faixa) return;
  const livre = window.innerHeight - faixa.getBoundingClientRect().bottom - FOLGA;
  lateral.classList.toggle('lateral-fixa', lateral.offsetHeight <= livre);
}

/** Passa a acompanhar a coluna direita da ficha recém-desenhada e a janela. */
export function acompanharLateral() {
  soltarLateral();
  if (!globalThis.ResizeObserver) return;
  const lateral = document.querySelector('.ficha-lateral');
  if (!lateral) return;
  _aoRedimensionar = () => ajustar(lateral);
  _observador = new ResizeObserver(_aoRedimensionar);
  _observador.observe(lateral);
  window.addEventListener('resize', _aoRedimensionar);
  ajustar(lateral);
}

/** Desliga o observador da coluna e o ouvinte da janela. */
export function soltarLateral() {
  _observador?.disconnect();
  if (_aoRedimensionar) window.removeEventListener('resize', _aoRedimensionar);
  _observador = null;
  _aoRedimensionar = null;
}
