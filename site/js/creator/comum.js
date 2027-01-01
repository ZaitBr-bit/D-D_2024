// ============================================================
// Tabelas de escolha e helpers compartilhados pelos passos
//
// Ferramentas, instrumentos, escolhas de classe e antecedente, kits de
// equipamento e o render das escolhas de talento.
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { CLASSES_INFO, IDIOMAS_COMUNS, PERICIAS } from '../dados-classes.js';
import { mdParaHtml } from '../utils.js';
import { rotuloPericia } from '../opcoes-dominio.js';
import { ORDEM_CLASSE } from '../regras-ordem-classe.js';
import { regraDoPopup } from '../regras-criacao-troca.js';
import { dadosCache, personagem } from './wizard.js';

// Espécies que exigem seleção entre traços/linhagens
// - tracos: nomes de traços que existem no JSON da espécie
// - opcoes: opções customizadas quando não existem como traços separados
export const ESPECIES_TRACOS_ESCOLHA = {
  'Draconato': {
    titulo: 'Herança Dracônica',
    descricao: 'Escolha o tipo de dragão ancestral. Isso determina seu Ataque de Sopro e Resistência a Dano.',
    maxEscolhas: 1,
    opcoes: [
      { nome: 'Azul', descricao: 'Dano Elétrico' },
      { nome: 'Branco', descricao: 'Dano Gélido' },
      { nome: 'Bronze', descricao: 'Dano Elétrico' },
      { nome: 'Cobre', descricao: 'Dano Ácido' },
      { nome: 'Latão', descricao: 'Dano Ígneo' },
      { nome: 'Negro', descricao: 'Dano Ácido' },
      { nome: 'Ouro', descricao: 'Dano Ígneo' },
      { nome: 'Prata', descricao: 'Dano Gélido' },
      { nome: 'Verde', descricao: 'Dano Venenoso' },
      { nome: 'Vermelho', descricao: 'Dano Ígneo' }
    ]
  },
  'Elfo': {
    titulo: 'Linhagem Élfica',
    descricao: 'Escolha sua linhagem élfica. Cada uma concede magias e benefícios diferentes.',
    maxEscolhas: 1,
    opcoes: [
      { nome: 'Alto Elfo', descricao: 'Truque Prestidigitação Arcana + Detectar Magia (nv.3) + Passo Nebuloso (nv.5)' },
      { nome: 'Drow', descricao: 'Visão no Escuro 36m + Luzes Dançantes + Fogo das Fadas (nv.3) + Escuridão (nv.5)' },
      { nome: 'Elfo Silvestre', descricao: 'Deslocamento 10,5m + Arte Druídica + Passos Largos (nv.3) + Passo Sem Rastro (nv.5)' }
    ]
  },
  'Gnomo': {
    titulo: 'Linhagem Gnômica',
    descricao: 'Escolha sua linhagem gnômica. Isso determina seus truques e habilidades sobrenaturais.',
    maxEscolhas: 1,
    tracos: ['Gnomo das Rochas', 'Gnomo do Bosque']
  },
  'Golias': {
    titulo: 'Ancestralidade Gigante',
    descricao: 'Escolha sua ancestralidade gigante. Você pode usar o benefício escolhido igual ao seu Bônus de Proficiência vezes por Descanso Longo.',
    maxEscolhas: 1,
    tracos: ['Arrepio do Gelo (Gigante do Gelo)', 'Queimadura de Fogo (Gigante de Fogo)', 'Resistência da Pedra (Gigante da Pedra)', 'Salto da Nuvem (Gigante das Nuvens)', 'Tombo da Colina (Gigante da Colina)', 'Trovão da Tempestade (Gigante da Tempestade)']
  },
  'Tiferino': {
    titulo: 'Legado Ínfero',
    descricao: 'Escolha seu legado ínfero. Isso determina suas resistências e magias.',
    maxEscolhas: 1,
    opcoes: [
      { nome: 'Abissal', descricao: 'Resistência Venenoso + Rajada de Veneno + Raio Nauseante (nv.3) + Paralisar Pessoa (nv.5)' },
      { nome: 'Ctônico', descricao: 'Resistência Necrótico + Toque Necrótico + Vitalidade Vazia (nv.3) + Raio do Enfraquecimento (nv.5)' },
      { nome: 'Infernal', descricao: 'Resistência Ígneo + Raio de Fogo + Repreensão Diabólica (nv.3) + Escuridão (nv.5)' }
    ]
  },
  // Ravenloft: Horrors Within, p. 73. Mesmos tipos de RESISTENCIA_ESTRANHA (regras-resistencias-especie.js).
  'Renascido': {
    titulo: 'Resistência Estranha',
    descricao: 'Escolha o tipo de dano ao qual você tem Resistência.',
    maxEscolhas: 1,
    opcoes: [
      { nome: 'Gélido', descricao: 'Resistência a dano Gélido' },
      { nome: 'Necrótico', descricao: 'Resistência a dano Necrótico' },
      { nome: 'Venenoso', descricao: 'Resistência a dano Venenoso' }
    ]
  }
};

