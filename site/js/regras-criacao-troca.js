// ============================================================
// Criação de personagem: efeito de trocar classe, espécie, antecedente
// ou uma escolha deles.
//
// Regra pura: recebe os estados de antes e depois do popup e o catálogo
// (creator/catalogo.js). Sem DOM e sem nome fixo de classe, espécie ou
// antecedente: o que cada opção concede vem das tabelas do catálogo.
// ============================================================
import { criarCarteiraVazia, removerQuantidadeMoeda } from './moedas.js';
import { classeInicial, nivelNa } from './regras-multiclasse.js';

/** Chaves de dadosCache que são escolhas do jogador (o resto são dados do livro). */
export const CHAVES_ESCOLHAS = [
  'attrMode', 'stdAssign', 'pbValues', 'rolagemValores', 'rolagemDados', 'rolagemAssign', 'manualValores',
  'pericias_classe_sel', 'modo_bonus', 'bonus2', 'bonus1', 'bonus111',
  'pericias_antecedente', 'atributos_antecedente', 'ferramentaAntecedenteAtual',
];

const CHAVES_BONUS = ['modo_bonus', 'bonus2', 'bonus1', 'bonus111'];
export const INICIADO = 'Iniciado em Magia';
const ROTULO_INICIADO = 'Talento Iniciado em Magia e as magias dele';

/** Copia de dadosCache só as escolhas; chave que não existe lá não aparece no resultado. */
export function recortarEscolhas(dados) {
  const recorte = {};
  for (const chave of CHAVES_ESCOLHAS) {
    if (dados?.[chave] !== undefined) recorte[chave] = structuredClone(dados[chave]);
  }
  return recorte;
}

/** Recalcula no próprio estado: atributos = valores base + bônus do antecedente. */
export function recalcularAtributos(estado) {
  const p = estado.personagem;
  p.atributos = { ...p.atributos_base };
  for (const [chave, bonus] of Object.entries(p.bonus_antecedente || {})) {
    // atributo-base: na criação não há item nem efeito, então vale o valor-base.
    p.atributos[chave] = (p.atributos[chave] ?? 10) + bonus;
  }
}

/** Nome do talento sem o sufixo de lista: "Iniciado em Magia (Clérigo)" vira "Iniciado em Magia". */
export function nomeBaseTalento(talento) {
  return (typeof talento === 'string' ? talento : talento?.nome || '').replace(/\s*\(.*\)$/, '').trim();
}

/**
 * De onde vem cada Iniciado em Magia do personagem, na ordem de `talentos`.
 * `listaFixa` é a lista imposta pelo antecedente, ou null quando o jogador escolhe.
 */
export function origensIniciadoEmMagia(personagem) {
  const origens = [];
  (personagem.talentos || []).forEach((talento, i) => {
    if (nomeBaseTalento(talento) !== INICIADO) return;
    const nome = typeof talento === 'string' ? talento : talento.nome;
    const doAntecedente = i === 0 && Boolean(personagem.talento_antecedente);
    const lista = nome.match(/\(([^)]+)\)/)?.[1]?.trim();
    origens.push({
      origem: doAntecedente ? 'antecedente' : 'versatil',
      listaFixa: ['Clérigo', 'Druida', 'Mago'].includes(lista) ? lista : null,
    });
  });
  return origens;
}

/** Instância de cada origem (null se faltar): casa por `origem` e, sem esse campo, pela posição. */
export function casarInstancias(instancias, origens) {
  const lista = Array.isArray(instancias) ? instancias : [];
  return origens.map(({ origem }, i) => lista.find((im) => im?.origem === origem)
    || (lista[i] && !lista[i].origem ? lista[i] : null));
}

/** Nome da classe do personagem; vazio antes da escolha. No criador só existe a classe inicial. */
export function classeDe(personagem) {
  return classeInicial(personagem)?.classe || '';
}

/** Separa por vírgula um campo de texto do livro ("Arcanismo, História"). */
function separar(texto) {
  return (texto || '').split(',').map((x) => x.trim()).filter(Boolean);
}

/** Lista sem vazios a partir de um campo que guarda um valor ou vários. */
export function comoLista(valor) {
  return [valor].flat().filter(Boolean);
}

/** Dados do antecedente do personagem no livro; null também quando a lista não carregou. */
export function dadosDoAntecedente(personagem, catalogo) {
  return catalogo.antecedentes?.find((a) => a.nome === personagem.antecedente) || null;
}

/** Ferramenta, instrumento ou jogo que o antecedente concede: { valor, campo }, ou null. */
function ferramentaDoAntecedente(personagem, catalogo) {
  const escolha = catalogo.escolhasAntecedente[personagem.antecedente];
  const campo = escolha?.campo || 'ferramenta_escolhida';
  const valor = escolha
    ? personagem.escolhas_antecedente?.[campo]
    : dadosDoAntecedente(personagem, catalogo)?.ferramentas?.trim();
  return valor ? { valor, campo } : null;
}

