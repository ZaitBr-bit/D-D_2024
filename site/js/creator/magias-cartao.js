// ============================================================
// Card de magia do passo Magias e o popup de detalhe, usados pelas abas da
// classe e do Iniciado em Magia.
// ============================================================
import { getMagiasPorCirculo } from '../db.js';
import { seloDaMagia } from '../fontes.js';
import { abrirModal, circuloSuperiorHtml, classesDaMagiaHtml, escHtml, mdParaHtml, toast } from '../utils.js';
import { comQuadrados, textoComQuadrados } from '../regras-distancia.js';
import { dadosCache } from './wizard.js';

/** True se o campo `especial`, que vem combinado ("C, R"), tem a sigla. */
function temMarcador(magia, sigla) {
  return String(magia?.especial || '').split(',').map((s) => s.trim()).includes(sigla);
}

/** Selo de Concentração: vem da duração no acervo; o marcador `especial` só vale sem ela. */
function ehConcentracao(magia) {
  const doAcervo = (dadosCache.indiceMagias || []).find((x) => x.nome === magia?.nome);
  if (doAcervo?.duracao) return /concentra/i.test(doAcervo.duracao);
  return temMarcador(magia, 'C');
}

/**
 * HTML de um card de magia. `dados` são os atributos do card, do círculo de escolha e do nome.
 * O selo `M$` vem do marcador: material com custo não se deduz do texto dos componentes.
 */
export function cartaoMagia({ magia, dados: [doCard, doCirculo, doNome], marcada, bloqueada, motivo = '', circulo = '' }) {
  const nome = escHtml(magia.nome);
  return `
    <div class="opcao-card ${marcada ? 'selecionada' : ''} ${bloqueada ? 'bloqueada' : ''}" ${doCard}="${nome}">
      <span class="opcao-check" ${doCirculo}="${nome}"></span>
      <div class="opcao-nome" ${doNome}="${nome}">${nome}${motivo}</div>
      <div class="opcao-resumo">
        <span>${escHtml(magia.escola || '')}</span>${seloDaMagia(magia.nome)}
        ${ehConcentracao(magia) ? '<span>Conc.</span>' : ''}
        ${temMarcador(magia, 'M') ? '<span>M$</span>' : ''}
        ${circulo ? `<span>${circulo}</span>` : ''}
      </div>
    </div>`;
}

/** Liga os cards de `el`: o círculo chama `marcar(nome)`; o resto do card abre o detalhe. */
export function ligarCartoes(el, circulo, marcar) {
  el.querySelectorAll('.opcao-card').forEach((card) => card.addEventListener('click', (e) => {
    const nome = card.dataset.magiaNome ?? card.dataset.magoPreparada ?? card.dataset.imMagia;
    if (e.target.closest('.opcao-check')) marcar(nome);
    else mostrarDetalheMagia(nome, circulo);
  }));
}

/** Abre o popup com o texto completo da magia. */
export async function mostrarDetalheMagia(nome, circulo) {
  const dados = await getMagiasPorCirculo(circulo);
  const magia = dados?.magias?.find((m) => m.nome === nome);
  if (!magia) { toast('Magia não encontrada', 'error'); return; }
  // Segunda ativação durante a carga (Enter ou toque duplo) não empilha outro popup.
  if (document.getElementById('modal-overlay').style.display === 'flex') return;

  abrirModal(magia.nome, `
    <div class="magia-meta magias-detalhe-meta">
      <span class="badge badge-primary">${circulo === 0 ? 'Truque' : circulo + 'º Círculo'}</span>
      <span class="badge badge-secondary">${magia.escola}</span>
      <span>${magia.tempo_conjuracao}</span>
      <span>${escHtml(comQuadrados(magia.alcance))}</span>
      <span>${magia.componentes}</span>
      <span>${magia.duracao}</span>
    </div>
    <div class="md-content">${mdParaHtml(textoComQuadrados(magia.descricao))}</div>
    ${magia.circulo_superior ? `<div class="info-box info mt-1">${circuloSuperiorHtml(magia.circulo_superior, circulo)}</div>` : ''}
    ${classesDaMagiaHtml(magia.classes)}
  `);
}
