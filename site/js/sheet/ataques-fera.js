// ============================================================
// Seção Ataques da Fera: em Forma Selvagem substitui as armas pelas linhas do
// bloco da Fera. O texto completo de cada linha abre em popup.
// ============================================================
import { lembretesDeAtaque } from '../regras-numeros-forma.js';
import { escHtml, fmtMod, mdParaHtml } from '../utils.js';
import { abrirPopupSobreposto } from './familiar.js';
import { formaEmJogo } from './forma-numeros.js';

// Rótulos dos grupos depois das ações, que ficam sem rótulo.
const ROTULOS = { bonus: 'Ações Bônus', reacao: 'Reações', traco: 'Traços' };

/** Selos de uma linha: Atq e Dano quando há jogada de ataque; senão a CD, se houver. */
function htmlSelos({ ataque, dano, cd }) {
  if (ataque === null) return cd === null ? '' : `<span class="badge badge-secondary">CD ${cd}</span>`;
  return `<span class="badge badge-secondary">Atq ${fmtMod(ataque)}</span>${
    dano ? ` <span class="badge">Dano ${escHtml(dano)}</span>` : ''}`;
}

/** Linha tocável do bloco; o índice é o da lista original de linhas. */
function htmlLinha(linha, indice) {
  return `<div class="ataque-fera" data-ataque-fera="${indice}" tabindex="0" role="button" title="Ver detalhes">
    <strong>${escHtml(linha.nome)}</strong> ${htmlSelos(linha)}</div>`;
}

/** Card "Ataques da Fera", com as linhas agrupadas e os lembretes; vazio fora da forma. */
export function renderAtaquesFera() {
  const forma = formaEmJogo();
  if (!forma) return '';
  let grupo = 'acao';
  const linhas = forma.bloco.linhas.map((linha, indice) => {
    const rotulo = linha.grupo !== grupo ? `<div class="ataques-fera-grupo">${ROTULOS[linha.grupo]}</div>` : '';
    grupo = linha.grupo;
    return rotulo + htmlLinha(linha, indice);
  });
  const lembretes = lembretesDeAtaque(forma.p);
  return `<div class="card" id="secao-ataques">
    <div class="card-header"><h3 class="card-title">Ataques da Fera</h3></div>
    ${linhas.join('')}
    ${lembretes.length ? `<ul class="ataques-fera-lembretes">${lembretes.map((t) => `<li>${escHtml(t)}</li>`).join('')}</ul>` : ''}
  </div>`;
}

/** Liga o toque e o teclado de cada linha ao popup com o texto completo. */
export function setupEventosAtaquesFera() {
  document.querySelectorAll('[data-ataque-fera]').forEach((el) => {
    const abrir = () => {
      const linha = formaEmJogo()?.bloco.linhas[Number(el.dataset.ataqueFera)];
      if (linha) abrirPopupSobreposto(linha.nome, mdParaHtml(linha.texto));
    };
    el.addEventListener('click', abrir);
    el.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      abrir();
    });
  });
}
