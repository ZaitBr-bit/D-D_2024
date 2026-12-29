// ============================================================
// Condicoes, defesas, sentidos e proficiencias
// Extraido de site/js/pages/sheet.js sem alteracao de comportamento.
// ============================================================
import { defesasDeItens, ROTULO_SENTIDO, sentidosDeItens, TIPOS_DANO } from '../regras-passivos-itens.js';
import { getMagia } from '../db.js';
import { comQuadrados, textoComQuadrados } from '../regras-distancia.js';
import { abrirModal, calcIntuicaoPassiva, escHtml, calcInvestigacaoPassiva, calcPercepcaoPassiva, mdParaHtml, toast } from '../utils.js';
import { getEstadoFuria } from './classes/barbaro.js';
import { getEstadoRecursosGuardiao } from './classes/guardiao.js';
import { getEstadoRecursosPaladino } from './classes/paladino.js';
import { char, especiesCache, salvar } from './estado.js';
import { renderFichaCompleta } from './ficha.js';
import { getConcentracaoAtiva } from './magias.js';
import { quebrarConcentracaoAtiva } from './hp-descanso.js';
import { abrirModalModificadores } from './modificadores.js';
import { estaIncapacitado, condicaoIncapacitante } from '../regras-condicoes.js';
import { encerrarCancaoSeImpedida } from '../regras-lamina-cantante.js';
import { encerrarMaldicaoSeIncapacitado } from '../regras-lamina-maldita.js';
import { temProficienciaArma, temProficienciaArmadura, badgeProficiencia } from '../regras-equipamento.js';
import { armasCatalogoEmCache } from '../itens-seletor.js';

// --- Proficiência de armas/armaduras na ficha ---

/**
 * Proficiencia de arma do personagem ATUAL da ficha.
 * Involucro fino sobre regras-equipamento.js (fonte unica desde 2026-08-13),
 * mantido porque varios pontos da ficha ja chamam por este nome.
 */
export function sheetTemProfArma(arma) {
  return temProficienciaArma(char, arma, armasCatalogoEmCache());
}

/** Proficiencia de armadura do personagem ATUAL da ficha. Ver sheetTemProfArma. */
export function sheetTemProfArmadura(armadura) {
  return temProficienciaArmadura(char, armadura);
}

/** Badge de proficiencia compacta. Ver sheetTemProfArma. */
export function sheetBadgeProf(proficiente) {
  return badgeProficiencia(proficiente);
}

// --- Constantes de condicoes do D&D 5.5 ---
const CONDICOES_DD = [
  { nome: 'Amedrontado', icone: '😨', cor: '#8e44ad' },
  { nome: 'Atordoado', icone: '💫', cor: '#e67e22' },
  { nome: 'Caído', icone: '🧎', cor: '#95a5a6' },
  { nome: 'Cego', icone: '🕶️', cor: '#2c3e50' },
  { nome: 'Contido', icone: '🔗', cor: '#7f8c8d' },
  { nome: 'Enfeitiçado', icone: '💜', cor: '#9b59b6' },
  { nome: 'Envenenado', icone: '🧪', cor: '#27ae60' },
  { nome: 'Exaustão', icone: '😴', cor: '#e74c3c' },
  { nome: 'Imobilizado', icone: '⛓️', cor: '#34495e' },
  { nome: 'Incapacitado', icone: '🚫', cor: '#c0392b' },
  { nome: 'Inconsciente', icone: '💤', cor: '#1a1a2e' },
  { nome: 'Invisível', icone: '👻', cor: '#3498db' },
  { nome: 'Paralisado', icone: '⚡', cor: '#f39c12' },
  { nome: 'Petrificado', icone: '🗿', cor: '#6c757d' },
  { nome: 'Surdo', icone: '🔇', cor: '#566573' }
];

