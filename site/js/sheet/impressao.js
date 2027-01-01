// ============================================================
// Versao da ficha formatada para impressao
// Extraido de site/js/pages/sheet.js sem alteracao de comportamento.
// ============================================================
import { atributoEfetivo } from '../regras-atributos.js';
import { comQuadrados, textoComQuadrados, deslocamentoComQuadrados } from '../regras-distancia.js';
import { textoCADaArmadura } from '../regras-ataque.js';
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES } from '../dados-classes.js';
import { ORDEM_PERICIAS_PADRAO } from '../regras-ordem-pericias.js';
import { getMagiasPorCirculo } from '../db.js';
import { formatarCarteira, totalEmCobre } from '../moedas.js';
import { selosDeEfeitos } from '../itens-magicos-catalogo.js';
import { efeitosDaArma, itemAtivo } from '../regras-itens-magicos.js';
import { magiasDeItens, rotuloConjuracao, rotuloCusto } from '../regras-magias-itens.js';
import { tamanhoDaForma } from '../regras-familiar.js';
import { rotuloRecursosImpressao } from '../regras-recursos-itens.js';
import { bonusProficiencia, calcAtaqueMagia, calcCDMagia, calcBonusPericia, calcIntuicaoPassiva, calcInvestigacaoPassiva, calcMod, calcPercepcaoPassiva, conjuracoesPorClasse, escHtml, fmtMod, getTamanho, mdParaHtml, blocosCirculoMagiaHtml, semAcento, toast } from '../utils.js';
import { SUBTRACOS_ESPECIE, gerarTracoSinteticoEspecie } from './caracteristicas.js';
import { extrairOpcoesInvocacoesBruxo, getEstadoRecursosBruxo } from './classes/bruxo.js';
import { dadosDaSalvaguarda, dadosDoAtributo } from './card-atributos.js';
import { linhasDePericias } from './card-pericias.js';
import { getAtaquesPorAcao, textoDadosExtrasIniciativa } from './combate.js';
import { listaDeSentidos, visaoNoEscuroDaEspecie } from './condicoes.js';
import { defesasDeItens, ROTULO_SENTIDO, sentidosDeItens } from '../regras-passivos-itens.js';
import { contextosDeClasse } from './contexto-classe.js';
import { char, especiesCache, indiceMagiasCache, seloPrerequisitoDispensado, talentosCache } from './estado.js';
import { formaEmJogo, numerosDeCombate } from './forma-numeros.js';
import { linhasDeDefesas, marcaFera, renderQuadroAgora } from './quadro-agora.js';
import { conjuraPorAlgumaClasse } from '../regras-multiclasse-conjuracao.js';
import { armadurasDoPersonagem, armasDoPersonagem } from '../regras-multiclasse-proficiencias.js';
import { classesDe, reservasDadosVida, temClasse } from '../regras-multiclasse.js';
// fundirPreparadasComPersonalizadas (issues #49/#50/#54): a MESMA fusao que
// a secao Magias da ficha usa. Esta folha tinha uma copia propria que
// empurrava toda personalizada de circulo como "sempre preparada" e nao
// sabia da entrada gravada -- a `sempre_preparada:false` saia duas vezes no
// PDF, igual a tela.
import { fundirPreparadasComPersonalizadas, fundirTruquesComPersonalizados, normalizarMagiaPersonalizada, rotuloOrigemMagia } from './magias.js';
// reservasDeEspacos (Tarefa 4, sub-projeto 4, Ruling 11): a caixa "Espacos
// de Magia" da impressao lia `char.espacos_magia[circulo]` direto, na
// forma antiga -- passa a ler pelo acessador derivado.
import { reservasDeEspacos } from './reservas-espacos.js';

// ============================================================
// IMPRESSAO DE FICHA - Versao formatada para impressao
// ============================================================

/** HTML de uma caracteristica de classe/subclasse na impressao. */
function _htmlFeatureImpressao(nome, nivel, descricao) {
  return `
          <div class="print-feature">
            <div class="print-feature-name">${nome} <span style="font-weight:400;font-size:7pt;color:#666">(Nível ${nivel})</span></div>
            ${descricao ? `<div class="print-feature-desc"><div class="md-content">${mdParaHtml(descricao)}</div></div>` : ''}
          </div>`;
}

/** Seção "Invocações Místicas" do Bruxo, uma entrada por escolha; vazia sem escolhas. */
function _htmlInvocacoesImpressao() {
  const estado = getEstadoRecursosBruxo();
  if (!estado?.invocacoes.length) return '';
  const opcoes = extrairOpcoesInvocacoesBruxo();
  const itens = estado.invocacoes.map((inv) => {
    // Nome fora do livro sai sem descrição.
    const descricao = opcoes.find((o) => semAcento(o.nome) === semAcento(String(inv.nome)))?.descricao;
    const alvo = inv.truque || inv.talento;
    return `
          <div class="print-feature">
            <div class="print-feature-name">${escHtml(inv.nome)}${alvo ? ` — ${escHtml(alvo)}` : ''}</div>
            ${descricao ? `<div class="print-feature-desc"><div class="md-content">${mdParaHtml(descricao)}</div></div>` : ''}
          </div>`;
  }).join('');
  return `<div class="print-section"><div class="print-section-title">Invocações Místicas (${estado.invocacoes.length}/${estado.invocacoesMax})</div>${itens}</div>`;
}

/**
 * Secao "Caracteristicas de Classe" de UMA classe, filtrada pelo nivel nela.
 * Mesmo filtro de subclasse de `renderCaracteristicasDeUmaClasse` (caracteristicas.js).
 * @param {{classe, subclasse, nivelClasse, dados}} ctx Contexto de `contextosDeClasse`.
 * @param {boolean} mostrarNomeClasse Com duas ou mais classes o titulo leva classe e nivel.
 * @returns {string} HTML, ou string vazia.
 */
function _htmlCaracteristicasClasseImpressao(ctx, mostrarNomeClasse) {
  const dados = ctx.dados;
  if (!dados?.caracteristicas?.length) return '';
  let feats = dados.caracteristicas.filter(c => c.nivel <= ctx.nivelClasse);

  // Filtrar features de subclasses nao selecionadas
  if (dados.subclasses?.length) {
    const outrasSubclasses = dados.subclasses.filter(s => s.nome !== ctx.subclasse);
    const featsOutras = new Set();
    outrasSubclasses.forEach(sc => (sc.caracteristicas || []).forEach(f => featsOutras.add(f.nome)));
    const scAtual = ctx.subclasse ? dados.subclasses.find(s => s.nome === ctx.subclasse) : null;
    const featsSelecionada = new Set((scAtual?.caracteristicas || []).map(f => f.nome));
    feats = feats.filter(f => !featsOutras.has(f.nome) || featsSelecionada.has(f.nome));
    if (scAtual) {
      const featsSC = new Set((scAtual.caracteristicas || []).filter(c => c.nivel <= ctx.nivelClasse).map(c => `${c.nivel}|${c.nome}`));
      feats = feats.filter(f => !featsSC.has(`${f.nivel}|${f.nome}`));
    }
  }
  if (!feats.length) return '';

  const titulo = mostrarNomeClasse
    ? `Características de Classe &mdash; ${escHtml(ctx.classe)} ${ctx.nivelClasse}`
    : 'Características de Classe';
  let html = `<div class="print-section"><div class="print-section-title">${titulo}</div>`;
  feats.forEach(f => {
    // Para Ordem Divina/Primal, exibir somente a opcao selecionada
    let descPrint = f.descricao || '';
    if (f.nome === 'Ordem Divina' || f.nome === 'Ordem Primal') {
      const _chvOrd = f.nome === 'Ordem Divina' ? 'ordem_divina' : 'ordem_primal';
      const _ordEsc = char[_chvOrd] || char.escolhas_classe?.[_chvOrd]?.[0] || '';
      if (_ordEsc) {
        const _rxOrd = new RegExp(`\\*\\*${_ordEsc}\\.\\*\\*\\s*(.+?)(?=\\n\\*\\*|$)`, 's');
        const _mOrd = descPrint.match(_rxOrd);
        descPrint = _mOrd ? `**${_ordEsc}.** ${_mOrd[1].trim()}` : descPrint;
      }
    }
    html += _htmlFeatureImpressao(f.nome, f.nivel, descPrint);
  });
  return html + `</div>`;
}

