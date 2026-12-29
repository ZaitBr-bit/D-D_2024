// ============================================================
// Tela inicial: cartões das áreas
// ============================================================
import { listarPersonagens } from '../store.js';
import { getUsuario } from '../auth.js';
import { escolherNoMerge } from '../sync-merge.js';
import { renderBarraConta, ligarBarraConta, iniciarConta, sincronizarConta } from '../conta.js';

/**
 * Decide qual versão de um personagem vence no merge com a nuvem.
 * Só por atualizado_em (recência), como o app sempre fez.
 *
 * Uma guarda por schema_versao existiu aqui brevemente (correção final,
 * item 3) e foi removida: ela não protegia do cenário que a justificava --
 * salvarPersonagem() persiste o objeto inteiro, então um build antigo em
 * cache de Service Worker preserva schema_versao: 2 e classes[], grava
 * nivel: 6, e no merge vLocal === vCloud faria a guarda nunca disparar --,
 * e DISPARAVA num caso que ninguém desenhou: cópia local nunca aberta
 * (schema 1) perdia para cópia de nuvem mais ANTIGA (schema 2), mudando o
 * comportamento em relação à recência sempre vencendo. A reconciliação de
 * migrarParaMulticlasse (regras-multiclasse.js) torna a guarda
 * desnecessária: uma ficha que um build antigo deixou inconsistente se
 * conserta sozinha na próxima abertura.
 * @returns {object} o objeto que deve ficar.
 */
export function _escolherNoMerge(local, cloud) {
  return escolherNoMerge(local, cloud);
}

/** Desenha um cartão de área; sem `id`, nasce desativado e fora da ordem de foco. */
function _cartaoArea({ id, titulo, detalhe, icone }) {
  const conteudo = `
    <svg class="area-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${icone}</svg>
    <span class="area-titulo">${titulo}</span>
    <span class="area-detalhe">${detalhe}</span>`;
  return id
    ? `<button type="button" class="card area-card" id="${id}">${conteudo}</button>`
    : `<div class="card area-card area-card-desativada" aria-disabled="true">${conteudo}</div>`;
}

/** Desenha a tela inicial com a barra de conta e os três cartões. */
export function renderHome(container) {
  const total = listarPersonagens().length;
  iniciarConta();

  container.innerHTML = `
    ${renderBarraConta(getUsuario())}
    <div class="area-lista">
      ${_cartaoArea({
        id: 'btn-area-personagens',
        titulo: 'Personagens',
        detalhe: total === 1 ? '1 ficha' : `${total} fichas`,
        icone: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
      })}
      ${_cartaoArea({
        id: 'btn-area-mesas',
        titulo: 'Mesas',
        detalhe: 'mestre e jogadores',
        icone: '<path d="M3 10h18"/><path d="M5 10l-1 10"/><path d="M19 10l1 10"/><path d="M8 6h8"/>',
      })}
      ${_cartaoArea({
        titulo: 'HomeBrew',
        detalhe: 'em breve',
        icone: '<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/>',
      })}
    </div>
  `;

  document.getElementById('btn-area-personagens').addEventListener('click', () => navegar('personagens'));
  document.getElementById('btn-area-mesas').addEventListener('click', () => navegar('campanhas'));
  ligarBarraConta();

  // Sincronizar automaticamente ao renderizar a tela inicial se logado
  sincronizarConta();
}
