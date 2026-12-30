// ============================================================
// Card de combate da ficha: identidade, Pontos de Vida, cinco números,
// botões e menu Descansar.
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { XP_POR_NIVEL } from '../levelup.js';
import { seloFonte } from '../fontes.js';
import { comQuadrados, metrosParaQuadrados } from '../regras-distancia.js';
import { classesDe, reservasDadosVida } from '../regras-multiclasse.js';
import { estadoPv, percentualPv } from '../regras-resumo-ficha.js';
import { escHtml, fmtMod } from '../utils.js';
import { char, seloPrerequisitoDispensado } from './estado.js';
import { botaoHistoricoNiveis } from './historico-niveis.js';

const COR_PV = { critico: 'var(--danger)', alerta: 'var(--warning)', ok: 'var(--success)' };

/** Linha à vista da identidade, já escapada; no multiclasse os níveis vêm antes das subclasses. */
function textoResumo(classes) {
  const nomes = classes.map((c) => `${escHtml(c.classe)} ${escHtml(c.nivel)}`).join(' / ');
  const subclasses = classes.filter((c) => c.subclasse).map((c) => escHtml(c.subclasse)).join(' / ');
  return `${char.especie ? `${escHtml(char.especie)}, ` : ''}${nomes}${subclasses ? ` (${subclasses})` : ''}`;
}

/** Identidade: linha à vista, Subir nível e o bloco Detalhes, que nasce fechado. */
function renderIdentidade({ especie, tamanho, estadoGuardiao, syncHtml }) {
  const classes = classesDe(char);
  const resumo = textoResumo(classes);

  return `
    <div id="card-identidade" class="identidade">
      ${char.imagem ? `<div class="char-avatar identidade-avatar"><img src="${escHtml(char.imagem)}" alt=""></div>` : ''}
      <div class="identidade-resumo" title="${resumo}">${resumo}</div>
      ${botaoHistoricoNiveis()}
      ${char.nivel < 20 ? `
        <button class="btn btn-sm btn-accent no-print identidade-subir" id="btn-levelup" title="Subir de Nível (Nível ${char.nivel + 1})">⬆ Subir nível</button>
      ` : ''}
      <details data-details-id="ficha-identidade" class="identidade-detalhes">
        <summary class="btn btn-sm btn-secondary">Detalhes</summary>
        <div style="margin-top:6px;overflow-wrap:anywhere">
            <h2 style="font-size:1.3rem;margin-bottom:6px" id="char-nome-display">${escHtml(char.nome) || 'Sem Nome'}</h2>
            <div class="no-print" style="display:flex;gap:4px;margin-bottom:8px">
              <button class="btn btn-sm btn-secondary" id="btn-editar-ficha">Editar ficha</button>
              <button class="btn btn-sm btn-primary" id="btn-print" title="Gerar PDF da ficha" style="gap:4px">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6M9 18h6M9 12h2"/></svg> Gerar PDF
              </button>
            </div>
            <div style="font-size:0.9rem;color:var(--text-muted)">
              ${/* classesDe cobre o multiclasse; `Nível` é sempre o TOTAL (livro:2037). */''}
              ${escHtml(char.especie || '')}${seloFonte(especie?.fonte)} ${classes.map((c) =>
                `${escHtml(c.classe)}${seloFonte(CLASSES_INFO[c.classe]?.fonte)}${c.subclasse ? ` (${escHtml(c.subclasse)})` : ''}${classes.length > 1 ? ` ${escHtml(c.nivel)}` : ''}${seloPrerequisitoDispensado(c.classe, { comBotaoRemover: true })}`
              ).join(' / ')} &middot; Nível ${char.nivel}
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted)">Antecedente: ${escHtml(char.antecedente || '–')}${char.alinhamento ? ' | Alinhamento: ' + escHtml(char.alinhamento) : ''}</div>
            <div style="font-size:0.8rem;color:var(--text-muted)">Tamanho: ${escHtml(tamanho)}${(char.idiomas && char.idiomas.length) ? ' | Idiomas: ' + char.idiomas.map(escHtml).join(', ') : ''}</div>
            ${(estadoGuardiao && estadoGuardiao.sentidosSelvagensAtivo) ? `<div style="font-size:0.8rem;color:var(--text-muted)">Sentidos: ${comQuadrados('Visão às Cegas 9 m')}</div>` : ''}
            ${(estadoGuardiao && estadoGuardiao.exaustao > 0) ? `<div style="font-size:0.8rem;color:var(--danger)">Exaustão: ${estadoGuardiao.exaustao}</div>` : ''}
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">
              XP: <span style="font-weight:600;color:var(--accent);cursor:pointer" id="xp-display" title="Clique para editar XP">${char.xp || 0}</span>
              ${char.nivel < 20 ? ` / ${XP_POR_NIVEL[char.nivel + 1]}` : ' (Nível Máximo)'}
            </div>
        </div>
      </details>
      <div class="no-print identidade-sync">${syncHtml}</div>
    </div>`;
}