/**
 * Secao "Subclasse" de UMA classe, filtrada pelo nivel nela.
 * @param {{classe, subclasse, nivelClasse, dados}} ctx Contexto de `contextosDeClasse`.
 * @returns {string} HTML, ou string vazia.
 */
function _htmlSubclasseImpressao(ctx) {
  if (!ctx.subclasse || !ctx.dados?.subclasses?.length) return '';
  const sc = ctx.dados.subclasses.find(s => s.nome === ctx.subclasse);
  const feats = sc?.caracteristicas?.filter(c => c.nivel <= ctx.nivelClasse) || [];
  if (!feats.length) return '';
  let html = `<div class="print-section"><div class="print-section-title">Subclasse &mdash; ${escHtml(ctx.subclasse)}</div>`;
  feats.forEach(f => { html += _htmlFeatureImpressao(f.nome, f.nivel, f.descricao); });
  return html + `</div>`;
}

/**
 * Separa os dados de um item de inventario em Efeito (o que ele FAZ na
 * mesa: dano, propriedades, CA, bonus de ataque) e Detalhe (custo, peso, e
 * para item customizado tambem raridade, sintonizacao e preco). Usada
 * tanto na secao Equipamento quanto na Mochila -- as duas tinham a mesma
 * separacao implementada em paralelo, uma delas incompleta e sem escape
 * (issue #57).
 * @param {object} item Item do inventario.
 * @returns {{efeito: string, detalhe: string}}
 */
function _montarEfeitoDetalheItem(item) {
  let efeito = '';
  let detalhe = '';
  if (item.tipo === 'arma') {
    efeito = [item.dados?.dano, item.dados?.propriedades].filter(Boolean).join(' | ');
    detalhe = [item.dados?.custo, item.dados?.peso].filter(Boolean).join(' | ');
  } else if (item.tipo === 'armadura') {
    efeito = `CA: ${textoCADaArmadura(item) || '?'}${item.dados?.categoria ? ' | ' + item.dados.categoria : ''}`;
    detalhe = [item.dados?.custo, item.dados?.peso].filter(Boolean).join(' | ');
  } else if (item.tipo === 'escudo') {
    efeito = `CA: ${item.dados?.ca || '?'}`;
    detalhe = [item.dados?.custo, item.dados?.peso].filter(Boolean).join(' | ');
  } else if (item.tipo === 'customizado') {
    const bca = parseInt(item.dados?.bonus_ca) || 0;
    const batq = parseInt(item.dados?.bonus_ataque) || 0;
    // CA que o item DEFINE vem antes do bonus que ele soma -- e o que a
    // ficha na tela mostra, na mesma ordem (sheet/inventario.js).
    efeito = [
      item.dados?.ca_base ? `CA Base ${item.dados.ca_base}` : '',
      bca !== 0 ? `CA ${bca > 0 ? '+' : ''}${bca}` : '',
      batq !== 0 ? `Atq ${batq > 0 ? '+' : ''}${batq}` : '',
      item.dados?.dano || '',
      item.descricao || '',
    ].filter(Boolean).join(' | ');
    detalhe = [
      item.dados?.raridade || '',
      item.dados?.requer_sintonizacao ? 'Requer Sintonizacao' : '',
      item.dados?.preco || '',
      item.dados?.peso || '',
    ].filter(Boolean).join(' | ');
  } else if (item.tipo === 'magico') {
    // Item mágico do acervo: os efeitos declarados (mesmo texto dos selos da
    // ficha) e a linha de tipo do livro.
    efeito = [..._textosDeEfeitosAtivos(item), item.dados?.linha_tipo || '']
      .filter(Boolean).join(' | ');
    detalhe = [item.dados?.raridade || '', item.dados?.requer_sintonizacao ? 'Requer Sintonizacao' : ''].filter(Boolean).join(' | ');
  } else {
    efeito = item.descricao || '';
    detalhe = [item.dados?.custo, item.dados?.peso].filter(Boolean).join(' | ');
  }
  // Arma/armadura/escudo mágicos: raridade e sintonização antes do detalhe da base.
  if (item.tipo !== 'magico' && item.dados?.magico_id) {
    // O efeito da base não traz o +N: soma os selos de efeito e o bônus de Atq/Dano da arma.
    const extras = _textosDeEfeitosAtivos(item);
    // Arma guardada na mochila não soma Atq/Dano: o bônus só vale equipada.
    if (item.tipo === 'arma' && item.equipado) {
      const bonus = efeitosDaArma(item);
      if (bonus.ataque || bonus.dano) {
        const fmt = (n) => `${n > 0 ? '+' : ''}${n}`;
        // Só as partes diferentes de zero entram no texto.
        if (bonus.ataque === bonus.dano) extras.push(`${fmt(bonus.ataque)} Atq/Dano`);
        else extras.push([bonus.ataque ? `${fmt(bonus.ataque)} Atq` : '', bonus.dano ? `${fmt(bonus.dano)} Dano` : ''].filter(Boolean).join(' / '));
      }
    }
    efeito = [efeito, ...extras].filter(Boolean).join(' | ');
    detalhe = [item.dados.raridade || '', item.dados.requer_sintonizacao ? 'Requer Sintonizacao' : '', detalhe].filter(Boolean).join(' | ');
  }
  // Cargas e usos do item (texto próprio da impressão; os chips da tela são no-print).
  efeito = [efeito, rotuloRecursosImpressao(item)].filter(Boolean).join(' | ');
  return { efeito, detalhe };
}

/**
 * Textos dos efeitos do item que valem em jogo agora (equipado e, quando
 * exigido, sintonizado). Efeito inativo (guardado, sem sintonização, com
 * condição não satisfeita ou "sem efeito") não é impresso.
 * @param {object} item Item do inventário.
 * @returns {string[]}
 */
function _textosDeEfeitosAtivos(item) {
  return selosDeEfeitos(item, char, { visaoNoEscuroBase: visaoNoEscuroDaEspecie(char, especiesCache) })
    .filter(s => s.ativo).map(s => comQuadrados(s.texto));
}

/** Nome do item na impressão, com "(destruído)" quando o item foi destruído. */
function _nomeItemImpressao(item) {
  return item.destruido ? `${item.nome} (destruído)` : item.nome;
}

/**
 * Seção "Magias de Itens" da folha impressa: uma linha por magia de item
 * ativo (equipado e sintonizado quando exigido), com item, custo e CD/ataque.
 * Sem botões. Vazio quando nenhum item ativo tem magias.
 * @returns {string} HTML da seção.
 */
function _htmlMagiasDeItensImpressao(pEmJogo) {
  const linhas = magiasDeItens(char).filter(l => itemAtivo(l.item));
  if (!linhas.length) return '';
  const conj = { cd: calcCDMagia(pEmJogo), ataque: calcAtaqueMagia(pEmJogo) };
  return `<div class="print-section"><div class="print-section-title">Magias de Itens</div>
    ${linhas.map(({ item, magia }) => {
    const rc = rotuloConjuracao(magia, conj);
    return `<div class="print-inv-item print-item-magia">
          <span class="print-inv-name">${escHtml(magia.nome)}</span>
          <span class="print-inv-effect">${escHtml([item.nome, rotuloCusto(magia, item), rc.texto].filter(Boolean).join(' | '))}</span>
        </div>`;
  }).join('')}
  </div>`;
}