// Perícia, ferramenta e talento que cada espécie deixa escolher, com o campo do personagem.
// `opcoes` só existe quando a lista é fixa; sem ela, vale qualquer perícia. `titulo` e `descricao` são do popup.
export const ESPECIES_ESCOLHAS = {
  'Humano': {
    pericia: {
      traco: 'Hábil', campo: 'pericia_especie', qtd: 1, titulo: 'Perícia Extra',
      descricao: 'O traço Hábil concede proficiência em uma perícia a sua escolha.'
    },
    talento: { traco: 'Versátil' }
  },
  'Elfo': {
    pericia: {
      traco: 'Sentidos Aguçados', campo: 'pericia_especie', qtd: 1, titulo: 'Perícia',
      descricao: 'Você tem proficiência na perícia Intuição, Percepção ou Sobrevivência.',
      opcoes: ['Intuição', 'Percepção', 'Sobrevivência']
    }
  },
  'Renascido': {
    pericia: {
      traco: 'Conhecimento de uma Vida Passada', campo: 'pericia_especie', qtd: 1, titulo: 'Perícia',
      descricao: 'O traço Conhecimento de uma Vida Passada concede proficiência em uma perícia à sua escolha.'
    }
  },
  'Warforged': {
    pericia: {
      traco: 'Projeto Especializado', campo: 'pericia_especie', qtd: 1, titulo: 'Perícia',
      descricao: 'O traço Projeto Especializado concede proficiência em uma perícia e em uma ferramenta ou instrumento à sua escolha.'
    },
    ferramenta: { traco: 'Projeto Especializado', campo: 'ferramenta_especie' }
  },
  'Kenku': {
    pericia: {
      traco: 'Memória Kenku', campo: 'pericias_especie', qtd: 2, titulo: '2 Perícias',
      descricao: 'O traço Memória Kenku concede proficiência em duas perícias de sua escolha.'
    }
  }
};

const TABELAS_PERICIA = { classes: CLASSES_INFO, escolhasEspecie: ESPECIES_ESCOLHAS, pericias: PERICIAS.map(p => p.nome) };

/** Regra das caixas de perícia do popup para o personagem em criação (ver regraDoPopup). */
function regraDoPopupAtual(popup = null, novas = []) {
  return regraDoPopup({ personagem, escolhas: dadosCache }, popup, novas, TABELAS_PERICIA);
}

// Truques concedidos automaticamente por espécie/traço
export function obterTruquesEspecie(especie, tracosEscolhidos) {
  const truques = [];
  const escolha = (tracosEscolhidos || [])[0] || '';

  if (especie === 'Aasimar') {
    truques.push('Luz');
  } else if (especie === 'Gnomo') {
    if (escolha === 'Gnomo das Rochas') {
      truques.push('Prestidigitação Arcana', 'Reparar');
    } else if (escolha === 'Gnomo do Bosque') {
      truques.push('Ilusão Menor');
    }
  } else if (especie === 'Tiferino') {
    truques.push('Taumaturgia'); // Presença Sobrenatural
    const legadoTruque = { 'Abissal': 'Rajada de Veneno', 'Ctônico': 'Toque Necrótico', 'Infernal': 'Raio de Fogo' };
    if (legadoTruque[escolha]) truques.push(legadoTruque[escolha]);
  } else if (especie === 'Elfo') {
    const linhagemTruque = { 'Alto Elfo': 'Prestidigitação Arcana', 'Drow': 'Luzes Dançantes', 'Elfo Silvestre': 'Arte Druídica' };
    if (linhagemTruque[escolha]) truques.push(linhagemTruque[escolha]);
  }

  return truques;
}

// Opcoes de ferramentas para talentos que exigem escolhas de proficiencia
export const FERRAMENTAS_TODAS = [
  'Ferramentas de Carpinteiro', 'Ferramentas de Cartógrafo', 'Ferramentas de Coureiro',
  'Ferramentas de Entalhador', 'Ferramentas de Ferreiro', 'Ferramentas de Funileiro',
  'Ferramentas de Joalheiro', 'Ferramentas de Oleiro', 'Ferramentas de Pedreiro',
  'Ferramentas de Sapateiro', 'Ferramentas de Tecelão', 'Ferramentas de Vidreiro',
  'Suprimentos de Alquimista', 'Suprimentos de Calígrafo', 'Suprimentos de Cervejeiro',
  'Suprimentos de Pintor', 'Utensílios de Cozinheiro',
  'Ferramentas de Ladrão', 'Ferramentas de Navegador',
  'Kit de Disfarce', 'Kit de Falsificação', 'Kit de Herbalismo', 'Kit de Veneno'
];

