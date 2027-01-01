// Regras puras do histórico da mesa: sem DOM, sem Firestore e sem ler `char`.
// Entradas e fichas podem vir de fora: nenhum formato faz estas funções lançarem.
import { classesDe, nivelTotal } from './regras-multiclasse.js';

const MAX_EXIBIDO = 80;
const MAX_MUDANCAS = 200;

// Textos de `recursos` que vêm de listas do app; qualquer outro é tratado como digitado.
const TEXTO_DE_LISTA = new RegExp(`(^|\\.)(${[
  'furia_animal', 'aspecto_selvagem', 'aasimar_revelacao_ativa', 'golpes_abencoados_opcao', 'resistencia_infera_escolha',
  'presa_escolha', 'taticas_escolha', 'companheiro_tipo', 'constelacao_ativa', 'pressagio_tipo', 'modelo', 'armadura_arcana',
  'armazenar\\.magia', 'arcanum\\.\\d\\.magia', 'invocacoes', 'pacto_tomo\\.(truques|rituais)', 'artifice\\.planos',
  'familiar\\.(forma|tipo|situacao)',
].join('|')})$`);

const ATRIBUTOS = {
  forca: 'Força', destreza: 'Destreza', constituicao: 'Constituição',
  inteligencia: 'Inteligência', sabedoria: 'Sabedoria', carisma: 'Carisma',
};

// Campos de texto livre: o histórico só registra que mudaram.
const TEXTOS = {
  aparencia: 'Aparência', personalidade: 'Personalidade', ideais: 'Ideais', lacos: 'Laços',
  defeitos: 'Defeitos', historia_personagem: 'História', notas: 'Anotações', imagem: 'Imagem',
};

/** Devolve o valor como texto; o que não for string ou número vira ''. */
const texto = (v) => (typeof v === 'string' || Number.isFinite(v) ? String(v) : '');

/** Corta o texto para exibição, sem partir um caractere. */
function curto(v) {
  const letras = Array.from(v);
  return letras.length > MAX_EXIBIDO ? `${letras.slice(0, MAX_EXIBIDO).join('')}…` : v;
}

/** Devolve o valor como número finito, ou 0. */
const numero = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Devolve o valor se for um objeto comum; senão, um objeto vazio. */
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Devolve o valor se for uma lista; senão, uma lista vazia. */
const lista = (v) => (Array.isArray(v) ? v : []);

/** Nome de um item de lista, seja ele texto ou objeto com `nome`. */
const nomeDe = (v) => texto(typeof v === 'string' ? v : v?.nome);

/** Guarda o campo no retrato; valor igual ao de ausente fica de fora. */
function por(retrato, campo, valor, ausente) {
  if (valor !== '' && valor !== ausente) retrato.set(campo, { valor, ausente });
}

/** Marca de presença por nome: magias, talentos e efeitos. */
function porNomes(retrato, rotulo, itens) {
  for (const item of lista(itens)) {
    const nome = nomeDe(item);
    if (nome) por(retrato, `${rotulo} ${nome}`, 'sim', 'não');
  }
}

/** Rótulo de um elemento de lista: nome (com o truque da invocação) ou o item do plano. */
function rotuloDe(item) {
  const nome = nomeDe(item);
  if (nome) return item?.truque ? `${nome} (${texto(item.truque)})` : nome;
  return [texto(item?.item_id), texto(item?.base_nome)].filter(Boolean).join(' ');
}

/**
 * Contadores de um objeto aninhado (recursos e usos), um campo por folha. Texto fora da lista
 * permitida, e lista sem rótulo, vão para `ocultos`: o histórico só diz que mudaram.
 */
function porFolhas(retrato, ocultos, rotulo, caminho, valor, nivel = 0) {
  if (nivel > 6 || valor === null || valor === undefined || valor === '') return;
  if (typeof valor === 'boolean') por(retrato, rotulo, valor ? 'sim' : 'não', 'não');
  else if (typeof valor === 'number') por(retrato, rotulo, texto(valor), '0');
  else if (typeof valor === 'string') {
    if (TEXTO_DE_LISTA.test(caminho)) por(retrato, rotulo, valor, '—');
    else ocultos.set(rotulo, valor);
  } else if (Array.isArray(valor)) {
    if (!valor.length) return;
    if (TEXTO_DE_LISTA.test(caminho) && valor.every(rotuloDe)) {
      for (const item of valor) por(retrato, `${rotulo} ${rotuloDe(item)}`, 'sim', 'não');
    } else ocultos.set(rotulo, JSON.stringify(valor));
  } else if (typeof valor === 'object') {
    for (const [chave, v] of Object.entries(valor)) {
      porFolhas(retrato, ocultos, `${rotulo} ${chave.replace(/_/g, ' ')}`, `${caminho}.${chave}`, v, nivel + 1);
    }
  }
}