/** Nomes válidos de uma escolha de classe, conforme o tipo declarado na tabela. */
function opcoesDaEscolha(config, infoClasse, catalogo) {
  if (config.tipo === 'pericias') return infoClasse?.pericias_opcoes || catalogo.pericias;
  if (config.tipo === 'pericias_fixas') return config.opcoes_fixas || [];
  return (config.opcoes || []).map((o) => o.nome);
}

/** Escolhas da classe disponíveis no nível do personagem, como pares [chave, config]. */
export function escolhasDaClasse(personagem, catalogo) {
  const classe = classeDe(personagem);
  const nivel = nivelNa(personagem, classe) || 1;
  return Object.entries(catalogo.escolhasClasse[classe] || {})
    .filter(([, config]) => parseInt(config.nivelMinimo || 1) <= nivel);
}

/** Opção de tabela com efeito próprio (Ordem Divina/Primal): tem campo espelho no personagem. */
function temEfeito(config) {
  return (config.opcoes || []).some((o) => o.efeito);
}

/** Truques da classe, sem os concedidos por outra origem. */
function truquesDaClasse(personagem) {
  return (personagem.magias_conhecidas || []).filter((m) => m.circulo === 0 && !m.origem);
}

/** Limite de truques da classe: tabela do nível mais o que a escolha da classe soma. Null sem classe ou sem dados. */
export function limiteDeTruques(personagem, catalogo) {
  if (!classeDe(personagem) || !catalogo.classeData) return null;
  const nivel = nivelNa(personagem, classeDe(personagem)) || 1;
  return catalogo.limitesMagia(nivel).truques + (personagem.extras_classe?.truques_extra || 0);
}

/**
 * Perícias que não vêm da escolha da classe: antecedente, espécie e talentos, sem repetir.
 * Habilidoso mistura perícias e ferramentas: só as perícias entram.
 *
 * @param {{personagem: object, escolhas: object}} estado
 * @param {{escolhasEspecie: object, pericias: string[]}} tabelas O catálogo serve.
 */
function periciasForaDaClasse({ personagem: p, escolhas }, { escolhasEspecie, pericias }) {
  const campos = Object.values(escolhasEspecie).map((c) => c.pericia?.campo).filter(Boolean);
  return [...new Set([
    ...comoLista(escolhas.pericias_antecedente),
    ...[...new Set(campos)].flatMap((campo) => comoLista(p[campo])),
    ...Object.values(p.escolhas_talento || {}).flat().filter((x) => pericias.includes(x)),
  ])];
}

/** Quantas opções da lista da classe sobram além das que ela exige; negativo = a classe não fecha. */
function folgaDaClasse(info, concedidas, pericias) {
  return (info.pericias_opcoes || pericias).filter((x) => !concedidas.includes(x)).length - info.num_pericias;
}

/**
 * Regra das caixas de perícia de um popup: só cabe perícia nova que `aplicarTroca` mantém.
 * @param {{personagem: object, escolhas: object}} estado
 * @param {'antecedente'|'especie'|null} popup Popup aberto; null não desconta nenhum.
 * @param {string[]} novas Perícias fixas da opção aberta no popup do antecedente.
 * @param {{classes: object, escolhasEspecie: object, pericias: string[]}} tabelas O catálogo serve.
 * @returns {{concedidas: string[], cabe: (opcao: string, outras: string[], daCaixa?: string[]) => boolean}}
 *   `concedidas`: perícias que não vêm da classe nem das escolhas do popup. `outras`: valores das outras caixas.
 *   `daCaixa`: todas as opções da caixa. Se nenhuma nova cabe na classe, valem todas as novas (a troca
 *   pede para refazer o talento); se não há nova, valem as já concedidas.
 */
export function regraDoPopup({ personagem, escolhas }, popup, novas, tabelas) {
  const p = { ...personagem, escolhas_talento: { ...personagem.escolhas_talento } };
  if (popup) delete p.escolhas_talento[popup === 'especie' ? 'versatil' : popup];
  if (popup === 'especie') {
    for (const { pericia } of Object.values(tabelas.escolhasEspecie)) if (pericia) delete p[pericia.campo];
  }
  const pericias_antecedente = popup === 'antecedente' ? novas : escolhas.pericias_antecedente;
  const concedidas = periciasForaDaClasse({ personagem: p, escolhas: { pericias_antecedente } }, tabelas);

  const info = tabelas.classes[classeDe(personagem)];
  // Antes do antecedente, guarda lugar para as duas perícias fixas que ele vai conceder.
  const reserva = popup === 'antecedente' || personagem.antecedente ? 0 : 2;
  /** True se a classe ainda fecha com a opção marcada. */
  const cabeNaClasse = (opcao, outras) => {
    if (!info || !(info.pericias_opcoes || tabelas.pericias).includes(opcao)) return true;
    return folgaDaClasse(info, [...concedidas, ...outras, opcao], tabelas.pericias) >= reserva;
  };
  const cabe = (opcao, outras, daCaixa = []) => {
    if (outras.includes(opcao)) return false;
    const novas = daCaixa.filter((x) => !concedidas.includes(x) && !outras.includes(x));
    if (concedidas.includes(opcao)) return daCaixa.length > 0 && !novas.length;
    return cabeNaClasse(opcao, outras) || (novas.length > 0 && !novas.some((x) => cabeNaClasse(x, outras)));
  };
  return { concedidas, cabe };
}

