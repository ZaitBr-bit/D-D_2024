// ============================================================
// Personagens de teste da criação: catálogo com os dados do livro e um
// estado com todas as vagas preenchidas.
// Usado por criacao-troca.test.mjs e criacao-pendencias.test.mjs.
// ============================================================
import { modulosApp, lerAntecedentesDados } from './harness.mjs';

const { criacaoCatalogo, criadorEquipamento, moedas, store, db } = await modulosApp();
const { montarCatalogo } = criacaoCatalogo;

export const ANTECEDENTES = lerAntecedentesDados();
export const ESPECIES = (await db.getEspecies()).especies;
export const BASE = montarCatalogo({ antecedentes: ANTECEDENTES, especies: ESPECIES, classeData: null });
export const CLASSES = Object.keys(BASE.classes);
export const CLASSE_DATA = {};
const MAGIAS = {};
for (const nome of CLASSES) {
  CLASSE_DATA[nome] = await db.getClasse(nome);
  if (BASE.classes[nome].conjurador) MAGIAS[nome] = (await db.getMagiasClasse(nome)).lista_magias;
}

export const COMPRADO = { nome: 'Corda', tipo: 'equipamento', quantidade: 1, equipado: false, dados: {} };

/** Catálogo de quem está na classe `classe` e, na troca, vinha de `anterior`. */
export function catalogoDe(classe, anterior = null) {
  return montarCatalogo({
    antecedentes: ANTECEDENTES, especies: ESPECIES,
    classeData: CLASSE_DATA[classe], classeDataAnterior: CLASSE_DATA[anterior] || null,
  });
}

/** Nomes das magias da classe naquele círculo (0 = truques). */
function magiasDe(classe, circulo) {
  const lista = MAGIAS[classe]?.[circulo === 0 ? 'Truques' : `${circulo}º Círculo`] || [];
  return lista.map((m) => m.nome || m);
}

/** Completa `atuais` até `qtd`: primeiro as preferidas que forem válidas, depois a primeira opção livre. */
function preencher(atuais, qtd, opcoes, preferidas = [], ocupadas = []) {
  const lista = [...atuais];
  for (const o of [...preferidas.filter((x) => opcoes.includes(x)), ...opcoes]) {
    if (lista.length >= qtd) break;
    if (!lista.includes(o) && !ocupadas.includes(o)) lista.push(o);
  }
  return lista;
}

/** Acrescenta à lista do personagem o que ainda não está nela. */
function somar(p, campo, valores) {
  for (const v of valores) if (!p[campo].includes(v)) p[campo].push(v);
}

/**
 * Preenche só as vagas livres, nunca corrige nem apaga: uma sobra deixada pela
 * troca continua no resultado e aparece na comparação.
 */
