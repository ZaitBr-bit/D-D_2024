// ============================================================
// Passo 4: atributos e pericias
//
// Os quatro metodos de distribuicao: rolagem 4d6, array padrao,
// compra por pontos e manual, mais a escolha das pericias da classe (ver
// renderPericiasSeletor, no fim do arquivo, para o porque de ela ficar aqui
// e nao antes do antecedente).
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES, ATRIBUTO_NOME_PARA_KEY, CLASSES_INFO, PERICIAS, POINT_BUY_CUSTOS, POINT_BUY_TOTAL, STANDARD_ARRAY } from '../dados-classes.js';
import { recalcularAtributos } from '../regras-criacao-troca.js';
import { bonusProficiencia, calcMod, escHtml, fmtMod } from '../utils.js';
import { origemDasPericias } from '../regras-criacao-apresentacao.js';
import { montarSeletor } from '../ui-opcoes.js';
import { ESPECIES_ESCOLHAS, consolidarPericiasProficientes, periciasDeOutrasFontes } from './comum.js';
import { cartao } from './seletor-proficiencias.js';
import { dadosCache, personagem } from './wizard.js';

/** Desenha os bônus do antecedente escolhido, no passo Antecedente, entre o topo e os dados. */
export function renderDistribuicaoInline() {
  const distEl = document.getElementById('antecedente-distribuicao');
  if (!distEl) return;

  const ant = dadosCache.antecedentes.find(a => a.nome === personagem.antecedente);
  if (!ant) return;

  const atributosDisponiveis = ant.valores_atributo.split(',').map(a => a.trim()).filter(Boolean);
  const { modo_bonus, bonus2, bonus1, bonus111 } = dadosCache;
  const emTres = modo_bonus ? modo_bonus === '1-1-1' : Boolean(bonus111?.length && !bonus2 && !bonus1);

  distEl.innerHTML = `
    <div class="card">
      <div class="bonus-cabecalho">
        <strong>Bônus de atributos</strong>
        <span class="bonus-situacao" role="status"></span>
      </div>
      <div class="segmentado">
        <label><input type="radio" name="dist-mode" value="2-1" ${emTres ? '' : 'checked'}><span>+2 e +1</span></label>
        <label><input type="radio" name="dist-mode" value="1-1-1" ${emTres ? 'checked' : ''}><span>+1, +1 e +1</span></label>
      </div>
      <div id="dist-atributos"></div>
    </div>
  `;

  renderDistribuicaoAtributos(atributosDisponiveis);

  distEl.querySelectorAll('[name="dist-mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      dadosCache.modo_bonus = radio.value;
      renderDistribuicaoAtributos(atributosDisponiveis);
    });
  });
}

/** Grava o bônus do antecedente (pares [nome do atributo, valor]) e refaz os totais já distribuídos. */
function aplicarBonus(pares) {
  personagem.bonus_antecedente = {};
  for (const [nome, valor] of pares) {
    const key = ATRIBUTO_NOME_PARA_KEY[nome];
    if (key) personagem.bonus_antecedente[key] = valor;
  }
  recalcularAtributos({ personagem });
}

/** Desenha os campos do modo de bônus marcado. */
function renderDistribuicaoAtributos(atributos) {
  const distEl = document.getElementById('dist-atributos');
  if (!distEl) return;

  const modo = document.querySelector('[name="dist-mode"]:checked')?.value || '2-1';

  if (modo === '2-1') {
    renderBonusDoisUm(distEl, atributos);
    return;
  }
  // Os antecedentes oferecem três atributos: +1/+1/+1 tem uma única distribuição.
  dadosCache.bonus111 = [...atributos];
  aplicarBonus(atributos.map(a => [a, 1]));
  document.querySelector('#antecedente-distribuicao .bonus-situacao').textContent = '';
  distEl.innerHTML = `<ul class="bonus-fixo">${atributos.map(a => `<li>${a} +1</li>`).join('')}</ul>`;
}