/** Círculo vindo da ficha como inteiro de 0 a 9; o que não for vira `padrao`. */
function circuloDaFicha(valor, padrao) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n <= 9 ? n : padrao;
}

/**
 * Pre-carrega descricoes de todas as magias do personagem
 * para uso no HTML de impressao.
 */
export async function carregarDescricoesMagias() {
  const cache = {};
  const todasMagias = [];

  // Truques conhecidos
  (char.magias_conhecidas || []).forEach(m => {
    if (!cache[m.nome]) todasMagias.push({ nome: m.nome, circulo: circuloDaFicha(m.circulo, 0) });
  });
  // Magias preparadas
  (char.magias_preparadas || []).forEach(m => {
    if (!cache[m.nome]) todasMagias.push({ nome: m.nome, circulo: circuloDaFicha(m.circulo, 1) });
  });
  // Magias customizadas (ja tem descricao inline)
  // Grimorio
  (char.grimorio || []).forEach(m => {
    if (!cache[m.nome] && !todasMagias.find(t => t.nome === m.nome)) {
      todasMagias.push({ nome: m.nome, circulo: circuloDaFicha(m.circulo, 1) });
    }
  });
  // Magias do pacto do bruxo
  // temClasse, nao o espelho `char.classe`: ele vale a classe INICIAL,
  // entao um Mago 5/Bruxo 3 perdia este bloco da folha inteira.
  if (temClasse(char, 'Bruxo')) {
    const estado = getEstadoRecursosBruxo();
    if (estado?.pactos?.includes('Pacto do Tomo')) {
      (char.recursos?.bruxo?.livro_sombras?.truques || []).forEach(nome => {
        if (!todasMagias.find(t => t.nome === nome)) todasMagias.push({ nome, circulo: 0 });
      });
      (char.recursos?.bruxo?.livro_sombras?.rituais || []).forEach(r => {
        const nome = typeof r === 'string' ? r : r.nome;
        const circ = typeof r === 'string' ? 1 : (r.circulo || 1);
        if (!todasMagias.find(t => t.nome === nome)) todasMagias.push({ nome, circulo: circuloDaFicha(circ, 1) });
      });
    }
    // Magias de invocacoes
    if (estado?.invocacoes) {
      for (const inv of estado.invocacoes) {
        const nomeInv = typeof inv === 'string' ? inv : inv.nome;
        const magiasInv = inv?.magias || [];
        magiasInv.forEach(m => {
          const nome = typeof m === 'string' ? m : m.nome;
          const circ = typeof m === 'string' ? 1 : (m.circulo || 1);
          if (!todasMagias.find(t => t.nome === nome)) todasMagias.push({ nome, circulo: circuloDaFicha(circ, 1) });
        });
      }
    }
  }

  // Carregar por circulo (agrupar pedidos)
  const circulosPedidos = new Set(todasMagias.map(m => m.circulo));
  const dadosPorCirculo = {};
  for (const circ of circulosPedidos) {
    const dados = await getMagiasPorCirculo(circ);
    if (dados?.magias) dadosPorCirculo[circ] = dados.magias;
  }

  // Montar cache
  todasMagias.forEach(m => {
    if (cache[m.nome]) return;
    const lista = dadosPorCirculo[m.circulo] || [];
    const magia = lista.find(x => x.nome === m.nome);
    if (magia) cache[m.nome] = magia;
  });

  return cache;
}

/**
 * Gera o HTML de uma magia expandida para impressao.
 */
function htmlMagiaImpressao(nome, circuloBruto, cacheMagias, origemExtra) {
  const circulo = circuloDaFicha(circuloBruto, 1);
  const magia = cacheMagias[nome];
  const infoIdx = indiceMagiasCache?.find(m => m.nome === nome);

  let meta = '';
  let desc = '';
  let upcast = '';

  if (magia) {
    meta = [magia.escola, magia.tempo_conjuracao, comQuadrados(magia.alcance), magia.componentes, magia.duracao]
      .filter(Boolean).join(' | ');
    desc = mdParaHtml(textoComQuadrados(magia.descricao || ''));
    upcast = blocosCirculoMagiaHtml(magia, circulo, { impressao: true });
  } else if (infoIdx) {
    meta = [infoIdx.escola, infoIdx.tempo_conjuracao, comQuadrados(infoIdx.alcance), infoIdx.duracao]
      .filter(Boolean).join(' | ');
  }

  const circLabel = circulo === 0 ? 'Truque' : `${circulo}º Círculo`;
  const origemBadge = origemExtra ? ` <span class="print-feature-badge">${origemExtra}</span>` : '';

  return `
    <div class="print-spell">
      <div class="print-spell-name">${escHtml(nome)} <span style="font-weight:400;font-size:7pt;color:#666">(${circLabel})</span>${origemBadge}</div>
      ${meta ? `<div class="print-spell-meta">${meta}</div>` : ''}
      ${desc ? `<div class="print-spell-desc"><div class="md-content">${desc}</div></div>` : ''}
      ${upcast}
    </div>
  `;
}

function htmlMagiaPersonalizadaImpressao(registro) {
  const magia = normalizarMagiaPersonalizada(registro);
  const meta = [magia.escola, magia.tempo_conjuracao, comQuadrados(magia.alcance), magia.componentes, magia.duracao]
    .filter(Boolean)
    .map(escHtml)
    .join(' | ');
  const badges = [
    '<span style="font-weight:400;font-size:7pt;color:#666">(Personalizada)</span>',
    magia.ritual ? '<span style="font-weight:400;font-size:7pt;color:#666">(Ritual)</span>' : ''
  ].filter(Boolean).join(' ');
  const dano = magia.dano
    ? `<div class="print-spell-desc"><strong>Dano / efeito:</strong> ${mdParaHtml(textoComQuadrados(magia.dano))}</div>`
    : '';

  return `
    <div class="print-spell">
      <div class="print-spell-name">${escHtml(magia.nome)} ${badges}</div>
      ${meta ? `<div class="print-spell-meta">${meta}</div>` : ''}
      ${magia.descricao ? `<div class="print-spell-desc"><div class="md-content">${mdParaHtml(textoComQuadrados(magia.descricao))}</div></div>` : ''}
      ${dano}
    </div>`;
}

/** Seção Defesas da folha de leitura, com as fontes do card Defesas; vazia sem defesa. */
function _htmlDefesasLeitura() {
  const linhas = linhasDeDefesas();
  if (!linhas.length) return '';
  return `<div class="print-section"><div class="print-section-title">Defesas</div><div class="print-defenses">${
    linhas.map(([rotulo, partes]) => `<div><strong>${rotulo}:</strong> ${partes.join(', ')}</div>`).join('')
  }</div></div>`;
}