/** True se a instância de Iniciado em Magia tem alguma escolha feita. */
function instanciaPreenchida(im) {
  return Boolean(im && (im.lista || im.atributo || im.truques?.length || im.magia));
}

/** Lança erro se faltam os dados da classe antiga: sem eles, o dinheiro do pacote dela ficaria na carteira. */
function exigirDadosDaClasse(nome, catalogo) {
  // Classe fora de `classes` não existe mais: ninguém tem como carregar os dados dela.
  if (!catalogo.classes[nome]) return;
  if ([catalogo.classeData, catalogo.classeDataAnterior].some((c) => c?.nome === nome)) return;
  throw new Error(`aplicarTroca: faltou catalogo.classeDataAnterior com os dados de ${nome} para retirar o pacote inicial.`);
}

/** Tira itens e dinheiro do pacote inicial de `tipo` ('classe' ou 'antecedente') da opção antiga. */
function retirarPacote(ctx, tipo, nomeAntigo) {
  const { p, catalogo } = ctx;
  const campo = `escolha_equip_${tipo}`;
  const rotulo = tipo === 'classe' ? 'equipamento da classe' : 'equipamento do antecedente';
  const letra = p[campo];
  const tinhaItens = (p.inventario || []).some((item) => item.origemTipo === tipo);
  p.inventario = (p.inventario || []).filter((item) => item.origemTipo !== tipo);
  p[campo] = null;
  if (!letra) return;

  if (tipo === 'classe') exigirDadosDaClasse(nomeAntigo, catalogo);
  const dinheiro = catalogo.dinheiroDoPacote(tipo, nomeAntigo, letra);
  if (dinheiro?.qtd) ctx.sai.push(`Itens e dinheiro do ${rotulo}`);
  else if (tinhaItens) ctx.sai.push(`Itens do ${rotulo}`);
  if (tipo === 'classe' ? classeDe(p) : p.antecedente) {
    ctx.refazer.push(`E${rotulo.slice(1)}`);
  }
  if (!dinheiro) {
    ctx.avisos.push(`O dinheiro do ${rotulo} anterior não pôde ser conferido e continua na carteira.`);
    return;
  }
  if (!dinheiro.qtd) return;
  const { sucesso, moedas } = removerQuantidadeMoeda(p.moedas, dinheiro.tipo, dinheiro.qtd);
  p.moedas = sucesso ? moedas : criarCarteiraVazia();
  if (!sucesso) {
    ctx.avisos.push(`Parte do dinheiro do ${rotulo} já foi gasta: a carteira fica zerada e os itens comprados continuam.`);
  }
}

/** Opção que o livro não tem mais conta como não escolhida; lista não carregada não descarta nada. */
function descartarOpcoesExtintas({ p, catalogo }) {
  if (classeDe(p) && !catalogo.classes[classeDe(p)]) p.classe = '';
  const especiesCompletas = catalogo.especies && !catalogo.especiesIncompletas;
  if (p.especie && especiesCompletas && !catalogo.especies.some((e) => e.nome === p.especie)) p.especie = '';
  if (p.antecedente && catalogo.antecedentes && !dadosDoAntecedente(p, catalogo)) p.antecedente = '';
}

/** Classe diferente: saem subclasse, magias, equipamento e proficiências que a antiga deu. */
function limparClasseAntiga(ctx) {
  const { a, p, catalogo } = ctx;
  const antiga = classeDe(a);
  for (const [chave, config] of escolhasDaClasse(a, catalogo)) {
    const feitas = comoLista(a.escolhas_classe?.[chave]);
    if (feitas.length) ctx.sai.push(`${config.titulo}: ${feitas.join(', ')}`);
  }
  if (a.subclasse) ctx.sai.push(`Subclasse ${a.subclasse}`);
  if (!(catalogo.classeData?.subclasses || []).some((s) => s.nome === p.subclasse)) p.subclasse = '';
  p.proficiencias_extra = [];
  if (p.instrumento_classe_escolhido) p.instrumento_classe_escolhido = null;
  retirarPacote(ctx, 'classe', antiga);

  const daClasse = (m) => !m.origem || m.classe === antiga;
  const tinhaMagia = (a.grimorio || []).length > 0
    || [...(a.magias_conhecidas || []), ...(a.magias_preparadas || [])].some(daClasse);
  p.magias_conhecidas = (p.magias_conhecidas || []).filter((m) => !daClasse(m));
  p.magias_preparadas = (p.magias_preparadas || []).filter((m) => !daClasse(m));
  p.grimorio = [];
  p.espacos_magia = {};
  if (!tinhaMagia) return;
  ctx.sai.push(`Truques e magias de ${antiga}`);
  const limite = limiteDeTruques(p, catalogo);
  if (limite > 0) ctx.refazer.push('Truques da classe');
  if (limite !== null && catalogo.limitesMagia(nivelNa(p, classeDe(p)) || 1).preparadas > 0) {
    ctx.refazer.push('Magias da classe');
  }
}

