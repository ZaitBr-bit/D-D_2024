// ============================================================
// Passos Classe, Espécie e Antecedente: a escolha feita no topo, com os dados
// e os cards de informação; a grade de opções fica recolhida em "Trocar".
// ============================================================
import { abrirDetalheOpcao } from '../ui-opcoes.js';
import { escHtml } from '../utils.js';

const TROCAR = 'details[data-details-id^="criador-trocar-"]';

// Ids por extenso: o inventário de gatilhos de tela não lê id montado por interpolação.
const ID_DETALHES = {
  classe: 'id="btn-alterar-classe"',
  especie: 'id="btn-alterar-especie"',
  antecedente: 'id="btn-alterar-antecedente"',
};

/** Valor de uma escolha nos dados: o texto já escolhido e se ainda falta escolher. */
export function valorDaEscolha(marcadas, max = 1) {
  const feitas = [marcadas || []].flat().filter(Boolean);
  return [feitas.join(', '), feitas.length < max];
}

/** `<dd>` de uma linha dos dados; o destaque vai na linha vazia ou só no trecho que falta. */
function valorHtml(valor, falta) {
  if (!valor) return '<dd class="a-escolher">a escolher</dd>';
  return `<dd>${escHtml(valor)}${falta ? ', <span class="a-escolher">a escolher</span>' : ''}</dd>`;
}

/** Cards de informação (nome e seta); o toque abre o detalhe, ligado por `ligarCardsInfo`. */
export function cardsInfoHtml(itens) {
  return `
    <div class="cards-info">
      ${itens.map((item) => `
        <button type="button" class="card-info" data-info="${escHtml(item.nome)}">
          <span>${escHtml(item.nome)}</span>
          <span class="card-info-seta" aria-hidden="true">&rsaquo;</span>
        </button>`).join('')}
    </div>`;
}

/**
 * Liga os cards de informação dentro de `el`.
 * @param {HTMLElement} el
 * @param {{nome: string, detalhe: string|(() => Promise<string>)}[]} itens `detalhe` é HTML.
 */
export function ligarCardsInfo(el, itens) {
  el.querySelectorAll('[data-info]').forEach((card) => {
    card.addEventListener('click', () => abrirDetalheOpcao(itens.find((i) => i.nome === card.dataset.info)));
  });
}

/**
 * HTML de um passo de escolha. Sem `nome`, só o título e a grade.
 * @param {object} p
 * @param {'classe'|'especie'|'antecedente'} p.tipo
 * @param {[string, string, boolean?][]} [p.dados] rótulo, valor e se falta escolher; vazio vira "a escolher"
 * @param {string} [p.antes] HTML entre o topo e os dados
 * @param {{titulo: string, itens: {nome: string}[]}[]} [p.cards]
 * `seloHtml`, `antes` e `gradeHtml` são HTML; os outros textos são escapados aqui.
 */
export function escolhaTopoHtml({
  tipo, titulo, nome, seloHtml = '', resumo = '', dados = [], antes = '', cards = [],
  rotuloTrocar, totalOpcoes, gradeHtml,
}) {
  const cabecalho = `<h3 class="escolha-titulo">${titulo}</h3>`;
  if (!nome) return cabecalho + gradeHtml;
  return `
    ${cabecalho}
    <div class="criador-colunas">
      <div class="criador-principal">
        <div class="selecao-resumo">
          <div class="resumo-info">
            <div class="resumo-titulo">${escHtml(nome)}${seloHtml}</div>
            <div class="resumo-detalhe">${escHtml(resumo)}</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" ${ID_DETALHES[tipo]}>Detalhes</button>
        </div>
        ${antes}
      </div>
      <div class="criador-lateral">
        <dl class="escolha-dados">
          ${dados.map(([rotulo, valor, falta]) => `
            <div class="escolha-linha">
              <dt>${escHtml(rotulo)}</dt>
              ${valorHtml(valor, falta)}
            </div>`).join('')}
        </dl>
        ${cards.filter((grupo) => grupo.itens.length).map((grupo) => `
          <div class="section-divider"><span>${escHtml(grupo.titulo)}</span></div>
          ${cardsInfoHtml(grupo.itens)}`).join('')}
      </div>
      <details class="card-recolhivel escolha-trocar criador-trocar" data-details-id="criador-trocar-${tipo}" data-escolha="${escHtml(nome)}">
        <summary class="card-recolhivel-titulo">
          <span>${rotuloTrocar}</span>
          <span class="escolha-total">${totalOpcoes} opções <span class="card-recolhivel-chevron">&#9660;</span></span>
        </summary>
        ${gradeHtml}
      </details>
    </div>`;
}

/** Troca o conteúdo do passo: "Trocar" segue aberto se a escolha é a mesma; se mudou, a tela volta ao topo. */
export function desenharComEscolha(el, html) {
  const aberto = el.querySelector(TROCAR)?.open;
  const anterior = el.dataset.escolha;
  el.innerHTML = html;
  const trocar = el.querySelector(TROCAR);
  el.dataset.escolha = trocar ? `${trocar.dataset.detailsId}:${trocar.dataset.escolha}` : '';
  if (trocar && aberto && anterior === el.dataset.escolha) trocar.open = true;
  if (anterior !== undefined && anterior !== el.dataset.escolha) window.scrollTo(0, 0);
}