/** Nível total e uma linha por classe, com a subclasse. */
function porClasses(retrato, ficha) {
  const limpar = (c) => ({ classe: texto(c.classe), subclasse: texto(c.subclasse), nivel: numero(c.nivel) });
  const classes = classesDe({ ...limpar(ficha), classes: lista(ficha.classes).map((c) => limpar(objeto(c))) })
    .filter((c) => c.classe);
  por(retrato, 'Nível', texto(nivelTotal({ classes })), '0');
  for (const c of classes) {
    por(retrato, `Classe ${c.classe}`, `nível ${c.nivel}${c.subclasse ? ` (${c.subclasse})` : ''}`, 'nenhuma');
  }
}

/** Um campo por nome de item, com a quantidade somada e o que está em uso; cargas e usos à parte. */
function porItens(retrato, inventario) {
  const itens = new Map();
  for (const item of lista(inventario)) {
    const nome = nomeDe(item);
    if (!nome) continue;
    const atual = itens.get(nome) || { quantidade: 0, marcas: new Set(), cargas: null, usos: new Map() };
    atual.quantidade += numero(item?.quantidade ?? 1);
    if (item?.equipado) atual.marcas.add('equipado');
    if (item?.sintonizado) atual.marcas.add('sintonizado');
    if (item?.destruido) atual.marcas.add('destruído');
    const estado = objeto(item?.estado_recursos);
    if (estado.cargas !== undefined) atual.cargas = (atual.cargas || 0) + numero(estado.cargas);
    for (const [uso, v] of Object.entries(objeto(estado.usos))) atual.usos.set(uso, (atual.usos.get(uso) || 0) + numero(v));
    itens.set(nome, atual);
  }
  for (const [nome, { quantidade, marcas, cargas, usos }] of itens) {
    por(retrato, `Item ${nome}`, [quantidade, ...[...marcas].sort()].join(', '), 'nenhum');
    if (cargas !== null) por(retrato, `Item ${nome} cargas`, texto(cargas), '—');
    for (const [uso, v] of usos) por(retrato, `Item ${nome} uso ${uso}`, texto(v), '0');
  }
}

/** Modificadores temporários por alvo; o nome deles é digitado e fica de fora. */
function porModificadores(retrato, efeitos) {
  const porAlvo = new Map();
  for (const ef of lista(efeitos)) {
    if (!ef?.manual) continue;
    const alvo = texto(ef.alvo || ef.tipo_velocidade || ef.tipo).replace(/_/g, ' ');
    porAlvo.set(alvo, (porAlvo.get(alvo) || 0) + numero(ef.valor ?? ef.valor_metros));
  }
  for (const [alvo, v] of porAlvo) por(retrato, `Modificador ${alvo}`, texto(v), '0');
}

/** Espaços gastos por círculo, no formato atual ou no antigo `{circulo: {usados}}`. */
function porEspacos(retrato, ficha) {
  const espacos = objeto(ficha.espacos_magia);
  const atual = espacos.conjuracao || espacos.pacto;
  for (const [fonte, rotulo] of [['conjuracao', 'magia'], ['pacto', 'pacto']]) {
    const porCirculo = atual ? objeto(espacos[fonte]) : fonte === 'conjuracao' ? espacos : {};
    for (const [circulo, v] of Object.entries(porCirculo)) {
      por(retrato, `Espaços de ${rotulo} ${circulo}º gastos`, texto(numero(atual ? v : v?.usados)), '0');
    }
  }
  for (const [circulo, v] of Object.entries(objeto(ficha.espacos_magia_extras))) {
    por(retrato, `Espaços extras ${circulo}º`, texto(numero(v)), '0');
  }
}