/** Grupos de botões "+2 em" e "+1 em"; o "+1" não mostra o atributo que recebeu o +2. */
function renderBonusDoisUm(distEl, atributos) {
  distEl.innerHTML = [2, 1].map(valor => `
    <div class="bonus-rotulo" id="rotulo-bonus-${valor}">+${valor} em</div>
    <div class="bonus-opcoes" id="bonus-${valor}" role="group" aria-labelledby="rotulo-bonus-${valor}">
      ${atributos.map(a => `<button type="button" class="bonus-opcao" data-bonus-atributo="${a}">${a}</button>`).join('')}
    </div>
  `).join('');

  /** Descarta o nome guardado que o antecedente não oferece. */
  const valido = nome => (atributos.includes(nome) ? nome : '');
  let mais2 = valido(dadosCache.bonus2);
  let mais1 = valido(dadosCache.bonus1);
  if (mais1 === mais2) mais1 = '';

  /** Marca os botões e escreve o que falta escolher, sem redesenhar: o foco fica no botão tocado. */
  const marcar = () => {
    distEl.querySelectorAll('.bonus-opcao').forEach(botao => {
      const noMaisDois = botao.parentElement.id === 'bonus-2';
      botao.setAttribute('aria-pressed', String(botao.dataset.bonusAtributo === (noMaisDois ? mais2 : mais1)));
      botao.hidden = !noMaisDois && botao.dataset.bonusAtributo === mais2;
    });
    const falta = mais2 ? (mais1 ? '' : 'falta o +1') : (mais1 ? 'falta o +2' : 'escolha os dois');
    document.querySelector('#antecedente-distribuicao .bonus-situacao').textContent = falta;
  };

  /** Guarda a escolha, aplica o bônus ao personagem e atualiza os botões. */
  const atualizar = () => {
    dadosCache.bonus2 = mais2;
    dadosCache.bonus1 = mais1;
    aplicarBonus([[mais2, 2], [mais1, 1]]);
    marcar();
  };

  distEl.querySelectorAll('.bonus-opcao').forEach(botao => {
    botao.addEventListener('click', () => {
      const nome = botao.dataset.bonusAtributo;
      if (botao.parentElement.id === 'bonus-2') {
        mais2 = mais2 === nome ? '' : nome;
        if (mais1 === mais2) mais1 = '';
      } else {
        mais1 = mais1 === nome ? '' : nome;
      }
      atualizar();
    });
  });

  // Aplicar se já tinha seleção; vindo do modo +1/+1/+1, tira o bônus dele
  if (dadosCache.bonus2 || dadosCache.bonus1 || Object.keys(personagem.bonus_antecedente).length) atualizar();
  else marcar();
}

// ============================================================
// PASSO 4: ATRIBUTOS
// ============================================================
export function renderStepAtributos(el) {
  const metodos = [['standard', 'Padrão'], ['pointbuy', 'Pontos'], ['rolagem', '4d6'], ['manual', 'Manual']];
  const atual = dadosCache.attrMode || 'standard';

  el.innerHTML = `
    <div class="criador-atributos">
      <h3>Atributos e perícias</h3>
      <div class="criador-colunas">
        <div class="criador-principal">
          <div class="segmentado" role="radiogroup" aria-label="Método de distribuição">
            ${metodos.map(([valor, rotulo]) => `<label><input type="radio" name="attr-mode" value="${valor}" ${valor === atual ? 'checked' : ''}><span>${rotulo}</span></label>`).join('')}
          </div>
          <div id="attr-content"></div>
        </div>
        <div id="pericias-content" class="criador-lateral"></div>
      </div>
    </div>
  `;

  /** Desenha o método marcado e passa os valores guardados dele para o personagem. */
  const renderAttr = () => {
    const modo = document.querySelector('[name="attr-mode"]:checked')?.value || 'standard';
    dadosCache.attrMode = modo;
    aplicarMetodo();
    const attrEl = document.getElementById('attr-content');
    switch (modo) {
      case 'standard': renderStandardArray(attrEl); break;
      case 'pointbuy': renderPointBuy(attrEl); break;
      case 'rolagem': renderRolagem4d6(attrEl); break;
      case 'manual': renderManual(attrEl); break;
    }
  };

  el.querySelectorAll('[name="attr-mode"]').forEach(r => r.addEventListener('change', renderAttr));
  renderAttr();
  renderPericiasSeletor();
}

/** True se o atributo é primário da classe. */
function ehPrimario(key) {
  return Boolean(CLASSES_INFO[personagem.classe]?.atributo_primario?.includes(ATRIBUTOS_NOMES[key]));
}

/** Fim da instrução: atributo primário da classe, se ela informa, e o aviso do bônus do antecedente. */
function textoPrincipal() {
  const primario = CLASSES_INFO[personagem.classe]?.atributo_primario;
  const temBonus = Object.keys(personagem.bonus_antecedente || {}).length > 0;
  return (primario ? ` Principal do ${personagem.classe}: ${primario}.` : '')
    + (temBonus ? ' O bônus do antecedente já entra na soma.' : '');
}

