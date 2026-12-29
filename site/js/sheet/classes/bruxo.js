// ============================================================
// Progressao e recursos do Bruxo
//
// Consultado pela ficha, pelos descansos e pelas habilidades ativas.
// Extraido de site/js/pages/sheet.js sem alteracao de comportamento.
// ============================================================
import { atributoEfetivo } from '../../regras-atributos.js';
import { INVOCACOES_EM_INGLES, idiomaDaBusca, normalizarBusca } from '../../regras-busca-invocacoes.js';
import { comQuadrados } from '../../regras-distancia.js';
import { getMagiasClasse, getTalentos } from '../../db.js';
import { abrirModal, calcMod, escHtml, mdParaHtml, semAcento, toast } from '../../utils.js';
import { char, indiceMagiasCache, salvar } from '../estado.js';
import { renderFichaCompleta } from '../ficha.js';
import { achatarMagiasClasse, badgesMagiaRapidos, conjurarSemEspaco, marcaMagiaAtivaHtml } from '../magias.js';
import { abrirModalIniciadoEmMagiaFicha, sincronizarTalentosInvocacoes } from '../talentos.js';
import { gastarDadosVida, nivelNa, reservasDadosVida, temClasse } from '../../regras-multiclasse.js';
import { dadosDe } from '../contexto-classe.js';
import { montarSeletor } from '../../ui-opcoes.js';
import { carregarDadosEquipSheet } from '../../itens-seletor.js';
import { ehArmaDeAtaque } from '../../regras-ataque.js';
import { ORIGEM_PACTO_LAMINA, TIPOS_DANO_PACTO, armaDoPacto, armaEhMagica, conjurarArmaPacto, encerrarVinculoPacto, vincularArmaPacto } from '../../regras-pacto-lamina.js';
// recuperarUmEspaco/reservasDeEspacos/restaurarEspacosDePacto (Tarefa 4,
// sub-projeto 4, Ruling 11): os dois pontos deste arquivo que liam
// `char.espacos_magia[circulo]` direto, na forma antiga, passam a ler pelo
// acessador derivado -- o gasto de um Bruxo (classe única ou não) vive na
// fonte 'pacto', nunca em chaves de círculo direto no objeto.
import { gastarEspaco, recuperarUmEspaco, reservasDeEspacos, restaurarEspacosDePacto } from '../reservas-espacos.js';

// Os tres Pactos sao invocacoes misticas COMUNS no PHB 2024: aparecem na
// secao "Opcoes de Invocacoes Misticas" sem pre-requisito e sem nenhuma
// clausula de exclusividade entre elas (a caracteristica "Dadiva de Pacto"
// de 2014, que mandava escolher uma, nao existe mais). A lista existe apenas
// para destacar o grupo na tela e para ler os pre-requisitos que citam um
// pacto -- nunca para limitar a escolha a um deles.
const PACTOS = ['Pacto da Corrente', 'Pacto da Lâmina', 'Pacto do Tomo'];

// Quais pactos o personagem tem, na ordem canonica acima. Substituiu o campo
// unico `recursos.bruxo.pacto`: como os pactos sao invocacoes comuns, a fonte
// da verdade e o proprio array de invocacoes.
function pactosDe(invocacoes) {
  return PACTOS.filter(p => (invocacoes || []).some(i => (typeof i === 'string' ? i : i?.nome) === p));
}

function getProgressaoBruxo() {
  // temClasse/dadosDe/nivelNa: o portao e a leitura da tabela tem de ser
  // da classe Bruxo, mesmo quando ela nao e a inicial do personagem.
  const dados = dadosDe('Bruxo');
  if (!temClasse(char, 'Bruxo') || !dados?.tabela_caracteristicas) return null;
  const row = dados.tabela_caracteristicas.find(
    r => parseInt(r['Nível']) === (nivelNa(char, 'Bruxo') || 1));
  if (!row) return null;
  return {
    invocacoesMax: parseInt(row['Invocações']) || 0
  };
}

function getCirculosArcanumDesbloqueados() {
  // So e chamada por getEstadoRecursosBruxo (gated abaixo), entao o nivel
  // aqui e sempre o nivel na classe Bruxo.
  const nivel = nivelNa(char, 'Bruxo') || 1;
  const circulos = [];
  if (nivel >= 11) circulos.push(6);
  if (nivel >= 13) circulos.push(7);
  if (nivel >= 15) circulos.push(8);
  if (nivel >= 17) circulos.push(9);
  return circulos;
}

export function getEstadoRecursosBruxo() {
  if (!temClasse(char, 'Bruxo')) return null;
  if (!char.recursos) char.recursos = {};
  if (!char.recursos.bruxo) {
    char.recursos.bruxo = {
      astucia_usada: false,
      invocacoes: [],
      arcanum: {
        6: { magia: '', usado: false },
        7: { magia: '', usado: false },
        8: { magia: '', usado: false },
        9: { magia: '', usado: false }
      }
    };
  }

  if (!Array.isArray(char.recursos.bruxo.invocacoes)) char.recursos.bruxo.invocacoes = [];

  // Migracao: converter strings antigas para objetos {nome, truque?}
  char.recursos.bruxo.invocacoes = char.recursos.bruxo.invocacoes.map(inv => {
    if (typeof inv === 'string') return { nome: inv };
    if (inv && typeof inv === 'object' && inv.nome) return inv;
    return null;
  }).filter(Boolean);

  // Migracao: o campo unico `pacto` e resquicio das regras de 2014. Fichas
  // antigas podem te-lo preenchido sem que o pacto esteja entre as invocacoes;
  // ele e absorvido pelo array e depois removido, para que nada volte a ler um
  // pacto unico (era isso que fazia o segundo pacto sumir da tela).
  const pactoLegado = char.recursos.bruxo.pacto || '';
  const nomesInvocacoes = char.recursos.bruxo.invocacoes.map(i => i.nome);
  if (pactoLegado && PACTOS.includes(pactoLegado) && !nomesInvocacoes.includes(pactoLegado)) {
    char.recursos.bruxo.invocacoes.unshift({ nome: pactoLegado });
  }
  if ('pacto' in char.recursos.bruxo) delete char.recursos.bruxo.pacto;

  if (!char.recursos.bruxo.arcanum) {
    char.recursos.bruxo.arcanum = {
      6: { magia: '', usado: false },
      7: { magia: '', usado: false },
      8: { magia: '', usado: false },
      9: { magia: '', usado: false }
    };
  }

  // Usos limitados de invocações (voltam no Descanso Longo) e a página de
  // nomes do Presente dos Protetores.
  if (!char.recursos.bruxo.invocacoes_usos || typeof char.recursos.bruxo.invocacoes_usos !== 'object') {
    char.recursos.bruxo.invocacoes_usos = {};
  }
  if (typeof char.recursos.bruxo.invocacoes_usos.presente_profundezas !== 'boolean') {
    char.recursos.bruxo.invocacoes_usos.presente_profundezas = false;
  }
  if (typeof char.recursos.bruxo.invocacoes_usos.protetores !== 'boolean') {
    char.recursos.bruxo.invocacoes_usos.protetores = false;
  }
  if (!Array.isArray(char.recursos.bruxo.protetores_nomes)) char.recursos.bruxo.protetores_nomes = [];

  [6, 7, 8, 9].forEach(c => {
    if (!char.recursos.bruxo.arcanum[c]) {
      char.recursos.bruxo.arcanum[c] = { magia: '', usado: false };
    }
    if (typeof char.recursos.bruxo.arcanum[c].usado !== 'boolean') {
      char.recursos.bruxo.arcanum[c].usado = false;
    }
    if (typeof char.recursos.bruxo.arcanum[c].magia !== 'string') {
      char.recursos.bruxo.arcanum[c].magia = '';
    }
  });

  const progressao = getProgressaoBruxo() || { invocacoesMax: 0 };
  const circulosArcanum = getCirculosArcanumDesbloqueados();

  // Inicializar dados do Pacto do Tomo (truques e rituais escolhidos)
  if (!char.recursos.bruxo.pacto_tomo) {
    char.recursos.bruxo.pacto_tomo = { truques: [], rituais: [] };
  }
  if (!Array.isArray(char.recursos.bruxo.pacto_tomo.truques)) char.recursos.bruxo.pacto_tomo.truques = [];
  if (!Array.isArray(char.recursos.bruxo.pacto_tomo.rituais)) char.recursos.bruxo.pacto_tomo.rituais = [];

  // Inicializar recursos de subclasses do Bruxo
  if (!char.recursos.bruxo.subclasses) {
    char.recursos.bruxo.subclasses = {
      arquifada: { passos_feericos_usos_gastos: 0, fuga_nevoa_usada: false, defesas_sedutoras_usada: false },
      celestial: { luz_medicinal_dados_gastos: 0, vinganca_calcinante_usada: false },
      grande_antigo: { combatente_clarividente_usado: false },
      infero: { sorte_tenebroso_usos_gastos: 0, resistencia_infera_escolha: '', lancar_inferno_usado: false }
    };
  }
  const sub = char.recursos.bruxo.subclasses;
  if (!sub.arquifada) sub.arquifada = { passos_feericos_usos_gastos: 0, fuga_nevoa_usada: false, defesas_sedutoras_usada: false };
  if (!sub.celestial) sub.celestial = { luz_medicinal_dados_gastos: 0, vinganca_calcinante_usada: false };
  if (!sub.grande_antigo) sub.grande_antigo = { combatente_clarividente_usado: false };
  if (!sub.infero) sub.infero = { sorte_tenebroso_usos_gastos: 0, resistencia_infera_escolha: '', lancar_inferno_usado: false };
  if (typeof sub.arquifada.passos_feericos_usos_gastos !== 'number') sub.arquifada.passos_feericos_usos_gastos = 0;
  if (typeof sub.arquifada.fuga_nevoa_usada !== 'boolean') sub.arquifada.fuga_nevoa_usada = false;
  if (typeof sub.arquifada.defesas_sedutoras_usada !== 'boolean') sub.arquifada.defesas_sedutoras_usada = false;
  if (typeof sub.celestial.luz_medicinal_dados_gastos !== 'number') sub.celestial.luz_medicinal_dados_gastos = 0;
  if (typeof sub.celestial.vinganca_calcinante_usada !== 'boolean') sub.celestial.vinganca_calcinante_usada = false;
  if (typeof sub.grande_antigo.combatente_clarividente_usado !== 'boolean') sub.grande_antigo.combatente_clarividente_usado = false;
  if (typeof sub.infero.sorte_tenebroso_usos_gastos !== 'number') sub.infero.sorte_tenebroso_usos_gastos = 0;
  if (typeof sub.infero.lancar_inferno_usado !== 'boolean') sub.infero.lancar_inferno_usado = false;

  const nivel = nivelNa(char, 'Bruxo') || 1;
  const modCar = Math.max(1, calcMod(atributoEfetivo(char, 'carisma')));

  return {
    astuciaUsada: !!char.recursos.bruxo.astucia_usada,
    pactos: pactosDe(char.recursos.bruxo.invocacoes),
    invocacoes: char.recursos.bruxo.invocacoes,
    invocacoesMax: progressao.invocacoesMax,
    arcanum: char.recursos.bruxo.arcanum,
    circulosArcanum,
    // Beneficios passivos das invocacoes escolhidas (Mente Mistica, Visao
    // da Bruxa, Visao Diabolica, Presente das Profundezas). Lista vazia
    // quando nenhuma passiva foi escolhida -- a tela nao inventa bloco.
    invocacoesPassivas: extrairInvocacoesPassivasBruxo(char.recursos.bruxo.invocacoes),
    mestreMisticoAtivo: nivel >= 20,
    presenteProfundezasUsado: !!char.recursos.bruxo.invocacoes_usos.presente_profundezas,
    protetoresUsado: !!char.recursos.bruxo.invocacoes_usos.protetores,
    protetoresNomes: char.recursos.bruxo.protetores_nomes,
    pactoTomo: char.recursos.bruxo.pacto_tomo,
    nivel,
    modCar,
    subclasses: sub,
    // Arquifada
    passosFeericosMax: modCar,
    passosFeericosDisponiveis: Math.max(0, modCar - sub.arquifada.passos_feericos_usos_gastos),
    fugaNeVoaUsada: !!sub.arquifada.fuga_nevoa_usada,
    defesasSedutorasUsada: !!sub.arquifada.defesas_sedutoras_usada,
    // Celestial
    luzMedicinalDadosMax: 1 + nivel,
    luzMedicinalDadosDisponiveis: Math.max(0, (1 + nivel) - sub.celestial.luz_medicinal_dados_gastos),
    vingancaCalcinanteUsada: !!sub.celestial.vinganca_calcinante_usada,
    // Grande Antigo
    combatenteClarividenteUsado: !!sub.grande_antigo.combatente_clarividente_usado,
    // Ínfero
    sorteTenebrosoMax: modCar,
    sorteTenebrosoDisponiveis: Math.max(0, modCar - sub.infero.sorte_tenebroso_usos_gastos),
    resistenciaInferaEscolha: sub.infero.resistencia_infera_escolha || '',
    lancarInfernoUsado: !!sub.infero.lancar_inferno_usado
  };
}