export const INSTRUMENTOS_MUSICAIS = [
  'Alaúde', 'Flauta', 'Flauta de Pan', 'Gaita de Foles', 'Lira',
  'Oboé', 'Tambor', 'Trombeta', 'Violino', 'Xilofone'
];

const FERRAMENTAS_ARTESAO = [
  'Ferramentas de Carpinteiro', 'Ferramentas de Cartógrafo', 'Ferramentas de Coureiro',
  'Ferramentas de Entalhador', 'Ferramentas de Ferreiro', 'Ferramentas de Funileiro',
  'Ferramentas de Joalheiro', 'Ferramentas de Oleiro', 'Ferramentas de Pedreiro',
  'Ferramentas de Sapateiro', 'Ferramentas de Tecelão', 'Ferramentas de Vidreiro',
  'Suprimentos de Alquimista', 'Suprimentos de Calígrafo', 'Suprimentos de Cervejeiro',
  'Suprimentos de Pintor', 'Utensílios de Cozinheiro'
];

/** Renderiza descricao completa de um talento (descricao + beneficios) */
export function renderDescricaoTalento(td) {
  if (!td) return '';
  let html = '';
  if (td.descricao) html += `<div class="md-content">${mdParaHtml(td.descricao)}</div>`;
  if (td.beneficios?.length) {
    html += '<div style="margin-top:6px">';
    td.beneficios.forEach(b => {
      html += `<div style="margin-bottom:4px"><strong>${b.nome}:</strong> ${mdParaHtml(b.descricao)}</div>`;
    });
    html += '</div>';
  }
  return html;
}

/**
 * Perícias, ferramentas e instrumentos que o popup do talento não deve oferecer.
 * Perícia marcada na classe continua oferecida: a escolha do popup prevalece sobre ela.
 * @param {string} contexto 'antecedente' ou 'versatil'
 * @param {string[]} extras o que a opção aberta no popup concede e ainda não foi gravado
 */
function _proficienciasJaAdquiridas(contexto, extras = []) {
  const doAntecedente = contexto === 'antecedente' ? dadosCache.ferramentaAntecedenteAtual?.valor : null;
  const outrosTalentos = Object.entries(personagem.escolhas_talento || {})
    .filter(([chave]) => chave !== contexto).flatMap(([, escolhas]) => escolhas || []);
  return new Set([
    ...regraDoPopupAtual(contexto === 'versatil' ? 'especie' : contexto).concedidas,
    ...[...(personagem.proficiencias_ferramentas || []), ...(personagem.proficiencias_instrumentos || [])]
      .filter(item => item !== doAntecedente),
    ...outrosTalentos,
    ...extras
  ]);
}

// Aviso quando a filtragem de "ja possui" deixa menos opcoes elegiveis do
// que o numero de escolhas exigidas. Evita renderizar um formulario que
// nunca podera ser concluido sem explicar o motivo.
function _avisoOpcoesInsuficientes(disponiveis, exigidas) {
  if (disponiveis >= exigidas) return '';
  return `<div class="info-box warning" style="font-size:0.8rem;margin-top:4px">Restam apenas ${disponiveis} opcao(oes) elegivel(is) -- o personagem ja e proficiente em todo o resto. Nao e possivel completar as ${exigidas} escolhas exigidas.</div>`;
}

/**
 * Gera HTML de selecao de escolhas para talentos que exigem (Habilidoso,
 * Artifista, Musico). `extrasJaTem` sao proficiencias concedidas pela mesma
 * selecao que abriu o popup e que ainda nao foram confirmadas -- ver
 * _proficienciasJaAdquiridas().
 */