// Descricoes oficiais baseadas no glossario do Livro do Jogador 2024
const CONDICOES_DESCRICAO = {
  'Amedrontado': 'Desvantagem em testes de atributo e jogadas de ataque enquanto a fonte do medo estiver na linha de visao. Nao pode se aproximar voluntariamente da fonte do medo.',
  'Atordoado': 'Incapacitado (sem acoes, bonus ou reacoes; sem Concentracao; sem fala). Falha automatica em salvaguardas de Forca e Destreza. Jogadas de ataque contra voce tem Vantagem.',
  'Caído': 'Unicas opcoes de movimento: rastejar ou gastar metade do Deslocamento para se levantar. Desvantagem em jogadas de ataque. Ataques contra voce tem Vantagem a 1,5m; caso contrario, tem Desvantagem.',
  'Cego': 'Nao pode ver. Falha automatica em testes que dependam de visao. Ataques contra voce tem Vantagem, seus ataques tem Desvantagem.',
  'Contido': 'Deslocamento 0 e nao pode aumentar. Ataques contra voce tem Vantagem, seus ataques tem Desvantagem. Desvantagem em salvaguardas de Destreza.',
  'Enfeitiçado': 'Nao pode atacar quem o enfeiticou nem o ter como alvo de ataques ou efeitos magicos. Quem o enfeiticou tem Vantagem em qualquer teste de atributo para interacoes sociais com voce.',
  'Envenenado': 'Desvantagem em jogadas de ataque e testes de atributo.',
  'Exaustão': 'Cumulativa (niveis 1-6). Testes de D20 reduzidos em 2x nivel. Deslocamento reduzido em 1,5m x nivel. Nivel 6 = morte. Descanso Longo remove 1 nivel.',
  'Imobilizado': 'Deslocamento 0 e nao pode aumentar. Desvantagem em jogadas de ataque contra qualquer alvo que nao seja o imobilizador. O imobilizador pode arrastar/carregar voce (custo +1m por metro).',
  'Incapacitado': 'Nao pode executar acoes, Acoes Bonus ou Reacoes. Concentracao interrompida. Nao pode falar. Desvantagem na Iniciativa se surpreso.',
  'Inconsciente': 'Caido e Incapacitado, solta tudo que segura. Deslocamento 0. Falha automatica em SG de For e Des. Ataques tem Vantagem; corpo a corpo a 1,5m e Acerto Critico. Alheio ao redor.',
  'Invisível': 'Nao e afetado por efeitos que exijam visao. Ataques contra voce tem Desvantagem, seus ataques tem Vantagem (exceto se o atacante puder ve-lo). Vantagem na Iniciativa.',
  'Paralisado': 'Incapacitado. Deslocamento 0. Falha automatica em SG de For e Des. Ataques contra voce tem Vantagem; corpo a corpo a 1,5m e Acerto Critico.',
  'Petrificado': 'Transformado em substancia solida. Incapacitado. Deslocamento 0. Peso x10, nao envelhece. Falha em SG de For e Des. Ataques contra voce tem Vantagem. Resistencia a todo dano. Imune a Envenenado.',
  'Surdo': 'Nao pode ouvir. Falha automatica em testes que dependam de audicao.'
};

/** Reúne o conteúdo do card Condições, usado pelo desenho e por condicoesVazias(). */
function coletarCondicoes() {
  const condicoes = char.condicoes || [];
  const temCondicao = condicoes.length > 0;

  // Verificar imunidades da Furia Irracional (Berserker 6+)
  const estadoFuriaImune = getEstadoFuria();
  const furiaIrracionalAtiva = estadoFuriaImune?.ativa && estadoFuriaImune?.furiaIrracional;

  // Verificar imunidades de Auras do Paladino
  const _epCondicoes = getEstadoRecursosPaladino();
  const auraCoragemImune = _epCondicoes?.auraCoragemAtiva && !furiaIrracionalAtiva;
  const auraDevocaoImune = _epCondicoes?.auraDevocaoAtiva && !furiaIrracionalAtiva;

  // Condições já cobertas pelos selos de Fúria Irracional e Auras: magia e item não repetem.
  const condicoesDeFuriaEAuras = new Set();
  if (furiaIrracionalAtiva) { condicoesDeFuriaEAuras.add('Amedrontado'); condicoesDeFuriaEAuras.add('Enfeitiçado'); }
  if (_epCondicoes?.auraCoragemAtiva) condicoesDeFuriaEAuras.add('Amedrontado');
  if (_epCondicoes?.auraDevocaoAtiva) condicoesDeFuriaEAuras.add('Enfeitiçado');

  // Imunidades e efeitos de magias ativas
  const efMag = char.efeitos_magicos || [];
  // Uma por condição; ordem de precedência: Fúria/Auras, magia, item (a primeira fonte vale).
  const imunidadesMagia = efMag.filter(e => e.tipo === 'imunidade_condicao').map(e => ({ condicao: e.condicao, fonte: e.nome.replace(/ \(.*\)$/, '') }))
    .concat(defesasDeItens(char).imunidadesCondicao.map(i => ({ condicao: i.condicao, fonte: i.origem })))
    .concat((char.imunidades_condicao || []).map(c => ({ condicao: c, fonte: 'Característica de classe' })))
    .filter(im => !condicoesDeFuriaEAuras.has(im.condicao))
    .filter((im, idx, lista) => lista.findIndex(x => x.condicao === im.condicao) === idx);
  const condicoesMagia = efMag.filter(e => e.tipo === 'condicao').map(e => ({ condicao: e.condicao, fonte: e.nome, rotulo: e.rotulo }));
  const efeitosAtivos = efMag.filter(e => ['penalidade_ataque_contra_mim', 'protecao_bem_e_mal', 'buff_d20', 'buff_arma', 'deslocamento', 'bonus_pericia', 'reflexos', 'dano_reativo', 'pv_temp_por_turno', 'buff_save_condicao', 'vantagem_sg_condicoes', 'desv_ataques_contra_mim', 'protecao_pv_max', 'penalidade_d20', 'modificador_manual'].includes(e.tipo));
  // Deduplicar por nome base
  const efeitosVistos = new Set();
  const efeitosUnicos = efeitosAtivos.filter(e => { const base = e.nome.replace(/ \(.*\)$/, ''); if (efeitosVistos.has(base)) return false; efeitosVistos.add(base); return true; });

  const concAtiva = getConcentracaoAtiva();
  const vazia = !temCondicao && !concAtiva && !furiaIrracionalAtiva && !auraCoragemImune && !auraDevocaoImune
    && imunidadesMagia.length + condicoesMagia.length + efeitosUnicos.length === 0;

  return { condicoes, temCondicao, concAtiva, furiaIrracionalAtiva, auraCoragemImune, auraDevocaoImune,
    imunidadesMagia, condicoesMagia, efeitosUnicos, vazia };
}