/**
 * Devolve espacos de Magia de Pacto do Bruxo -- TODOS (`parcial=false`,
 * Descanso Curto/Longo, Classes.md:898) ou METADE arredondada para cima
 * (`parcial=true`, nivel 20 devolve TUDO -- a caracteristica "Reserva
 * Mistica" nao esta neste arquivo, mas a formula e a mesma que ja existia
 * aqui antes desta conversao).
 *
 * Convertido na Tarefa 4 (Ruling 11 do controlador): antes lia/escrevia
 * `char.espacos_magia[circulo]` direto -- na forma antiga, onde o gasto do
 * Bruxo (classe unica) vivia sob as proprias chaves de circulo. Na forma
 * nova, esse gasto vive em `char.espacos_magia.pacto`; usar
 * `reservasDeEspacos()`/`restaurarEspacosDePacto`/`recuperarUmEspaco`
 * (sheet/reservas-espacos.js) le e escreve pela fonte certa em vez de
 * assumir que TODO o campo pertence ao Bruxo (que so era verdade quando
 * multiclasse nao existia e o campo tinha uma fonte so).
 * @param {boolean} parcial
 * @returns {number} quantos espacos foram devolvidos de verdade.
 */
export function recuperarEspacosMagiaBruxo(parcial = false) {
  if (!temClasse(char, 'Bruxo')) return 0;
  const reservasPacto = reservasDeEspacos().filter(r => r.fonte === 'pacto');
  if (reservasPacto.length === 0) return 0;

  const usadosAntes = reservasPacto.reduce((acc, r) => acc + r.usados, 0);
  if (usadosAntes <= 0) return 0;

  if (!parcial) {
    restaurarEspacosDePacto(char);
    return usadosAntes;
  }

  const totalMax = reservasPacto.reduce((acc, r) => acc + r.total, 0);
  let recuperar = Math.ceil(totalMax / 2);
  if ((nivelNa(char, 'Bruxo') || 1) >= 20) recuperar = totalMax;
  recuperar = Math.min(recuperar, usadosAntes);

  let restante = recuperar;
  for (const r of reservasPacto.sort((a, b) => b.circulo - a.circulo)) {
    if (restante <= 0) break;
    if (r.usados <= 0) continue;
    const reduz = Math.min(r.usados, restante);
    for (let i = 0; i < reduz; i++) recuperarUmEspaco(char, 'pacto', r.circulo);
    restante -= reduz;
  }

  return recuperar - restante;
}

/** Invocações do texto do livro; vazio sem a classe Bruxo. */
export function extrairOpcoesInvocacoesBruxo() {
  if (!temClasse(char, 'Bruxo')) return [];
  // dadosDe('Bruxo') em vez de classeData: o texto que carrega a secao
  // "## Opções de Invocações Místicas" e o do bruxo.json. Com classeData, o
  // Bruxo nao inicial abria o modal de recursos com a lista vazia.
  const texto = dadosDe('Bruxo')?.texto_completo || '';
  const marcadorInicio = '## Opções de Invocações Místicas';
  const inicio = texto.indexOf(marcadorInicio);
  if (inicio < 0) return [];

  let secao = texto.slice(inicio + marcadorInicio.length);
  const fim = secao.indexOf('## Lista de Magias de Bruxo');
  if (fim >= 0) secao = secao.slice(0, fim);

  const opcoes = [];
  const regex = /###\s+([^\n]+)\n([\s\S]*?)(?=\n###\s+|$)/g;
  let match;
  while ((match = regex.exec(secao)) !== null) {
    const nome = (match[1] || '').trim();
    const corpo = match[2] || '';
    const prereqMatch = corpo.match(/\*Pré-requisitos?:\s*([^*]+)\*/i);
    const prerequisito = prereqMatch ? prereqMatch[1].trim() : '';
    const repetivel = /\*\*Repetível\.\*\*/i.test(corpo) || /Repetível\./i.test(corpo);
    // Extrair descricao limpa (sem linha de pre-requisito e sem marcador de repetivel)
    let descricao = corpo
      .replace(/\*Pré-requisitos?:\s*[^*]+\*/gi, '')
      .replace(/\*\*Repetível\.\*\*/gi, '')
      .replace(/Repetível\./gi, '')
      .replace(/^\s*\n/gm, '')
      .trim();
    if (nome) opcoes.push({ nome, prerequisito, repetivel, descricao });
  }

  return opcoes;
}

// Função legada removida - usar avaliarPrerequisitoInvocacaoBruxoComSel()

// Obtém magias disponíveis do Bruxo por círculo para Arcana Mística
async function obterMagiasArcanumPorCirculo(circulo) {
  const magiasClasseData = await getMagiasClasse('Bruxo');
  const todas = achatarMagiasClasse(magiasClasseData);
  return todas.filter(m => m.circulo === circulo).sort((a, b) => a.nome.localeCompare(b.nome));
}

/**
 * Popup com a descrição de uma invocação, aberto sobre o modal de recursos
 * do Bruxo. Usa uma sobreposição própria porque `abrirModal` substitui o
 * modal aberto e perderia a seleção em andamento.
 * @param {{nome: string, prerequisito?: string, descricao?: string}} opcao
 */
function abrirPopupInvocacao(opcao) {
  document.getElementById('inv-popup-sobreposicao')?.remove();
  const sobreposicao = document.createElement('div');
  sobreposicao.id = 'inv-popup-sobreposicao';
  sobreposicao.className = 'inv-popup-sobreposicao';
  sobreposicao.innerHTML = `
    <div class="inv-popup" role="dialog" aria-modal="true" aria-label="${opcao.nome}">
      <h3 style="margin:0 0 4px;font-size:1rem">${opcao.nome}</h3>
      ${opcao.prerequisito ? `<div style="font-size:0.75rem;color:var(--secondary);font-weight:600;margin-bottom:8px">${opcao.prerequisito}</div>` : ''}
      <div class="md-content" style="font-size:0.85rem">${mdParaHtml(opcao.descricao || 'Sem descrição disponível.')}</div>
      <div style="display:flex;justify-content:flex-end;margin-top:12px">
        <button class="btn btn-secondary" id="btn-fechar-inv-popup">Fechar</button>
      </div>
    </div>`;
  const fechar = () => sobreposicao.remove();
  sobreposicao.addEventListener('click', (e) => { if (e.target === sobreposicao) fechar(); });
  sobreposicao.querySelector('#btn-fechar-inv-popup').addEventListener('click', fechar);
  document.body.appendChild(sobreposicao);
}