export function renderEscolhasTalentoHtml(talentoNome, contexto, extrasJaTem = []) {
  // contexto: 'versatil' ou 'antecedente'
  const prefix = `escolha-talento-${contexto}`;
  const escolhasAtuais = personagem.escolhas_talento?.[contexto] || [];
  const jaTem = _proficienciasJaAdquiridas(contexto, extrasJaTem);

  if (talentoNome === 'Habilidoso') {
    // 3 pericias ou ferramentas a escolha, menos as que o personagem ja tem (repetida nao concede nada).
    // As que a classe ainda precisa saem em configurarSelectsExclusivos.
    const periciasList = PERICIAS.map(p => p.nome).filter(p => !jaTem.has(p));
    const ferramentasList = FERRAMENTAS_TODAS.filter(f => !jaTem.has(f));
    let html = `<div class="section-divider" style="margin-top:8px"><span>Escolhas — Habilidoso</span></div>`;
    html += `<div class="info-box info" style="font-size:0.8rem">Escolha 3 perícias ou ferramentas para adquirir proficiência.</div>`;
    html += _avisoOpcoesInsuficientes(periciasList.length + ferramentasList.length, 3);
    for (let i = 0; i < 3; i++) {
      const valorAtual = escolhasAtuais[i] || '';
      html += `<select class="${prefix}" data-idx="${i}" style="width:100%;padding:6px;border-radius:var(--radius-sm);border:1px solid var(--border);font-size:0.85rem;margin:4px 0">`;
      html += `<option value="">-- Escolha ${i + 1} --</option>`;
      html += `<optgroup label="Pericias">`;
      periciasList.forEach(p => {
        html += `<option value="${p}" ${valorAtual === p ? 'selected' : ''}>${rotuloPericia(p)}</option>`;
      });
      html += `</optgroup><optgroup label="Ferramentas">`;
      ferramentasList.forEach(f => {
        html += `<option value="${f}" ${valorAtual === f ? 'selected' : ''}>${f}</option>`;
      });
      html += `</optgroup></select>`;
    }
    return html;
  }

  if (talentoNome === 'Artifista') {
    const ferramentasList = FERRAMENTAS_ARTESAO.filter(f => !jaTem.has(f));
    let html = `<div class="section-divider" style="margin-top:8px"><span>Escolhas — Artifista</span></div>`;
    html += `<div class="info-box info" style="font-size:0.8rem">Escolha 3 Ferramentas de Artesão para adquirir proficiência.</div>`;
    html += _avisoOpcoesInsuficientes(ferramentasList.length, 3);
    for (let i = 0; i < 3; i++) {
      const valorAtual = escolhasAtuais[i] || '';
      html += `<select class="${prefix}" data-idx="${i}" style="width:100%;padding:6px;border-radius:var(--radius-sm);border:1px solid var(--border);font-size:0.85rem;margin:4px 0">`;
      html += `<option value="">-- Escolha ${i + 1} --</option>`;
      ferramentasList.forEach(f => {
        html += `<option value="${f}" ${valorAtual === f ? 'selected' : ''}>${f}</option>`;
      });
      html += `</select>`;
    }
    return html;
  }

  if (talentoNome === 'Músico') {
    const instrumentosList = INSTRUMENTOS_MUSICAIS.filter(inst => !jaTem.has(inst));
    let html = `<div class="section-divider" style="margin-top:8px"><span>Escolhas — Musico</span></div>`;
    html += `<div class="info-box info" style="font-size:0.8rem">Escolha 3 Instrumentos Musicais para adquirir proficiência.</div>`;
    html += _avisoOpcoesInsuficientes(instrumentosList.length, 3);
    for (let i = 0; i < 3; i++) {
      const valorAtual = escolhasAtuais[i] || '';
      html += `<select class="${prefix}" data-idx="${i}" style="width:100%;padding:6px;border-radius:var(--radius-sm);border:1px solid var(--border);font-size:0.85rem;margin:4px 0">`;
      html += `<option value="">-- Escolha ${i + 1} --</option>`;
      instrumentosList.forEach(inst => {
        html += `<option value="${inst}" ${valorAtual === inst ? 'selected' : ''}>${inst}</option>`;
      });
      html += `</select>`;
    }
    return html;
  }

  return '';
}

/**
 * Perícias que o personagem ganha de tudo que NÃO é a escolha da classe:
 * as duas do antecedente, as da espécie (Hábil, Sentidos Aguçados, Memória
 * Kenku) e as concedidas por talentos com escolha (Habilidoso, nos contextos
 * antecedente e versátil).
 *
 * É a base do filtro "já possui" do seletor de perícias da classe (passo 4).
 */
export function periciasDeOutrasFontes() {
  return regraDoPopupAtual().concedidas;
}

/** Guarda em dadosCache as espécies de getEspecies() e se falta alguma de expansão. */
export function guardarEspecies(especiesData) {
  dadosCache.especies = especiesData?.especies || [];
  dadosCache.especiesIncompletas = Boolean(especiesData?.incompleta);
}

/**
 * Recalcula personagem.pericias_proficientes a partir de TODAS as fontes do
 * assistente: as de outras fontes (acima) mais as escolhidas da lista da
 * classe.
 *
 * É determinística -- reescreve a lista inteira a cada chamada. Por isso
 * pode ser chamada de novo a cada mudança sem duplicar nada nem deixar uma
 * perícia órfã de uma escolha trocada.
 *
 * Antes essa montagem vivia dentro do seletor de perícias do passo 4, o que
 * amarrava a lista definitiva a uma interação do jogador: as perícias do
 * antecedente só entravam quando ele marcava uma perícia de classe.
 */
export function consolidarPericiasProficientes() {
  const pericias = periciasDeOutrasFontes();
  (dadosCache.pericias_classe_sel || []).forEach(p => {
    if (p && !pericias.includes(p)) pericias.push(p);
  });
  personagem.pericias_proficientes = pericias;
}

/**
 * Idiomas da origem, pelos objetos do antecedente e da espécie (ou nada, se não escolhidos).
 * PHB 2024 (cap. 2): Comum mais 2 idiomas da lista de Idiomas Comuns.
 */
