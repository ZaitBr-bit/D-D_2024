// Histórico de níveis: foto da ficha antes de cada subida e volta a um nível guardado.
// Funções puras: sem DOM e sem ler o `char` global.
import { classesDe, nivelTotal } from './regras-multiclasse.js';
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES } from './dados-classes.js';
import { sincronizarBonusPvNivel } from './levelup.js';
import { cortarReplicadosNoLimite, itensReplicados, removerItensDeConhecidos } from './regras-planos-artifice.js';
import { armaDoPacto, encerrarVinculoPacto, temPactoLamina } from './regras-pacto-lamina.js';

/** Campos que continuam como estão ao voltar de nível; todo o resto volta. */
export const CAMPOS_QUE_FICAM = [
  'id', 'nome', 'imagem', 'alinhamento', 'aparencia', 'personalidade', 'ideais', 'lacos', 'defeitos',
  'historia_personagem', 'notas',
  'inventario', 'inventario_locais', 'inventario_ordem_espacos', 'maos', 'moedas', 'itens_customizados',
  'magias_customizadas',
  'xp', 'pv_atual', 'pv_temporario', 'condicoes', 'exaustao', 'inspiracao_heroica', 'morte_sucessos', 'morte_falhas',
  'config', 'ordem_pericias', 'campanha_id', 'campanha_dono', 'mesas_anteriores', 'criado_em', 'atualizado_em',
  'historico_niveis',
];

const FICA = new Set(CAMPOS_QUE_FICAM);

/** Cópia profunda por JSON; `undefined` passa direto. */
const clonar = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** Nomes dos itens cujo aumento permanente de atributo já foi aplicado. */
const itensAplicados = (p) => (p.inventario || []).filter((i) => i?.aumento_aplicado).map((i) => i.nome);

/** Foto da ficha no nível atual: nível total, divisão de classes e os campos que voltam. */
export function criarFoto(p, agora = new Date().toISOString()) {
  const dados = {};
  for (const [chave, valor] of Object.entries(p)) {
    if (!FICA.has(chave) && valor !== undefined) dados[chave] = clonar(valor);
  }
  const classes = classesDe(p).map(({ classe, subclasse, nivel }) => ({ classe, subclasse, nivel }));
  return { nivel: nivelTotal(p), classes, em: agora, aumentos: itensAplicados(p), dados };
}

/** Histórico depois de subir de `nivelAnterior`: troca a foto desse nível e apaga as de cima. */
export function registrarSubida(historico, nivelAnterior, foto) {
  const resto = (historico || []).filter((f) => f.nivel < nivelAnterior);
  return (foto ? [...resto, foto] : resto).sort((a, b) => a.nivel - b.nivel);
}

/** Níveis guardados acima do atual, em ordem crescente. */
export function niveisAcima(p) {
  const atual = nivelTotal(p);
  return (p?.historico_niveis || []).map((f) => f.nivel).filter((n) => n > atual).sort((a, b) => a - b);
}

/** Entradas de edição manual: as de campos que ficam vêm da ficha, as demais da foto. */
function mesclarEdicoes(daFicha, daFoto) {
  if (!daFicha && !daFoto) return undefined;
  const campos = {};
  const juntar = (origem, aceita) => {
    for (const [caminho, v] of Object.entries(origem?.campos || {})) {
      if (aceita(caminho.split('.')[0])) campos[caminho] = clonar(v);
    }
  };
  juntar(daFoto, (raiz) => !FICA.has(raiz));
  juntar(daFicha, (raiz) => FICA.has(raiz));
  return { versao: daFicha?.versao || daFoto?.versao || 1, campos };
}

/** Marca como aplicados só os itens cujo aumento está nos atributos da foto; `aplicados` são os nomes dela. */
function ajustarAumentos(p, aplicados) {
  if (!Array.isArray(aplicados)) return;
  const restantes = [...aplicados];
  for (const item of p.inventario || []) {
    if (!item?.dados?.aumento_permanente) continue;
    const i = restantes.indexOf(item.nome);
    if (i >= 0) {
      restantes.splice(i, 1);
      item.aumento_aplicado = true;
    } else delete item.aumento_aplicado;
  }
}

/** Se a cópia tem o mínimo para a ficha abrir: classes, atributos e o nível pedido. */
function copiaUtilizavel(p, nivel) {
  const classes = classesDe(p);
  return classes.length > 0 && classes.every((c) => c.classe) && nivelTotal(p) === nivel
    && Boolean(p.atributos) && typeof p.atributos === 'object';
}