/** Sem condição, Concentração, imunidade, condição de magia ou efeito ativo. */
export function condicoesVazias() {
  return coletarCondicoes().vazia;
}

/** Card de uma linha para Condições ou Defesas sem conteúdo. */
function cardLinha(titulo, texto, botoes) {
  return `
    <div class="card card-linha">
      <h2>${titulo}</h2>
      <span class="card-linha-texto">${texto}</span>
      <span class="card-linha-acoes no-print">${botoes}</span>
    </div>
  `;
}

/** Renderiza secao de condicoes ativas */
export function renderSecaoCondicoes() {
  const { condicoes, temCondicao, concAtiva, furiaIrracionalAtiva, auraCoragemImune, auraDevocaoImune,
    imunidadesMagia, condicoesMagia, efeitosUnicos, vazia } = coletarCondicoes();
  const botoes = `
          <button class="btn btn-sm btn-secondary" id="btn-modificadores" title="Buffs temporários de aliados ou itens (CA, iniciativa, deslocamento, magia)">Modificadores</button>
          <button class="btn btn-sm btn-secondary" id="btn-gerenciar-condicoes">Gerenciar</button>`;
  if (vazia) return cardLinha('Condições', 'Nenhuma', botoes);

  return `
    <div class="card" style="${temCondicao ? 'border-color:var(--warning)' : ''}">
      <div class="card-header">
        <h2>Condições${temCondicao ? ` (${condicoes.length})` : ''}</h2>
        <span class="no-print" style="display:flex;gap:4px">${botoes}
        </span>
      </div>
      ${(() => {
        if (!concAtiva) return '';
        return `
          <div style="display:flex;align-items:center;gap:8px;padding:6px 10px;margin-bottom:6px;background:linear-gradient(90deg, rgba(193,122,0,0.1), transparent);border-left:3px solid var(--warning);border-radius:var(--radius-sm)">
            <span style="font-size:0.85rem;font-weight:700;color:var(--warning)">Concentrando:</span>
            <span style="font-size:0.85rem;font-weight:600">${escHtml(concAtiva)}</span>
            <button class="btn btn-sm btn-secondary no-print" style="margin-left:auto;font-size:0.65rem;padding:2px 8px" data-quebrar-concentracao="1">Quebrar</button>
          </div>
        `;
      })()}
      ${furiaIrracionalAtiva ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0;margin-bottom:4px">
          <span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--success);color:#fff">Imune: Amedrontado (Furia Irracional)</span>
          <span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--success);color:#fff">Imune: Enfeitiçado (Furia Irracional)</span>
        </div>
      ` : ''}
      ${auraCoragemImune ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0;margin-bottom:4px">
          <span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--success);color:#fff">Imune: Amedrontado (Aura de Coragem)</span>
        </div>
      ` : ''}
      ${auraDevocaoImune ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0;margin-bottom:4px">
          <span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--success);color:#fff">Imune: Enfeitiçado (Aura de Devoção)</span>
        </div>
      ` : ''}
      ${imunidadesMagia.length > 0 ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0;margin-bottom:4px">
          ${imunidadesMagia.map(im => `<span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--success);color:#fff">Imune: ${escHtml(im.condicao)} (${escHtml(im.fonte)})</span>`).join('')}
        </div>
      ` : ''}
      ${condicoesMagia.length > 0 ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0;margin-bottom:4px">
          ${condicoesMagia.map(cm => `<span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--accent);color:#fff;cursor:pointer" title="${escHtml(cm.rotulo || cm.condicao)} — clique para ver o que faz" data-efeito-info="${escHtml(cm.fonte.replace(/ \(.*\)$/, ''))}">${escHtml(cm.condicao)} (${escHtml(cm.fonte)})</span>`).join('')}
        </div>
      ` : ''}
      ${efeitosUnicos.length > 0 ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0;margin-bottom:4px">
          ${efeitosUnicos.map(ef => { const base = ef.nome.replace(/ \(.*\)$/, ''); return `<span class="badge" style="font-size:0.7rem;padding:3px 7px;background:var(--info);color:#fff;cursor:pointer" title="${escHtml(ef.rotulo || ef.nome)} — clique para ver o que faz" data-efeito-info="${escHtml(base)}">${escHtml(base)}${ef.concentracao ? ' (C)' : ''}</span>`; }).join('')}
        </div>
      ` : ''}
      ${temCondicao ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0">
          ${condicoes.map(c => {
            const info = CONDICOES_DD.find(cd => cd.nome === c) || { icone: '?', cor: '#666' };
            const desc = CONDICOES_DESCRICAO[c] || '';
            return `<span class="badge" style="font-size:0.75rem;padding:4px 8px;background:${info.cor};color:#fff;cursor:pointer" data-condicao-info="${escHtml(c)}">${info.icone} ${escHtml(c)}</span>`;
          }).join('')}
        </div>
        ${condicoes.includes('Exaustão') ? `
          <div style="display:flex;align-items:center;gap:8px;margin-top:4px;font-size:0.8rem">
            <span style="color:var(--danger);font-weight:600">Nível de Exaustão:</span>
            <button class="btn btn-sm btn-icon no-print" data-exaustao-ajuste="-1" style="padding:1px 6px;font-size:0.8rem">-</button>
            <span style="font-weight:700;min-width:20px;text-align:center">${char.exaustao || 0}</span>
            <button class="btn btn-sm btn-icon no-print" data-exaustao-ajuste="1" style="padding:1px 6px;font-size:0.8rem">+</button>
            <span style="font-size:0.7rem;color:var(--text-muted)">(-${(char.exaustao || 0) * 2} em d20 e CD)</span>
          </div>
        ` : ''}
      ` : `${(condicoesMagia.length + efeitosUnicos.length + imunidadesMagia.length) === 0 ? '<div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:8px">Nenhuma condição ativa</div>' : ''}`}
    </div>
  `;
}

