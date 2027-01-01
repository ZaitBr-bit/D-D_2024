// ============================================================
// Card "Atributos e salvaguardas" da ficha: cada caixa junta o
// atributo e a salvaguarda; imunidades e selo de espécie no alto.
// ============================================================
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES, CLASSES_INFO } from '../dados-classes.js';
import { atributoAcimaDoLimite, atributoDefinidoPorItem, atributoEfetivo, textosAtributoPorItem } from '../regras-atributos.js';
import { bonusCancao, cancaoAtiva } from '../regras-lamina-cantante.js';
import { classesDe } from '../regras-multiclasse.js';
import { salvaguardaEmForma } from '../regras-numeros-forma.js';
import { defesasDeItens } from '../regras-passivos-itens.js';
import { ehProficienteEmSalvaguarda } from '../regras-salvaguardas.js';
import { calcMod, calcSalvaguarda, conjuracoesPorClasse, escHtml, fmtMod } from '../utils.js';
import { getEstadoFuria } from './classes/barbaro.js';
import { getEstadoRecursosPaladino } from './classes/paladino.js';
import { calcVantagemDesvantagemSalvaguarda } from './combate.js';
import { formaEmJogo, personagemDaTela, seloFera, veioDaFera } from './forma-numeros.js';
import { ATRIBUTO_ESTILO, char, marcaAjusteManual, seloEdicao } from './estado.js';

/** Selo do Pequenino e selos de imunidade a condição, exibidos no alto do card. */
function selosDoCard() {
  const p = personagemDaTela();
  const sorte = p.especie === 'Pequenino' ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px"><span class="badge" style="font-size:0.7rem;padding:3px 8px;background:var(--success);color:#fff" title="Ao tirar 1 natural em qualquer d20, re-jogue e use o novo resultado.">Sorte: Re-roll nat 1</span></div>' : '';

  const imunidades = [];
  const somar = (condicao, fonte) => {
    if (!imunidades.find(i => i.condicao === condicao)) imunidades.push({ condicao, fonte });
  };
  const furia = getEstadoFuria();
  if (furia?.ativa && furia?.furiaIrracional) {
    somar('Amedrontado', 'Furia Irracional');
    somar('Enfeitiçado', 'Furia Irracional');
  }
  const paladino = getEstadoRecursosPaladino();
  if (paladino?.auraCoragemAtiva) somar('Amedrontado', 'Aura de Coragem');
  if (paladino?.auraDevocaoAtiva) somar('Enfeitiçado', 'Aura de Devoção');
  // Imunidades a condição de itens mágicos ativos (4C).
  for (const i of defesasDeItens(p).imunidadesCondicao) somar(i.condicao, i.origem);

  if (!imunidades.length) return sorte;
  return `${sorte}
    <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">
      ${imunidades.map(i => `<span class="badge" style="font-size:0.65rem;padding:2px 6px;background:var(--success);color:#fff;white-space:normal" title="${escHtml(i.fonte)}">Imune: ${escHtml(i.condicao)} (${escHtml(i.fonte)})</span>`).join('')}
    </div>`;
}