/** Seção Sentidos Passivos do papel: sem Fúria nem forma. */
function _htmlSentidosPapel() {
  const percepcao = calcPercepcaoPassiva(char);
  const intuicao = calcIntuicaoPassiva(char);
  const investigacao = calcInvestigacaoPassiva(char);
  const baseVE = visaoNoEscuroDaEspecie(char, especiesCache);
  const sentidosItem = sentidosDeItens(char, baseVE);
  const veItem = sentidosItem.find(x => x.sentido === 'visao_no_escuro');
  const visaoEscuro = veItem ? `${veItem.metros} m` : (baseVE > 0 ? `${baseVE} m` : '');
  const sentidosItemExtras = sentidosItem.filter(x => x.sentido !== 'visao_no_escuro');
  return `
    <div class="print-section">
      <div class="print-section-title">Sentidos Passivos</div>
      <div class="print-senses-grid">
        <div class="print-sense-item"><div class="print-sense-value">${percepcao}</div><div class="print-sense-label">Percepção</div></div>
        <div class="print-sense-item"><div class="print-sense-value">${intuicao}</div><div class="print-sense-label">Intuição</div></div>
        <div class="print-sense-item"><div class="print-sense-value">${investigacao}</div><div class="print-sense-label">Investigação</div></div>
        ${visaoEscuro ? `<div class="print-sense-item"><div class="print-sense-value">${comQuadrados(visaoEscuro)}</div><div class="print-sense-label">Visão no Escuro</div></div>` : ''}
        ${sentidosItemExtras.map(x => `<div class="print-sense-item"><div class="print-sense-value">${comQuadrados(`${escHtml(String(x.metros))} m`)}</div><div class="print-sense-label">${ROTULO_SENTIDO[x.sentido]}</div></div>`).join('')}
      </div>
    </div>
  `;
}

/** Seção Sentidos Passivos da folha de leitura, com os mesmos valores da ficha. */
function _htmlSentidosLeitura() {
  return `
    <div class="print-section">
      <div class="print-section-title">Sentidos Passivos</div>
      <div class="print-senses-grid">
        ${listaDeSentidos().map(({ rotulo, valor, origem }) =>
          `<div class="print-sense-item"${origem ? ` title="${escHtml(origem)}"` : ''}><div class="print-sense-value">${escHtml(valor)}</div><div class="print-sense-label">${rotulo}</div></div>`).join('')}
      </div>
    </div>
  `;
}

/** Seção Defesas do papel: só as fixas e as de itens; vazia sem defesa. */
function _htmlDefesasPapel() {
  const dItens = defesasDeItens(char);
  const resistencias = [...(char.resistencias || [])];
  const vulnerabilidades = char.vulnerabilidades || [];
  const imunidades = char.imunidades || [];
  // Defesas de itens mágicos ativos (4C): sem repetir tipo já listado.
  const resistenciasItem = dItens.resistencias.filter(r => !resistencias.includes(r.tipo));
  const imunidadesItem = dItens.imunidades.filter(i => !imunidades.includes(i.tipo));
  if (resistencias.length > 0 || vulnerabilidades.length > 0 || imunidades.length > 0 || resistenciasItem.length > 0 || imunidadesItem.length > 0) {
    let html = `<div class="print-section"><div class="print-section-title">Defesas</div><div class="print-defenses">`;
    if (resistencias.length > 0 || resistenciasItem.length > 0) html += `<div><strong>Resistencias:</strong> ${[...resistencias.map(escHtml), ...resistenciasItem.map(r => `${escHtml(r.tipo)} (Item)`)].join(', ')}</div>`;
    if (vulnerabilidades.length > 0) html += `<div><strong>Vulnerabilidades:</strong> ${escHtml(vulnerabilidades.join(', '))}</div>`;
    if (imunidades.length > 0 || imunidadesItem.length > 0) html += `<div><strong>Imunidades:</strong> ${[...imunidades.map(escHtml), ...imunidadesItem.map(i => `${escHtml(i.tipo)} (Item)`)].join(', ')}</div>`;
    return `${html}</div></div>`;
  }
  return '';
}

/**
 * Gera o HTML completo de impressao da ficha.
 * @param {{paraLeitura?: boolean}} [opcoes] Na leitura valem a Forma Selvagem, a Fúria e os efeitos ativos.
 */