/** Cópia da ficha no `nivel` guardado; null sem foto utilizável dele ou se é o nível atual. */
export function restaurarNivel(p, nivel, agora) {
  const atual = nivelTotal(p);
  const foto = (p?.historico_niveis || []).find((f) => f.nivel === nivel);
  if (nivel === atual || !foto?.dados) return null;
  const copia = {};
  for (const campo of CAMPOS_QUE_FICAM) if (p[campo] !== undefined) copia[campo] = clonar(p[campo]);
  for (const [chave, valor] of Object.entries(foto.dados)) if (!FICA.has(chave)) copia[chave] = clonar(valor);
  const edicoes = mesclarEdicoes(p.edicoes, foto.dados.edicoes);
  if (edicoes) copia.edicoes = edicoes;
  if (!copiaUtilizavel(copia, nivel)) return null;
  ajustarAumentos(copia, foto.aumentos);
  // Item que altera o PV máximo entra antes do limite; o PV atual parte do que a ficha tem agora.
  sincronizarBonusPvNivel(copia);
  const pvMax = copia.pv_max_override || copia.pv_max;
  if (p.pv_atual !== undefined) copia.pv_atual = pvMax > 0 ? Math.min(p.pv_atual, pvMax) : p.pv_atual;
  const outras = p.historico_niveis.filter((f) => f.nivel !== atual);
  copia.historico_niveis = [...clonar(outras), criarFoto(p, agora)].sort((a, b) => a.nivel - b.nivel);
  return copia;
}

/** Nome de um elemento de lista, seja texto ou objeto com `nome`. */
const nomeDe = (v) => (typeof v === 'string' ? v : v?.nome);

/** Nomes de `a` que não têm par em `b`, contando cópias repetidas. */
function sobras(a, b) {
  const restantes = (b || []).map(nomeDe);
  return (a || []).map(nomeDe).filter((nome) => {
    const i = restantes.indexOf(nome);
    if (i >= 0) restantes.splice(i, 1);
    return i < 0 && Boolean(nome);
  });
}

const GRUPOS = [
  ['Talentos', (p) => p.talentos],
  ['Magias preparadas', (p) => p.magias_preparadas],
  ['Truques e magias conhecidas', (p) => p.magias_conhecidas],
  ['Grimório', (p) => p.grimorio],
  ['Perícias', (p) => p.pericias_proficientes],
  ['Especialização', (p) => p.pericias_expertise],
  ['Salvaguardas', (p) => p.salvaguardas_proficientes],
  ['Proficiências', (p) => [...(p.proficiencias_extra || []), ...(p.proficiencias_ferramentas || []), ...(p.proficiencias_instrumentos || [])]],
  ['Idiomas', (p) => p.idiomas],
  ['Manobras', (p) => p.manobras_conhecidas],
  ['Invocações', (p) => p.recursos?.bruxo?.invocacoes],
  ['Metamagias', (p) => p.recursos?.feiticeiro?.metamagias],
];

/** Divisão de classes em texto: "Mago 5 / Ladino 1". */
const textoClasses = (p) => classesDe(p).map((c) => `${c.classe} ${c.nivel}`).join(' / ');

/** O que muda entre as duas versões da ficha, para o aviso de confirmação. */
export function compararNiveis(antes, depois) {
  const linhas = [
    ['Classes', textoClasses(antes), textoClasses(depois)],
    ['PV máximo', antes.pv_max_override || antes.pv_max, depois.pv_max_override || depois.pv_max],
    // atributo-base: o aviso compara o valor real guardado em cada nível, sem item nem limite.
    ...ATRIBUTOS_KEYS.map((k) => [ATRIBUTOS_NOMES[k], antes.atributos?.[k], depois.atributos?.[k]]),
  ];
  const muda = linhas.filter(([, de, para]) => de !== para).map(([rotulo, de, para]) => ({ rotulo, de, para }));
  const porGrupo = (a, b) => GRUPOS
    .map(([grupo, ler]) => ({ grupo, nomes: sobras(ler(a), ler(b)) }))
    .filter((g) => g.nomes.length);
  return {
    muda, sai: porGrupo(antes, depois), volta: porGrupo(depois, antes),
    itens: sobras(antes.inventario, depois.inventario), reaplicar: sobras(itensAplicados(antes), itensAplicados(depois)),
  };
}

/** Tira do inventário o que o nível restaurado não sustenta; altera `p` e devolve os nomes retirados. */
export function removerItensDoNivel(p, ctx) {
  const nomes = [];
  if (itensReplicados(p).length) {
    const planos = new Set((p.recursos?.artifice?.planos || []).map((k) => k.id));
    const orfaos = itensReplicados(p).map((i) => i.origem.conhecido_id).filter((id) => !planos.has(id));
    nomes.push(...removerItensDeConhecidos(p, orfaos));
    if (itensReplicados(p).length) nomes.push(...cortarReplicadosNoLimite(p, ctx));
  }
  const arma = armaDoPacto(p);
  if (arma && !temPactoLamina(p) && encerrarVinculoPacto(p)) nomes.push(arma.nome);
  return nomes;
}