/** Salvaguarda Contra Morte, mostrada com PV 0. */
function renderSalvaguardaMorte() {
  if (char.pv_atual > 0) return '';
  const bolhas = (tipo, marcadas, classe) => [0, 1, 2].map((i) => `<label class="morte-check" style="cursor:pointer"><input type="checkbox" data-morte-${tipo}="${i}" ${marcadas > i ? 'checked' : ''} style="display:none"><span class="morte-bolha ${marcadas > i ? classe : ''}"></span></label>`).join('');
  return `
    <div class="hp-morte" style="padding:12px;border:2px solid var(--danger);border-radius:var(--radius);background:rgba(192,57,43,0.05)">
      <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;color:var(--danger);text-align:center;margin-bottom:8px">☠ Salvaguarda Contra Morte</div>
      ${char.especie === 'Renascido' ? '<div data-lembrete-morte style="font-size:0.75rem;font-weight:600;color:var(--success);text-align:center;margin-bottom:6px" title="Escapou da Morte (Renascido)">Vantagem (Renascido)</div>' : ''}
      <div style="display:flex;justify-content:center;gap:24px">
        <div style="text-align:center">
          <div style="font-size:0.7rem;font-weight:600;color:var(--success);margin-bottom:4px">Sucessos</div>
          <div style="display:flex;gap:6px;justify-content:center">${bolhas('sucesso', char.morte_sucessos || 0, 'morte-sucesso')}</div>
        </div>
        <div style="text-align:center">
          <div style="font-size:0.7rem;font-weight:600;color:var(--danger);margin-bottom:4px">Falhas</div>
          <div style="display:flex;gap:6px;justify-content:center">${bolhas('falha', char.morte_falhas || 0, 'morte-falha')}</div>
        </div>
      </div>
    </div>`;
}

/** Pontos de Vida: número, Dano e Cura, barra proporcional e salvaguardas de morte. */
function renderPontosDeVida() {
  const max = char.pv_max_override || char.pv_max;
  const cor = COR_PV[estadoPv(char.pv_atual, max)];
  return `
    <div class="hp-section">
      <div class="hp-main">
        <div class="hp-pv-display">
          <div class="hp-pv-value" style="color:${cor}">${char.pv_atual} / ${max}</div>
          <div class="hp-pv-label">PV</div>
          ${char.pv_max_override && char.pv_max_override !== char.pv_max ? `<div class="hp-pv-base">(Base: ${char.pv_max} | Bônus: +${char.pv_max_override - char.pv_max})</div>` : ''}
        </div>
        <div class="no-print hp-buttons">
          <button class="btn btn-sm btn-danger" id="hp-minus">Dano</button>
          <button class="btn btn-sm btn-success" id="hp-plus">Cura</button>
        </div>
        <div class="hp-barra"><div class="hp-barra-valor" style="width:${percentualPv(char.pv_atual, max)}%;background:${cor}"></div></div>
      </div>
      ${renderSalvaguardaMorte()}
    </div>`;
}