/** Mantém só as escolhas que a classe atual oferece e refaz os campos espelho (ordem, extras). */
function ajustarEscolhasDaClasse({ p, catalogo }) {
  const info = catalogo.classes[classeDe(p)];
  const novas = {};
  const espelhos = {};
  let extras = {};
  for (const [chave, config] of escolhasDaClasse(p, catalogo)) {
    const validas = opcoesDaEscolha(config, info, catalogo);
    const marcadas = comoLista(p.escolhas_classe?.[chave]);
    const comEfeito = temEfeito(config);
    // Ordem gravada só no campo espelho também conta como escolhida.
    const feitas = (marcadas.length || !comEfeito ? marcadas : comoLista(p[chave]))
      .filter((x) => validas.includes(x)).slice(0, config.maxEscolhas);
    if (feitas.length || p.escolhas_classe?.[chave]) novas[chave] = feitas;
    if (!comEfeito) continue;
    espelhos[chave] = feitas[0] || '';
    const efeito = config.opcoes.find((o) => o.nome === feitas[0])?.efeito;
    if (efeito) extras = { ordem: feitas[0], ...structuredClone(efeito) };
  }
  p.escolhas_classe = novas;
  p.extras_classe = extras;
  for (const configs of Object.values(catalogo.escolhasClasse)) {
    for (const [chave, config] of Object.entries(configs)) {
      if (temEfeito(config)) p[chave] = espelhos[chave] || '';
    }
  }
}

/** Mantém só traço, perícia, ferramenta e talento que a espécie atual oferece. */
function ajustarEspecie(ctx) {
  const { a, p, catalogo } = ctx;
  const traco = catalogo.tracosEspecie[p.especie];
  const nomesTraco = traco?.opcoes?.map((o) => o.nome) || traco?.tracos || [];
  p.tracos_escolhidos = (p.tracos_escolhidos || []).filter((t) => nomesTraco.includes(t))
    .slice(0, traco?.maxEscolhas || 0);

  const atual = catalogo.escolhasEspecie[p.especie] || {};
  const oferecidos = [atual.pericia, atual.ferramenta].filter(Boolean);
  for (const config of Object.values(catalogo.escolhasEspecie).flatMap((c) => [c.pericia, c.ferramenta])) {
    if (!config || !(config.campo in p)) continue;
    const oferta = oferecidos.find((o) => o.campo === config.campo);
    const invalida = oferta?.opcoes && !comoLista(p[config.campo]).every((x) => oferta.opcoes.includes(x));
    if (!oferta || invalida) delete p[config.campo];
  }
  if (!atual.talento) delete p.talento_versatil;

  const tamanhos = catalogo.tamanhosDaEspecie(p.especie);
  const imposto = ctx.mudou.especie && catalogo.tamanhosDaEspecie(a.especie).length === 1;
  if (imposto && tamanhos.length > 1) {
    // O jogador não escolheu o tamanho antigo: Detalhes aplica o padrão da espécie nova.
    p.tamanho = '';
  } else if (p.tamanho && tamanhos.length && !tamanhos.includes(p.tamanho)) {
    ctx.sai.push(`Tamanho ${p.tamanho}`);
    // Com um tamanho só não há o que escolher.
    p.tamanho = tamanhos.length === 1 ? tamanhos[0] : '';
    if (!p.tamanho) ctx.refazer.push('Tamanho');
  }

  if (ctx.mudou.especie && a.especie) listarPerdasDaEspecie(ctx);
  // Na mesma espécie, só o talento que tinha escolhas leva algo embora. O Iniciado em Magia é listado com as magias.
  const levaEscolhas = ctx.mudou.especie ? a.especie : a.escolhas_talento?.versatil?.length;
  if (levaEscolhas && a.talento_versatil && a.talento_versatil !== p.talento_versatil
    && nomeBaseTalento(a.talento_versatil) !== INICIADO) {
    ctx.sai.push(`Talento ${a.talento_versatil}`);
  }
}