function calcularRegraIdiomas(antecedente, especie) {
  const obrigatorios = new Set(['Comum']);
  let maxAdicionais = antecedente ? 2 : 0;
  let opcoes = new Set(IDIOMAS_COMUNS.filter(i => i !== 'Comum'));

  // Extensível por dados: se no futuro os JSONs tiverem campos de idiomas, esta função já suporta
  const aplicarConfig = (obj) => {
    if (!obj) return;
    if (Array.isArray(obj.idiomas_obrigatorios)) {
      obj.idiomas_obrigatorios.forEach(i => obrigatorios.add(i));
    }
    if (Array.isArray(obj.idiomas_opcoes)) {
      opcoes = new Set(obj.idiomas_opcoes.filter(i => !obrigatorios.has(i)));
    }
    if (Array.isArray(obj.idiomas_extra_opcoes)) {
      obj.idiomas_extra_opcoes.forEach(i => { if (!obrigatorios.has(i)) opcoes.add(i); });
    }
    if (Number.isInteger(obj.idiomas_adicionais)) {
      maxAdicionais = Math.max(0, obj.idiomas_adicionais);
    }
    if (Number.isInteger(obj.idiomas_bonus)) {
      maxAdicionais += Math.max(0, obj.idiomas_bonus);
    }
  };

  aplicarConfig(antecedente);
  aplicarConfig(especie);

  return {
    obrigatorios: [...obrigatorios],
    opcoes: [...opcoes],
    maxAdicionais
  };
}

/** Regra de idiomas pelos nomes. Com a lista de antecedentes não carregada, vale a regra comum a todos eles. */
export function regraIdiomasPorNome(antecedentes, especies, antecedente, especie) {
  const dados = antecedentes?.length ? antecedentes.find((a) => a.nome === antecedente) : antecedente && {};
  return calcularRegraIdiomas(dados, especies?.find((e) => e.nome === especie));
}

/** Verifica se um talento exige escolhas adicionais */
export function talentoExigeEscolhas(nome) {
  return ['Habilidoso', 'Artifista', 'Músico'].includes(nome);
}

/** Retorna quantas escolhas o talento exige */
export function talentoNumEscolhas(nome) {
  if (['Habilidoso', 'Artifista', 'Músico'].includes(nome)) return 3;
  return 0;
}

/** Opções válidas das escolhas de um talento; lista vazia se ele não exige escolha. */
export function talentoOpcoes(nome) {
  if (nome === 'Habilidoso') return [...PERICIAS.map(p => p.nome), ...FERRAMENTAS_TODAS];
  if (nome === 'Artifista') return [...FERRAMENTAS_ARTESAO];
  if (nome === 'Músico') return [...INSTRUMENTOS_MUSICAIS];
  return [];
}

// HTML completo de cada select já configurado: cada atualização filtra a partir dele.
const _opcoesOriginais = new WeakMap();

/** Valores de todas as opções do select, antes de qualquer filtro. */
function opcoesDaCaixa(select) {
  const original = document.createElement('select');
  original.innerHTML = _opcoesOriginais.get(select);
  return [...original.options].map(o => o.value).filter(Boolean);
}

/**
 * Liga as caixas de um popup: cada uma só oferece o que não está nas outras, não vem de outra
 * fonte e `aplicarTroca` mantém (ver regraDoPopup). Valor que deixou de caber fica vago.
 * @param {string} seletor
 * @param {{popup: 'antecedente'|'especie', novas?: string[], concedida?: () => string}} opcoes
 *   `novas`: perícias fixas do antecedente aberto. `concedida`: ferramenta marcada no mesmo popup.
 * @returns {Function} refaz as opções; chamar quando a ferramenta mudar ou novas caixas entrarem na tela
 */
export function configurarSelectsExclusivos(seletor, { popup, novas = [], concedida } = {}) {
  const atualizar = () => {
    const selects = [...document.querySelectorAll(seletor)];
    for (const select of selects) {
      if (_opcoesOriginais.has(select)) continue;
      _opcoesOriginais.set(select, select.innerHTML);
      select.addEventListener('change', atualizar);
    }
    const ferramenta = concedida?.();
    const { cabe } = regraDoPopupAtual(popup, novas);
    const valores = [];
    const opcoes = selects.map(opcoesDaCaixa);
    const serve = (opcao, i) => opcao !== ferramenta
      && cabe(opcao, valores.filter((valor, j) => valor && j !== i), opcoes[i]);
    selects.forEach(({ value }, i) => { valores[i] = value && serve(value, i) ? value : ''; });

    selects.forEach((select, i) => {
      const temporario = document.createElement('select');
      temporario.innerHTML = _opcoesOriginais.get(select);
      temporario.querySelectorAll('option').forEach(opcao => {
        if (opcao.value && !serve(opcao.value, i)) opcao.remove();
      });
      temporario.querySelectorAll('optgroup').forEach(grupo => {
        if (!grupo.querySelector('option')) grupo.remove();
      });
      select.innerHTML = temporario.innerHTML;
      select.value = valores[i];
    });
  };
  atualizar();
  return atualizar;
}