/** Campos acompanhados da ficha, já como texto; `ocultos` só são comparados. */
function retratar(bruta) {
  const ficha = objeto(bruta);
  const r = new Map();
  const ocultos = new Map();
  por(r, 'Nome', texto(ficha.nome), '—');
  porClasses(r, ficha);
  por(r, 'XP', texto(numero(ficha.xp)), '0');
  for (const [chave, rotulo] of Object.entries(ATRIBUTOS)) por(r, rotulo, texto(numero(objeto(ficha.atributos)[chave])), '0');
  por(r, 'Ignorar limite padrão dos atributos (30)', objeto(ficha.config).ignora_limite_atributo === true ? 'sim' : 'não', 'não');
  por(r, 'Sobrecarga de peso reduz o Deslocamento', objeto(ficha.config).sobrecarga_afeta_deslocamento === true ? 'sim' : 'não', 'não');
  por(r, 'PV', texto(numero(ficha.pv_atual)), '0');
  por(r, 'PV máximo', texto(numero(ficha.pv_max_override || ficha.pv_max)), '0');
  por(r, 'PV temporário', texto(numero(ficha.pv_temporario)), '0');
  por(r, 'Exaustão', texto(numero(ficha.exaustao)), '0');
  porNomes(r, 'Condição', ficha.condicoes);
  por(r, 'Inspiração heroica', ficha.inspiracao_heroica ? 'sim' : 'não', 'não');
  por(r, 'Salvaguarda de morte: sucessos', texto(numero(ficha.morte_sucessos)), '0');
  por(r, 'Salvaguarda de morte: falhas', texto(numero(ficha.morte_falhas)), '0');
  for (const [faces, v] of Object.entries(objeto(ficha.dados_vida))) {
    por(r, `Dados de vida d${faces} gastos`, texto(numero(v?.usados)), '0');
  }
  porEspacos(r, ficha);
  porFolhas(r, ocultos, 'Recurso', 'recurso', ficha.recursos);
  porFolhas(r, ocultos, 'Uso', 'uso', ficha.usos_habilidades);
  porItens(r, ficha.inventario);
  for (const [moeda, v] of Object.entries(objeto(ficha.moedas))) por(r, `Moedas ${moeda.toUpperCase()}`, texto(numero(v)), '0');
  porNomes(r, 'Magia preparada', ficha.magias_preparadas);
  porNomes(r, 'Magia conhecida', ficha.magias_conhecidas);
  porNomes(r, 'Grimório', ficha.grimorio);
  porNomes(r, 'Talento', ficha.talentos);
  porNomes(r, 'Efeito', lista(ficha.efeitos_magicos).filter((ef) => !ef?.manual));
  porModificadores(r, ficha.efeitos_magicos);
  porNomes(r, 'Magia personalizada', ficha.magias_customizadas);
  for (const magia of lista(ficha.magias_customizadas)) {
    const nome = nomeDe(magia);
    if (nome) ocultos.set(`Detalhes da magia personalizada ${nome}`, JSON.stringify(magia));
  }
  return { r, ocultos };
}

/** O que mudou entre duas versões da ficha: `[{campo, antes, depois}]`, todos texto. */
export function compararFichas(antes, depois) {
  const { r: a, ocultos: ocultosAntes } = retratar(antes);
  const { r: b, ocultos: ocultosDepois } = retratar(depois);
  // O Bárbaro grava a CD 10 ao abrir a ficha; o surgimento dela não é mudança.
  const CD_INICIAL = 'Recurso furia implacavel cd';
  if (!a.has(CD_INICIAL) && b.get(CD_INICIAL)?.valor === '10') b.delete(CD_INICIAL);
  const mudancas = [];
  for (const campo of new Set([...a.keys(), ...b.keys()])) {
    const ausente = (a.get(campo) || b.get(campo)).ausente;
    const de = a.get(campo)?.valor ?? ausente;
    const para = b.get(campo)?.valor ?? ausente;
    if (de !== para) mudancas.push({ campo, antes: de, depois: para });
  }
  for (const campo of new Set([...ocultosAntes.keys(), ...ocultosDepois.keys()])) {
    const de = ocultosAntes.get(campo);
    const para = ocultosDepois.get(campo);
    // Magia personalizada incluída ou removida já aparece pela presença.
    if (de === para || (campo.startsWith('Detalhes da magia') && (de === undefined || para === undefined))) continue;
    mudancas.push({ campo, antes: '', depois: 'alterado' });
  }
  for (const [chave, campo] of Object.entries(TEXTOS)) {
    if ((objeto(antes)[chave] || '') !== (objeto(depois)[chave] || '')) mudancas.push({ campo, antes: '', depois: 'alterado' });
  }
  return mudancas.slice(0, MAX_MUDANCAS);
}

/** Deixa só as mudanças com formato exibível. */
export function mudancasSeguras(mudancas) {
  return lista(mudancas)
    .map((m) => ({ campo: texto(m?.campo), antes: texto(m?.antes), depois: texto(m?.depois) }))
    .filter((m) => m.campo && (m.antes || m.depois))
    .slice(0, MAX_MUDANCAS);
}

/** Junta dois salvamentos seguidos: vale o primeiro `antes` e o último `depois`. */
export function juntarEntradas(a, b) {
  const porCampo = new Map(mudancasSeguras(a).map((m) => [m.campo, m]));
  for (const m of mudancasSeguras(b)) {
    const anterior = porCampo.get(m.campo);
    porCampo.set(m.campo, anterior ? { campo: m.campo, antes: anterior.antes, depois: m.depois } : m);
  }
  return [...porCampo.values()].filter((m) => m.antes !== m.depois).slice(0, MAX_MUDANCAS);
}

/** Linha de uma mudança, ex.: "PV 32 → 22". */
export function descreverMudanca({ campo, antes, depois }) {
  return antes ? `${curto(campo)} ${curto(antes)} → ${curto(depois)}` : `${curto(campo)} ${curto(depois)}`;
}