/** Caixa de um atributo nos quatro métodos; `controle` e `extra` são HTML pronto.
 *  Sem `base`, mostra "sem valor" e o bônus, se houver. */
function caixaAtributoHtml({ key, base, bonus, primario, controle, extra = '' }) {
  const temValor = base !== null && base !== undefined;
  const total = temValor ? base + bonus : null;
  let conta = bonus ? `sem valor · +${bonus}` : 'sem valor';
  if (temValor) conta = bonus ? `${base} + ${bonus} = ${total}` : `total ${total}`;
  return `
    <div class="atributo-box ${primario ? 'destaque' : ''}" data-key="${key}">
      <div class="atributo-nome">${ATRIBUTOS_NOMES[key]}${primario ? ' *' : ''}</div>
      <div class="atributo-linha">${controle}</div>
      <div class="atributo-conta">${escHtml(conta)}</div>
      <div class="atributo-modificador">Modificador <span class="atributo-mod">${temValor ? fmtMod(calcMod(total)) : '–'}</span></div>
      ${extra}
    </div>`;
}

/** Grade das seis caixas; `dadosDe(key)` devolve base, controle e extra de cada uma. */
function gradeAtributosHtml(dadosDe) {
  return `<div class="atributos-grid">${ATRIBUTOS_KEYS.map(key => caixaAtributoHtml({
    key,
    bonus: personagem.bonus_antecedente[key] || 0,
    primario: ehPrimario(key),
    ...dadosDe(key),
  })).join('')}</div>`;
}

/** Passa para o personagem os valores guardados do método marcado e refaz os totais. */
function aplicarMetodo() {
  const { attrMode, stdAssign, pbValues, rolagemValores } = dadosCache;
  if (attrMode === 'manual') dadosCache.manualValores ??= { ...personagem.atributos_base };
  const valorDe = {
    standard: k => STANDARD_ARRAY[stdAssign?.[k]] ?? 10,
    pointbuy: k => pbValues?.[k] ?? 8,
    rolagem: k => rolagemValores?.[k] ?? 10,
    manual: k => dadosCache.manualValores[k] ?? 10,
  }[attrMode];
  ATRIBUTOS_KEYS.forEach(k => { personagem.atributos_base[k] = valorDe(k); });
  recalcularAtributos({ personagem });
}

// Seletor das perícias da classe.
//
// Fica DEPOIS do antecedente e da espécie de propósito: as duas perícias do
// antecedente são fixas (não são escolha) e em 63% das combinações classe x
// antecedente caem dentro da lista da classe. Escolher antes de conhecê-las
// produzia proficiência duplicada -- História vinda da classe e do Nobre ao
// mesmo tempo, com uma das duas escolhas da classe virando desperdício.
// Escolhendo aqui, com tudo já sabido, a lista só oferece o que ainda vale
// alguma coisa.
//
// O que garante que ainda sobram opções suficientes é a reserva feita nas
// escolhas livres (Habilidoso, Hábil, Memória Kenku) -- ver
// regraDoPopup em regras-criacao-troca.js. Sem ela esta lista podia esvaziar
// abaixo do exigido e o passo nunca validava: o beco sem saída que originou
// esta correção (Clérigo + Nobre + Habilidoso em Intuição e Religião deixava
// só Medicina para 2 escolhas).
function renderPericiasSeletor() {
  const info = CLASSES_INFO[personagem.classe];
  const el = document.getElementById('pericias-content');
  if (!el || !info) return;

  const nomes = PERICIAS.map(p => p.nome);
  const jaTem = periciasDeOutrasFontes();
  const disponiveis = (info.pericias_opcoes || nomes).filter(p => !jaTem.includes(p));
  const maxSel = info.num_pericias;
  dadosCache.pericias_classe_sel = [...new Set(dadosCache.pericias_classe_sel || [])]
    .filter(pericia => disponiveis.includes(pericia))
    .slice(0, maxSel);

  const frases = [
    ...origemDasPericias({ personagem, escolhas: dadosCache }, { escolhasEspecie: ESPECIES_ESCOLHAS, pericias: nomes }),
    `Cada perícia soma +${bonusProficiencia(personagem.nivel)} (bônus de proficiência).`,
  ];
  el.innerHTML = `
    <div class="pericias-cabecalho">
      <h4>Perícias da classe</h4>
      <span class="pericias-situacao" role="status"></span>
    </div>
    <div class="pericias-seletor escolha-proficiencia"></div>
    ${frases.map(frase => `<p class="pericias-origem">${escHtml(frase)}</p>`).join('')}
  `;

  const situacao = el.querySelector('.pericias-situacao');
  montarSeletor(el.querySelector('.pericias-seletor'), {
    opcoes: disponiveis.map(p => ({ ...cartao(p, 'pericia'), dados: { pericia: p } })),
    max: maxSel,
    selecionadas: dadosCache.pericias_classe_sel,
    busca: disponiveis.length > 12,
    aoMudar: (marcadas) => {
      // Ordem da lista, não dos cliques: a troca de classe corta o excedente por ela.
      dadosCache.pericias_classe_sel = disponiveis.filter(p => marcadas.includes(p));
      consolidarPericiasProficientes();
      situacao.textContent = `${marcadas.length} de ${maxSel}`;
    },
  });
}