// Nível obrigatório de subclasse por classe
export const NIVEL_SUBCLASSE = {
  'Artífice': 3,
  'Bárbaro': 3, 'Bardo': 3, 'Bruxo': 3, 'Clérigo': 3, 'Druida': 3,
  'Feiticeiro': 3, 'Guardião': 3, 'Guerreiro': 3, 'Ladino': 3,
  'Mago': 3, 'Monge': 3, 'Paladino': 3
};

// Escolhas de antecedente (ferramentas/instrumentos)
export const ANTECEDENTES_ESCOLHAS = {
  'Artesão': {
    titulo: 'Ferramenta de Artesão',
    descricao: 'Escolha um tipo de Ferramenta de Artesão:',
    campo: 'ferramenta_escolhida',
    opcoes: [
      'Suprimentos de Alquimista', 'Suprimentos de Cervejeiro', 'Suprimentos de Calígrafo',
      'Ferramentas de Carpinteiro', 'Ferramentas de Cartógrafo', 'Ferramentas de Sapateiro',
      'Ferramentas de Ferreiro', 'Ferramentas de Funileiro', 'Utensílios de Cozinheiro',
      'Ferramentas de Vidreiro', 'Ferramentas de Joalheiro', 'Ferramentas de Pedreiro',
      'Ferramentas de Pintor', 'Ferramentas de Oleiro', 'Ferramentas de Tecelão',
      'Ferramentas de Marceneiro', 'Ferramentas de Entalhador'
    ]
  },
  'Artista': {
    titulo: 'Instrumento Musical',
    descricao: 'Escolha um Instrumento Musical:',
    campo: 'instrumento_escolhido',
    opcoes: [
      'Alaúde', 'Corne', 'Flauta', 'Flauta de Pã', 'Gaita de Foles', 'Harpa',
      'Lira', 'Oboé', 'Tambor', 'Violino'
    ]
  },
  'Guarda': {
    titulo: 'Kit de Jogos',
    descricao: 'Escolha um Kit de Jogos:',
    campo: 'jogos_escolhido',
    opcoes: ['Baralho', 'Conjunto de Dados', 'Xadrez de Dragão', 'Jogo de Três Dragões']
  },
  'Nobre': {
    titulo: 'Kit de Jogos',
    descricao: 'Escolha um Kit de Jogos:',
    campo: 'jogos_escolhido',
    opcoes: ['Baralho', 'Conjunto de Dados', 'Xadrez de Dragão', 'Jogo de Três Dragões']
  },
  'Soldado': {
    titulo: 'Kit de Jogos',
    descricao: 'Escolha um Kit de Jogos:',
    campo: 'jogos_escolhido',
    opcoes: ['Baralho', 'Conjunto de Dados', 'Xadrez de Dragão', 'Jogo de Três Dragões']
  }
};