export async function gerarHtmlImpressao({ paraLeitura = false } = {}) {
  const forma = paraLeitura ? formaEmJogo() : null;
  const pEmJogo = forma?.p ?? char;
  const prof = bonusProficiencia(char.nivel);
  const { ca, iniciativa, deslocamento: _deslocamento } = numerosDeCombate(forma);
  const ataquesPorAcao = getAtaquesPorAcao();

  // Dados da especie
  const _espData = especiesCache?.especies?.find(e => e.nome === char.especie);
  const _tamanhoForma = forma ? tamanhoDaForma(forma.criatura) : '';
  const _tamanho = _tamanhoForma || char.tamanho || (_espData ? getTamanho(_espData.texto_completo) : 'Medio');

  // Pre-carregar descricoes de magias
  const cacheMagias = await carregarDescricoesMagias();

  // ===================== PAGINA 1 =====================
  let pag1 = '';

  // --- Cabecalho ---
  // A foto (char.imagem) e um data URL gravado pelo "Trocar foto" da
  // edicao -- vai embutida no HTML, entao a folha nao depende de rede nem
  // de o arquivo original ainda existir. Sem foto, nenhum elemento e
  // emitido: uma moldura vazia so gastaria espaco da folha.
  const _foto = typeof char.imagem === 'string' && char.imagem.trim() ? char.imagem : '';
  pag1 += `
    <div class="print-char-header${_foto ? ' print-char-header-com-foto' : ''}">
      ${_foto ? `<img class="print-char-foto" src="${escHtml(_foto)}" alt="">` : ''}
      <div class="print-char-identidade">
        <div class="print-char-name">${escHtml(char.nome) || 'Sem Nome'}</div>
        <div class="print-char-sub">
          ${escHtml(char.especie || '')} ${(() => {
            // classesDe: mesma leitura que o cabecalho da ficha
            // (ficha.js:270-274) ja faz -- classe unica imprime igual a
            // antes (`cs.length > 1` esconde o nivel por classe), e
            // multiclasse passa a listar TODAS as classes, com o selo de
            // pre-requisito dispensado por classe. Antes desta correcao a
            // impressao so lia o espelho `char.classe` (a classe INICIAL),
            // que nunca carrega a marca -- o pre-requisito de livro:2033 so
            // trava classe NOVA, e a inicial nunca passa por `subirDeNivel`
            // (vem do assistente de criacao). O selo so pode aparecer numa
            // classe SEGUNDA-ou-posterior, exatamente a que o espelho nao
            // enxerga.
            const cs = classesDe(char);
            return cs.map((c) =>
              `${escHtml(c.classe)}${c.subclasse ? ` (${escHtml(c.subclasse)})` : ''}${cs.length > 1 ? ` ${escHtml(c.nivel)}` : ''}${seloPrerequisitoDispensado(c.classe)}`
            ).join(' / ');
          })()} &mdash; Nivel ${char.nivel}
          ${char.antecedente ? ` | Antecedente: ${escHtml(char.antecedente)}` : ''}
          ${char.alinhamento ? ` | ${escHtml(char.alinhamento)}` : ''}
        </div>
        <div class="print-char-sub">
          Tamanho: ${escHtml(_tamanho)}${_tamanhoForma ? marcaFera(`Tamanho de ${forma.criatura.nome}.`) : ''}${(char.idiomas?.length) ? ' | Idiomas: ' + char.idiomas.map(escHtml).join(', ') : ''}
        </div>
      </div>
    </div>
  `;

  // --- HP ---
  pag1 += `
    <div class="print-hp-row">
      <div class="print-hp-item">
        <div class="print-hp-label">PV Atual</div>
        <div class="print-hp-value">${char.pv_atual ?? 0}</div>
      </div>
      <div class="print-hp-item">
        <div class="print-hp-label">PV Max</div>
        <div class="print-hp-value">${char.pv_max_override || char.pv_max || 0}</div>
      </div>
      <div class="print-hp-item">
        <div class="print-hp-label">PV Temporario</div>
        ${/* pv_temporario, nao pv_temp: `char.pv_temp` NAO TEM ESCRITOR
              NENHUM no repositorio, entao o `??` caia sempre no fallback e
              a impressao mostrava 0 de PV Temporario sempre. O campo real
              e `char.pv_temporario` (hp-descanso.js, ficha.js). */''}
        <div class="print-hp-value">${char.pv_temporario ?? 0}</div>
      </div>
      <div class="print-hp-item">
        <div class="print-hp-label">Dado de Vida</div>
        ${/* reservasDadosVida: `char.dados_vida_disponiveis` tambem NAO TEM
              ESCRITOR NENHUM, entao a impressao mostrava a reserva CHEIA
              mesmo com dados gastos -- errado ja em classe unica. E o dado
              vinha da classe INICIAL contra o nivel TOTAL, que num
              Mago 5/Barbaro 5 dava "10/10 d6". Uma linha por reserva
              (livro:2043); com uma reserva so, a frase e a de sempre.
              `<br>` (nao ' · '): .print-hp-value nao tem altura fixa nem
              overflow escondido no CSS (app.css), entao a caixa cresce
              para acomodar mais de uma linha -- o mesmo separador que a
              ficha (ficha.js) usa na tela, para a impressao ficar
              coerente com ela em vez de divergir sem necessidade. */''}
        <div class="print-hp-value">${reservasDadosVida(char).map((r) =>
          `${r.disponiveis}/${r.total} d${r.faces}`).join('<br>') || '0/0 d?'}</div>
      </div>
    </div>
  `;

  // --- Stats de combate ---
  const marcaCombate = forma ? marcaFera(`Número em forma (${forma.criatura.nome}).`) : '';
  let statsHtml = `
    <div class="print-stat-box"><div class="print-stat-label">CA</div><div class="print-stat-value">${ca}${marcaCombate}</div></div>
    <div class="print-stat-box"><div class="print-stat-label">Iniciativa</div><div class="print-stat-value">${fmtMod(iniciativa.valor)}${escHtml(textoDadosExtrasIniciativa(iniciativa))}${marcaCombate}</div></div>
    <div class="print-stat-box"><div class="print-stat-label">Deslocamento</div><div class="print-stat-value">${deslocamentoComQuadrados(_deslocamento)}${marcaCombate}</div></div>
    <div class="print-stat-box"><div class="print-stat-label">Ataques</div><div class="print-stat-value">${ataquesPorAcao}</div></div>
    <div class="print-stat-box"><div class="print-stat-label">Proficiência</div><div class="print-stat-value">+${prof}</div></div>
  `;
  // Mesmo portão da ficha (sheet/ficha.js): uma caixa de CD e uma de Atq
  // por CLASSE que conjura, porque o atributo de conjuração é o da classe
  // dona da magia (livro:2075). Conjurador de subclasse (Cavaleiro
  // Místico, Trapaceiro Arcano) entra por conjuracoesPorClasse. Com uma
  // classe conjuradora só, o HTML é o mesmo de antes -- o nome da classe
  // entra no rótulo apenas quando há mais de uma.
  {
    const conjuracoes = conjuracoesPorClasse(pEmJogo);
    const sufixo = conjuracoes.length > 1;
    for (const c of conjuracoes) {
      const rotulo = sufixo ? ` (${escHtml(c.classe)})` : '';
      statsHtml += `
      <div class="print-stat-box"><div class="print-stat-label">CD Magia${rotulo}</div><div class="print-stat-value">${c.cd}</div></div>
      <div class="print-stat-box"><div class="print-stat-label">Atq Magia${rotulo}</div><div class="print-stat-value">${fmtMod(c.ataque)}</div></div>
    `;
    }
  }
  pag1 += `<div class="print-stats-row">${statsHtml}</div>`;

  // --- Proficiencias de Armaduras e Armas ---
  {
    const extras = (char.proficiencias_extra || []).map(p => p.toLowerCase());
    // Uniao das classes (livro:2051). Era `info.armaduras`, o espelho
    // da classe inicial: num Mago 5/Guerreiro 1 a ficha listava
    // "Nenhuma" em armaduras com o Guerreiro na mesma pagina.
    const armadurasProf = armadurasDoPersonagem(char);
    const armasProf = armasDoPersonagem(char);
    const armadurasExtras = [];
    const armasExtras = [];
    for (const extra of extras) {
      if (extra === 'armadura pesada' && !armadurasProf.includes('Pesada')) { armadurasProf.push('Pesada'); armadurasExtras.push('Pesada'); }
      else if ((extra === 'armadura média' || extra === 'armadura media') && !armadurasProf.includes('Média')) { armadurasProf.push('Média'); armadurasExtras.push('Média'); }
      else if (extra === 'armadura leve' && !armadurasProf.includes('Leve')) { armadurasProf.push('Leve'); armadurasExtras.push('Leve'); }
      else if (extra === 'escudo' && !armadurasProf.includes('Escudo')) { armadurasProf.push('Escudo'); armadurasExtras.push('Escudo'); }
      else if (extra === 'armas marciais' && !armasProf.includes('Marcial')) { armasProf.push('Marcial'); armasExtras.push('Marcial'); }
      else if (extra === 'armas simples' && !armasProf.includes('Simples')) { armasProf.push('Simples'); armasExtras.push('Simples'); }
    }
    pag1 += `
      <div class="print-prof-row">
        <div class="print-prof-group">
          <span class="print-prof-label">Armaduras:</span>
          ${armadurasProf.length > 0
            ? armadurasProf.map(a => `<span class="print-prof-badge print-prof-armadura${armadurasExtras.includes(a) ? ' print-prof-extra' : ''}">${a}${armadurasExtras.includes(a) ? '*' : ''}</span>`).join('')
            : '<span class="print-prof-badge print-prof-nenhuma">Nenhuma</span>'
          }
        </div>
        <div class="print-prof-group">
          <span class="print-prof-label">Armas:</span>
          ${armasProf.map(a => `<span class="print-prof-badge print-prof-arma${armasExtras.includes(a) ? ' print-prof-extra' : ''}">${a}${armasExtras.includes(a) ? '*' : ''}</span>`).join('')}
        </div>
        ${armadurasExtras.length > 0 || armasExtras.length > 0 ? '<div class="print-prof-nota">* Concedida por subclasse/talento</div>' : ''}
      </div>
    `;
  }

  // --- Atributos ---
  pag1 += `
    <div class="print-section">
      <div class="print-section-title">Atributos</div>
      <div class="print-attr-grid">
        ${ATRIBUTOS_KEYS.map(key => {
          const nome = ATRIBUTOS_NOMES[key];
          const { val, selo, acima } = dadosDoAtributo(key, forma);
          // O limite aparece só na folha para leitura; papel e PDF mostram o valor em jogo.
          const limite = paraLeitura && acima
            ? `<div class="print-attr-limite" style="font-size:0.65rem">${acima.limitado ? `⚠ ${acima.real}, limitado a ${acima.emJogo}` : 'acima de 30'}</div>` : '';
          const mod = calcMod(val);
          const marca = selo
            ? marcaFera(`${nome} de ${forma.criatura.nome}: ${val}. A sua é ${atributoEfetivo(char, key)}.`) : '';
          return `
            <div class="print-attr-box">
              <div class="print-attr-name">${nome}</div>
              <div class="print-attr-mod">${fmtMod(mod)}</div>
              <div class="print-attr-val">${val}${marca}</div>
              ${limite}
            </div>`;
        }).join('')}
      </div>
    </div>
  `;

  // --- Salvaguardas ---
  pag1 += `
    <div class="print-section">
      <div class="print-section-title">Salvaguardas</div>
      <div class="print-saves-grid">
        ${ATRIBUTOS_KEYS.map(key => {
          const nome = ATRIBUTOS_NOMES[key];
          // Mesma fonte única da ficha (sheet/card-atributos.js).
          const { proficiente, bonus, selo } = dadosDaSalvaguarda(key, forma);
          const marca = selo
            ? marcaFera(`Salvaguarda de ${nome} em forma (${forma.criatura.nome}).`) : '';
          return `
            <div class="print-save-item">
              <div class="print-save-prof ${proficiente ? 'ativo' : ''}"></div>
              <span class="print-save-bonus">${fmtMod(bonus)}</span>
              <span>${nome}</span>${marca}
            </div>`;
        }).join('')}
      </div>
    </div>
  `;

  // --- Sentidos passivos e Defesas ---
  pag1 += paraLeitura ? _htmlSentidosLeitura() : _htmlSentidosPapel();
  pag1 += paraLeitura ? _htmlDefesasLeitura() : _htmlDefesasPapel();

  // --- Pericias ---
  const ordemAtributos = ['Forca', 'Destreza', 'Constituicao', 'Inteligencia', 'Sabedoria', 'Carisma'];
  pag1 += `
    <div class="print-section">
      <div class="print-section-title">Perícias</div>
      <div class="print-skills-grid">
        ${(paraLeitura ? linhasDePericias(forma) : ORDEM_PERICIAS_PADRAO.map(nome => ({
          nome,
          proficiente: (char.pericias_proficientes || []).includes(nome),
          // O papel não aplica Fúria nem forma.
          bonus: calcBonusPericia(char, nome, { emFuria: false, forcaPrimordialAtiva: false }),
          selo: '',
        }))).map(p => {
          const { proficiente, bonus } = p;
          const expertise = (char.pericias_expertise || []).includes(p.nome);
          const marca = p.selo ? marcaFera(`${p.nome} em forma (${forma.criatura.nome}).`) : '';
          let profClass = '';
          if (expertise) profClass = 'expertise';
          else if (proficiente) profClass = 'ativo';
          return `
            <div class="print-skill-item">
              <div class="print-skill-prof ${profClass}"></div>
              <span class="print-skill-bonus">${fmtMod(bonus)}</span>
              <span class="print-skill-name">${p.nome}</span>${marca}
            </div>`;
        }).join('')}
      </div>
    </div>
  `;

  // --- Itens equipados ---
  const inv = char.inventario || [];
  const equipados = inv.filter(i => i.equipado && (i.quantidade ?? 1) > 0);
  if (equipados.length > 0) {
    pag1 += `<div class="print-section"><div class="print-section-title">Equipamento</div><div class="print-equip-list">`;
    equipados.forEach(item => {
      // Mesma estrutura de tres partes da Mochila (Nome, Efeitos, Detalhes):
      // o equipado tinha caminho proprio, so com nome e um "detalhe" unico
      // sem escape, e por isso nunca chegava dividido ao PDF (issue #57).
      const { efeito, detalhe } = _montarEfeitoDetalheItem(item);
      const qtd = (item.quantidade ?? 1) > 1 ? ` (x${item.quantidade})` : '';
      pag1 += `
        <div class="print-equip-item">
          <span class="print-equip-name">${escHtml(_nomeItemImpressao(item))}${qtd}</span>
          ${efeito ? `<span class="print-equip-effect">${escHtml(efeito)}</span>` : ''}
          ${detalhe ? `<span class="print-equip-detail">${escHtml(detalhe)}</span>` : ''}
        </div>`;
    });
    pag1 += `</div></div>`;
  }

  // ===================== PAGINA 2+ (Talentos, Caracteristicas, Tracos) =====================
  let pag2 = '';

  // --- Talentos ---
  if (char.talentos?.length) {
    const todosOsTalentos = [];
    if (talentosCache?.por_categoria) {
      Object.values(talentosCache.por_categoria).forEach(lista => lista.forEach(t => todosOsTalentos.push(t)));
    }

    pag2 += `<div class="print-section"><div class="print-section-title">Talentos</div>`;
    char.talentos.forEach((t, tIdx) => {
      const nome = typeof t === 'string' ? t : t.nome;
      let talentoData = todosOsTalentos.find(td => td.nome === nome);
      if (!talentoData) {
        const nomeBase = nome.replace(/\s*\(.*\)$/, '').trim();
        talentoData = todosOsTalentos.find(td => td.nome === nomeBase);
      }
      const descricao = talentoData?.descricao || '';
      const beneficios = talentoData?.beneficios || [];
      const catBadge = talentoData?.categoria ? `<span class="print-feature-badge">${talentoData.categoria}</span>` : '';

      // Entradas podem vir com sufixo de lista do antecedente, ex. "Iniciado em Magia (Clérigo)"
      const _ehIMPrint = (n) => n.replace(/\s*\(.*\)$/, '').trim() === 'Iniciado em Magia';
      let infoEscolhas = '';
      if (_ehIMPrint(nome)) {
        const instancias = char.iniciado_em_magia_instancias || [];
        // Cada entrada "Iniciado em Magia" em char.talentos corresponde a UMA instância,
        // pela posição ordinal entre as entradas com esse nome (evita listar todas em cada uma)
        const ordinal = char.talentos.slice(0, tIdx).filter(x => _ehIMPrint(typeof x === 'string' ? x : x.nome || '')).length;
        const im = instancias[ordinal];
        if (im) {
          infoEscolhas = `<div style="margin-top:1mm;font-size:7.5pt;border:0.5px solid #ccc;padding:1mm 2mm;border-radius:2px">
            <strong>Lista:</strong> ${escHtml(im.lista)} | <strong>Atributo:</strong> ${escHtml(ATRIBUTOS_NOMES[im.atributo] || im.atributo || '—')}
            | <strong>Truques:</strong> ${escHtml((im.truques || []).join(', ') || '—')}
            | <strong>Magia:</strong> ${escHtml(im.magia || '—')}
          </div>`;
        }
      }
      if (nome === 'Adepto Elemental') {
        const tipos = char.adepto_elemental_tipos || [];
        if (tipos.length > 0) {
          infoEscolhas = `<div style="margin-top:1mm;font-size:7.5pt"><strong>Dominio Elemental:</strong> ${escHtml(tipos.join(', '))}</div>`;
        }
      }

      pag2 += `
        <div class="print-feature">
          <div class="print-feature-name">${escHtml(nome)} ${catBadge}</div>
          ${descricao ? `<div class="print-feature-desc"><div class="md-content">${mdParaHtml(descricao)}</div></div>` : ''}
          ${beneficios.length > 0 ? beneficios.map(b =>
            `<div class="print-feature-desc"><strong>${b.nome}:</strong> ${mdParaHtml(b.descricao)}</div>`
          ).join('') : ''}
          ${infoEscolhas}
        </div>`;
    });
    pag2 += `</div>`;
  }

  // --- Caracteristicas de Classe e de Subclasse, uma secao por classe (issue #144) ---
  const ctxsClasse = contextosDeClasse();
  for (const ctx of ctxsClasse) pag2 += _htmlCaracteristicasClasseImpressao(ctx, ctxsClasse.length > 1);
  pag2 += _htmlInvocacoesImpressao();
  for (const ctx of ctxsClasse) pag2 += _htmlSubclasseImpressao(ctx);

  // --- Tracos de Especie (usa multi-colunas para aproveitar espaco) ---
  if (_espData?.tracos?.length) {
    const tracosEscolhidos = char.tracos_escolhidos || [];
    let tracosMostrar = [..._espData.tracos];

    // Mesma logica de filtragem da ficha (renderSecaoTracosEspecie)
    const _TRACOS_PAI_PRINT = ['Ancestralidade Gigante', 'Linhagem Gnômica', 'Herança Dracônica', 'Linhagem Élfica', 'Legado Ínfero'];
    const _TRACOS_ESCOLHA_GOLIAS_PRINT = ['Arrepio do Gelo (Gigante do Gelo)', 'Queimadura de Fogo (Gigante de Fogo)', 'Resistência da Pedra (Gigante da Pedra)', 'Salto da Nuvem (Gigante das Nuvens)', 'Tombo da Colina (Gigante da Colina)', 'Trovão da Tempestade (Gigante da Tempestade)'];
    const _TRACOS_ESCOLHA_GNOMO_PRINT = ['Gnomo das Rochas', 'Gnomo do Bosque'];

    if (tracosEscolhidos.length > 0) {
      tracosMostrar = _espData.tracos.filter(t => {
        // Remover tracos-pai (sao substituidos pelo traco sintetico ou pela escolha)
        if (_TRACOS_PAI_PRINT.includes(t.nome)) return false;
        // Golias/Gnomo: manter apenas o traco escolhido
        if (_TRACOS_ESCOLHA_GOLIAS_PRINT.includes(t.nome) || _TRACOS_ESCOLHA_GNOMO_PRINT.includes(t.nome)) {
          return tracosEscolhidos.includes(t.nome);
        }
        return true;
      });

      // Filtrar sub-tracos nao escolhidos (Tiferino, Elfo, Draconato)
      if (SUBTRACOS_ESPECIE[char.especie]) {
        const opcoes = SUBTRACOS_ESPECIE[char.especie];
        const escolhido = tracosEscolhidos.find(e => opcoes[e]);
        if (escolhido) {
          const naoEscolhidos = Object.keys(opcoes).filter(k => k !== escolhido);
          tracosMostrar = tracosMostrar.filter(t => !naoEscolhidos.some(ne => t.nome.includes(ne)));
        }
      }

      // Adicionar tracos sinteticos para especies com opcoes (Tiferino, Elfo, Draconato)
      const tracosSinteticos = gerarTracoSinteticoEspecie(char.especie, tracosEscolhidos, char.nivel) || [];
      tracosMostrar.push(...tracosSinteticos);
    }

    // Filtrar por nivel
    tracosMostrar = tracosMostrar.filter(t => {
      if (typeof t.nivel_minimo === 'number' && char.nivel < t.nivel_minimo) return false;
      const match = t.descricao?.match(/(?:a partir do |no )n[ií]vel (\d+)/i);
      if (match) return char.nivel >= parseInt(match[1]);
      return true;
    });

    if (tracosMostrar.length > 0) {
      const semEfeito = forma ? ' <span class="tracos-sem-efeito">Sem efeito em Forma Selvagem</span>' : '';
      pag2 += `<div class="print-section"><div class="print-section-title">Traços de Espécie &mdash; ${escHtml(char.especie)}${semEfeito}</div><div class="print-multi-col">`;
      tracosMostrar.forEach(t => {
        pag2 += `
          <div class="print-feature">
            <div class="print-feature-name">${t.nome}</div>
            ${t.descricao ? `<div class="print-feature-desc"><div class="md-content">${mdParaHtml(t.descricao)}</div></div>` : ''}
          </div>`;
      });
      pag2 += `</div></div>`;
    }
  }

  // ===================== PAGINAS DE MAGIAS =====================
  let pagMagias = '';
  // conjuraPorAlgumaClasse no lugar de `info.conjurador ||
  // ehSubclasseConjuradora()`: os dois liam o espelho da classe INICIAL e
  // um Bárbaro 5/Mago 1 sem magia registrada não ganhava as páginas de
  // magia na impressão -- nem a caixa de espaços, que ele tem por regra.
  const temMagias = conjuraPorAlgumaClasse(char) || (char.magias_conhecidas?.length > 0) || (char.magias_preparadas?.length > 0) || (char.magias_customizadas?.length > 0);

  if (temMagias) {
    // Espacos de magia -- pela reserva derivada (Tarefa 4). Cada FONTE vira
    // uma coluna separada (uma reserva de pacto no mesmo circulo de uma de
    // conjuracao aparece como duas colunas, nao uma so combinada) -- ao
    // contrario da caixa de resumo em sheet/magias.js, que combina por
    // circulo por motivo de layout (varios outros trechos dali leem a
    // mesma variavel); a impressao nao tem essa restricao.
    const reservasImpressao = reservasDeEspacos();
    if (reservasImpressao.length > 0) {
      pagMagias += `<div class="print-section"><div class="print-section-title">Espaços de Magia</div>`;
      pagMagias += `<div style="display:flex;gap:4mm;flex-wrap:wrap;margin-bottom:2mm">`;
      reservasImpressao.forEach(r => {
        const rotuloFonte = r.fonte === 'pacto' ? ' (Pacto)' : '';
        pagMagias += `<div style="text-align:center"><div style="font-weight:700;font-size:10pt">${r.disponiveis}/${r.total}</div><div style="font-size:6.5pt;color:#666">${r.circulo}º Círculo${rotuloFonte}</div></div>`;
      });
      pagMagias += `</div></div>`;
    }

    // Truques - usar layout em colunas para melhor aproveitamento
    //
    // Issue #74 (comentário do usuário): truque personalizado "ocupa
    // vaga" grava uma entrada crua em magias_conhecidas -- sem fundir com
    // a personalizada, saía duas vezes no PDF (a crua sem descrição, e a
    // derivada). Mesma fusão que a ficha usa (fundirTruquesComPersonalizados),
    // e o mesmo corte da issue #71: `naoConhecido` (o jogador removeu o
    // truque pela grade de Trocar Truque, sem apagar a personalizada) não
    // entra no PDF -- imprimi-lo diria que ele está pronto, o que não é
    // verdade até o jogador voltar a marcá-lo.
    const personalizadasDoPdf = (char.magias_customizadas || [])
      .map((m, indice) => ({ ...normalizarMagiaPersonalizada(m, indice), indicePersonalizada: indice }));
    const truquesFundidos = fundirTruquesComPersonalizados(
      (char.magias_conhecidas || []).filter(m => m.circulo === 0),
      personalizadasDoPdf
    ).filter(m => !m.naoConhecido);
    if (truquesFundidos.length > 0) {
      pagMagias += `<div class="print-section"><div class="print-section-title">Truques</div><div class="print-multi-col">`;
      truquesFundidos.forEach(m => {
        if (m.personalizada) {
          pagMagias += htmlMagiaPersonalizadaImpressao(m);
          return;
        }
        const origem = rotuloOrigemMagia(m);
        pagMagias += htmlMagiaImpressao(m.nome, 0, cacheMagias, origem);
      });
      pagMagias += `</div></div>`;
    }

    // Magias do Pacto do Tomo (Bruxo)
    // temClasse, nao o espelho `char.classe`: ele vale a classe INICIAL,
    // entao um Mago 5/Bruxo 3 perdia este bloco da folha inteira.
    if (temClasse(char, 'Bruxo')) {
      const estado = getEstadoRecursosBruxo();
      if (estado?.pactos?.includes('Pacto do Tomo')) {
        const truquesPacto = char.recursos?.bruxo?.livro_sombras?.truques || [];
        const rituaisPacto = char.recursos?.bruxo?.livro_sombras?.rituais || [];

        if (truquesPacto.length > 0) {
          pagMagias += `<div class="print-section"><div class="print-section-title">Livro das Sombras - Truques</div><div class="print-multi-col">`;
          truquesPacto.forEach(nome => {
            pagMagias += htmlMagiaImpressao(nome, 0, cacheMagias, 'Livro das Sombras');
          });
          pagMagias += `</div></div>`;
        }

        if (rituaisPacto.length > 0) {
          pagMagias += `<div class="print-section"><div class="print-section-title">Livro das Sombras - Rituais</div><div class="print-multi-col">`;
          rituaisPacto.forEach(r => {
            const nome = typeof r === 'string' ? r : r.nome;
            const circ = typeof r === 'string' ? 1 : (r.circulo || 1);
            pagMagias += htmlMagiaImpressao(nome, circ, cacheMagias, 'Ritual');
          });
          pagMagias += `</div></div>`;
        }
      }
    }

    // Magias preparadas por circulo
    const preparadas = char.magias_preparadas || [];
    const personalizadasDaFicha = (char.magias_customizadas || [])
      .map((m, indice) => ({ ...normalizarMagiaPersonalizada(m, indice), indicePersonalizada: indice }));
    const preparadasPorCirculo = {};
    // Issue #71: personalizada "ocupa vaga" sem entrada gravada ainda
    // (`naoPreparada`) fica FORA do PDF -- imprimi-la junto das preparadas
    // diria que ela está pronta para conjurar, o que não é verdade até o
    // jogador prepará-la de fato em "Preparar Magias". Mesmo corte que a
    // seção Magias da ficha faz (sheet/magias.js).
    fundirPreparadasComPersonalizadas(preparadas, personalizadasDaFicha).forEach(m => {
      if (m.naoPreparada) return;
      const circ = circuloDaFicha(m.circulo, 1) || 1;
      if (!preparadasPorCirculo[circ]) preparadasPorCirculo[circ] = [];
      preparadasPorCirculo[circ].push(m);
    });

    Object.keys(preparadasPorCirculo).sort((a, b) => parseInt(a) - parseInt(b)).forEach(circ => {
      const magias = preparadasPorCirculo[circ].slice().sort((a, b) => {
        const personalizadaA = Boolean(a.personalizada);
        const personalizadaB = Boolean(b.personalizada);
        return Number(personalizadaA) - Number(personalizadaB) || String(a.nome).localeCompare(String(b.nome), 'pt-BR');
      });
      pagMagias += `<div class="print-section"><div class="print-section-title">${circ}º Círculo (${magias.length} magias)</div><div class="print-multi-col">`;
      magias.forEach(m => {
        if (m.personalizada) {
          pagMagias += htmlMagiaPersonalizadaImpressao(m);
          return;
        }
        const origem = rotuloOrigemMagia(m);
        pagMagias += htmlMagiaImpressao(m.nome, parseInt(circ), cacheMagias, origem);
      });
      pagMagias += `</div></div>`;
    });
  }

  // Magias conjuradas por itens ativos: valem para qualquer personagem, conjurador ou não.
  pagMagias += _htmlMagiasDeItensImpressao(pEmJogo);

  // ===================== ULTIMAS PAGINAS (Inventario + Detalhes) =====================
  let pagFinal = '';

  // --- Inventario (itens NAO equipados) ---
  const naoEquipados = inv.filter(i => !i.equipado && (i.quantidade ?? 1) > 0);
  if (naoEquipados.length > 0 || totalEmCobre(char.moedas) > 0) {
    pagFinal += `<div class="print-section"><div class="print-section-title">Inventario (Mochila)</div>`;
    if (totalEmCobre(char.moedas) > 0) {
      pagFinal += `<div class="print-inv-moedas" style="font-size:8.5pt;font-weight:700;margin-bottom:1mm">Moedas: ${formatarCarteira(char.moedas)}</div>`;
    }
    naoEquipados.forEach(item => {
      // Efeito e o que o item FAZ na mesa (dano, propriedades, CA); detalhe
      // e o que ele custa e pesa. Vinham concatenados numa string so, e o
      // PDF nao tinha como separar as duas colunas do pedido (issue #57).
      const { efeito, detalhe } = _montarEfeitoDetalheItem(item);
      const qtd = (item.quantidade ?? 1) > 1 ? ` (x${item.quantidade})` : '';
      pagFinal += `
        <div class="print-inv-item">
          <span class="print-inv-name">${escHtml(_nomeItemImpressao(item))}${qtd}</span>
          ${efeito ? `<span class="print-inv-effect">${escHtml(efeito)}</span>` : ''}
          ${detalhe ? `<span class="print-inv-detail">${escHtml(detalhe)}</span>` : ''}
        </div>`;
    });
    pagFinal += `</div>`;
  }

  // --- Detalhes pessoais ---
  const camposDetalhe = [
    { key: 'aparencia', label: 'Aparencia' },
    { key: 'personalidade', label: 'Personalidade' },
    { key: 'ideais', label: 'Ideais' },
    { key: 'lacos', label: 'Lacos' },
    { key: 'defeitos', label: 'Defeitos' },
    { key: 'historia_personagem', label: 'Historia' },
    { key: 'notas', label: 'Notas' }
  ];
  const camposPreenchidos = camposDetalhe.filter(c => char[c.key]);
  if (camposPreenchidos.length > 0) {
    pagFinal += `<div class="print-section"><div class="print-section-title">Detalhes</div>`;
    camposPreenchidos.forEach(c => {
      pagFinal += `
        <div class="print-detail-field">
          <div class="print-detail-label">${c.label}</div>
          <div class="print-detail-value">${escHtml(char[c.key])}</div>
        </div>`;
    });
    pagFinal += `</div>`;
  }

  // ===================== MONTAR PAGINAS =====================
  // Pagina 1 sempre sozinha; na leitura, o quadro "Agora" vem antes dela.
  let html = paraLeitura ? await renderQuadroAgora() : '';
  html += `<div class="print-page">${pag1}</div>`;

  // Magias vem antes de talentos/caracteristicas para referencia rapida
  if (pagMagias) {
    html += `<div class="print-page">${pagMagias}</div>`;
  }

  // Talentos, caracteristicas, tracos de especie
  if (pag2) {
    html += `<div class="print-page">${pag2}</div>`;
  }

  // Paginas finais: inventario + detalhes
  if (pagFinal) {
    html += `<div class="print-page">${pagFinal}</div>`;
  }

  return html;
}