/** Lista no aviso os traços, perícias e ferramentas da espécie anterior que saem. */
function listarPerdasDaEspecie({ a, p, sai, catalogo }) {
  const tracoAntigo = catalogo.tracosEspecie[a.especie];
  if (tracoAntigo && a.tracos_escolhidos?.length) {
    sai.push(`${tracoAntigo.titulo}: ${a.tracos_escolhidos.join(', ')}`);
  }
  const antiga = catalogo.escolhasEspecie[a.especie] || {};
  for (const config of [antiga.pericia, antiga.ferramenta].filter(Boolean)) {
    const perdidas = comoLista(a[config.campo]).filter((x) => !comoLista(p[config.campo]).includes(x));
    if (perdidas.length) sai.push(`${config.traco}: ${perdidas.join(', ')}`);
  }
}

/** Troca a ferramenta que o antecedente deixou nas proficiências pela que ele concede agora. */
function ajustarFerramentaDoAntecedente({ p, e, catalogo }) {
  const campoDe = (f) => (f.campo === 'instrumento_escolhido' ? 'proficiencias_instrumentos' : 'proficiencias_ferramentas');
  const antiga = e.ferramentaAntecedenteAtual;
  const nova = ferramentaDoAntecedente(p, catalogo);
  const mesma = antiga?.valor === nova?.valor && antiga?.campo === nova?.campo;
  if (antiga && !mesma) {
    const indice = (p[campoDe(antiga)] || []).indexOf(antiga.valor);
    if (indice >= 0) p[campoDe(antiga)].splice(indice, 1);
  }
  delete e.ferramentaAntecedenteAtual;
  if (!nova) return;
  e.ferramentaAntecedenteAtual = nova;
  p[campoDe(nova)] ||= [];
  if (!p[campoDe(nova)].includes(nova.valor)) p[campoDe(nova)].push(nova.valor);
}

/** Refaz o que o antecedente atual concede e, se ele mudou, tira o que o antigo deu. */
function ajustarAntecedente(ctx) {
  const { a, p, e, catalogo } = ctx;
  const escolha = catalogo.escolhasAntecedente[p.antecedente];
  const marcada = p.escolhas_antecedente?.[escolha?.campo];
  p.escolhas_antecedente = escolha?.opcoes.includes(marcada) ? { [escolha.campo]: marcada } : {};

  const dados = dadosDoAntecedente(p, catalogo);
  if (p.antecedente && !dados && !ctx.mudou.antecedente) {
    // Lista não carregada: fica o que o antecedente já concedeu; só a ferramenta da tabela pode mudar.
    if (escolha) ajustarFerramentaDoAntecedente(ctx);
    return;
  }
  if (dados) {
    e.pericias_antecedente = separar(dados.pericias);
    e.atributos_antecedente = separar(dados.valores_atributo);
    p.talento_antecedente = (dados.talento || '').replace(/\s*\(veja.*\)/, '').trim();
  } else {
    delete e.pericias_antecedente;
    delete e.atributos_antecedente;
    delete p.talento_antecedente;
  }
  ajustarFerramentaDoAntecedente(ctx);
  if (!ctx.mudou.antecedente || !a.antecedente) return;

  const pericias = (ctx.antes.escolhas.pericias_antecedente || [])
    .filter((x) => !(e.pericias_antecedente || []).includes(x));
  if (pericias.length) ctx.sai.push(`Perícias do antecedente: ${pericias.join(', ')}`);
  const ferramenta = ferramentaDoAntecedente(a, catalogo);
  if (ferramenta && ferramenta.valor !== ferramentaDoAntecedente(p, catalogo)?.valor) {
    ctx.sai.push(`Ferramenta do antecedente: ${ferramenta.valor}`);
    if (escolha && !p.escolhas_antecedente[escolha.campo]) ctx.refazer.push(escolha.titulo);
  }
  if (a.talento_antecedente && a.talento_antecedente !== p.talento_antecedente
    && nomeBaseTalento(a.talento_antecedente) !== INICIADO) {
    ctx.sai.push(`Talento ${a.talento_antecedente}`);
  }
  if (Object.keys(a.bonus_antecedente || {}).length && p.antecedente) ctx.refazer.push('Bônus de atributos');
  p.bonus_antecedente = {};
  for (const chave of CHAVES_BONUS) delete e[chave];
  retirarPacote(ctx, 'antecedente', a.antecedente);
}

/** Deixa em `p` só as perícias `restantes` do traço da espécie e pede o traço de novo. */
function reduzirPericiaDaEspecie({ p, refazer }, config, restantes) {
  if (config.qtd > 1) p[config.campo] = restantes;
  else delete p[config.campo];
  refazer.push(config.traco);
}

/** Escolhas feitas que o talento atual daquela origem oferece, até a quantidade dele. */
function escolhasValidasDoTalento(p, contexto, catalogo) {
  const nome = p[`talento_${contexto}`];
  const validas = catalogo.opcoesTalento(nome);
  return comoLista(p.escolhas_talento?.[contexto]).filter((x) => validas.includes(x))
    .slice(0, catalogo.numEscolhasTalento(nome));
}