/** Reúne o conteúdo do card Defesas, usado pelo desenho e por defesasVazias(). */
function coletarDefesas() {
  const resistencias = [...(char.resistencias || [])];
  const vulnerabilidades = char.vulnerabilidades || [];
  const imunidades = [...(char.imunidades || [])];

  // Resistencias dinamicas da Furia ativa
  const _efDef = getEstadoFuria();
  const resistenciasFuriaAtivas = (_efDef?.ativa && _efDef?.resistencias) ? _efDef.resistencias : [];
  const resistenciasTotais = [...resistencias];
  resistenciasFuriaAtivas.forEach(r => {
    if (!resistenciasTotais.includes(r)) resistenciasTotais.push(r);
  });

  // Petrificado (issue #94, Fase 3): "Voce tem Resistencia a todo dano" --
  // glossario de condicoes (condicoes.js, CONDICOES_DESCRICAO). Mesmo
  // padrao das resistencias temporarias da Furia, acima: uma flag ativa
  // adiciona os TIPOS_DANO inteiros, com badge de origem proprio.
  const petrificado = (char.condicoes || []).includes('Petrificado');
  const resistenciasPetrificadoAtivas = petrificado ? TIPOS_DANO : [];
  resistenciasPetrificadoAtivas.forEach(r => {
    if (!resistenciasTotais.includes(r)) resistenciasTotais.push(r);
  });

  // Resistencias e imunidades temporarias de efeitos magicos
  const efeitosMag = char.efeitos_magicos || [];
  const resistenciasMagicas = [];
  const imunidadesMagicas = [];
  efeitosMag.forEach(e => {
    if (e.tipo === 'resistencia' && e.tipos_dano) {
      e.tipos_dano.forEach(t => { if (!resistenciasTotais.includes(t) && !resistenciasMagicas.includes(t)) resistenciasMagicas.push(t); });
    }
    if (e.tipo === 'imunidade_condicao') {
      const txt = `${e.condicao} (${e.nome.replace(/ \(.*\)$/, '')})`;
      if (!imunidadesMagicas.includes(txt)) imunidadesMagicas.push(txt);
    }
  });
  resistenciasMagicas.forEach(r => { if (!resistenciasTotais.includes(r)) resistenciasTotais.push(r); });

  // Petrificado tambem da "Imunidade a Envenenado" (glossario) -- mesma
  // lista de imunidades temporarias que efeitos magicos ja usam, so que
  // com o badge "(Petrificado)" em vez de "(Magia)".
  if (petrificado && !imunidadesMagicas.some(i => i.startsWith('Envenenado'))) {
    imunidadesMagicas.push('Envenenado (Petrificado)');
  }

  // Defesas de itens mágicos ativos (4C): tipos já listados por outra fonte não se repetem.
  const dItens = defesasDeItens(char);
  const resistenciasItem = dItens.resistencias.filter(r => !resistenciasTotais.includes(r.tipo));
  resistenciasItem.forEach(r => resistenciasTotais.push(r.tipo));
  const imunidadesItem = dItens.imunidades.filter(i => !imunidades.includes(i.tipo));

  const temDefesa = resistenciasTotais.length > 0 || vulnerabilidades.length > 0 || imunidades.length > 0 || imunidadesMagicas.length > 0
    || dItens.imunidades.length > 0 || dItens.escolhasPendentes.length > 0;

  return { resistencias, vulnerabilidades, imunidades, resistenciasTotais, resistenciasFuriaAtivas, resistenciasPetrificadoAtivas,
    resistenciasMagicas, imunidadesMagicas, resistenciasItem, imunidadesItem, dItens, vazia: !temDefesa };
}

/** Sem resistência, vulnerabilidade, imunidade ou escolha de item pendente. */
export function defesasVazias() {
  return coletarDefesas().vazia;
}