// Rola 4d6 e descarta o menor dado
function rolar4d6() {
  const dados = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1);
  dados.sort((a, b) => a - b);
  const descartado = dados.shift(); // remove o menor
  return { total: dados.reduce((s, d) => s + d, 0), dados: [descartado, ...dados], descartado };
}

function renderRolagem4d6(el) {
  // Inicializar valores de rolagem se necessário
  if (!dadosCache.rolagemValores) {
    dadosCache.rolagemValores = {};
    dadosCache.rolagemDados = {};
  }
  dadosCache.rolagemDados ??= {};
  dadosCache.rolagemAssign ??= {};

  el.innerHTML = `
    <p class="atributos-instrucao">Role 4d6 para cada atributo e descarte o menor dado.${textoPrincipal()}</p>
    <div class="atributos-acoes">
      <button class="btn btn-sm btn-accent" id="btn-rolar-todos">Rolar Todos</button>
      <button class="btn btn-sm btn-secondary" id="btn-limpar-rolagem">Limpar</button>
    </div>
    ${gradeAtributosHtml(key => {
      const base = dadosCache.rolagemValores[key];
      const dados = dadosCache.rolagemDados[key]?.dados;
      return {
        base,
        controle: `<button class="btn btn-sm ${base !== undefined ? 'btn-secondary' : 'btn-primary'}" data-rolar-key="${key}">${base !== undefined ? 'Re-rolar' : 'Rolar'}</button>`,
        // O primeiro dado é o descartado (ver rolar4d6).
        extra: dados ? `<div class="atributo-dados">${dados.map((d, i) => `<span class="atributo-dado ${i === 0 ? 'descartado' : ''}">${escHtml(d)}</span>`).join('')}</div>` : '',
      };
    })}
  `;

  // Evento: rolar individual
  el.querySelectorAll('[data-rolar-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.rolarKey;
      const resultado = rolar4d6();
      dadosCache.rolagemValores[key] = resultado.total;
      dadosCache.rolagemDados[key] = resultado;
      aplicarMetodo();
      renderRolagem4d6(el);
    });
  });

  // Evento: rolar todos
  document.getElementById('btn-rolar-todos')?.addEventListener('click', () => {
    ATRIBUTOS_KEYS.forEach(key => {
      const resultado = rolar4d6();
      dadosCache.rolagemValores[key] = resultado.total;
      dadosCache.rolagemDados[key] = resultado;
    });
    aplicarMetodo();
    renderRolagem4d6(el);
  });

  // Evento: limpar
  document.getElementById('btn-limpar-rolagem')?.addEventListener('click', () => {
    dadosCache.rolagemValores = {};
    dadosCache.rolagemDados = {};
    dadosCache.rolagemAssign = {};
    aplicarMetodo();
    renderRolagem4d6(el);
  });
}