/** CA, Iniciativa, Deslocamento, Ataques e Proficiência em cinco colunas. */
function renderNumeros({ ca, caCandidatas, caAtiva, caEmpatadas, iniciativa, deslocamento, ataquesPorAcao, prof, chipsCa, chipsDeslocamento, selos = {} }) {
  const { numero, extra, sobrecarga } = deslocamento;
  return `
    <div class="stats-row combate-numeros">
      <div class="stat-box">
        <div class="stat-label">CA</div>
        ${selos.ca || ''}
        <div class="stat-value">${ca}</div>
        ${caCandidatas.length >= 2 && caAtiva ? `<div class="no-print" style="font-size:0.62rem;margin-top:2px"><span data-ca-acao="escolher-alternativa" style="display:inline-flex;align-items:center;gap:3px;background:var(--bg-hover, transparent);border:1px solid var(--border-light);border-radius:8px;padding:1px 6px;cursor:pointer;color:var(--text-muted)" title="${escHtml(`CA sem armadura: ${caAtiva.classe}${caEmpatadas ? '. As fontes empatam em valor -- a escolha nao muda o numero agora, mas decide o que acontece ao equipar um Escudo' : ''}. Clique para trocar a fonte.`)}">${escHtml(caAtiva.classe)} &#9662;</span></div>` : ''}
        ${chipsCa}
      </div>
      <div class="stat-box">
        <div class="stat-label" data-curto="Inic.">Iniciativa</div>
        ${selos.iniciativa || ''}
        <div class="stat-value">${fmtMod(iniciativa.valor)}</div>
        ${iniciativa.vantagem ? `<div style="font-size:0.65rem;color:var(--success);font-weight:700"${iniciativa.fontesVantagem?.length ? ` title="${escHtml(iniciativa.fontesVantagem.join(', '))}"` : ''}>Vantagem</div>` : ''}
        ${iniciativa.dadosExtras?.length ? `<div style="font-size:0.65rem;color:var(--accent);font-weight:700" title="${escHtml(iniciativa.dadosExtras.join(', '))}">${escHtml(iniciativa.dadosExtras.map((d) => `+${d.split(' ')[0]}`).join(' '))}</div>` : ''}
      </div>
      <div class="stat-box" ${sobrecarga ? 'style="cursor:pointer" onclick="window.avisarSobrecargaDeslocamento()"' : ''}>
        <div class="stat-label" data-curto="Desl.">Deslocamento</div>
        ${selos.deslocamento || ''}
        <div class="stat-value">${numero}<br><span class="stat-unit">metros · ${metrosParaQuadrados(parseFloat(String(numero).replace(',', '.')))} q</span></div>
        ${extra ? `<div style="font-size:0.6rem;color:var(--text-muted)">${comQuadrados(extra)}</div>` : ''}
        ${chipsDeslocamento}
        ${sobrecarga ? '<div class="no-print" style="font-size:0.55rem;color:var(--danger);font-weight:700">&#9888; Sobrecarga</div>' : ''}
      </div>
      <div class="stat-box" title="${ataquesPorAcao} por Ação Atacar">
        <div class="stat-label" data-curto="Ataq.">Ataques</div>
        <div class="stat-value">${ataquesPorAcao}</div>
        <div class="stat-detalhe">por Ação Atacar</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Prof.</div>
        <div class="stat-value">+${prof}</div>
      </div>
    </div>`;
}

/** Botões do card, menu Descansar e a linha de Dados de Vida. */
function renderBotoes() {
  const inspirado = char.inspiracao_heroica;
  return `
    <div class="combate-botoes">
      <div class="hp-temp-box no-print">
        <button class="btn btn-sm btn-secondary" id="hp-temp">PV Temporário <span class="hp-sub-value">${char.pv_temporario || 0}</span></button>
      </div>
      <div id="inspiracao-toggle" class="no-print hp-inspiracao ${inspirado ? 'hp-inspiracao-ativa' : ''}" title="Inspiração Heroica">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="${inspirado ? '#fff' : 'var(--text-muted)'}" stroke="none">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        </svg>
        <span class="hp-inspiracao-texto">${inspirado ? 'Inspirada!' : 'Inspiração'}</span>
      </div>
      <button class="btn btn-sm btn-accent no-print" id="btn-descansar" aria-expanded="false" aria-controls="menu-descansar">🏕️ Descansar</button>
      <div class="menu-descansar no-print" id="menu-descansar" hidden>
        <button class="btn btn-accent btn-sm" id="btn-descanso-curto">☀ Descanso Curto</button>
        <button class="btn btn-accent btn-sm" id="btn-descanso-longo">🌙 Descanso Longo</button>
      </div>
      <div class="hp-sub-box hp-dv-box">
        <div class="hp-sub-label">Dados de Vida</div>
        ${/* Uma reserva por tipo de dado, somando as classes do mesmo tipo (livro:2043). */''}
        <div class="hp-sub-value">${reservasDadosVida(char).map((r) =>
          `${r.disponiveis} / ${r.total} <span style="font-size:0.8em;color:var(--text-muted)">d${r.faces}</span>`
        ).join('<br>') || `0 / 0 <span style="font-size:0.8em;color:var(--text-muted)">d?</span>`}</div>
        <button class="btn btn-sm btn-secondary no-print" id="btn-usar-dv">Usar DV</button>
      </div>
      <button class="btn btn-sm btn-secondary no-print" id="hp-max-override" title="Sobrescrever PV Máximo">&#9881; PV máx.</button>
      <button class="btn btn-sm btn-secondary no-print" id="btn-modificadores" title="Buffs temporários de aliados ou itens (CA, iniciativa, deslocamento, magia)">Modificadores</button>
    </div>`;
}

/**
 * HTML do card de combate, com a identidade na primeira linha.
 * `dados` vem de renderFichaCompleta; `dados.especie` é o registro da espécie (selo de fonte).
 */
export function renderCardCombate(dados) {
  return `
    <div class="card" id="card-combate">
      ${renderIdentidade(dados)}
      ${renderPontosDeVida()}
      ${renderNumeros(dados)}
      ${renderBotoes()}
      ${dados.estadosHtml ? `<div class="combate-estados no-print">${dados.estadosHtml}</div>` : ''}
    </div>`;
}

/** Liga o botão Descansar, que mostra e esconde os dois descansos. */
export function setupEventosCardCombate() {
  const botao = document.getElementById('btn-descansar');
  botao?.addEventListener('click', () => {
    const menu = document.getElementById('menu-descansar');
    if (!menu) return;
    menu.hidden = !menu.hidden;
    botao.setAttribute('aria-expanded', String(!menu.hidden));
  });
}