/** Renderiza secao de defesas (resistencias, vulnerabilidades, imunidades) */
export function renderSecaoDefesas() {
  const { resistencias, vulnerabilidades, imunidades, resistenciasTotais, resistenciasFuriaAtivas, resistenciasPetrificadoAtivas,
    resistenciasMagicas, imunidadesMagicas, resistenciasItem, imunidadesItem, dItens, vazia } = coletarDefesas();
  if (vazia) {
    return cardLinha('Defesas', 'Nenhuma defesa configurada',
      '<button class="btn btn-sm btn-secondary" id="btn-gerenciar-defesas">Gerenciar</button>');
  }

  let html = `
    <div class="card">
      <div class="card-header">
        <h2>Defesas</h2>
        <button class="btn btn-sm btn-secondary no-print" id="btn-gerenciar-defesas">Gerenciar</button>
      </div>
  `;

  if (resistenciasTotais.length > 0) {
    const fixas = resistencias;
    const temporariasFuria = resistenciasFuriaAtivas.filter(r => !fixas.includes(r));
    const temporariasPetrificado = resistenciasPetrificadoAtivas.filter(r => !fixas.includes(r) && !temporariasFuria.includes(r));
    const temporariasMagia = resistenciasMagicas.filter(r => !fixas.includes(r) && !temporariasFuria.includes(r) && !temporariasPetrificado.includes(r));
    const partes = [];
    if (fixas.length > 0) partes.push(escHtml(fixas.join(', ')));
    if (temporariasFuria.length > 0) {
      partes.push(temporariasFuria.map(r => `<span style="color:var(--danger);font-weight:600" title="Fúria ativa">${escHtml(r)} (Fúria)</span>`).join(', '));
    }
    if (temporariasPetrificado.length > 0) {
      partes.push(temporariasPetrificado.map(r => `<span style="color:var(--text-muted);font-weight:600" title="Petrificado">${escHtml(r)} (Petrificado)</span>`).join(', '));
    }
    if (temporariasMagia.length > 0) {
      partes.push(temporariasMagia.map(r => `<span style="color:var(--accent);font-weight:600" title="Efeito mágico">${escHtml(r)} (Magia)</span>`).join(', '));
    }
    const itensSemRepetir = resistenciasItem.filter(r => !fixas.includes(r.tipo) && !temporariasFuria.includes(r.tipo) && !temporariasPetrificado.includes(r.tipo) && !temporariasMagia.includes(r.tipo));
    if (itensSemRepetir.length > 0) {
      partes.push(itensSemRepetir.map(r => `<span style="color:var(--accent);font-weight:600" title="${escHtml(r.origem)}">${escHtml(r.tipo)} (Item)</span>`).join(', '));
    }
    const textoRes = partes.join(', ');
    html += `<div style="margin-bottom:4px"><span style="font-size:0.75rem;font-weight:700;color:var(--info)">Resistencias:</span> <span style="font-size:0.8rem">${textoRes}</span></div>`;
  }
  if (vulnerabilidades.length > 0) {
    html += `<div style="margin-bottom:4px"><span style="font-size:0.75rem;font-weight:700;color:var(--danger)">Vulnerabilidades:</span> <span style="font-size:0.8rem">${escHtml(vulnerabilidades.join(', '))}</span></div>`;
  }
  if (imunidades.length > 0 || imunidadesMagicas.length > 0 || imunidadesItem.length > 0) {
    const todasImunidades = [
      ...imunidades.map(i => escHtml(i)),
      ...imunidadesMagicas.map(i => `<span style="color:var(--accent);font-weight:600">${escHtml(i)}</span>`),
      ...imunidadesItem.map(i => `<span style="color:var(--accent);font-weight:600" title="${escHtml(i.origem)}">${escHtml(i.tipo)} (Item)</span>`),
    ];
    html += `<div style="margin-bottom:4px"><span style="font-size:0.75rem;font-weight:700;color:var(--success)">Imunidades:</span> <span style="font-size:0.8rem">${todasImunidades.join(', ')}</span></div>`;
  }
  for (const p of dItens.escolhasPendentes) {
    html += `<div class="info-box warning" style="font-size:0.8rem">Escolha o tipo de resistência em <strong>${escHtml(p.origem)}</strong> (no detalhe do item).</div>`;
  }

  html += '</div>';
  return html;
}

/**
 * Alcance da Visão no Escuro da espécie, em metros (0 sem a característica).
 * Lê o traço "Visão no Escuro" ("alcance de N"; sem número, 18); Drow vale 36.
 */
export function visaoNoEscuroDaEspecie(personagem, cacheEspecies) {
  let metros = 0;
  const esp = cacheEspecies?.especies?.find(e => e.nome === personagem?.especie);
  if (esp?.tracos) {
    const tracoVE = esp.tracos.find(t => t.nome === 'Visão no Escuro' || t.nome === 'Visao no Escuro');
    if (tracoVE) {
      const m = tracoVE.descricao?.match(/alcance de (\d+)/i);
      metros = m ? Number(m[1]) : 18;
    }
    if ((personagem.tracos_escolhidos || []).includes('Drow')) metros = 36;
  }
  return metros;
}