export async function abrirModalRecursosBruxo() {
  if (!temClasse(char, 'Bruxo')) return;
  const estado = getEstadoRecursosBruxo();
  const opcoes = extrairOpcoesInvocacoesBruxo();
  const nivel = nivelNa(char, 'Bruxo') || 1;

  // Separar pactos das demais invocações (só para agrupar na tela)
  const invPactos = opcoes.filter(o => PACTOS.includes(o.nome));
  const invNormais = opcoes.filter(o => !PACTOS.includes(o.nome));

  // Estado atual: invocações selecionadas (incluindo pacto) — array para suportar repetíveis
  const invSelecionadas = [...estado.invocacoes];

  // Carregar magias para Arcana Mística (assíncrono)
  const magiasArcanum = {};
  for (const c of [6, 7, 8, 9]) {
    if (estado.circulosArcanum.includes(c)) {
      magiasArcanum[c] = await obterMagiasArcanumPorCirculo(c);
    }
  }

  // Funcao auxiliar para extrair nivel de pre-requisito
  function nivelPrereqInv(o) {
    const m = o.prerequisito.match(/N[ií]vel\s*(\d+)/i);
    return m ? parseInt(m[1]) : 0;
  }

  // Agrupar invocacoes por categoria de nivel
  const grupos = [
    { label: 'Pacto (Invocação de Nível 1)', items: invPactos },
    { label: 'Sem pré-requisito de nível', items: invNormais.filter(o => nivelPrereqInv(o) === 0) },
    { label: 'Nível 2+', items: invNormais.filter(o => { const n = nivelPrereqInv(o); return n >= 2 && n < 5; }) },
    { label: 'Nível 5+', items: invNormais.filter(o => { const n = nivelPrereqInv(o); return n >= 5 && n < 7; }) },
    { label: 'Nível 7+', items: invNormais.filter(o => { const n = nivelPrereqInv(o); return n >= 7 && n < 9; }) },
    { label: 'Nível 9+', items: invNormais.filter(o => { const n = nivelPrereqInv(o); return n >= 9 && n < 12; }) },
    { label: 'Nível 12+', items: invNormais.filter(o => { const n = nivelPrereqInv(o); return n >= 12 && n < 15; }) },
    { label: 'Nível 15+', items: invNormais.filter(o => nivelPrereqInv(o) >= 15) }
  ].filter(g => g.items.length > 0);

  // Contar ocorrencias de cada invocacao no array de objetos {nome, truque?}
  function contarInv(arr, nome) { return arr.filter(o => o.nome === nome).length; }
  // Extrair apenas nomes para validacao de pre-requisitos
  function nomesDoArr(arr) { return arr.map(o => o.nome); }

  // Invocacoes que requerem selecao de parametro extra (truque ou talento)
  // tipo: 'truque' ou 'talento' -> determina qual campo salvar no objeto e qual lista exibir
  const INV_PARAMETRO = {
    'Explosão Agonizante': { tipo: 'truque', campo: 'truque', desc: 'Truque de dano: +modificador de Carisma ao dano', placeholder: '-- Escolha um truque --' },
    'Explosão Repulsiva': { tipo: 'truque', campo: 'truque', desc: 'Truque com rolagem de ataque: empurra alvo 3m', placeholder: '-- Escolha um truque --' },
    'Lança Mística': { tipo: 'truque', campo: 'truque', desc: 'Truque de dano (alcance 3m+): aumenta alcance', placeholder: '-- Escolha um truque --' },
    'Lições dos Grandes Antigos': { tipo: 'talento', campo: 'talento', desc: 'Escolha um Talento de Origem', placeholder: '-- Escolha um talento --' }
  };

  // Talentos de Origem carregados do JSON (cache local)
  let talentosOrigemCache = null;
  async function obterTalentosOrigem() {
    if (talentosOrigemCache) return talentosOrigemCache;
    try {
      const data = await getTalentos();
      talentosOrigemCache = (data?.por_categoria?.['de Origem'] || []).map(t => t.nome).sort();
    } catch (e) {
      talentosOrigemCache = [];
    }
    return talentosOrigemCache;
  }

  // Obter truques conhecidos do personagem
  function obterTruquesParaSelecao() {
    const truques = (char.magias_conhecidas || []).filter(m => m.circulo === 0);
    return truques.map(m => m.nome).sort();
  }

  // Obter opcoes para o parametro de uma invocacao
  // Para talentos, filtra os ja escolhidos em outras instancias
  function obterOpcoesParametro(nomeInv, invArr, idxAtual) {
    const config = INV_PARAMETRO[nomeInv];
    if (!config) return [];
    if (config.tipo === 'truque') return obterTruquesParaSelecao();
    if (config.tipo === 'talento') {
      const lista = talentosOrigemCache || [];
      // Filtrar talentos ja escolhidos em OUTRAS instancias desta invocacao
      const jaEscolhidos = new Set();
      let count = 0;
      for (const inv of invArr) {
        if (inv.nome === nomeInv) {
          if (count !== idxAtual && inv.talento) jaEscolhidos.add(inv.talento);
          count++;
        }
      }
      return lista.filter(t => !jaEscolhidos.has(t));
    }
    return [];
  }

  /** Card de uma invocação; `mostrarIngles` inclui o nome em inglês que casou com a busca. */
  function renderCard(o, invArr, mostrarIngles = false) {
    const qtd = contarInv(invArr, o.nome);
    const sel = qtd > 0;
    const validacao = avaliarPrerequisitoInvocacaoBruxoComSel(o.prerequisito, new Set(nomesDoArr(invArr)));
    const bloqueado = !validacao.ok && !sel;
    const ehPacto = PACTOS.includes(o.nome);
    const configParam = INV_PARAMETRO[o.nome] || null;
    // Pre-requisito resumido
    let preResumo = '';
    if (o.prerequisito && !ehPacto) {
      preResumo = o.prerequisito.replace(/Bruxo\s*/gi, '').replace(/ou superior/gi, '+');
    }
    // Seletor de parametro para invocacoes que requerem escolha (truque ou talento)
    let paramHtml = '';
    if (configParam && sel) {
      const instancias = invArr.filter(i => i.nome === o.nome);
      paramHtml = instancias.map((inst, idx) => {
        const selVal = inst[configParam.campo] || '';
        const opcoesDisp = obterOpcoesParametro(o.nome, invArr, idx);
        return `
          <div style="margin-top:4px;padding-top:4px;border-top:1px dashed var(--border-light)" data-inv-param-wrapper="${o.nome}" data-inv-param-idx="${idx}">
            <label style="font-size:0.6rem;color:var(--text-muted);display:block">${configParam.desc}${qtd > 1 ? ` (#${idx+1})` : ''}</label>
            <select class="form-select" style="font-size:0.7rem;padding:2px 4px;margin-top:2px" data-inv-param-sel="${o.nome}" data-inv-param-selidx="${idx}" data-inv-param-campo="${configParam.campo}">
              <option value="">${configParam.placeholder}</option>
              ${opcoesDisp.map(t => `<option value="${escHtml(t)}" ${selVal === t ? 'selected' : ''}>${escHtml(t)}</option>`).join('')}
            </select>
          </div>`;
      }).join('');
    }
    return `
      <div class="opcao-card ${sel ? 'selecionada' : ''} ${bloqueado ? 'bloqueada' : ''} ${ehPacto ? 'magia-dominio' : ''}"
           data-inv-card="${o.nome}" style="${bloqueado ? 'opacity:0.35;cursor:not-allowed;' : ''};position:relative">
        <div style="display:flex;align-items:center;gap:6px">
          <span class="opcao-check" data-inv-toggle="${o.nome}" style="cursor:pointer;flex-shrink:0"></span>
          <div style="flex:1;min-width:0">
            <div class="opcao-nome" data-inv-info="${o.nome}" style="cursor:pointer">${ehPacto ? '<span class="badge-dominio">&#9733;</span> ' : ''}${o.nome}${qtd > 1 ? ` <span class="badge" style="font-size:0.6rem;background:var(--accent);color:#fff">x${qtd}</span>` : ''}</div>
            <div class="opcao-resumo">
              ${preResumo ? `<span style="font-size:0.65rem">${preResumo}</span>` : ''}
              ${o.repetivel ? '<span style="font-size:0.65rem;color:var(--accent)">Repetivel</span>' : ''}
            </div>
            ${mostrarIngles ? `<div style="font-size:0.65rem;color:var(--text-muted)">Em inglês: ${escHtml(INVOCACOES_EM_INGLES[o.nome])}</div>` : ''}
          </div>
        </div>
        ${paramHtml}
      </div>`;
  }

  function buildInvocacoesHtml(invArr) {
    let html = '';
    html += `<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px">
      Selecionadas: <strong>${invArr.length}</strong> / ${estado.invocacoesMax}
      ${invArr.length > estado.invocacoesMax ? '<span style="color:var(--danger)"> (excedido!)</span>' : ''}
    </div>`;
    for (const grupo of grupos) {
      html += `<div style="font-size:0.75rem;font-weight:700;color:var(--secondary);margin:10px 0 4px">${grupo.label}</div>`;
      html += `<div class="opcao-grid densa">${grupo.items.map(o => renderCard(o, invArr)).join('')}</div>`;
    }
    return html;
  }

  // Arcana Mística HTML
  let arcanumHtml = '';
  if (estado.circulosArcanum.length > 0 || nivel >= 11) {
    arcanumHtml += '<div class="section-divider"><span>Arcana Mística</span></div>';
    for (const c of [6, 7, 8, 9]) {
      const desbloqueado = estado.circulosArcanum.includes(c);
      const dado = estado.arcanum[c] || { magia: '', usado: false };
      const magias = magiasArcanum[c] || [];
      arcanumHtml += `
        <div class="form-group" style="opacity:${desbloqueado ? 1 : 0.5}">
          <label class="form-label">${c}º Círculo ${desbloqueado ? '' : '(Bloqueado)'}</label>
          ${desbloqueado ? `
            <select class="form-select" id="bruxo-arcanum-${c}">
              <option value="">-- Selecione uma magia --</option>
              ${magias.map(m => `<option value="${m.nome}" ${dado.magia === m.nome ? 'selected' : ''}>${m.nome}</option>`).join('')}
            </select>
          ` : `
            <select class="form-select" disabled>
              <option value="">Desbloqueado no nível ${c === 6 ? 11 : c === 7 ? 13 : c === 8 ? 15 : 17}</option>
            </select>
          `}
        </div>`;
    }
  }

  abrirModal('Recursos do Bruxo', `
    <div class="section-divider"><span>Invocaçoes Misticas</span></div>
    <div class="search-box" style="margin-bottom:8px"><input type="text" id="busca-inv-bruxo" placeholder="Buscar invocação..." class="form-input"></div>
    <div id="bruxo-inv-grid" style="max-height:55vh;overflow-y:auto"></div>
    ${arcanumHtml}
  `,
  '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-salvar-bruxo-recursos">Salvar</button>');

  // Estado mutável das selecionadas (array para repetíveis)
  const gridEl = document.getElementById('bruxo-inv-grid');

  function renderGrid() {
    const termo = normalizarBusca(document.getElementById('busca-inv-bruxo')?.value);
    if (termo.length >= 2) {
      const gruposFiltrados = grupos.map(g => ({
        ...g,
        items: g.items.filter(o => idiomaDaBusca(o.nome, termo))
      })).filter(g => g.items.length > 0);
      let html = `<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px">
        Selecionadas: <strong>${invSelecionadas.length}</strong> / ${estado.invocacoesMax}
      </div>`;
      for (const grupo of gruposFiltrados) {
        html += `<div style="font-size:0.75rem;font-weight:700;color:var(--secondary);margin:10px 0 4px">${grupo.label}</div>`;
        html += `<div class="opcao-grid densa">${grupo.items.map(o => renderCard(o, invSelecionadas, idiomaDaBusca(o.nome, termo) === 'en')).join('')}</div>`;
      }
      if (!gruposFiltrados.length) html += '<div style="color:var(--text-muted);text-align:center;padding:16px">Nenhuma invocação encontrada.</div>';
      gridEl.innerHTML = html;
    } else {
      gridEl.innerHTML = buildInvocacoesHtml(invSelecionadas);
    }
    attachInvToggleListeners();
  }

  function attachInvToggleListeners() {
    // Toggle de selecao ao clicar no checkbox
    gridEl.querySelectorAll('[data-inv-toggle]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const nome = el.dataset.invToggle;
        const opcao = opcoes.find(o => o.nome === nome);
        if (!opcao) return;

        const qtdAtual = contarInv(invSelecionadas, nome);
        if (qtdAtual > 0) {
          // Desselecionar (remover uma ocorrencia)
          const idx = invSelecionadas.findIndex(o => o.nome === nome);
          if (idx >= 0) invSelecionadas.splice(idx, 1);
        } else {
          // Validar pre-requisito
          const validacao = avaliarPrerequisitoInvocacaoBruxoComSel(opcao.prerequisito, new Set(nomesDoArr(invSelecionadas)));
          if (!validacao.ok) {
            toast(`Pré-requisito não atendido: ${validacao.motivo}`, 'error');
            return;
          }
          if (invSelecionadas.length >= estado.invocacoesMax) {
            toast(`Limite de ${estado.invocacoesMax} invocações atingido.`, 'error');
            return;
          }
          // Pactos entram como qualquer outra invocacao: escolher um nao
          // desmarca outro (PHB 2024 nao limita a um pacto).
          invSelecionadas.push({ nome });
        }
        renderGrid();
      });
    });

    // Para repetiveis: adicionar botao +1 ao card
    gridEl.querySelectorAll('[data-inv-card]').forEach(el => {
      const nome = el.dataset.invCard;
      const opcao = opcoes.find(o => o.nome === nome);
      if (!opcao?.repetivel) return;
      const qtd = contarInv(invSelecionadas, nome);
      if (qtd >= 1) {
        const metaDiv = el.querySelector('.opcao-resumo');
        if (metaDiv) {
          const addBtn = document.createElement('span');
          addBtn.style.cssText = 'font-size:0.7rem;cursor:pointer;padding:1px 6px;border:1px solid var(--accent);border-radius:4px;color:var(--accent);margin-left:4px';
          addBtn.textContent = '+1';
          addBtn.title = 'Adicionar outra ocorrência (Repetível)';
          addBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (invSelecionadas.length >= estado.invocacoesMax) {
              toast(`Limite de ${estado.invocacoesMax} invocações atingido.`, 'error');
              return;
            }
            invSelecionadas.push({ nome });
            renderGrid();
          });
          metaDiv.appendChild(addBtn);
        }
      }
    });

    // Clicar no nome da invocacao abre o popup com a descricao
    gridEl.querySelectorAll('[data-inv-info]').forEach(nomeEl => {
      nomeEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const opcao = opcoes.find(o => o.nome === nomeEl.dataset.invInfo);
        if (opcao) abrirPopupInvocacao(opcao);
      });
    });

    // Listeners dos selects de parametro (truque ou talento)
    gridEl.querySelectorAll('[data-inv-param-sel]').forEach(sel => {
      sel.addEventListener('click', (e) => e.stopPropagation());
      sel.addEventListener('change', (e) => {
        e.stopPropagation();
        const nome = sel.dataset.invParamSel;
        const idx = parseInt(sel.dataset.invParamSelidx);
        const campo = sel.dataset.invParamCampo;
        let count = 0;
        for (let i = 0; i < invSelecionadas.length; i++) {
          if (invSelecionadas[i].nome === nome) {
            if (count === idx) {
              const novoObj = { ...invSelecionadas[i] };
              if (sel.value) { novoObj[campo] = sel.value; }
              else { delete novoObj[campo]; }
              invSelecionadas[i] = novoObj;
              if (campo === 'talento') renderGrid();
              break;
            }
            count++;
          }
        }
      });
    });
  }

  // Pre-carregar talentos de origem (para Licoes dos Grandes Antigos)
  await obterTalentosOrigem();

  renderGrid();

  // Busca
  document.getElementById('busca-inv-bruxo')?.addEventListener('input', () => renderGrid());

  // Salvar
  document.getElementById('btn-salvar-bruxo-recursos')?.addEventListener('click', () => {
    const invFinais = invSelecionadas.map(o => ({...o}));

    // Os pactos ficam no proprio array de invocacoes -- nao ha campo separado.
    char.recursos.bruxo.invocacoes = invFinais;

    // Salvar Arcana Mística
    [6, 7, 8, 9].forEach(c => {
      const desbloqueado = estado.circulosArcanum.includes(c);
      if (!desbloqueado) {
        char.recursos.bruxo.arcanum[c] = { magia: '', usado: false };
      } else {
        const magia = (document.getElementById(`bruxo-arcanum-${c}`)?.value || '').trim();
        const usadoAntes = !!char.recursos.bruxo.arcanum[c]?.usado;
        char.recursos.bruxo.arcanum[c] = { magia, usado: usadoAntes };
      }
    });

    const novosTalentos = sincronizarTalentosInvocacoes();

    salvar();
    window.fecharModal();
    renderFichaCompleta();

    // Se ganhou Iniciado em Magia via invocação (possivelmente mais de uma vez), abrir fluxo de escolha em cadeia
    const qtdNovoIM = novosTalentos.filter(t => t === 'Iniciado em Magia').length;
    if (qtdNovoIM > 0) {
      abrirModalIniciadoEmMagiaFicha(qtdNovoIM);
    }
  });
}

// Modal para gerenciar truques e rituais do Pacto do Tomo
export function abrirModalPactoDoTomo() {
  if (!temClasse(char, 'Bruxo')) return;
  const estado = getEstadoRecursosBruxo();
  if (!estado || !estado.pactos.includes('Pacto do Tomo')) return;

  const tomoData = estado.pactoTomo || { truques: [], rituais: [] };
  const truquesSel = [...tomoData.truques]; // [{nome, classe}]
  const rituaisSel = [...tomoData.rituais]; // [{nome, classe}]

  // Filtrar truques de TODAS as classes que o personagem ainda nao tem preparados
  const truquesJaPreparados = new Set((char.magias_conhecidas || []).filter(m => m.circulo === 0).map(m => m.nome));
  const todosTruquesIndice = indiceMagiasCache.filter(m => m.circulo === 0);
  // Filtrar rituais de 1o circulo de TODAS as classes (magias com "Ritual" no tempo_conjuracao e que o personagem nao tem)
  const jaPreparados = new Set((char.magias_preparadas || []).map(m => m.nome));
  const todosRituais1 = indiceMagiasCache.filter(m =>
    m.circulo === 1 &&
    m.tempo_conjuracao && /ritual/i.test(m.tempo_conjuracao)
  );

  // Listar todas as classes disponveis nos truques/rituais
  const classesComTruques = [...new Set(todosTruquesIndice.flatMap(m => m.classes || []))].sort();
  const classesComRituais = [...new Set(todosRituais1.flatMap(m => m.classes || []))].sort();

  function renderTruquesGrid(filtroClasse) {
    let itens = todosTruquesIndice;
    if (filtroClasse) itens = itens.filter(m => (m.classes || []).includes(filtroClasse));
    return itens.sort((a, b) => a.nome.localeCompare(b.nome)).map(m => {
      const sel = truquesSel.find(t => t.nome === m.nome);
      const jaTem = truquesJaPreparados.has(m.nome) && !sel;
      const cheio = truquesSel.length >= 3 && !sel;
      return `
        <div class="opcao-card ${sel ? 'selecionada' : ''} ${cheio || jaTem ? 'bloqueada' : ''}"
             data-tomo-truque="${m.nome}" data-tomo-truque-classes="${(m.classes || []).join(',')}"
             style="${cheio || jaTem ? 'opacity:0.35;cursor:not-allowed;' : 'cursor:pointer;'}">
          <span class="opcao-check"></span>
          <div class="opcao-nome" style="font-size:0.75rem">${m.nome}</div>
          <div class="opcao-resumo"><span style="font-size:0.6rem">${(m.classes || []).join(', ')}</span></div>
        </div>`;
    }).join('');
  }

  function renderRituaisGrid(filtroClasse) {
    let itens = todosRituais1;
    if (filtroClasse) itens = itens.filter(m => (m.classes || []).includes(filtroClasse));
    return itens.sort((a, b) => a.nome.localeCompare(b.nome)).map(m => {
      const sel = rituaisSel.find(r => r.nome === m.nome);
      const jaTem = jaPreparados.has(m.nome) && !sel;
      const cheio = rituaisSel.length >= 2 && !sel;
      return `
        <div class="opcao-card ${sel ? 'selecionada' : ''} ${cheio || jaTem ? 'bloqueada' : ''}"
             data-tomo-ritual="${m.nome}" data-tomo-ritual-classes="${(m.classes || []).join(',')}"
             style="${cheio || jaTem ? 'opacity:0.35;cursor:not-allowed;' : 'cursor:pointer;'}">
          <span class="opcao-check"></span>
          <div class="opcao-nome" style="font-size:0.75rem">${m.nome}</div>
          <div class="opcao-resumo"><span style="font-size:0.6rem">${(m.classes || []).join(', ')} | Ritual</span></div>
        </div>`;
    }).join('');
  }

  function renderConteudo() {
    const filtroTruque = document.getElementById('tomo-filtro-classe-truque')?.value || '';
    const filtroRitual = document.getElementById('tomo-filtro-classe-ritual')?.value || '';
    return `
      <div class="section-divider"><span>Truques do Livro das Sombras (${truquesSel.length}/3)</span></div>
      <div style="margin-bottom:6px">
        <select class="form-select" id="tomo-filtro-classe-truque" style="font-size:0.75rem;padding:3px 6px">
          <option value="">Todas as classes</option>
          ${classesComTruques.map(c => `<option value="${c}" ${filtroTruque === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="opcao-grid densa" id="tomo-truques-grid" style="max-height:25vh;overflow-y:auto">${renderTruquesGrid(filtroTruque)}</div>

      <div class="section-divider"><span>Rituais de 1o Círculo (${rituaisSel.length}/2)</span></div>
      <div style="margin-bottom:6px">
        <select class="form-select" id="tomo-filtro-classe-ritual" style="font-size:0.75rem;padding:3px 6px">
          <option value="">Todas as classes</option>
          ${classesComRituais.map(c => `<option value="${c}" ${filtroRitual === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="opcao-grid densa" id="tomo-rituais-grid" style="max-height:25vh;overflow-y:auto">${renderRituaisGrid(filtroRitual)}</div>
    `;
  }

  abrirModal('Livro das Sombras - Pacto do Tomo', `<div id="tomo-conteudo">${renderConteudo()}</div>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-salvar-tomo">Salvar</button>');

  function attachTomoListeners() {
    // Filtros
    document.getElementById('tomo-filtro-classe-truque')?.addEventListener('change', () => {
      document.getElementById('tomo-conteudo').innerHTML = renderConteudo();
      attachTomoListeners();
    });
    document.getElementById('tomo-filtro-classe-ritual')?.addEventListener('change', () => {
      document.getElementById('tomo-conteudo').innerHTML = renderConteudo();
      attachTomoListeners();
    });

    // Toggle truques
    document.querySelectorAll('[data-tomo-truque]').forEach(el => {
      el.addEventListener('click', () => {
        const nome = el.dataset.tomoTruque;
        const classes = el.dataset.tomoTruqueClasses || '';
        const idx = truquesSel.findIndex(t => t.nome === nome);
        if (idx >= 0) {
          truquesSel.splice(idx, 1);
        } else {
          if (truquesSel.length >= 3) {
            toast('Limite de 3 truques do Livro das Sombras atingido.', 'error');
            return;
          }
          truquesSel.push({ nome, classe: classes.split(',')[0] || '' });
        }
        document.getElementById('tomo-conteudo').innerHTML = renderConteudo();
        attachTomoListeners();
      });
    });

    // Toggle rituais
    document.querySelectorAll('[data-tomo-ritual]').forEach(el => {
      el.addEventListener('click', () => {
        const nome = el.dataset.tomoRitual;
        const classes = el.dataset.tomoRitualClasses || '';
        const idx = rituaisSel.findIndex(r => r.nome === nome);
        if (idx >= 0) {
          rituaisSel.splice(idx, 1);
        } else {
          if (rituaisSel.length >= 2) {
            toast('Limite de 2 rituais do Livro das Sombras atingido.', 'error');
            return;
          }
          rituaisSel.push({ nome, classe: classes.split(',')[0] || '' });
        }
        document.getElementById('tomo-conteudo').innerHTML = renderConteudo();
        attachTomoListeners();
      });
    });
  }

  attachTomoListeners();

  document.getElementById('btn-salvar-tomo')?.addEventListener('click', () => {
    char.recursos.bruxo.pacto_tomo = {
      truques: [...truquesSel],
      rituais: [...rituaisSel]
    };
    salvar();
    window.fecharModal();
    renderFichaCompleta();
  });
}

// Avalia pré-requisito contra as invocações do selSet (não do char salvo)
function avaliarPrerequisitoInvocacaoBruxoComSel(prerequisito, selSet) {
  if (!prerequisito) return { ok: true, motivo: '' };
  let ok = true;
  const motivos = [];
  const texto = prerequisito;

  const nivelMatch = texto.match(/Bruxo\s*N[ií]vel\s*(\d+)/i);
  if (nivelMatch) {
    const nivelMin = parseInt(nivelMatch[1]);
    if ((nivelNa(char, 'Bruxo') || 1) < nivelMin) {
      ok = false;
      motivos.push(`requer nível ${nivelMin}`);
    }
  }

  // Pacto exigido: basta TER a invocação entre as selecionadas. Antes daqui
  // saía um pacto único (`PACTOS.find`), e quem levasse dois via a segunda
  // dependência recusada -- com Corrente e Lâmina, Lâmina Sedenta acusava
  // "requer Pacto da Lâmina".
  for (const pacto of PACTOS) {
    if (new RegExp(pacto, 'i').test(texto) && !selSet.has(pacto)) {
      ok = false;
      motivos.push(`requer ${pacto}`);
    }
  }

  // Invocações que requerem outra invocação (ex: Lâmina Devoradora requer Lâmina Sedenta)
  if (/Lâmina Sedenta/i.test(texto) && !selSet.has('Lâmina Sedenta')) {
    ok = false;
    motivos.push('requer Lâmina Sedenta');
  }

  return { ok, motivo: motivos.join(', ') };
}

/** Encerra o vínculo da arma do Pacto da Lâmina (a conjurada some do inventário) e atualiza a ficha. */
export function encerrarVinculoArmaPacto() {
  if (!temClasse(char, 'Bruxo') || !armaDoPacto(char)) return;
  const desfeita = encerrarVinculoPacto(char);
  salvar();
  renderFichaCompleta();
  if (desfeita) toast('Arma conjurada desfeita.', 'info');
}

/**
 * Popup da arma do Pacto da Lâmina: cards das armas mágicas corpo a corpo do inventário (vincular) ou do
 * catálogo Simples e Marcial (conjurar), mais o tipo de dano. Confirmar grava e redesenha a ficha.
 */
export async function abrirModalArmaPacto() {
  if (!temClasse(char, 'Bruxo')) return;
  const estado = getEstadoRecursosBruxo();
  if (!estado || !estado.pactos.includes('Pacto da Lâmina')) return;
  const dadosEquip = await carregarDadosEquipSheet();
  const catalogo = (dadosEquip.armas || []).filter(a => /corpo a corpo/i.test(a.categoria || ''));
  const resumoArma = (d) => `${d?.dano || '—'} | ${d?.propriedades || '—'}`;

  const atual = armaDoPacto(char);
  let modo = 'vincular';
  let selecionada = atual ? String(char.inventario.indexOf(atual)) : null;
  let tipoDano = atual?.dados?.tipo_dano_pacto || '';

  /** Opções do seletor conforme o modo: armas corpo a corpo do inventário ou do catálogo. */
  const opcoesDoModo = () => (modo === 'vincular'
    ? char.inventario
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => ehArmaDeAtaque(item) && armaEhMagica(item) && item.dados && !/dist/i.test(item.dados.categoria || ''))
      .map(({ item, idx }) => ({ id: String(idx), nome: item.nome, resumo: resumoArma(item.dados) }))
    : catalogo.map(a => ({
      id: a.nome, nome: a.nome, resumo: resumoArma(a),
      tags: [/marciai/i.test(a.categoria) ? 'Marcial' : 'Simples'],
    })));

  /** Redesenha o corpo do popup: botão de modo, lista de cards e cards do tipo de dano. */
  const desenhar = () => {
    const corpo = document.getElementById('pacto-lamina-corpo');
    if (!corpo) return;
    const danos = [{ id: '', nome: 'Normal' }, ...TIPOS_DANO_PACTO.map(t => ({ id: t, nome: t }))];
    corpo.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
        <strong style="font-size:0.8rem">${modo === 'vincular' ? 'Vincular uma arma mágica do inventário' : 'Conjurar uma arma'}</strong>
        ${modo === 'vincular'
    ? '<button class="btn btn-sm btn-secondary" data-pacto-lamina-acao="conjurar">Conjurar arma</button>'
    : '<button class="btn btn-sm btn-secondary" data-pacto-lamina-acao="vincular">Voltar ao inventário</button>'}
      </div>
      ${modo === 'vincular' && !opcoesDoModo().length ? '<div class="text-muted" data-pacto-lamina-vazio style="font-size:0.75rem;margin-bottom:6px">Nenhuma arma mágica corpo a corpo no inventário. Use "Conjurar arma" ou adicione uma arma mágica ao inventário.</div>' : ''}
      <div id="pacto-lamina-lista"></div>
      <div class="section-divider"><span>Tipo de dano</span></div>
      <div class="opcao-grid densa">
        ${danos.map(d => `<div class="opcao-card ${d.id === tipoDano ? 'selecionada' : ''}" data-pacto-dano="${escHtml(d.id)}" style="cursor:pointer"><span class="opcao-check"></span><div class="opcao-nome" style="font-size:0.75rem">${escHtml(d.nome)}</div></div>`).join('')}
      </div>`;
    montarSeletor(document.getElementById('pacto-lamina-lista'), {
      opcoes: opcoesDoModo(),
      selecionadas: selecionada ? [selecionada] : [],
      max: 1,
      busca: modo === 'conjurar',
      aoMudar: (ids) => { selecionada = ids[0] || null; },
    });
    corpo.querySelector('[data-pacto-lamina-acao="conjurar"]')?.addEventListener('click', () => { modo = 'conjurar'; selecionada = null; desenhar(); });
    corpo.querySelector('[data-pacto-lamina-acao="vincular"]')?.addEventListener('click', () => { modo = 'vincular'; selecionada = null; desenhar(); });
    corpo.querySelectorAll('[data-pacto-dano]').forEach(card => card.addEventListener('click', () => {
      tipoDano = card.dataset.pactoDano;
      corpo.querySelectorAll('[data-pacto-dano]').forEach(c => c.classList.toggle('selecionada', c === card));
    }));
  };

  abrirModal('Arma do Pacto', '<div id="pacto-lamina-corpo"></div>',
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-confirmar-arma-pacto">Confirmar</button>');
  desenhar();

  document.getElementById('btn-confirmar-arma-pacto')?.addEventListener('click', () => {
    if (!selecionada) { toast('Escolha uma arma.', 'error'); return; }
    let item = null;
    const anterior = armaDoPacto(char);
    const anteriorConjurada = anterior?.origem?.tipo === ORIGEM_PACTO_LAMINA;
    if (modo === 'vincular') {
      item = char.inventario[Number(selecionada)];
      if (!vincularArmaPacto(char, item)) { toast('Só uma arma mágica pode ser vinculada.', 'error'); return; }
    } else {
      const arma = catalogo.find(a => a.nome === selecionada);
      if (!arma) return;
      item = conjurarArmaPacto(char, arma);
    }
    if (!item) return;
    if (tipoDano) item.dados.tipo_dano_pacto = tipoDano;
    else delete item.dados.tipo_dano_pacto;
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    if (anteriorConjurada && anterior !== item) toast('Arma conjurada desfeita.', 'info');
    if (modo === 'conjurar' && !item.equipado) toast('Sem mãos livres: a arma conjurada ficou desequipada.', 'info');
  });
}

// Renderiza a secao de Dadivas do Pacto dentro da area de magias (somente Bruxo)
export function renderSecaoPactoBruxo() {
  if (!temClasse(char, 'Bruxo')) return '';
  const estado = getEstadoRecursosBruxo();
  if (!estado) return '';
  // Um bloco por pacto: quem leva dois vê as dádivas dos dois.
  const pactos = estado.pactos;

  // O corpo é montado sem moldura: as invocações que concedem magia, truque
  // modificado ou talento valem sem Pacto, então a seção existe quando há
  // qualquer conteúdo e não só quando há pacto.
  let html = '';

  if (pactos.includes('Pacto da Corrente')) {
    html += `
      <div class="magia-item magia-dominio" data-pacto-dadivas="Pacto da Corrente" style="border-left:3px solid var(--secondary)">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="magia-nome"><span class="badge-dominio">&#9733;</span> Convocar Familiar</div>
            <div style="font-size:0.7rem;color:var(--text-muted)">Conjuração | Ação | 1 hora | 9 metros</div>
            <div style="font-size:0.65rem;color:var(--secondary);font-weight:600;margin-top:1px">Pacto da Corrente (sem gastar espaço de magia)</div>
          </div>
          <button class="btn btn-sm btn-primary" data-conjurar-pacto="Convocar Familiar" data-conjurar-pacto-circ="1">Conjurar</button>
        </div>
        <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">
          Formas especiais: Cobra Peconhenta, Diabrete, Esfinge Maravilhosa, Esqueleto, Pseudodragao, Quasit, Slaad Girino, Sprite.
          <br>Ao executar acao Atacar, voce pode renunciar um ataque para que o familiar ataque como Reacao.
        </div>
      </div>`;
  }

  if (pactos.includes('Pacto da Lâmina')) {
    const armaPacto = armaDoPacto(char);
    const tipoDanoPacto = armaPacto?.dados?.tipo_dano_pacto;
    html += `
      <div class="magia-item magia-dominio" data-pacto-dadivas="Pacto da Lâmina" style="border-left:3px solid var(--secondary)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
          <div>
            <div class="magia-nome"><span class="badge-dominio">&#9733;</span> Arma de Pacto</div>
            <div style="font-size:0.65rem;color:var(--secondary);font-weight:600;margin-top:1px">Pacto da Lamina</div>
            <div style="font-size:0.72rem;margin-top:2px" data-arma-pacto-atual>Arma do pacto: ${armaPacto ? `<strong>${escHtml(armaPacto.nome)}</strong>${tipoDanoPacto ? ` (dano ${escHtml(tipoDanoPacto)})` : ''}` : 'nenhuma'}</div>
          </div>
          <div class="no-print" style="display:flex;gap:4px">
            <button class="btn btn-sm btn-secondary" data-pacto-lamina-acao="abrir">Arma do pacto</button>
            ${armaPacto ? '<button class="btn btn-sm btn-secondary" data-pacto-lamina-acao="encerrar">Encerrar vínculo</button>' : ''}
          </div>
        </div>
        <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">
          <strong>Ação Bônus:</strong> Conjurar arma Corpo a Corpo (Simples ou Marcial) ou vincular-se a uma arma mágica.
          <br>Usa modificador de Carisma para ataque e dano (em vez de Forca/Destreza).
          <br>Pode causar dano Necrotico, Psiquico ou Radiante (ou o tipo normal).
          <br>Pode usar a arma como Foco de Conjuracao.
        </div>
      </div>`;
  }

  if (pactos.includes('Pacto do Tomo')) {
    const tomoData = estado.pactoTomo || { truques: [], rituais: [] };
    // Circulo do slot de pacto do Bruxo (o unico circulo onde ele tem
    // espacos) -- pela reserva derivada (Tarefa 4), nao mais
    // Object.keys(char.espacos_magia), cujas chaves viraram 'conjuracao'/
    // 'pacto' e nao numeros de circulo.
    const reservaPacto = reservasDeEspacos().find(r => r.fonte === 'pacto');
    const circuloPacto = reservaPacto ? String(reservaPacto.circulo) : '1';
    const slotEsgotado = reservaPacto ? reservaPacto.disponiveis <= 0 : true;
    // Detectar conflitos: magias do Tomo que o personagem ja possui por outros meios
    const truquesConhecidos = new Set((char.magias_conhecidas || []).filter(m => m.circulo === 0).map(m => m.nome));
    const magiasPreparadas = new Set((char.magias_preparadas || []).map(m => m.nome));
    const truquesConflito = tomoData.truques.filter(t => truquesConhecidos.has(t.nome));
    const rituaisConflito = tomoData.rituais.filter(r => magiasPreparadas.has(r.nome));
    const temConflito = truquesConflito.length > 0 || rituaisConflito.length > 0;

    html += `
      <div class="magia-item magia-dominio" data-pacto-dadivas="Pacto do Tomo" style="border-left:3px solid var(--secondary)">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="magia-nome"><span class="badge-dominio">&#9733;</span> Livro das Sombras</div>
            <div style="font-size:0.65rem;color:var(--secondary);font-weight:600;margin-top:1px">Pacto do Tomo</div>
          </div>
          <button class="btn btn-sm btn-secondary no-print" data-pacto-tomo-gerenciar="1">Gerenciar</button>
        </div>
        <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px">
          3 truques de qualquer classe + 2 magias de 1o circulo com marcador Ritual (de qualquer classe).
          <br>Funciona como Foco de Conjuracao. Reaparece ao final de Descanso Curto ou Longo.
        </div>
        ${temConflito ? `
          <div class="info-box warning" style="font-size:0.65rem;margin-top:6px;padding:4px 8px">
            Conflito: as magias do Livro devem ser magias que voce ainda nao tem preparadas.
            Abra "Gerenciar" para substituir: ${escHtml([...truquesConflito.map(t => t.nome), ...rituaisConflito.map(r => r.nome)].join(', '))}.
          </div>
        ` : ''}
        ${tomoData.truques.length > 0 ? `
          <div style="margin-top:6px">
            <div style="font-size:0.7rem;font-weight:700;color:var(--secondary)">Truques do Livro das Sombras:</div>
            ${tomoData.truques.map(t => {
              const conflito = truquesConhecidos.has(t.nome);
              const marca = marcaMagiaAtivaHtml(t.nome);
              return `
              <div class="magia-item${marca.classe}" data-magia-nome="${escHtml(t.nome)}" data-magia-circ="0" style="margin:2px 0;padding:4px 8px;border-left:2px solid ${conflito ? 'var(--danger)' : 'var(--accent)'};cursor:pointer">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <div>
                    <div class="magia-nome" style="font-size:0.8rem">${escHtml(t.nome)} <span style="font-size:0.6rem;color:var(--text-muted)">(${escHtml(t.classe || '?')})</span>${conflito ? ' <span style="font-size:0.6rem;color:var(--danger);font-weight:700">Duplicado</span>' : ''}</div>
                    ${t.nome ? badgesMagiaRapidos(t.nome) : ''}
                    ${marca.selo}
                  </div>
                  <div class="no-print" style="display:flex;align-items:center;gap:4px;flex-shrink:0">
                    ${marca.encerrar}
                    <button class="btn btn-sm btn-primary" data-conjurar-pacto="${escHtml(t.nome)}" data-conjurar-pacto-circ="0" style="font-size:0.7rem">Conjurar</button>
                  </div>
                </div>
                <div class="magia-desc" style="margin-top:4px;font-size:0.78rem;color:var(--text-muted)"></div>
              </div>`;
            }).join('')}
          </div>
        ` : ''}
        ${tomoData.rituais.length > 0 ? `
          <div style="margin-top:6px">
            <div style="font-size:0.7rem;font-weight:700;color:var(--secondary)">Rituais do Livro das Sombras:</div>
            ${tomoData.rituais.map(r => {
              const conflito = magiasPreparadas.has(r.nome);
              const marca = marcaMagiaAtivaHtml(r.nome);
              return `
              <div class="magia-item${marca.classe}" data-magia-nome="${escHtml(r.nome)}" data-magia-circ="1" style="margin:2px 0;padding:4px 8px;border-left:2px solid ${conflito ? 'var(--danger)' : 'var(--accent)'};cursor:pointer">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <div>
                    <div class="magia-nome" style="font-size:0.8rem">${escHtml(r.nome)} <span style="font-size:0.6rem;color:var(--text-muted)">(${escHtml(r.classe || '?')}) - Ritual</span>${conflito ? ' <span style="font-size:0.6rem;color:var(--danger);font-weight:700">Duplicado</span>' : ''}</div>
                    ${r.nome ? badgesMagiaRapidos(r.nome) : ''}
                    ${marca.selo}
                  </div>
                  <div class="no-print" style="display:flex;gap:4px;flex-shrink:0">
                    ${marca.encerrar}
                    <button class="btn btn-sm ${slotEsgotado ? 'btn-secondary' : 'btn-primary'}" data-conjurar="${escHtml(r.nome)}" data-conj-circ="${circuloPacto}" style="font-size:0.7rem" ${slotEsgotado ? 'disabled style="font-size:0.7rem;opacity:0.5;cursor:not-allowed"' : ''}>Conjurar (${circuloPacto}o)</button>
                    <button class="btn btn-sm btn-secondary" data-conjurar-pacto="${escHtml(r.nome)}" data-conjurar-pacto-circ="1" style="font-size:0.7rem">Ritual</button>
                  </div>
                </div>
                <div class="magia-desc" style="margin-top:4px;font-size:0.78rem;color:var(--text-muted)"></div>
              </div>`;
            }).join('')}
          </div>
        ` : ''}
      </div>`;
  }

  // Mostrar truques modificados por invocacoes (Explosao Agonizante, Repulsiva, Lanca Mistica)
  const INV_TRUQUE_DISPLAY = {
    'Explosão Agonizante': { cor: 'var(--danger)' },
    'Explosão Repulsiva': { cor: 'var(--accent)' },
    'Lança Mística': { cor: 'var(--secondary)' }
  };
  const truquesModificados = [];
  for (const inv of estado.invocacoes) {
    const nomeInv = typeof inv === 'string' ? inv : inv.nome;
    const truque = inv?.truque;
    const info = INV_TRUQUE_DISPLAY[nomeInv];
    if (info && truque) {
      truquesModificados.push({ invocacao: nomeInv, truque, efeito: rotuloEfeitoInvocacaoTruque(nomeInv, truque), ...info });
    }
  }
  if (truquesModificados.length > 0) {
    html += '<div style="margin-top:8px">';
    html += '<div style="font-size:0.7rem;font-weight:700;color:var(--secondary);margin-bottom:4px">Truques Modificados por Invocações:</div>';
    for (const tm of truquesModificados) {
      html += `
        <div class="magia-item" style="margin:2px 0;padding:4px 8px;border-left:3px solid ${tm.cor}">
          <div class="magia-nome" style="font-size:0.8rem">${escHtml(tm.truque)} <span style="font-size:0.6rem;font-weight:700;color:${tm.cor}">[${escHtml(tm.invocacao)}]</span></div>
          <div style="font-size:0.65rem;color:var(--text-muted)">${escHtml(tm.efeito)}</div>
        </div>`;
    }
    html += '</div>';
  }

  // Mostrar talentos obtidos via invocacoes (Licoes dos Grandes Antigos)
  const talentosViaInvocacao = [];
  for (const inv of estado.invocacoes) {
    const nomeInv = typeof inv === 'string' ? inv : inv.nome;
    const talento = inv?.talento;
    if (semAcento(nomeInv) === semAcento('Lições dos Grandes Antigos') && talento) {
      talentosViaInvocacao.push({ invocacao: nomeInv, talento });
    }
  }
  if (talentosViaInvocacao.length > 0) {
    html += '<div style="margin-top:8px">';
    html += '<div style="font-size:0.7rem;font-weight:700;color:var(--secondary);margin-bottom:4px">Talentos via Invocações:</div>';
    for (const ti of talentosViaInvocacao) {
      html += `
        <div class="magia-item" style="margin:2px 0;padding:4px 8px;border-left:3px solid var(--accent)">
          <div class="magia-nome" style="font-size:0.8rem">${escHtml(ti.talento)} <span style="font-size:0.6rem;color:var(--text-muted)">(Talento de Origem)</span></div>
          <div style="font-size:0.65rem;color:var(--text-muted)">${escHtml(ti.invocacao)}</div>
        </div>`;
    }
    html += '</div>';
  }

  // Mostrar invocacoes que concedem magias (exceto pactos)
  const invocacoesComMagia = extrairInvocacoesMagicasBruxo(estado.invocacoes);
  if (invocacoesComMagia.length > 0) {
    html += '<div style="margin-top:8px">';
    html += '<div style="font-size:0.7rem;font-weight:700;color:var(--secondary);margin-bottom:4px">Magias via Invocações:</div>';
    for (const inv of invocacoesComMagia) {
      const infoMagia = indiceMagiasCache?.find(m => m.nome === inv.magia);
      const circ = infoMagia?.circulo ?? 1;
      // Invocação com uso limitado: desabilita o botão depois do uso.
      const limite = REGRAS_CONJURACAO_INVOCACAO[semAcento(inv.invocacao)] || {};
      const gasto = limite.usoChave === 'presente_profundezas' && estado.presenteProfundezasUsado;
      const nota = gasto ? 'uso gasto até o Descanso Longo'
        : limite.usoChave ? '1 uso grátis por Descanso Longo'
        : limite.condicao ? 'exige Meia-luz ou Escuridão' : 'sem gastar espaco';
      const marca = marcaMagiaAtivaHtml(inv.magia);
      html += `
        <div class="magia-item${marca.classe}" data-magia-nome="${escHtml(inv.magia)}" data-magia-circ="${circ}" style="margin:2px 0;padding:4px 8px;border-left:2px solid var(--secondary);cursor:pointer">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <div class="magia-nome" style="font-size:0.8rem">${escHtml(inv.magia)}</div>
              ${inv.magia ? badgesMagiaRapidos(inv.magia) : ''}
              ${marca.selo}
              <div style="font-size:0.6rem;color:var(--text-muted)">${escHtml(inv.invocacao)} (${nota})</div>
            </div>
            <div class="no-print" style="display:flex;align-items:center;gap:4px;flex-shrink:0">
              ${marca.encerrar}
              <button class="btn btn-sm btn-primary" data-conjurar-pacto="${escHtml(inv.magia)}" data-conjurar-pacto-inv="${escHtml(inv.invocacao)}" data-conjurar-pacto-circ="${circ}" style="font-size:0.7rem${gasto ? ';opacity:0.5;cursor:not-allowed' : ''}" ${gasto ? 'disabled' : ''}>Conjurar</button>
            </div>
          </div>
          <div class="magia-desc" style="margin-top:4px;font-size:0.78rem;color:var(--text-muted)"></div>
        </div>`;
    }
    html += '</div>';
  }

  if (!html) return '';
  const titulo = pactos.length ? `Dadivas do Pacto - ${pactos.join(' + ')}` : 'Invocações Místicas';
  return `<details data-details-id="invocacoes-bruxo" style="margin-bottom:8px;border-left:3px solid var(--secondary);padding-left:8px">
    <summary style="font-weight:700;cursor:pointer;padding:6px 0;border-bottom:1px solid var(--border-light);color:var(--secondary)">${titulo}</summary>
    <div style="padding-top:6px">${html}</div></details>`;
}

/**
 * Invocacoes Misticas PURAMENTE PASSIVAS: sem escolha, sem acao, sem
 * recurso a gastar -- o beneficio simplesmente vale o tempo todo.
 *
 * Ate este conserto NAO EXISTIA mecanismo de invocacao-vira-bonus. A unica
 * invocacao com efeito ligado era "Licoes dos Grandes Antigos" (concede
 * talento, sheet/talentos.js) e as duas Laminas (sheet/combate.js); todo o
 * resto era texto exibido. Mente Mistica e o caso do relato: ela nao
 * concede magia nenhuma, concede Vantagem -- e o jogador nao tinha onde
 * ler isso.
 *
 * SO AS PASSIVAS ENTRAM AQUI. As que concedem MAGIA vivem em
 * MAPA_INVOCACOES_MAGIA (abaixo) e ja tem botao proprio de conjurar; as
 * que exigem escolha (Explosao Agonizante, Lanca Mistica) marcam o truque
 * na secao Magias; as que dao acao (Olhar de Duas Mentes, Punicao Mistica)
 * sao texto de caracteristica. Misturar as quatro familias numa lista so
 * faria a tela prometer o que o app nao faz.
 *
 * "Presente das Profundezas" aparece nas DUAS listas de proposito: o livro
 * lhe da uma parte passiva (respirar sob a agua e Deslocamento de Natacao)
 * e uma magia (Respirar na Agua). Sao dois beneficios, nao um repetido.
 *
 * A chave e comparada por `semAcento`, como MAPA_INVOCACOES_MAGIA.
 */
const INVOCACOES_PASSIVAS = {
  'Mente Mistica': 'Vantagem em salvaguardas de Constituição para manter a Concentração.',
  'Visao da Bruxa': 'Visão Verdadeira com alcance de 9 metros.',
  'Visao Diabolica': 'Enxerga normalmente em Meia-luz e Escuridão (mágicas ou não) até 36 metros.',
  'Presente das Profundezas': 'Respira debaixo d’água e tem Deslocamento de Natação igual ao seu Deslocamento.',
};

/**
 * Beneficios passivos das invocacoes que o personagem escolheu.
 *
 * @param {Array<string|{nome: string}>} invocacoesSelecionadas
 * @returns {Array<{invocacao: string, efeito: string}>} Uma entrada por
 *   invocacao passiva presente, na ordem em que o jogador as escolheu.
 */
function extrairInvocacoesPassivasBruxo(invocacoesSelecionadas) {
  const resultado = [];
  for (const inv of invocacoesSelecionadas || []) {
    const nomeInv = typeof inv === 'string' ? inv : inv?.nome;
    if (!nomeInv) continue;
    const invNorm = semAcento(nomeInv);
    for (const [nomeMap, efeito] of Object.entries(INVOCACOES_PASSIVAS)) {
      if (semAcento(nomeMap) === invNorm) resultado.push({ invocacao: nomeInv, efeito });
    }
  }
  return resultado;
}

// Extrai invocacoes que concedem magias sem gastar espaco de magia
function extrairInvocacoesMagicasBruxo(invocacoesSelecionadas) {
  // Mapa de invocacoes que concedem magias conhecidas (nome_invocacao -> magia_concedida)
  // A CHAVE (nome da invocacao) e comparada por `semAcento`, entao pode
  // continuar sem acento. O VALOR, nao: ele e o nome usado para achar a
  // magia no catalogo (`indiceMagiasCache.find(m => m.nome === ...)`, logo
  // abaixo) e para conjurar de verdade. Tres valores estavam sem acento e
  // nao existiam no catalogo -- a busca falhava calada e o circulo caia no
  // fallback 1, entao Levitacao (2o) e Respirar na Agua (3o) apareciam como
  // 1o circulo. Os nomes abaixo sao os do catalogo, caractere por caractere.
  const MAPA_INVOCACOES_MAGIA = {
    'Armadura de Sombras': 'Armadura Arcana',
    'Mascara das Muitas Faces': 'Disfarçar-se',
    'Visoes Nebulosas': 'Imagem Silenciosa',
    'Salto Sobrenatural': 'Salto',
    'Passo Ascendente': 'Levitação',
    'Mestre das Infindaveis Formas': 'Alterar-se',
    'Uno com as Sombras': 'Invisibilidade',
    'Presente das Profundezas': 'Respirar na Água',
    'Visoes de Reinos Distantes': 'Olho Arcano',
    'Lamento das Sepulturas': 'Falar com Mortos',
    'Vigor Infero': 'Vitalidade Vazia'
  };
  const resultado = [];
  for (const inv of invocacoesSelecionadas) {
    // Suporta tanto string quanto objeto {nome, truque?}
    const nomeInv = typeof inv === 'string' ? inv : inv.nome;
    const invNorm = semAcento(nomeInv);
    for (const [nomeMap, magia] of Object.entries(MAPA_INVOCACOES_MAGIA)) {
      if (semAcento(nomeMap) === invNorm) {
        resultado.push({ invocacao: nomeInv, magia });
      }
    }
  }
  return resultado;
}
// ============================================================
// Invocações Místicas com regra própria (uso limitado, condição, ação)
// ============================================================

/**
 * Regras que a conjuração grátis de uma invocação carrega além de "sem
 * espaço". A chave é o nome da invocação sem acento e em minúsculas.
 * - usoChave: o livro limita a um uso por Descanso Longo (campo em
 *   `recursos.bruxo.invocacoes_usos`).
 * - pvTempMaximo: PV temporários sem rolar o dado (Vigor Ínfero: 2d4+4
 *   no máximo).
 * - condicao: exigência confirmada pelo jogador antes de conjurar.
 */
export const REGRAS_CONJURACAO_INVOCACAO = {
  'presente das profundezas': { usoChave: 'presente_profundezas' },
  'vigor infero': { pvTempMaximo: 12 },
  'uno com as sombras': {
    condicao: 'Você precisa estar em uma área de Meia-luz ou Escuridão para conjurar Invisibilidade com esta invocação.',
  },
};

/**
 * Texto do efeito de uma invocação que modifica um truque, com os números
 * do personagem.
 * @param {string} nomeInv Nome da invocação.
 * @param {string} truque Truque escolhido.
 * @returns {string} Efeito em texto curto.
 */
export function rotuloEfeitoInvocacaoTruque(nomeInv, truque) {
  const chave = semAcento(nomeInv);
  if (chave === 'explosao agonizante') {
    const mod = calcMod(atributoEfetivo(char, 'carisma'));
    return `${mod >= 0 ? '+' : '−'}${Math.abs(mod)} ao dano (modificador de Carisma)`;
  }
  if (chave === 'explosao repulsiva') return 'Ao atingir criatura Grande ou menor: empurra até 3 m para longe';
  if (chave === 'lanca mistica') {
    const extra = 9 * (nivelNa(char, 'Bruxo') || 1);
    const info = (indiceMagiasCache || []).find((m) => m.nome === truque);
    const base = parseFloat(String(info?.alcance || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*metros/i)?.[1]);
    return comQuadrados(Number.isFinite(base)
      ? `Alcance ${String(base).replace('.', ',')} m → ${String(base + extra).replace('.', ',')} m`
      : `Alcance +${extra} m`);
  }
  return '';
}

/**
 * Descrição de uma invocação no texto do livro.
 * @param {string} nome Nome da invocação.
 * @returns {string} Markdown, ou '' se não achar.
 */
export function descricaoInvocacaoBruxo(nome) {
  const op = extrairOpcoesInvocacoesBruxo().find((o) => semAcento(o.nome) === semAcento(nome));
  if (!op) return '';
  return `${op.prerequisito ? `*Pré-requisito: ${op.prerequisito}*\n\n` : ''}${op.descricao}`;
}

/** Rola um dado de `faces` faces. */
function rolarD(faces) {
  return 1 + Math.floor(Math.random() * faces);
}

/**
 * Conjura a magia concedida por uma invocação, aplicando a regra própria dela
 * (confirmação de condição, uso limitado, PV temporários máximos).
 * @param {string} nomeInvocacao Invocação que concede a magia.
 * @param {string} magia Nome da magia.
 * @param {number} circulo Círculo da magia.
 */
export function conjurarPorInvocacao(nomeInvocacao, magia, circulo) {
  const regra = REGRAS_CONJURACAO_INVOCACAO[semAcento(nomeInvocacao)] || {};
  const estado = getEstadoRecursosBruxo();
  if (regra.usoChave && estado?.presenteProfundezasUsado) {
    toast(`${nomeInvocacao}: o uso grátis já foi gasto até o Descanso Longo.`, 'error');
    return;
  }
  const executar = () => {
    conjurarSemEspaco(magia, circulo, `${magia} conjurada (via ${nomeInvocacao}, sem gastar espaço).`, () => {
      if (regra.usoChave) char.recursos.bruxo.invocacoes_usos[regra.usoChave] = true;
      if (regra.pvTempMaximo) char.pv_temporario = Math.max(char.pv_temporario || 0, regra.pvTempMaximo);
      salvar();
      renderFichaCompleta();
      toast(regra.pvTempMaximo
        ? `${magia} conjurada: ${regra.pvTempMaximo} PV Temporários (máximo do dado).`
        : `${magia} conjurada (via ${nomeInvocacao}, sem gastar espaço).`, 'success');
    }, null, regra.pvTempMaximo ? { valor_pv: regra.pvTempMaximo } : null);
  };
  if (!regra.condicao) { executar(); return; }
  abrirModal(nomeInvocacao, `<p>${regra.condicao}</p>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>'
    + '<button class="btn btn-primary" id="btn-confirmar-condicao-invocacao">Estou na penumbra ou no escuro</button>');
  document.getElementById('btn-confirmar-condicao-invocacao')?.addEventListener('click', () => {
    window.fecharModal();
    executar();
  });
}

/**
 * Punição Mística (Pacto da Lâmina): gasta um espaço de Magia de Pacto e
 * rola 1d8 + 1d8 por círculo do espaço, de dano Energético.
 */
export function usarPunicaoMistica() {
  if (!temClasse(char, 'Bruxo')) return;
  const reserva = reservasDeEspacos()
    .filter((r) => r.fonte === 'pacto' && r.disponiveis > 0)
    .sort((a, b) => a.circulo - b.circulo)[0];
  if (!reserva) {
    toast('Sem espaço de Magia de Pacto disponível para a Punição Mística.', 'error');
    return;
  }
  const dados = 1 + reserva.circulo;
  abrirModal('Punição Mística', `
    <p>Uma vez por turno, ao atingir uma criatura com a arma de pacto, gaste um espaço de Magia de Pacto (${reserva.circulo}º círculo).</p>
    <p><strong>Dano extra:</strong> ${dados}d8 Energético (1d8 + 1d8 por círculo). O alvo pode ficar Caído se for Enorme ou menor.</p>`,
  '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>'
  + '<button class="btn btn-primary" id="btn-confirmar-punicao-mistica">Gastar espaço e rolar</button>');
  document.getElementById('btn-confirmar-punicao-mistica')?.addEventListener('click', () => {
    if (!gastarEspaco(char, 'pacto', reserva.circulo)) {
      window.fecharModal();
      toast('Sem espaço de Magia de Pacto disponível para a Punição Mística.', 'error');
      return;
    }
    const rolagens = Array.from({ length: dados }, () => rolarD(8));
    const total = rolagens.reduce((s, n) => s + n, 0);
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    abrirModal('Punição Mística', `
      <p><strong>${total} de dano Energético</strong> (${dados}d8: ${rolagens.join(' + ')}).</p>
      <p>O alvo fica Caído se for Enorme ou menor. Espaço de Pacto gasto: ${reserva.circulo}º círculo.</p>`,
    '<button class="btn btn-primary" onclick="fecharModal()">Fechar</button>');
  });
}

/**
 * Sorvedouro de Vida (Pacto da Lâmina): 1d6 de dano extra (Necrótico,
 * Psíquico ou Radiante) e, opcionalmente, gasta um Dado de Vida para
 * recuperar PV igual ao resultado mais o modificador de Constituição
 * (mínimo 1).
 */
export function usarSorvedouroVida() {
  if (!temClasse(char, 'Bruxo')) return;
  const dadosVida = reservasDadosVida(char).filter((r) => r.disponiveis > 0);
  const opcoesDado = dadosVida.map((r) => `<option value="${r.faces}">d${r.faces} (${r.disponiveis} disponível(is))</option>`).join('');
  abrirModal('Sorvedouro de Vida', `
    <p>Uma vez por turno, ao atingir uma criatura com a arma de pacto: 1d6 de dano extra.</p>
    <div class="form-group"><label class="form-label">Tipo de dano</label>
      <select class="form-select" id="sorvedouro-tipo">
        <option>Necrótico</option><option>Psíquico</option><option>Radiante</option>
      </select></div>
    ${dadosVida.length ? `
      <div class="form-group"><label class="form-label">
        <input type="checkbox" id="sorvedouro-curar"> Gastar um Dado de Vida para recuperar PV</label>
        <select class="form-select" id="sorvedouro-dado" style="margin-top:4px">${opcoesDado}</select></div>
    ` : '<p style="color:var(--text-muted);font-size:0.8rem">Sem Dados de Vida disponíveis para a cura.</p>'}`,
  '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>'
  + '<button class="btn btn-primary" id="btn-confirmar-sorvedouro">Rolar</button>');
  document.getElementById('btn-confirmar-sorvedouro')?.addEventListener('click', () => {
    const tipo = document.getElementById('sorvedouro-tipo')?.value || 'Necrótico';
    const curar = !!document.getElementById('sorvedouro-curar')?.checked;
    const faces = parseInt(document.getElementById('sorvedouro-dado')?.value, 10);
    const dano = rolarD(6);
    let cura = '';
    if (curar && Number.isFinite(faces) && gastarDadosVida(char, faces, 1) === 1) {
      const rolagem = rolarD(faces);
      const modCon = calcMod(atributoEfetivo(char, 'constituicao'));
      const ganho = Math.max(1, rolagem + modCon);
      const pvMax = char.pv_max_override || char.pv_max;
      const antes = char.pv_atual;
      char.pv_atual = Math.min(pvMax, (char.pv_atual || 0) + ganho);
      cura = `<p><strong>Cura:</strong> d${faces} = ${rolagem} ${modCon >= 0 ? '+' : '−'} ${Math.abs(modCon)} (Constituição) = ${ganho} PV (${antes} → ${char.pv_atual}).</p>`;
    }
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    abrirModal('Sorvedouro de Vida', `<p><strong>${dano} de dano ${tipo}</strong> (1d6).</p>${cura}`,
      '<button class="btn btn-primary" onclick="fecharModal()">Fechar</button>');
  });
}

/**
 * Presente dos Protetores (Pacto do Tomo): página de nomes com capacidade
 * igual ao modificador de Carisma (mínimo 1).
 */
export function abrirModalProtetores() {
  if (!temClasse(char, 'Bruxo')) return;
  const estado = getEstadoRecursosBruxo();
  if (!estado) return;
  const max = estado.modCar;
  const desenhar = () => {
    const nomes = char.recursos.bruxo.protetores_nomes;
    const corpo = document.getElementById('protetores-corpo');
    if (!corpo) return;
    corpo.innerHTML = `
      <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">Nomes na página: <strong>${nomes.length}</strong> / ${max}</div>
      ${nomes.map((n, i) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">
        <span>${escHtml(n)}</span>
        <button class="btn btn-sm btn-secondary" data-protetores-remover="${i}">Apagar</button></div>`).join('')}
      <div style="display:flex;gap:6px;margin-top:8px">
        <input class="form-input" id="protetores-novo" placeholder="Nome da criatura" style="flex:1">
        <button class="btn btn-sm btn-accent" id="btn-protetores-adicionar">Escrever</button></div>`;
    corpo.querySelectorAll('[data-protetores-remover]').forEach((b) => b.addEventListener('click', () => {
      nomes.splice(parseInt(b.dataset.protetoresRemover, 10), 1);
      salvar();
      desenhar();
    }));
    document.getElementById('btn-protetores-adicionar')?.addEventListener('click', () => {
      const campo = document.getElementById('protetores-novo');
      const nome = (campo?.value || '').trim();
      if (!nome) return;
      if (nomes.length >= max) { toast(`A página comporta ${max} nome(s). Apague um antes.`, 'error'); return; }
      nomes.push(nome);
      salvar();
      desenhar();
    });
  };
  abrirModal('Presente dos Protetores', '<div id="protetores-corpo"></div>',
    '<button class="btn btn-primary" id="btn-fechar-protetores">Fechar</button>', () => renderFichaCompleta());
  document.getElementById('btn-fechar-protetores')?.addEventListener('click', () => window.fecharModal());
  desenhar();
}

/**
 * Marca (ou desmarca) o disparo do Presente dos Protetores: depois que uma
 * criatura da página é salva com 1 PV, ninguém se beneficia até o Descanso
 * Longo.
 */
export function alternarDisparoProtetores() {
  if (!temClasse(char, 'Bruxo') || !getEstadoRecursosBruxo()) return;
  const usos = char.recursos.bruxo.invocacoes_usos;
  usos.protetores = !usos.protetores;
  salvar();
  renderFichaCompleta();
  toast(usos.protetores
    ? 'Presente dos Protetores disparado: sem efeito até o Descanso Longo.'
    : 'Presente dos Protetores disponível de novo.', 'success');
}
