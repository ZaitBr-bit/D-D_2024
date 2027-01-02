// ============================================================
// Menu de ações (⋯) sobre o popup global: um botão por ação.
// ============================================================
import { abrirModal, fecharModal, escHtml } from './utils.js';

const ESPERA_TOQUE_REPETIDO_MS = 500;
const ESPERA_TECLADO_MS = 500;
/** Distância em px até a qual um clique conta como repetição do anterior. */
const RAIO_TOQUE_REPETIDO = 24;
let _ultimoClique = { x: 0, y: 0 };
let _protegido = { x: 0, y: 0, ate: 0 };

/** Clique de teclado ou disparado por código chega em (0, 0), sem ponteiro. */
const _semPonteiro = ({ x, y }) => x === 0 && y === 0;

/** Descarta o clique repetido no mesmo ponto logo após o menu abrir ou ser usado. */
function _engolirToqueRepetido(e) {
  const clique = { x: e.clientX, y: e.clientY };
  if (!_semPonteiro(clique) && performance.now() <= _protegido.ate
    && Math.hypot(clique.x - _protegido.x, clique.y - _protegido.y) <= RAIO_TOQUE_REPETIDO) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  _ultimoClique = clique;
}

/** Protege por um instante o ponto do último clique aceito. */
function _protegerUltimoClique() {
  _protegido = { ..._ultimoClique, ate: performance.now() + ESPERA_TOQUE_REPETIDO_MS };
}

document.addEventListener('click', _engolirToqueRepetido, true);

/** HTML do botão de uma ação; `atributo` já vem pronto e `icone` é o conteúdo do SVG. */
function _htmlAcao({ atributo, rotulo, detalhe, icone, perigo }) {
  return `<button type="button" class="menu-acao${perigo ? ' perigo' : ''}" ${atributo}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${icone}</svg>
    <span class="menu-acao-texto"><span class="menu-acao-rotulo">${escHtml(rotulo)}</span>${detalhe ? `<small>${escHtml(detalhe)}</small>` : ''}</span>
  </button>`;
}

/** Abre o menu (nada com outro popup aberto); ação: {atributo, rotulo, detalhe?, icone, perigo?, aoEscolher}. */
export function abrirMenuAcoes(titulo, acoes) {
  if (document.getElementById('modal-overlay').style.display === 'flex') return;
  let menu = null;
  // Ao fechar, os botões saem do DOM: os ids deles não ficam no popup escondido.
  abrirModal(titulo, `<div class="menu-acoes">${acoes.map(_htmlAcao).join('')}</div>`, '', () => {
    menu?.remove();
    // Fechado pelo "×" ou por fora: o ⋯ volta a responder na hora.
    _protegido.ate = 0;
  });
  menu = document.querySelector('#modal-corpo .menu-acoes');
  _protegerUltimoClique();
  const liberaTecladoEm = performance.now() + ESPERA_TECLADO_MS;
  menu.querySelectorAll('.menu-acao').forEach((botao, i) => {
    // Enter segurado no ⋯ não aciona a primeira ação.
    botao.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
    botao.addEventListener('click', (e) => {
      // detail 0 é clique de teclado: o segundo Enter no ⋯ cai aqui, na ação focada.
      if (e.detail === 0 && performance.now() < liberaTecladoEm) return;
      fecharModal();
      // Depois de fechar, que encerra a proteção: vale o ponto da ação escolhida.
      _protegerUltimoClique();
      acoes[i].aoEscolher();
    });
  });
  menu.querySelector('.menu-acao')?.focus();
}