/** Perícia da espécie que o antecedente também concede fica vaga; na lista fixa, só se restar uma nova. */
function liberarPericiaRepetidaDaEspecie(ctx) {
  const { p, e, catalogo } = ctx;
  const config = catalogo.escolhasEspecie[p.especie]?.pericia;
  if (!config) return;
  const fixas = e.pericias_antecedente || [];
  const atuais = comoLista(p[config.campo]);
  const repetidas = atuais.filter((x) => fixas.includes(x));
  if (!repetidas.length) return;
  const doTalento = ['antecedente', 'versatil'].flatMap((c) => escolhasValidasDoTalento(p, c, catalogo));
  if (config.opcoes?.every((x) => fixas.includes(x) || doTalento.includes(x))) return;
  reduzirPericiaDaEspecie(ctx, config, atuais.filter((x) => !fixas.includes(x)));
  ctx.avisos.push(`${repetidas.join(' e ')} já ${repetidas.length > 1 ? 'vêm' : 'vem'} do antecedente: escolha outra em ${config.traco}.`);
}

/** Refaz a lista de talentos pelas duas origens e descarta escolhas que o talento não oferece ou que outra fonte já dá. */
function ajustarTalentos({ p, e, refazer, catalogo }) {
  const porContexto = { antecedente: p.talento_antecedente, versatil: p.talento_versatil };
  p.talentos = Object.values(porContexto).filter(Boolean);
  const daEspecie = catalogo.escolhasEspecie[p.especie]?.pericia;
  const repetidas = [...(e.pericias_antecedente || []), ferramentaDoAntecedente(p, catalogo)?.valor,
    ...comoLista(p[daEspecie?.campo])];
  for (const contexto of Object.keys(p.escolhas_talento || {})) {
    if (!catalogo.numEscolhasTalento(porContexto[contexto])) {
      delete p.escolhas_talento[contexto];
      continue;
    }
    const feitas = escolhasValidasDoTalento(p, contexto, catalogo);
    p.escolhas_talento[contexto] = feitas.filter((x) => !repetidas.includes(x));
    if (p.escolhas_talento[contexto].length < feitas.length) refazer.push(`Talento ${porContexto[contexto]}`);
  }
  // Criado direto, o campo vazio só existe com o talento da espécie, que o cria no popup.
  if (!p.talento_versatil && !Object.keys(p.escolhas_talento || {}).length) delete p.escolhas_talento;
}

/** Mantém o Iniciado em Magia da origem que não mudou; o da origem trocada sai com as magias. */
function ajustarIniciadoEmMagia(ctx) {
  const { a, p } = ctx;
  const origensAntes = origensIniciadoEmMagia(a);
  const origens = origensIniciadoEmMagia(p);
  const atuais = casarInstancias(p.iniciado_em_magia_instancias, origensAntes);
  const continua = (origem) => origens.some((o) => o.origem === origem) && (origem === 'antecedente'
    ? !ctx.mudou.antecedente && a.talento_antecedente === p.talento_antecedente
    : !ctx.mudou.especie && a.talento_versatil === p.talento_versatil);

  const mantidas = [];
  origensAntes.forEach(({ origem }, i) => {
    const im = atuais[i];
    if (continua(origem)) {
      if (im) mantidas.push({ ...im, origem });
      return;
    }
    const substituido = origens.some((o) => o.origem === origem);
    const trocouOpcao = origem === 'antecedente' ? ctx.mudou.antecedente : ctx.mudou.especie;
    if (!instanciaPreenchida(im)) {
      if (trocouOpcao && !substituido) ctx.sai.push(rotuloIniciado(ctx, origem, a, `Talento ${INICIADO}`));
    } else if (substituido) {
      ctx.refazer.push(rotuloIniciado(ctx, origem, p));
    } else {
      ctx.sai.push(rotuloIniciado(ctx, origem, a));
    }
  });

  // Duas instâncias não podem usar a mesma lista; a fixa do antecedente prevalece sobre a livre.
  const fixa = origens.find((o) => o.listaFixa);
  const repetida = mantidas.find((im) => fixa && im.origem !== fixa.origem && im.lista === fixa.listaFixa);
  if (repetida) {
    Object.assign(repetida, { lista: '', truques: [], magia: '' });
    ctx.refazer.push(rotuloIniciado(ctx, repetida.origem, p));
  }
  // Sem instância, o campo sai: o passo Magias o cria quando há talento.
  if (!mantidas.length) delete p.iniciado_em_magia_instancias;
  else if (p.iniciado_em_magia_instancias) p.iniciado_em_magia_instancias = mantidas;
}

/**
 * Rótulo do Iniciado em Magia; com duas instâncias antes ou depois da troca, diz de qual se fala.
 * `dono` é o personagem de antes (para o que sai) ou o de depois (para o que continua ou se refaz).
 */
