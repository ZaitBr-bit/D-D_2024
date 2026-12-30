// ============================================================
// Card Perícias: linha de sentidos passivos no título (visível com o
// bloco recolhido) e a lista na ordem escolhida pelo jogador.
// ============================================================
import { ATRIBUTO_NOME_PARA_KEY, PERICIAS } from '../dados-classes.js';
import { periciaEmForma } from '../regras-numeros-forma.js';
import { MODOS_ORDEM_PERICIAS, ORDEM_PERICIAS_PADRAO, ordenarPericias } from '../regras-ordem-pericias.js';
import { calcBonusPericia, escHtml, fmtMod } from '../utils.js';
import { getEstadoFuria } from './classes/barbaro.js';
import { calcVantagemDesvantagemPericia, forcaPrimordialAtiva } from './combate.js';
import { listaDeSentidos } from './condicoes.js';
import { formaEmJogo, personagemDaTela, seloFera, veioDaFera } from './forma-numeros.js';
import { ATRIBUTO_ESTILO, char } from './estado.js';

/** Linha "Passivas: ..." com um item por sentido; a origem de item fica no title. */
function linhaPassivas() {
  const itens = listaDeSentidos().map(({ rotulo, valor, origem }) =>
    `<span class="sentido-item"${origem ? ` title="${escHtml(origem)}"` : ''}><span class="sentido-nome">${rotulo}</span> <span class="pericia-bonus">${escHtml(valor)}</span></span>`);
  return `<div class="pericias-passivas">Passivas: ${itens.join(', ')}</div>`;
}

/** Selos de vantagem e desvantagem de uma perícia. */
function selosDaPericia(nome) {
  const vd = calcVantagemDesvantagemPericia(nome, personagemDaTela());
  const temVant = vd.vantagens.length > 0;
  const temDesv = vd.desvantagens.length > 0;
  let selos = '';
  if (temVant && temDesv) {
    selos = `<span class="pericia-vd-badge neutro" data-vd-info="Vantagem (${vd.vantagens.map(escHtml).join(', ')}) e Desvantagem (${vd.desvantagens.map(escHtml).join(', ')}) se anulam">—</span>`;
  } else if (temVant) {
    selos = `<span class="pericia-vd-badge vantagem" data-vd-info="Vantagem: ${vd.vantagens.map(escHtml).join(', ')}">V</span>`;
  } else if (temDesv) {
    selos = `<span class="pericia-vd-badge desvantagem" data-vd-info="Desvantagem: ${vd.desvantagens.map(escHtml).join(', ')}">D</span>`;
  }
  // Vantagem condicional de item (4C): selo informativo, fora do cálculo de V/D.
  if (vd.notas?.length) {
    selos += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="${vd.notas.map(escHtml).join('; ')}">V*</span>`;
  }
  return selos;
}

/** Linha de uma perícia; o title leva o atributo, cuja sigla some em coluna estreita. */
function itemPericia({ nome, atributo, bonus, proficiente, selo }) {
  const estilo = ATRIBUTO_ESTILO[ATRIBUTO_NOME_PARA_KEY[atributo]] || {};
  const expertise = (char.pericias_expertise || []).includes(nome);
  return `
    <div class="pericia-item" title="${atributo}" style="border-left:3px solid ${estilo.cor || 'var(--border)'}">
      <div class="pericia-prof ${proficiente ? (expertise ? 'expertise' : 'ativo') : ''}"></div>
      <span class="pericia-bonus">${fmtMod(bonus)}</span>
      <span class="pericia-nome" data-vd-info="${nome}: ${atributo}">${nome}</span>
      ${selo}
      <span class="pericia-atributo-tag" style="color:${estilo.cor || 'var(--text-muted)'}">${atributo.substring(0, 3).toUpperCase()}</span>
      ${selosDaPericia(nome)}
    </div>`;
}

/** Bônus, proficiência e selo "Fera" de uma perícia, na forma ou fora dela. */
function linhaDaPericia({ nome, atributo }, forma, opcoes) {
  const propria = (char.pericias_proficientes || []).includes(nome);
  if (!forma) return { nome, atributo, bonus: calcBonusPericia(char, nome, opcoes), proficiente: propria, selo: '' };
  const emForma = periciaEmForma(char, forma.bloco, nome, opcoes);
  const selo = veioDaFera(ATRIBUTO_NOME_PARA_KEY[atributo], emForma, propria)
    ? seloFera(`${nome} em forma (${forma.criatura.nome}): ${emForma.doBloco ? 'valor do bloco da Fera' : 'atributo da forma e os seus bônus'}. Total ${fmtMod(emForma.bonus)}.`)
    : '';
  return { nome, atributo, bonus: emForma.bonus, proficiente: emForma.proficiente, selo };
}

/** Bônus das perícias na ordem padrão, com a Fúria e a forma ativas. */
export function linhasDePericias(forma = formaEmJogo()) {
  const opcoes = { emFuria: !!getEstadoFuria()?.ativa, forcaPrimordialAtiva: forcaPrimordialAtiva() };
  return ORDEM_PERICIAS_PADRAO.map(nome => {
    const p = PERICIAS.find(x => x.nome === nome);
    return p ? linhaDaPericia(p, forma, opcoes) : null;
  }).filter(Boolean);
}

/** Perícias na ordem escolhida; o bônus é calculado uma vez e serve à ordem e à exibição. */
function listaPericias() {
  return ordenarPericias(linhasDePericias(), char.ordem_pericias).map(itemPericia).join('');
}

/** Card recolhível de Perícias, que nasce aberto. */
export function renderCardPericias() {
  const ordem = MODOS_ORDEM_PERICIAS.some(m => m.valor === char.ordem_pericias) ? char.ordem_pericias : 'padrao';
  return `
    <div class="card" id="card-pericias">
      <details class="card-recolhivel" data-details-id="pericias" open>
        <summary class="card-header card-recolhivel-titulo">
          <h2>Perícias</h2><span class="card-recolhivel-chevron no-print">&#9660;</span>
          ${linhaPassivas()}
        </summary>
        <div class="no-print" style="display:flex;justify-content:flex-end;margin-bottom:6px">
          <label>Ordem
            <select id="sel-ordem-pericias" class="form-input" data-ordem-pericias style="width:auto;padding:2px 4px;font-size:0.75rem">
              ${MODOS_ORDEM_PERICIAS.map(m => `<option value="${m.valor}"${m.valor === ordem ? ' selected' : ''}>${m.rotulo}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="pericias-lista-custom">${listaPericias()}</div>
      </details>
    </div>`;
}
