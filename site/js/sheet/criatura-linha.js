// ============================================================
// Ficha: linha compacta de criatura (card "Em campo") e o popup com a
// ficha e as ações dela.
// ============================================================
import { escHtml } from '../utils.js';
import { abrirPopupSobreposto } from './familiar.js';

/**
 * Linha de criatura: nome, detalhes e botões. `nome` e `detalhes` são escapados aqui;
 * `atributos` (os `data-*`) já vem escapado de quem chama.
 */
export function linhaCriatura({ nome, detalhes, atributos, acoesHtml }) {
  return `
    <div class="campo-linha" ${atributos} title="Toque para ver os detalhes">
      <div class="campo-info">
        <strong>${escHtml(nome)}</strong>
        <span class="campo-detalhes">${detalhes.map(escHtml).join(' · ')}</span>
      </div>
      <div class="campo-acoes no-print">${acoesHtml}</div>
    </div>`;
}

/**
 * Popup com a ficha e as ações; o clique numa ação fecha o popup antes de ela rodar.
 * `ligar` recebe o elemento do popup e liga os botões.
 */
export function abrirPopupCriatura(titulo, corpoHtml, acoesHtml, ligar) {
  abrirPopupSobreposto(titulo, `${corpoHtml}<div class="campo-popup-acoes no-print">${acoesHtml}</div>`);
  const popup = document.getElementById('familiar-popup-sobreposicao');
  // Fase de captura: roda antes do ouvinte do botão.
  popup.addEventListener('click', (ev) => {
    if (ev.target.closest('.campo-popup-acoes button')) popup.remove();
  }, true);
  ligar(popup);
}