function rotuloIniciado({ a, p, catalogo }, origem, dono, base = ROTULO_INICIADO) {
  if (origensIniciadoEmMagia(a).length < 2 && origensIniciadoEmMagia(p).length < 2) return base;
  const nome = origem === 'antecedente' ? dono.antecedente : catalogo.escolhasEspecie[dono.especie]?.talento?.traco;
  return nome ? `${base} (${nome})` : base;
}

/**
 * Se as perícias já concedidas deixam a classe com menos opções do que ela exige, as
 * de escolha livre que estão na lista dela (talento ou espécie sem lista fixa) ficam vagas.
 */
function liberarPericiasParaClasse(ctx) {
  const { p, e, catalogo } = ctx;
  const info = catalogo.classes[classeDe(p)];
  if (!info) return;
  const lista = info.pericias_opcoes || catalogo.pericias;
  const outras = periciasForaDaClasse({ personagem: p, escolhas: e }, catalogo);
  if (folgaDaClasse(info, outras, catalogo.pericias) >= 0) return;

  for (const [contexto, escolhas] of Object.entries(p.escolhas_talento || {})) {
    const restantes = escolhas.filter((x) => !lista.includes(x));
    if (restantes.length === escolhas.length) continue;
    p.escolhas_talento[contexto] = restantes;
    const talento = contexto === 'antecedente' ? p.talento_antecedente : p.talento_versatil;
    ctx.refazer.push(`Talento ${talento}`);
  }
  const daEspecie = catalogo.escolhasEspecie[p.especie]?.pericia;
  if (!daEspecie || daEspecie.opcoes) return;
  const atuais = comoLista(p[daEspecie.campo]);
  const restantes = atuais.filter((x) => !lista.includes(x));
  if (restantes.length === atuais.length) return;
  reduzirPericiaDaEspecie(ctx, daEspecie, restantes);
}

/** Tira das perícias da classe as que não são da lista, já vêm de outra fonte ou passam do limite. */
function ajustarPericiasDaClasse(ctx) {
  const { p, e, catalogo } = ctx;
  const info = catalogo.classes[classeDe(p)];
  const outras = periciasForaDaClasse({ personagem: p, escolhas: e }, catalogo);
  if (e.pericias_classe_sel) {
    const validas = info ? info.pericias_opcoes || catalogo.pericias : [];
    e.pericias_classe_sel = [...new Set(e.pericias_classe_sel)]
      .filter((x) => validas.includes(x) && !outras.includes(x)).slice(0, info?.num_pericias || 0);

    const antes = ctx.antes.escolhas.pericias_classe_sel || [];
    const perdidas = antes.filter((x) => !e.pericias_classe_sel.includes(x));
    const faltam = e.pericias_classe_sel.length < (info?.num_pericias || 0);
    if (faltam && antes.length && (perdidas.length || ctx.mudou.classe)) ctx.refazer.push('Perícias da classe');
    // Sem vaga em aberto, a perda é definitiva: a classe nova escolhe menos perícias.
    else if (perdidas.length && ctx.mudou.classe) ctx.sai.push(`Perícias da classe: ${perdidas.join(', ')}`);
  }
  p.pericias_proficientes = [...new Set([...outras, ...(e.pericias_classe_sel || [])])];
}

/** Tira truques repetidos com espécie e talento e o excedente do limite da classe (o último escolhido). */
function ajustarTruques(ctx) {
  const { a, p, catalogo } = ctx;
  const daEspecie = catalogo.truquesDaEspecie(p.especie, p.tracos_escolhidos);
  for (const im of p.iniciado_em_magia_instancias || []) {
    const restantes = (im.truques || []).filter((nome) => !daEspecie.includes(nome));
    if (restantes.length === (im.truques || []).length) continue;
    im.truques = restantes;
    ctx.refazer.push(rotuloIniciado(ctx, im.origem, p));
  }
  const concedidos = [...daEspecie, ...(p.iniciado_em_magia_instancias || []).flatMap((im) => im.truques || [])];
  const repetidos = truquesDaClasse(p).filter((m) => concedidos.includes(m.nome));
  if (repetidos.length) p.magias_conhecidas = p.magias_conhecidas.filter((m) => !repetidos.includes(m));

  const limite = limiteDeTruques(p, catalogo);
  if (limite === null) return;
  const excedentes = truquesDaClasse(p).slice(limite);
  if (excedentes.length) {
    p.magias_conhecidas = p.magias_conhecidas.filter((m) => !excedentes.includes(m));
    ctx.sai.push(...excedentes.map((m) => `Truque ${m.nome}`));
  }
  if (ctx.mudou.classe) return;
  const aumentou = limite > limiteDeTruques(a, catalogo) && truquesDaClasse(a).length > 0;
  if (truquesDaClasse(p).length < limite && (repetidos.length || aumentou)) ctx.refazer.push('Truques da classe');
}