/** Renderiza secao de sentidos passivos */
export function renderSecaoSentidos() {
  const percepcao = calcPercepcaoPassiva(char);
  const intuicao = calcIntuicaoPassiva(char);
  const investigacao = calcInvestigacaoPassiva(char);

  // Visão no Escuro: a de item (4C) quando supera a da espécie.
  const base = visaoNoEscuroDaEspecie(char, especiesCache);
  const sentidosItem = sentidosDeItens(char, base);
  const veItem = sentidosItem.find(s => s.sentido === 'visao_no_escuro');
  const visaoEscuro = veItem ? `${veItem.metros} m` : (base > 0 ? `${base} m` : '');
  const origemVE = veItem ? veItem.origem : '';

  // Guardiao nivel 18+: Sentidos Selvagens (Visao as Cegas 9m)
  let sentidoExtra = '';
  // getEstadoRecursosGuardiao devolve null sem nível de Guardião (qualquer classe, não só a inicial).
  const estadoG = getEstadoRecursosGuardiao();
  if (estadoG?.sentidosSelvagensAtivo) {
    sentidoExtra = '9 m';
  }
  // Visão às Cegas do Guardião e de item: exibe só a maior (empate fica com o Guardião).
  const cegasItem = sentidosItem.find(s => s.sentido === 'visao_as_cegas');
  if (cegasItem && sentidoExtra && cegasItem.metros > 9) sentidoExtra = '';
  const sentidosItemExtras = sentidosItem.filter(s => s.sentido !== 'visao_no_escuro'
    && !(s.sentido === 'visao_as_cegas' && sentidoExtra && s.metros <= 9));

  return `
    <div class="card">
      <div class="card-header"><h2>Sentidos Passivos</h2></div>
      <div class="salvaguardas-grid" style="grid-template-columns: repeat(auto-fit, minmax(140px, 1fr))">
        <div class="salva-item" style="justify-content:center;gap:8px">
          <span class="pericia-bonus">${percepcao}</span>
          <span class="pericia-nome">Percepção</span>
        </div>
        <div class="salva-item" style="justify-content:center;gap:8px">
          <span class="pericia-bonus">${intuicao}</span>
          <span class="pericia-nome">Intuição</span>
        </div>
        <div class="salva-item" style="justify-content:center;gap:8px">
          <span class="pericia-bonus">${investigacao}</span>
          <span class="pericia-nome">Investigação</span>
        </div>
        ${visaoEscuro ? `
        <div class="salva-item" style="justify-content:center;gap:8px"${origemVE ? ` title="${escHtml(origemVE)}"` : ''}>
          <span class="pericia-bonus">${comQuadrados(visaoEscuro)}</span>
          <span class="pericia-nome">Visão no Escuro</span>
        </div>
        ` : ''}
        ${sentidoExtra ? `
        <div class="salva-item" style="justify-content:center;gap:8px">
          <span class="pericia-bonus">${comQuadrados(sentidoExtra)}</span>
          <span class="pericia-nome">Visão às Cegas</span>
        </div>
        ` : ''}
        ${sentidosItemExtras.map(s => `
        <div class="salva-item" style="justify-content:center;gap:8px" title="${escHtml(s.origem)}">
          <span class="pericia-bonus">${comQuadrados(`${escHtml(String(s.metros))} m`)}</span>
          <span class="pericia-nome">${ROTULO_SENTIDO[s.sentido]}</span>
        </div>
        `).join('')}
      </div>
    </div>
  `;
}

/**
 * Popup de um efeito mágico ativo: o efeito aplicado na ficha, a descrição da
 * condição quando o efeito dá uma e o texto da magia, quando o efeito vem
 * dela. O texto da magia é buscado no acervo; sem ele o popup mostra só o
 * efeito aplicado.
 * @param {string} nomeBase Nome do efeito sem sufixo entre parênteses.
 */
async function abrirInfoEfeitoMagico(nomeBase) {
  const efeitos = (char.efeitos_magicos || []).filter(e => e.nome.replace(/ \(.*\)$/, '') === nomeBase);
  const ef = efeitos[0];
  if (!ef) return;
  const partes = [];
  const rotulos = [...new Set(efeitos.map(e => e.rotulo).filter(Boolean))];
  if (rotulos.length) {
    partes.push(`<p><strong>Efeito na ficha:</strong> ${rotulos.map(escHtml).join('; ')}</p>`);
  }
  const condicao = efeitos.find(e => e.tipo === 'condicao')?.condicao;
  if (condicao && CONDICOES_DESCRICAO[condicao]) {
    partes.push(`<p><strong>${escHtml(condicao)}:</strong> ${escHtml(CONDICOES_DESCRICAO[condicao])}</p>`);
  }
  if (ef.concentracao) partes.push('<p><em>Exige Concentração.</em></p>');
  try {
    const magia = await getMagia(nomeBase, Number(ef.circulo ?? 0));
    if (magia?.descricao) {
      partes.push(`<div class="md-content" style="margin-top:8px">${mdParaHtml(textoComQuadrados(magia.descricao))}</div>`);
    }
  } catch (e) {
    // Sem o acervo da magia, o popup mantém só o efeito aplicado.
  }
  abrirModal(nomeBase, partes.join('') || '<p>Sem descrição disponível.</p>',
    '<button class="btn btn-primary" onclick="fecharModal()">Fechar</button>');
}