export function completar(estado, preferido = null, { versatil = 'Iniciado em Magia' } = {}) {
  const { personagem: p, escolhas: e } = structuredClone(estado);
  const pref = preferido?.personagem || {};
  const prefE = preferido?.escolhas || {};
  const cat = catalogoDe(p.classe);
  const info = cat.classes[p.classe];
  const ant = ANTECEDENTES.find((a) => a.nome === p.antecedente);

  // Espécie
  const traco = cat.tracosEspecie[p.especie];
  if (traco) {
    p.tracos_escolhidos = preencher(p.tracos_escolhidos, traco.maxEscolhas,
      traco.opcoes?.map((o) => o.nome) || traco.tracos, pref.tracos_escolhidos);
  }
  const daEspecie = cat.escolhasEspecie[p.especie] || {};
  if (daEspecie.pericia) {
    const { campo, qtd, opcoes } = daEspecie.pericia;
    const lista = preencher([p[campo]].flat().filter(Boolean), qtd, opcoes || cat.pericias, [pref[campo]].flat(),
      [...(e.pericias_classe_sel || []), ...(prefE.pericias_classe_sel || []), ...ant.pericias.split(', '),
        ...[p, pref].flatMap((x) => Object.values(x.escolhas_talento || {}).flat())]);
    p[campo] = qtd > 1 ? lista : lista[0];
  }
  if (daEspecie.ferramenta && !p[daEspecie.ferramenta.campo]) {
    p[daEspecie.ferramenta.campo] = pref[daEspecie.ferramenta.campo] || 'Kit de Veneno';
  }
  if (daEspecie.talento && !p.talento_versatil) p.talento_versatil = pref.talento_versatil || versatil;

  // Antecedente
  const escolhaAnt = cat.escolhasAntecedente[p.antecedente];
  if (escolhaAnt) {
    const { campo, opcoes } = escolhaAnt;
    p.escolhas_antecedente[campo] ||= preencher([], 1, opcoes, [pref.escolhas_antecedente?.[campo]])[0];
  }
  const campoFerramenta = escolhaAnt?.campo || 'ferramenta_escolhida';
  const ferramenta = escolhaAnt ? p.escolhas_antecedente[campoFerramenta] : ant.ferramentas;
  somar(p, campoFerramenta === 'instrumento_escolhido' ? 'proficiencias_instrumentos' : 'proficiencias_ferramentas', [ferramenta]);
  e.ferramentaAntecedenteAtual ||= { valor: ferramenta, campo: campoFerramenta };
  e.pericias_antecedente ||= ant.pericias.split(', ');
  e.atributos_antecedente ||= ant.valores_atributo.split(', ');
  p.talento_antecedente ||= ant.talento.replace(/\s*\(veja.*\)/, '');
  // Habilidoso e Iniciado em Magia podem vir das duas fontes: conta ocorrências, não presença.
  const quantas = (lista, nome) => lista.filter((x) => x === nome).length;
  const devidos = [p.talento_antecedente, p.talento_versatil].filter(Boolean);
  for (const nome of devidos) if (quantas(p.talentos, nome) < quantas(devidos, nome)) p.talentos.push(nome);
  if (!Object.keys(p.bonus_antecedente).length) {
    const chaves = { 'Força': 'forca', 'Destreza': 'destreza', 'Constituição': 'constituicao',
      'Inteligência': 'inteligencia', 'Sabedoria': 'sabedoria', 'Carisma': 'carisma' };
    [e.bonus2, e.bonus1] = e.atributos_antecedente;
    p.bonus_antecedente = { [chaves[e.bonus2]]: 2, [chaves[e.bonus1]]: 1 };
    for (const [k, v] of Object.entries(p.bonus_antecedente)) p.atributos[k] += v;
  }

  // Escolhas dos talentos
  const concedidas = () => [...e.pericias_antecedente, p.pericia_especie, ...(p.pericias_especie || []),
    ...Object.values(p.escolhas_talento || {}).flat().filter((x) => cat.pericias.includes(x))].filter(Boolean);
  for (const [contexto, nome] of [['versatil', p.talento_versatil], ['antecedente', p.talento_antecedente]]) {
    const qtd = cat.numEscolhasTalento(nome);
    if (!qtd) continue;
    p.escolhas_talento ||= {};
    p.escolhas_talento[contexto] = preencher(p.escolhas_talento[contexto] || [], qtd, cat.opcoesTalento(nome),
      pref.escolhas_talento?.[contexto], [...concedidas(), ferramenta, ...(e.pericias_classe_sel || [])]);
  }

  // Classe
  for (const [chave, config] of Object.entries(cat.escolhasClasse[p.classe] || {})) {
    if (config.nivelMinimo > 1) continue;
    const opcoes = config.opcoes?.map((o) => o.nome) || info.pericias_opcoes;
    p.escolhas_classe[chave] = preencher(p.escolhas_classe[chave] || [], config.maxEscolhas, opcoes,
      pref.escolhas_classe?.[chave]);
    const efeito = config.opcoes?.find((o) => o.nome === p.escolhas_classe[chave][0])?.efeito;
    if (efeito && !p[chave]) {
      p[chave] = p.escolhas_classe[chave][0];
      p.extras_classe = { ...p.extras_classe, ordem: p[chave], ...efeito };
    }
  }
  e.pericias_classe_sel = preencher(e.pericias_classe_sel || [], info.num_pericias,
    info.pericias_opcoes || cat.pericias, prefE.pericias_classe_sel, concedidas());
  somar(p, 'pericias_proficientes', [...concedidas(), ...e.pericias_classe_sel]);

  // Equipamento: opção A dos dois pacotes
  if (/instrumento musical à sua escolha/i.test(CLASSE_DATA[p.classe].tracos_basicos['Equipamento Inicial'])) {
    p.instrumento_classe_escolhido ||= 'Alaúde';
  }
  const textos = {
    classe: [p.classe, CLASSE_DATA[p.classe].tracos_basicos['Equipamento Inicial']],
    antecedente: [p.antecedente, ant.equipamento.replace(/\*/g, '')],
  };
  for (const [tipo, [nome, texto]] of Object.entries(textos)) {
    if (p[`escolha_equip_${tipo}`]) continue;
    p[`escolha_equip_${tipo}`] = 'A';
    const opcao = criadorEquipamento.parseEquipamentoOpcoes(texto).find((o) => o.letra === 'A');
    p.inventario.push(...criadorEquipamento.montarItensEquipamentoInicial(opcao, tipo, nome, {},
      { escolhasAntecedente: p.escolhas_antecedente }));
    p.moedas = moedas.adicionarMoeda(p.moedas, opcao.moedaTipo, opcao.moedaQtd);
  }

  // Magias
  const gratis = cat.truquesDaEspecie(p.especie, p.tracos_escolhidos);
  const fontesIM = [['antecedente', p.talento_antecedente], ['versatil', p.talento_versatil]]
    .filter(([, t]) => t?.startsWith('Iniciado em Magia'));
  for (const [origem, talento] of fontesIM) {
    p.iniciado_em_magia_instancias ||= [];
    let im = p.iniciado_em_magia_instancias.find((x) => x.origem === origem);
    if (!im) {
      im = { lista: '', atributo: '', truques: [], magia: '', origem };
      p.iniciado_em_magia_instancias.push(im);
    }
    const outras = p.iniciado_em_magia_instancias.filter((x) => x !== im);
    const prefIM = pref.iniciado_em_magia_instancias?.find((x) => x.origem === origem) || {};
    const fixa = talento.match(/\((.+)\)/)?.[1];
    const fixaDoAntecedente = p.talento_antecedente.match(/^Iniciado em Magia \((.+)\)/)?.[1];
    im.lista ||= fixa || preencher([], 1, ['Clérigo', 'Druida', 'Mago'], [prefIM.lista],
      [fixaDoAntecedente, ...outras.map((x) => x.lista)])[0];
    im.atributo ||= prefIM.atributo || 'sabedoria';
    im.truques = preencher(im.truques, 2, magiasDe(im.lista, 0), prefIM.truques,
      [...gratis, ...outras.flatMap((x) => x.truques), ...p.magias_conhecidas.map((m) => m.nome)]);
    im.magia ||= preencher([], 1, magiasDe(im.lista, 1), [prefIM.magia], outras.map((x) => x.magia))[0];
  }
  if (info.conjurador) {
    const { truques, preparadas } = cat.limitesMagia(1);
    const comoMagia = (circulo) => (nome) => ({ nome, circulo, classe: p.classe });
    const nomes = (lista) => (lista || []).map((m) => m.nome);
    const doIM = (p.iniciado_em_magia_instancias || []).flatMap((x) => x.truques);
    p.magias_conhecidas = preencher(nomes(p.magias_conhecidas), truques + (p.extras_classe.truques_extra || 0),
      magiasDe(p.classe, 0), nomes(pref.magias_conhecidas), [...gratis, ...doIM]).map(comoMagia(0));
    if (p.classe === 'Mago') {
      p.grimorio = preencher(nomes(p.grimorio), 6, magiasDe('Mago', 1), nomes(pref.grimorio))
        .map((nome) => ({ nome, circulo: 1 }));
    }
    const fonte = p.classe === 'Mago' ? nomes(p.grimorio) : magiasDe(p.classe, 1);
    p.magias_preparadas = preencher(nomes(p.magias_preparadas), preparadas, fonte, nomes(pref.magias_preparadas))
      .map(comoMagia(1));
  }

  // Detalhes
  p.idiomas = ['Comum', ...preencher(p.idiomas.filter((i) => i !== 'Comum'), 2, ['Anão', 'Élfico', 'Orc'])];
  p.tamanho ||= preencher([], 1, cat.tamanhosDaEspecie(p.especie), [pref.tamanho])[0];
  return { personagem: p, escolhas: e };
}

/** Personagem com todas as vagas preenchidas; `preferido` empresta as escolhas que forem válidas. */
export function estadoCompleto(classe, especie, antecedente, preferido = null, opcoes = {}) {
  const p = store.criarPersonagemVazio();
  Object.assign(p, { id: 'troca', nome: 'Teste', classe, especie, antecedente, criado_em: '', atualizado_em: '' });
  p.atributos_base = { forca: 8, destreza: 12, constituicao: 13, inteligencia: 15, sabedoria: 14, carisma: 10 };
  p.atributos = { ...p.atributos_base };
  const escolhas = { attrMode: 'standard', stdAssign: { forca: 5, destreza: 3, constituicao: 2, inteligencia: 0, sabedoria: 1, carisma: 4 } };
  return completar({ personagem: p, escolhas }, preferido, opcoes);
}