// Distribuicoes sugeridas de atributos padrao por classe.
// IMPORTANTE: os valores abaixo sao INDICES do STANDARD_ARRAY, nao os atributos finais.
// Mapeamento de indice -> valor: 0->15, 1->14, 2->13, 3->12, 4->10, 5->8.
// Exemplo: { forca: 0, destreza: 2 } significa Forca 15 e Destreza 13.
// Conforme tabela "Conjunto Padrao por Classe" do Livro do Jogador 2024 (cap.2)
const DISTRIBUICOES_SUGERIDAS = {
  'Bárbaro':    { forca: 0, destreza: 2, constituicao: 1, inteligencia: 4, sabedoria: 3, carisma: 5 },  // For15 Des13 Con14 Int10 Sab12 Car8
  'Bardo':      { forca: 5, destreza: 1, constituicao: 3, inteligencia: 2, sabedoria: 4, carisma: 0 },  // For8  Des14 Con12 Int13 Sab10 Car15
  'Bruxo':      { forca: 5, destreza: 1, constituicao: 2, inteligencia: 3, sabedoria: 4, carisma: 0 },  // For8  Des14 Con13 Int12 Sab10 Car15
  'Clérigo':    { forca: 1, destreza: 5, constituicao: 2, inteligencia: 4, sabedoria: 0, carisma: 3 },  // For14 Des8  Con13 Int10 Sab15 Car12
  'Druida':     { forca: 5, destreza: 3, constituicao: 1, inteligencia: 2, sabedoria: 0, carisma: 4 },  // For8  Des12 Con14 Int13 Sab15 Car10
  'Feiticeiro': { forca: 4, destreza: 2, constituicao: 1, inteligencia: 5, sabedoria: 3, carisma: 0 },  // For10 Des13 Con14 Int8  Sab12 Car15
  'Guardião':   { forca: 3, destreza: 0, constituicao: 2, inteligencia: 5, sabedoria: 1, carisma: 4 },  // For12 Des15 Con13 Int8  Sab14 Car10
  'Guerreiro':  { forca: 0, destreza: 1, constituicao: 2, inteligencia: 5, sabedoria: 4, carisma: 3 },  // For15 Des14 Con13 Int8  Sab10 Car12
  'Ladino':     { forca: 3, destreza: 0, constituicao: 2, inteligencia: 1, sabedoria: 4, carisma: 5 },  // For12 Des15 Con13 Int14 Sab10 Car8
  'Mago':       { forca: 5, destreza: 3, constituicao: 2, inteligencia: 0, sabedoria: 1, carisma: 4 },  // For8  Des12 Con13 Int15 Sab14 Car10
  'Monge':      { forca: 3, destreza: 0, constituicao: 2, inteligencia: 4, sabedoria: 1, carisma: 5 },  // For12 Des15 Con13 Int10 Sab14 Car8
  'Paladino':   { forca: 0, destreza: 4, constituicao: 2, inteligencia: 5, sabedoria: 3, carisma: 1 },  // For15 Des10 Con13 Int8  Sab12 Car14
  'Artífice':   { forca: 5, destreza: 2, constituicao: 1, inteligencia: 0, sabedoria: 3, carisma: 4 }   // For8  Des13 Con14 Int15 Sab12 Car10
};

function renderStandardArray(el) {
  dadosCache.stdAssign ??= {};
  const usados = Object.values(dadosCache.stdAssign);
  const valores = `${STANDARD_ARRAY.slice(0, -1).join(', ')} e ${STANDARD_ARRAY.at(-1)}`;

  el.innerHTML = `
    <p class="atributos-instrucao">Distribua ${valores}.${textoPrincipal()}</p>
    ${DISTRIBUICOES_SUGERIDAS[personagem.classe] ? `
      <button class="btn btn-accent btn-block atributos-sugestao" id="btn-dist-sugerida">Usar a sugestão para ${personagem.classe}</button>
    ` : ''}
    ${gradeAtributosHtml(key => {
      const assignIdx = dadosCache.stdAssign[key];
      return {
        base: assignIdx !== undefined ? STANDARD_ARRAY[assignIdx] : null,
        controle: `<select class="form-select" data-attr-key="${key}" aria-label="${ATRIBUTOS_NOMES[key]}">
          <option value="">--</option>
          ${STANDARD_ARRAY.map((v, i) => {
            const usado = usados.includes(i) && assignIdx !== i;
            return `<option value="${i}" ${usado ? 'disabled' : ''} ${assignIdx === i ? 'selected' : ''}>${v}</option>`;
          }).join('')}
        </select>`,
      };
    })}
  `;

  // Botão de distribuição sugerida
  document.getElementById('btn-dist-sugerida')?.addEventListener('click', () => {
    const dist = DISTRIBUICOES_SUGERIDAS[personagem.classe];
    if (!dist) return;
    dadosCache.stdAssign = { ...dist };
    aplicarMetodo();
    renderStandardArray(el);
  });

  el.querySelectorAll('[data-attr-key]').forEach(sel => {
    sel.addEventListener('change', () => {
      const key = sel.dataset.attrKey;
      if (sel.value === '') {
        delete dadosCache.stdAssign[key];
      } else {
        dadosCache.stdAssign[key] = parseInt(sel.value);
      }
      aplicarMetodo();
      renderStandardArray(el);
    });
  });
}