/** Mantém os idiomas que a origem atual permite, até o limite dela. */
function ajustarIdiomas({ a, p, refazer, catalogo }) {
  // Sem os dados do antecedente, o limite não é conhecido.
  if (p.antecedente && !dadosDoAntecedente(p, catalogo)) return;
  const regra = catalogo.regraIdiomas(p.antecedente, p.especie);
  const adicionais = [...new Set(p.idiomas || [])]
    .filter((i) => regra.opcoes.includes(i) && !regra.obrigatorios.includes(i)).slice(0, regra.maxAdicionais);
  p.idiomas = [...regra.obrigatorios, ...adicionais];
  const perdeu = (a.idiomas || []).some((i) => !p.idiomas.includes(i));
  if (perdeu && adicionais.length < regra.maxAdicionais) refazer.push('Idiomas');
}

/** O pacote do antecedente cita a escolha de ferramenta: mudou a escolha, o item tem de ser refeito. */
function precisaRemontarPacote({ a, p, mudou }) {
  if (mudou.antecedente || !p.escolha_equip_antecedente) return false;
  const mudouEscolha = JSON.stringify(a.escolhas_antecedente || {}) !== JSON.stringify(p.escolhas_antecedente);
  return mudouEscolha && p.inventario.some((item) => item.origemTipo === 'antecedente');
}

/** Lista "Continua como está": o que estava preenchido e não mudou. */
function listarContinua(ctx) {
  const { p, e, mudou, refazer } = ctx;
  const itens = [];
  const incluir = (rotulo, condicao) => { if (condicao && !refazer.includes(rotulo)) itens.push(rotulo); };
  incluir(`Classe ${classeDe(p)}`, classeDe(p) && !mudou.classe);
  incluir(`Espécie ${p.especie}`, p.especie && !mudou.especie);
  incluir(`Antecedente ${p.antecedente}`, p.antecedente && !mudou.antecedente);
  incluir('Bônus de atributos', Object.keys(p.bonus_antecedente || {}).length);
  incluir('Valores dos atributos', Object.values(p.atributos_base || {}).some((v) => v !== 10));
  incluir('Perícias da classe', e.pericias_classe_sel?.length);
  incluir('Equipamento da classe', p.escolha_equip_classe);
  incluir('Equipamento do antecedente', p.escolha_equip_antecedente);
  incluir('Itens comprados', (p.inventario || []).some((item) => !item.origemTipo));
  incluir('Truques da classe', truquesDaClasse(p).length);
  incluir('Magias da classe', (p.magias_preparadas || []).some((m) => !m.origem));
  for (const im of (p.iniciado_em_magia_instancias || []).filter(instanciaPreenchida)) {
    incluir(rotuloIniciado(ctx, im.origem, p), true);
  }
  incluir('Detalhes', p.nome || p.alinhamento || p.aparencia || p.historia_personagem || p.notas);
  return itens;
}

/**
 * Efeito de confirmar um popup da criação.
 *
 * @param {{personagem: object, escolhas: object}} antes Estado ao abrir o popup.
 * @param {{personagem: object, escolhas: object}} proposto Estado com as escolhas do popup já feitas.
 * @param {object} catalogo Tabelas e dados do livro (creator/catalogo.js).
 * @returns {{estado: object, continua: string[], refazer: string[], sai: string[], avisos: string[], remontarPacote: boolean}}
 *   Em `estado.escolhas`, chave ausente é escolha apagada. Não altera os parâmetros.
 */
export function aplicarTroca(antes, proposto, catalogo) {
  const estado = {
    personagem: structuredClone(proposto.personagem),
    escolhas: recortarEscolhas(proposto.escolhas),
  };
  const a = antes.personagem;
  const p = estado.personagem;
  const ctx = { antes, a, p, e: estado.escolhas, catalogo, refazer: [], sai: [], avisos: [] };

  descartarOpcoesExtintas(ctx);
  ctx.mudou = {
    classe: classeDe(a) !== classeDe(p),
    especie: a.especie !== p.especie,
    antecedente: a.antecedente !== p.antecedente,
  };

  ajustarEscolhasDaClasse(ctx);
  if (ctx.mudou.classe && classeDe(a)) limparClasseAntiga(ctx);
  ajustarEspecie(ctx);
  ajustarAntecedente(ctx);
  liberarPericiaRepetidaDaEspecie(ctx);
  ajustarTalentos(ctx);
  ajustarIniciadoEmMagia(ctx);
  liberarPericiasParaClasse(ctx);
  ajustarPericiasDaClasse(ctx);
  ajustarTruques(ctx);
  ajustarIdiomas(ctx);
  recalcularAtributos(estado);

  const unicos = (lista) => [...new Set(lista)];
  return {
    estado,
    continua: unicos(listarContinua(ctx)),
    refazer: unicos(ctx.refazer),
    sai: unicos(ctx.sai),
    avisos: unicos(ctx.avisos),
    remontarPacote: precisaRemontarPacote(ctx),
  };
}