/** Selos de vantagem, desvantagem, falha e concentração de uma salvaguarda. */
function selosDaSalvaguarda(key, nome) {
  const vd = calcVantagemDesvantagemSalvaguarda(nome, personagemDaTela());
  const temVant = vd.vantagens.length > 0;
  const temDesv = vd.desvantagens.length > 0;
  let selos = '';
  if (vd.falhaAutomatica) {
    selos = `<span class="pericia-vd-badge falha-automatica" data-vd-info="Falha automática: ${vd.fontesFalha.map(escHtml).join(', ')}">F</span>`;
  } else if (temVant && temDesv) {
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
  // Magia Persistente numa magia de Concentração: Vantagem para manter a Concentração (#157).
  const persistente = key === 'constituicao'
    && (char.efeitos_magicos || []).find(e => e?.metamagia_persistente && e.concentracao);
  if (persistente) {
    selos += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="Magia Persistente (${escHtml(persistente.nome)}): Vantagem para manter a Concentração">V*</span>`;
  }
  // Canção da Lâmina: + Int nas salvaguardas de Constituição para manter Concentração.
  const emJogo = personagemDaTela();
  if (key === 'constituicao' && cancaoAtiva(emJogo)) {
    selos += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="Canção da Lâmina: +${bonusCancao(emJogo)} para manter a Concentração">+${bonusCancao(emJogo)}C</span>`;
  }
  return selos;
}

/** Bônus, proficiência e selo "Fera" de uma salvaguarda, na forma ou fora dela. */
export function dadosDaSalvaguarda(key, forma = formaEmJogo()) {
  const nome = ATRIBUTOS_NOMES[key];
  const propria = ehProficienteEmSalvaguarda(char, nome);
  const emForma = forma && salvaguardaEmForma(char, forma.bloco, key);
  const proficiente = emForma ? emForma.proficiente : propria;
  const bonus = emForma ? emForma.bonus : calcSalvaguarda(char, key);
  const selo = emForma && veioDaFera(key, emForma, propria)
    ? seloFera(`Salvaguarda de ${nome} em forma (${forma.criatura.nome}): ${emForma.doBloco ? 'valor do bloco da Fera' : 'atributo da forma e os seus bônus'}. Total ${fmtMod(bonus)}.`)
    : '';
  return { nome, bonus, proficiente, selo };
}

/** Linha da salvaguarda dentro da caixa do atributo. */
function linhaSalvaguarda(key, nome, forma) {
  const { bonus, proficiente, selo } = dadosDaSalvaguarda(key, forma);
  const marca = proficiente
    ? '<div class="pericia-prof ativo" role="img" aria-label="proficiente" title="proficiente"></div>'
    : '<div class="pericia-prof"></div>';
  return `
    <div class="salva-item ${proficiente ? 'proficiente' : ''}">
      ${marca}
      <span class="pericia-nome">Salv.</span>
      <span class="pericia-bonus">${fmtMod(bonus)}</span>
      ${selo}
      ${selosDaSalvaguarda(key, nome)}
    </div>`;
}

/** Valor, item que o define, selo "Fera" e limite de um atributo, na forma ou fora dela. */
export function dadosDoAtributo(key, forma = formaEmJogo()) {
  const p = forma?.p ?? char;
  const val = atributoEfetivo(p, key);
  const porItem = atributoDefinidoPorItem(p, key);
  // Atributo físico em forma é o da Fera.
  const substituido = !!forma && ['forca', 'destreza', 'constituicao'].includes(key);
  const selo = substituido && !porItem
    ? seloFera(`${ATRIBUTOS_NOMES[key]} de ${forma.criatura.nome}: ${val}. A sua é ${atributoEfetivo(char, key)}.`)
    : '';
  // O valor da Fera não é o da ficha: sem aviso de limite.
  const acima = substituido ? null : atributoAcimaDoLimite(p, key);
  return { p, val, porItem, substituido, selo, acima };
}

/** Aviso (botão que explica o limite) ou marca "acima de 30" da caixa; '' até 30. */
function marcaLimite(key, acima) {
  if (!acima) return '';
  if (!acima.limitado) return '<div class="atributo-acima">acima de 30</div>';
  return `<button type="button" class="atributo-limite no-print" data-limite-atributo="${key}">⚠ ${acima.real}, limitado a ${acima.emJogo}</button>`;
}

/** Caixa de um atributo: nome, modificador, valor, marcas e salvaguarda. */
function caixaAtributo(key, forma) {
  const nome = ATRIBUTOS_NOMES[key];
  // Marca o valor-base quando um item sintonizado define o atributo.
  const { p, val, porItem, substituido, selo, acima } = dadosDoAtributo(key, forma);
  const textosItem = porItem ? textosAtributoPorItem(porItem) : null;
  const marcaItem = porItem
    ? `<div class="atributo-por-item" data-atributo-item="${key}" title="${escHtml(textosItem.titulo)}" style="font-size:0.6rem;color:var(--text-muted)">${escHtml(textosItem.rotulo)}</div>`
    : '';
  const isPrimario = classesDe(char).some(c => CLASSES_INFO[c.classe]?.atributo_primario?.includes(nome));
  // O selo 🔮 vale para o atributo de conjuração de qualquer classe do personagem (livro:2075).
  const isConjuracao = conjuracoesPorClasse(p).some(c => c.atributo === nome);
  const estilo = ATRIBUTO_ESTILO[key] || {};
  return `
    <div class="atributo-box ${isPrimario ? 'destaque' : ''}" data-atributo="${key}" style="border-color:${estilo.cor || 'var(--border)'}">
      <div class="atributo-nome" style="color:${estilo.cor || 'var(--text-muted)'}">${estilo.emoji || ''} ${nome}${substituido ? '' : seloEdicao(`atributos.${key}`)}</div>
      <div class="atributo-mod" style="color:${estilo.cor || 'var(--primary)'}">${fmtMod(calcMod(val))}</div>
      <div class="atributo-valor">${val}${selo ? ` ${selo}` : ''}</div>
      ${marcaItem}
      ${substituido ? '' : marcaAjusteManual(key)}
      ${marcaLimite(key, acima)}
      ${isConjuracao ? '<div style="font-size:0.6rem;font-weight:700;color:var(--accent);margin-top:2px">🔮 Conjuração</div>' : ''}
      ${linhaSalvaguarda(key, nome, forma)}
    </div>`;
}

/** Card com os seis atributos e as respectivas salvaguardas. */
export function renderCardAtributos() {
  const forma = formaEmJogo();
  return `
    <div class="card" id="card-atributos">
      <div class="card-header"><h2>Atributos e salvaguardas</h2></div>
      ${selosDoCard()}
      <div class="atributos-grid">
        ${ATRIBUTOS_KEYS.map((key) => caixaAtributo(key, forma)).join('')}
      </div>
    </div>`;
}