// Escolhas obrigatórias de classe no nível 1
//
// Os 10 nomes de Estilo de Luta oferecidos abaixo (Guerreiro/Guardião/
// Paladino) são os CANÔNICOS de dados/talentos/talentos.json (categoria "de
// Estilo de Luta"), os mesmos que Talentos.md usa. Antes da unificação de
// vocabulário (Task 7, 2026-08-07) quatro deles eram gravados abreviados
// ("Arremesso", "Armas Grandes", "Duas Armas", "Desarmado") -- um vocabulário
// diferente do mapa de exibição da ficha (sheet/habilidades.js:efeitosEstilo)
// e do normalizador (talentos-effects.js:mapaEstilos). Personagens salvos
// ANTES desta correção ainda têm os nomes abreviados gravados em
// escolhas_classe.estilo_luta -- é por isso que talentos-effects.js mantém
// mapaEstilos como camada de compatibilidade (NÃO REMOVER: apagar aquele
// mapa faz fichas antigas pararem de reconhecer o estilo escolhido).
export const CLASSES_ESCOLHAS = {
  // Ferramenta de Artesão do Artífice: mesma lista do antecedente Artesão
  // (ANTECEDENTES_ESCOLHAS, declarado acima desta constante).
  'Artífice': {
    ferramenta_artesao: {
      titulo: 'Ferramenta de Artesão',
      descricao: 'Escolha um tipo de Ferramenta de Artesão (além de Ferramentas de Ladrão e de Funileiro).',
      nivelMinimo: 1,
      maxEscolhas: 1,
      // Funileiro já é concedido pela classe: oferecê-lo desperdiçaria a escolha.
      opcoes: ANTECEDENTES_ESCOLHAS['Artesão'].opcoes
        .filter((nome) => nome !== 'Ferramentas de Funileiro')
        .map((nome) => ({ nome, descricao: '' }))
    }
  },
  // Ordem Divina/Primal vêm de regras-ordem-classe.js (issue #59): o motor
  // de subida de nível (levelup-flow.js) precisa da MESMA definição pra
  // oferecer a escolha quando Clérigo/Druida entram como classe NOVA num
  // multiclasse -- ver o cabeçalho daquele módulo para o porquê de não
  // importar CLASSES_ESCOLHAS inteiro de dentro da ficha.
  'Clérigo': {
    ordem_divina: ORDEM_CLASSE['Clérigo']
  },
  'Druida': {
    ordem_primal: ORDEM_CLASSE['Druida']
  },
  'Guerreiro': {
    estilo_luta: {
      titulo: 'Estilo de Luta',
      descricao: 'Escolha um talento de Estilo de Luta.',
      nivelMinimo: 1,
      maxEscolhas: 1,
      opcoes: [
        { nome: 'Arquearia', descricao: '+2 em ataques à distância com armas' },
        { nome: 'Combate com Armas de Arremesso', descricao: '+2 de dano com armas de Arremesso' },
        { nome: 'Combate com Armas Grandes', descricao: 'Trata 1-2 como 3 nos dados de dano (duas mãos)' },
        { nome: 'Combate com Duas Armas', descricao: 'Adiciona mod. ao dano do ataque adicional com arma Leve' },
        { nome: 'Combate Desarmado', descricao: 'Dano desarmado d6/d8+For' },
        { nome: 'Defensivo', descricao: '+1 CA usando armadura' },
        { nome: 'Duelismo', descricao: '+2 dano com uma arma em uma mão' },
        { nome: 'Interceptação', descricao: 'Reduz dano a aliado em 1d10+Prof' },
        { nome: 'Luta às Cegas', descricao: 'Visão às Cegas com alcance de 3 metros' },
        { nome: 'Protetivo', descricao: 'Impõe desvantagem em ataques contra aliados' }
      ]
    }
  },
  'Guardião': {
    estilo_luta: {
      titulo: 'Estilo de Luta (Nível 2)',
      descricao: 'Escolha um talento de Estilo de Luta (ou Combatente Druídico).',
      nivelMinimo: 2,
      maxEscolhas: 1,
      opcoes: [
        { nome: 'Arquearia', descricao: '+2 em ataques à distância com armas' },
        { nome: 'Combate com Armas de Arremesso', descricao: '+2 de dano com armas de Arremesso' },
        { nome: 'Combate com Armas Grandes', descricao: 'Trata 1-2 como 3 nos dados de dano (duas mãos)' },
        { nome: 'Combate com Duas Armas', descricao: 'Adiciona mod. ao dano do ataque adicional com arma Leve' },
        { nome: 'Combate Desarmado', descricao: 'Dano desarmado d6/d8+For' },
        { nome: 'Defensivo', descricao: '+1 CA usando armadura' },
        { nome: 'Duelismo', descricao: '+2 dano com uma arma em uma mão' },
        { nome: 'Interceptação', descricao: 'Reduz dano a aliado em 1d10+Prof' },
        { nome: 'Luta às Cegas', descricao: 'Visão às Cegas com alcance de 3 metros' },
        { nome: 'Protetivo', descricao: 'Impõe desvantagem em ataques contra aliados' },
        { nome: 'Combatente Druídico', descricao: 'Aprende 2 truques de Druida; pode trocá-los ao subir de nível' }
      ]
    },
    especialista: {
      titulo: 'Explorador Hábil: Especialista (Nível 2)',
      descricao: 'Escolha 1 perícia na qual você já tenha proficiência para ganhar Especialização.',
      nivelMinimo: 2,
      maxEscolhas: 1,
      tipo: 'pericias'
    }
  },
  'Ladino': {
    especialista: {
      titulo: 'Especialização',
      descricao: 'Escolha 2 perícias nas quais você já tem proficiência para ter Especialização (dobra o bônus).',
      nivelMinimo: 1,
      maxEscolhas: 2,
      tipo: 'pericias' // indica que deve usar lista de perícias do personagem
    }
  },
  'Paladino': {
    estilo_luta: {
      titulo: 'Estilo de Luta (Nível 2)',
      descricao: 'Escolha um talento de Estilo de Luta (ou Combatente Abençoado).',
      nivelMinimo: 2,
      maxEscolhas: 1,
      opcoes: [
        { nome: 'Arquearia', descricao: '+2 em ataques à distância com armas' },
        { nome: 'Combate com Armas de Arremesso', descricao: '+2 de dano com armas de Arremesso' },
        { nome: 'Combate com Armas Grandes', descricao: 'Trata 1-2 como 3 nos dados de dano (duas mãos)' },
        { nome: 'Combate com Duas Armas', descricao: 'Adiciona mod. ao dano do ataque adicional com arma Leve' },
        { nome: 'Combate Desarmado', descricao: 'Dano desarmado d6/d8+For' },
        { nome: 'Defensivo', descricao: '+1 CA usando armadura' },
        { nome: 'Duelismo', descricao: '+2 dano com uma arma em uma mão' },
        { nome: 'Interceptação', descricao: 'Reduz dano a aliado em 1d10+Prof' },
        { nome: 'Luta às Cegas', descricao: 'Visão às Cegas com alcance de 3 metros' },
        { nome: 'Protetivo', descricao: 'Impõe desvantagem em ataques contra aliados' },
        { nome: 'Combatente Abençoado', descricao: 'Aprende 2 truques de Clérigo; pode trocá-los ao subir de nível' }
      ]
    }
  },
  'Mago': {
    academico: {
      titulo: 'Acadêmico (Nível 2)',
      descricao: 'Escolha 2 perícias para Especialização: Arcanismo, História, Investigação, Medicina, Natureza ou Religião.',
      nivelMinimo: 2,
      maxEscolhas: 2,
      tipo: 'pericias_fixas',
      opcoes_fixas: ['Arcanismo', 'História', 'Investigação', 'Medicina', 'Natureza', 'Religião']
    }
  }
};