/**
 * Prepara e executa a impressao da ficha de personagem.
 * Gera um overlay dedicado com layout otimizado para impressao.
 */
let _printOverlayAtivo = false;
async function imprimirFicha() {
  // Evitar dupla invocacao
  if (_printOverlayAtivo) {
    // Se o overlay anterior ficou preso, limpar e continuar
    const velho = document.getElementById('print-overlay');
    if (velho) velho.remove();
    _printOverlayAtivo = false;
  }

  toast('Preparando impressao...', 'info');

  try {
    const html = await gerarHtmlImpressao();

    // Criar overlay de impressao
    const overlay = document.createElement('div');
    overlay.id = 'print-overlay';
    overlay.innerHTML = html;
    document.body.appendChild(overlay);
    _printOverlayAtivo = true;

    // Funcao de limpeza reutilizavel
    const limparOverlay = () => {
      const el = document.getElementById('print-overlay');
      if (el) el.remove();
      _printOverlayAtivo = false;
      // Remover listeners para evitar acumulo
      window.removeEventListener('afterprint', limparOverlay);
    };

    // Registrar cleanup ANTES de chamar window.print()
    window.addEventListener('afterprint', limparOverlay);

    // Imprimir imediatamente (sem setTimeout/delay): mobile (iOS Safari, Android
    // Chrome) exige window.print() disparado de forma sincrona dentro do gesto
    // de clique, senao o navegador bloqueia o print automatico silenciosamente.
    window.print();

    // Fallback: se afterprint nao disparar em 5s, limpar manualmente
    setTimeout(() => {
      if (_printOverlayAtivo) limparOverlay();
    }, 5000);
  } catch (err) {
    console.error('Erro ao preparar impressao:', err);
    toast('Erro ao preparar impressao', 'danger');
    // Limpar overlay em caso de erro
    const el = document.getElementById('print-overlay');
    if (el) el.remove();
    _printOverlayAtivo = false;
  }
}

/**
 * Detecta se o app esta rodando instalado (standalone/tela de inicio).
 * iOS e Android nesse modo nao suportam window.print() de forma confiavel
 * (WKWebView do iOS em standalone simplesmente ignora a chamada).
 */
function isStandaloneApp() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