/** Setup de eventos para gerenciar condicoes */
export function setupEventosCondicoes() {
  // Clicar na badge de condicao para ver descricao
  document.querySelectorAll('[data-condicao-info]').forEach(el => {
    el.addEventListener('click', () => {
      const nome = el.dataset.condicaoInfo;
      const info = CONDICOES_DD.find(c => c.nome === nome);
      const desc = CONDICOES_DESCRICAO[nome] || 'Sem descricao disponivel.';
      abrirModal(`${info?.icone || ''} ${nome}`, `<div style="font-size:0.9rem;line-height:1.6">${desc}</div>`,
        '<button class="btn btn-primary" onclick="fecharModal()">Fechar</button>');
    });
  });

  // Clicar no selo de um efeito mágico ativo explica o que ele faz
  document.querySelectorAll('[data-efeito-info]').forEach(el => {
    el.addEventListener('click', () => abrirInfoEfeitoMagico(el.dataset.efeitoInfo));
  });

  document.getElementById('btn-modificadores')?.addEventListener('click', () => abrirModalModificadores());

  document.getElementById('btn-gerenciar-condicoes')?.addEventListener('click', () => {
    const condicoesAtuais = new Set(char.condicoes || []);
    // Verificar imunidades da Fúria Irracional
    const _estadoFI = getEstadoFuria();
    const _furiaImune = _estadoFI?.ativa && _estadoFI?.furiaIrracional;
    const _condicoesImunes = _furiaImune ? ['Amedrontado', 'Enfeitiçado'] : [];
    // Verificar imunidades de Auras do Paladino
    const _epCond = getEstadoRecursosPaladino();
    if (_epCond?.auraCoragemAtiva && !_condicoesImunes.includes('Amedrontado')) {
      _condicoesImunes.push('Amedrontado');
    }
    if (_epCond?.auraDevocaoAtiva && !_condicoesImunes.includes('Enfeitiçado')) {
      _condicoesImunes.push('Enfeitiçado');
    }
    // Fontes de imunidade para exibição
    const _fontesImunidade = {};
    if (_furiaImune) { _fontesImunidade['Amedrontado'] = 'Furia Irracional'; _fontesImunidade['Enfeitiçado'] = 'Furia Irracional'; }
    if (_epCond?.auraCoragemAtiva && !_fontesImunidade['Amedrontado']) _fontesImunidade['Amedrontado'] = 'Aura de Coragem';
    if (_epCond?.auraDevocaoAtiva && !_fontesImunidade['Enfeitiçado']) _fontesImunidade['Enfeitiçado'] = 'Aura de Devoção';
    // Imunidades permanentes a condição concedidas por característica de classe (ex.: Alquimista 15).
    for (const c of (char.imunidades_condicao || [])) {
      if (!_condicoesImunes.includes(c)) _condicoesImunes.push(c);
      if (!_fontesImunidade[c]) _fontesImunidade[c] = 'Característica de classe';
    }

    const html = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
        ${CONDICOES_DD.map(c => {
          const ativa = condicoesAtuais.has(c.nome);
          const imune = _condicoesImunes.includes(c.nome);
          const desc = CONDICOES_DESCRICAO[c.nome] || '';
          return `
            <div class="opcao-card ${ativa ? 'selecionada' : ''} ${imune ? 'disabled' : ''}" data-condicao-toggle="${c.nome}"
                 style="min-width:130px;max-width:170px;cursor:pointer;text-align:center;border:2px solid ${ativa ? c.cor : 'var(--border-light)'};${ativa ? `background:${c.cor}15` : ''}${imune ? ';opacity:0.4;pointer-events:none' : ''}">
              <div style="font-size:1.2rem">${c.icone}</div>
              <div style="font-size:0.8rem;font-weight:600">${c.nome}</div>
              ${imune ? `<div style="font-size:0.65rem;color:var(--success)">Imune (${_fontesImunidade[c.nome] || 'Imunidade'})</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
      <div id="condicao-desc-area" style="font-size:0.8rem;color:var(--text);margin-top:8px;padding:8px 10px;border-radius:6px;background:var(--bg-card);border:1px solid var(--border-light);min-height:20px;display:none"></div>
      <div style="font-size:0.75rem;color:var(--text-muted);margin-top:8px;text-align:center">Clique para ativar/desativar. Segure para ver descrição.</div>
    `;

    abrirModal('Gerenciar Condicoes', html,
      '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-salvar-condicoes">Salvar</button>'
    );

    // Eventos de toggle + mostrar descricao
    document.querySelectorAll('[data-condicao-toggle]').forEach(el => {
      el.addEventListener('click', () => {
        const nome = el.dataset.condicaoToggle;
        if (el.classList.contains('selecionada')) {
          el.classList.remove('selecionada');
          el.style.borderColor = 'var(--border-light)';
          el.style.background = '';
        } else {
          el.classList.add('selecionada');
          const info = CONDICOES_DD.find(c => c.nome === nome);
          el.style.borderColor = info?.cor || 'var(--accent)';
          el.style.background = `${info?.cor || 'var(--accent)'}15`;
        }
        // Mostrar descricao da condicao clicada
        const descArea = document.getElementById('condicao-desc-area');
        if (descArea) {
          const desc = CONDICOES_DESCRICAO[nome] || '';
          if (desc) {
            descArea.innerHTML = `<strong>${nome}:</strong> ${desc}`;
            descArea.style.display = 'block';
          }
        }
      });
    });

    document.getElementById('btn-salvar-condicoes')?.addEventListener('click', () => {
      const novas = [];
      document.querySelectorAll('[data-condicao-toggle].selecionada').forEach(el => {
        novas.push(el.dataset.condicaoToggle);
      });

      // Bloquear condições imunes (Fúria Irracional, Aura de Coragem, Aura de Devoção)
      const bloqueadas = novas.filter(c => _condicoesImunes.includes(c));
      if (bloqueadas.length > 0) {
        const fontes = [...new Set(bloqueadas.map(c => _fontesImunidade[c] || 'Imunidade'))].join(' / ');
        toast(`Imunidade ativa (${fontes}): ${bloqueadas.join(' e ')}`, 'error');
        return;
      }

      // Incapacitado interrompe Concentracao (glossario de condicoes), e
      // Atordoado/Inconsciente/Paralisado/Petrificado o incluem -- quebra
      // automatica so na transicao "nao incapacitado" -> "incapacitado",
      // nao a cada vez que o gerenciador e salvo com a condicao ja marcada
      // nem ao trocar uma condicao incapacitante por outra.
      const incapacitadoNovo = !estaIncapacitado([...condicoesAtuais]) && estaIncapacitado(novas);
      const motivoIncapacitado = condicaoIncapacitante(novas);

      char.condicoes = novas;
      // Ficar Incapacitado encerra a Canção da Lâmina.
      encerrarCancaoSeImpedida(char);
      // Ficar Incapacitado encerra a Maldição da Lâmina Maldita.
      encerrarMaldicaoSeIncapacitado(char);
      // Se Exaustao foi removida, zerar nivel
      if (!novas.includes('Exaustão') && char.exaustao > 0) {
        char.exaustao = 0;
      }
      // Se Exaustao foi adicionada e nivel era 0, colocar 1
      if (novas.includes('Exaustão') && (!char.exaustao || char.exaustao <= 0)) {
        char.exaustao = 1;
      }

      let concQuebrada = null;
      if (incapacitadoNovo) concQuebrada = quebrarConcentracaoAtiva();

      salvar();
      window.fecharModal();
      renderFichaCompleta();
      if (concQuebrada) toast(`Concentração em ${concQuebrada} interrompida: ${motivoIncapacitado}.`, 'info');
    });
  });

  // Ajuste de nivel de exaustao
  document.querySelectorAll('[data-exaustao-ajuste]').forEach(btn => {
    btn.addEventListener('click', () => {
      const delta = parseInt(btn.dataset.exaustaoAjuste);
      if (!char.exaustao) char.exaustao = 0;
      char.exaustao = Math.max(0, Math.min(6, char.exaustao + delta));
      // Se zerou, remover condicao
      if (char.exaustao <= 0) {
        char.condicoes = (char.condicoes || []).filter(c => c !== 'Exaustão');
        char.exaustao = 0;
      }
      salvar();
      renderFichaCompleta();
    });
  });
}

/** Setup de eventos para gerenciar defesas */
export function setupEventosDefesas() {
  document.getElementById('btn-gerenciar-defesas')?.addEventListener('click', () => {
    const resistencias = new Set(char.resistencias || []);
    const vulnerabilidades = new Set(char.vulnerabilidades || []);
    const imunidades = new Set(char.imunidades || []);

    const renderCategoria = (titulo, cor, dataPrefix, selecionados) => {
      return `
        <div style="margin-bottom:12px">
          <div style="font-size:0.85rem;font-weight:700;color:${cor};margin-bottom:6px">${titulo}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">
            ${TIPOS_DANO.map(tipo => {
              const ativo = selecionados.has(tipo);
              return `<span class="badge ${ativo ? '' : 'badge-secondary'}" style="cursor:pointer;padding:4px 8px;font-size:0.75rem;${ativo ? `background:${cor};color:#fff` : ''}" data-defesa-toggle="${dataPrefix}" data-tipo="${tipo}">${tipo}</span>`;
            }).join('')}
          </div>
        </div>
      `;
    };

    const html = renderCategoria('Resistencias (metade do dano)', 'var(--info)', 'resistencia', resistencias)
      + renderCategoria('Vulnerabilidades (dobro do dano)', 'var(--danger)', 'vulnerabilidade', vulnerabilidades)
      + renderCategoria('Imunidades (ignora dano)', 'var(--success)', 'imunidade', imunidades);

    abrirModal('Gerenciar Defesas', html,
      '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-salvar-defesas">Salvar</button>'
    );

    document.querySelectorAll('[data-defesa-toggle]').forEach(el => {
      el.addEventListener('click', () => {
        const cat = el.dataset.defesaToggle;
        const tipo = el.dataset.tipo;
        if (el.classList.contains('badge-secondary')) {
          el.classList.remove('badge-secondary');
          const cores = { resistencia: 'var(--info)', vulnerabilidade: 'var(--danger)', imunidade: 'var(--success)' };
          el.style.background = cores[cat] || 'var(--accent)';
          el.style.color = '#fff';
        } else {
          el.classList.add('badge-secondary');
          el.style.background = '';
          el.style.color = '';
        }
      });
    });

    document.getElementById('btn-salvar-defesas')?.addEventListener('click', () => {
      const novasR = [], novasV = [], novasI = [];
      document.querySelectorAll('[data-defesa-toggle]').forEach(el => {
        if (el.classList.contains('badge-secondary')) return;
        const cat = el.dataset.defesaToggle;
        const tipo = el.dataset.tipo;
        if (cat === 'resistencia') novasR.push(tipo);
        else if (cat === 'vulnerabilidade') novasV.push(tipo);
        else if (cat === 'imunidade') novasI.push(tipo);
      });
      char.resistencias = novasR;
      char.vulnerabilidades = novasV;
      char.imunidades = novasI;
      salvar();
      window.fecharModal();
      renderFichaCompleta();
    });
  });
}