// Mapa de kits que sao colecoes de itens (devem ser expandidos nos componentes individuais)
// Kits funcionais (Kit de Curandeiro, Kit de Escalada) NAO devem ser expandidos
export const KITS_EXPANSAO = {
  'Kit de Artista': [
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Cantil (cheio)', qtd: 1 },
    { nome: 'Espelho', qtd: 1 },
    { nome: 'Roupas, Fantasia', qtd: 3 },
    { nome: 'Lanterna Foca-facho', qtd: 1 },
    { nome: 'Mochila', qtd: 1 },
    { nome: 'Óleo', qtd: 8 },
    { nome: 'Rações', qtd: 9 },
    { nome: 'Saco de Dormir', qtd: 1 },
    { nome: 'Sino', qtd: 1 },
  ],
  'Kit de Assaltante': [
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Cantil (cheio)', qtd: 1 },
    { nome: 'Corda', qtd: 1 },
    { nome: 'Esferas de Metal', qtd: 1 },
    { nome: 'Lanterna Coberta', qtd: 1 },
    { nome: 'Mochila', qtd: 1 },
    { nome: 'Óleo', qtd: 7 },
    { nome: 'Pé de Cabra', qtd: 1 },
    { nome: 'Rações', qtd: 5 },
    { nome: 'Sino', qtd: 1 },
    { nome: 'Vela', qtd: 10 },
  ],
  'Kit de Aventureiro': [
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Cantil (cheio)', qtd: 1 },
    { nome: 'Corda', qtd: 1 },
    { nome: 'Mochila', qtd: 1 },
    { nome: 'Óleo', qtd: 2 },
    { nome: 'Rações', qtd: 10 },
    { nome: 'Saco de Dormir', qtd: 1 },
    { nome: 'Tocha', qtd: 10 },
  ],
  'Kit de Diplomata': [
    { nome: 'Baú', qtd: 1 },
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Caneta Tinteiro', qtd: 5 },
    { nome: 'Estojo, Mapa ou Pergaminho', qtd: 2 },
    { nome: 'Lâmpada', qtd: 1 },
    { nome: 'Óleo', qtd: 4 },
    { nome: 'Perfume', qtd: 1 },
    { nome: 'Papel', qtd: 5 },
    { nome: 'Pergaminho', qtd: 5 },
    { nome: 'Roupas, Finas', qtd: 1 },
    { nome: 'Tinta', qtd: 1 },
  ],
  'Kit de Erudito': [
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Caneta Tinteiro', qtd: 1 },
    { nome: 'Lâmpada', qtd: 1 },
    { nome: 'Livro', qtd: 1 },
    { nome: 'Mochila', qtd: 1 },
    { nome: 'Óleo', qtd: 10 },
    { nome: 'Pergaminho', qtd: 10 },
    { nome: 'Tinta', qtd: 1 },
  ],
  'Kit de Explorador de Masmorras': [
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Cantil (cheio)', qtd: 1 },
    { nome: 'Corda', qtd: 1 },
    { nome: 'Estrepes', qtd: 1 },
    { nome: 'Mochila', qtd: 1 },
    { nome: 'Óleo', qtd: 2 },
    { nome: 'Pé de Cabra', qtd: 1 },
    { nome: 'Rações', qtd: 10 },
    { nome: 'Tocha', qtd: 10 },
  ],
  'Kit de Sacerdote': [
    { nome: 'Água Benta', qtd: 1 },
    { nome: 'Caixa para Fogo', qtd: 1 },
    { nome: 'Cobertor', qtd: 1 },
    { nome: 'Lâmpada', qtd: 1 },
    { nome: 'Mochila', qtd: 1 },
    { nome: 'Rações', qtd: 7 },
    { nome: 'Túnica', qtd: 1 },
  ],
};
// Alias: "Kit de Explorador" (Druida) aponta para "Kit de Explorador de Masmorras"
KITS_EXPANSAO['Kit de Explorador'] = KITS_EXPANSAO['Kit de Explorador de Masmorras'];