function renderPointBuy(el) {
  dadosCache.pbValues ??= {};
  ATRIBUTOS_KEYS.forEach(k => { dadosCache.pbValues[k] ??= 8; });

  const custoTotal = ATRIBUTOS_KEYS.reduce((sum, k) => sum + (POINT_BUY_CUSTOS[dadosCache.pbValues[k]] || 0), 0);
  const restante = POINT_BUY_TOTAL - custoTotal;

  el.innerHTML = `
    <p class="atributos-instrucao ${restante < 0 ? 'excedido' : ''}">Pontos restantes: <strong>${restante}</strong> de ${POINT_BUY_TOTAL}.${textoPrincipal()}</p>
    ${gradeAtributosHtml(key => {
      const base = dadosCache.pbValues[key];
      const nome = ATRIBUTOS_NOMES[key];
      return {
        base,
        controle: `<div class="counter">
          <button class="counter-btn" data-pb-key="${key}" data-dir="-1" aria-label="Diminuir ${nome}" ${base <= 8 ? 'disabled' : ''}>-</button>
          <span class="atributo-pontos">${escHtml(base)}</span>
          <button class="counter-btn" data-pb-key="${key}" data-dir="+1" aria-label="Aumentar ${nome}" ${base >= 15 ? 'disabled' : ''}>+</button>
        </div>`,
        extra: `<div class="atributo-custo">custo: ${POINT_BUY_CUSTOS[base] || 0}</div>`,
      };
    })}
  `;

  el.querySelectorAll('[data-pb-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.pbKey;
      const dir = parseInt(btn.dataset.dir);
      const newVal = dadosCache.pbValues[key] + dir;
      if (newVal < 8 || newVal > 15) return;
      dadosCache.pbValues[key] = newVal;
      aplicarMetodo();
      renderPointBuy(el);
    });
  });
}

/**
 * Grid de entrada manual dos seis atributos: um campo numerico por atributo,
 * para quem rolou os dados na mesa ou usa um sistema de geracao fora do app
 * (issue #13). O teto de cada campo e 20 MENOS o bonus de antecedente daquele
 * atributo -- o que mantem o invariante do livro (nenhum atributo passa de 20)
 * sem herdar o piso 3, que so fazia sentido para a faixa do 4d6.
 */
function renderManual(el) {
  // Teto por atributo: o bonus do antecedente ja esta decidido quando esta
  // tela abre (o passo do antecedente vem antes, ver wizard.js).
  const tetoDe = key => 20 - (personagem.bonus_antecedente[key] || 0);

  el.innerHTML = `
    <p class="atributos-instrucao">Digite seus valores (ex.: dados rolados na mesa), de 1 a 20 menos o bônus do antecedente.${textoPrincipal()}</p>
    ${gradeAtributosHtml(key => {
      const base = personagem.atributos_base[key];
      return {
        base,
        controle: `<input type="number" class="form-input" value="${escHtml(base)}" min="1" max="${tetoDe(key)}" data-manual-key="${key}" aria-label="${ATRIBUTOS_NOMES[key]}">`,
      };
    })}
  `;

  // Grava a cada tecla dentro dos limites; o blur normaliza o que ficou fora
  // e redesenha para o modificador e o total acompanharem.
  const gravar = (key, bruto) => {
    let val = parseInt(bruto, 10);
    if (isNaN(val)) val = 10;
    dadosCache.manualValores[key] = Math.max(1, Math.min(tetoDe(key), val));
    aplicarMetodo();
  };

  el.querySelectorAll('[data-manual-key]').forEach(inp => {
    // Campo que só recebeu o foco fica como está: acima do teto, ele é uma pendência do passo.
    let alterado = false;
    inp.addEventListener('input', () => {
      alterado = true;
      gravar(inp.dataset.manualKey, inp.value);
    });
    inp.addEventListener('blur', () => {
      if (!alterado) return;
      gravar(inp.dataset.manualKey, inp.value);
      renderManual(el);
    });
  });
}
