// ============================================================
// Troca de classe, espécie ou antecedente na criação: o que continua, o
// que se escolhe de novo e o que sai (site/js/regras-criacao-troca.js).
//
// A propriedade do fim do arquivo é a proteção contra sobras: trocar A por B
// e concluir dá o mesmo personagem que escolher B desde o início.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';
import {
  ANTECEDENTES, BASE, CLASSES, CLASSE_DATA, COMPRADO, ESPECIES, catalogoDe, completar, estadoCompleto,
} from './criacao-estados.mjs';

const { criacaoTroca, criacaoCatalogo, moedas, store, db } = await modulosApp();
const { aplicarTroca, casarInstancias, recalcularAtributos, recortarEscolhas, regraDoPopup, CHAVES_ESCOLHAS } = criacaoTroca;
const { montarCatalogo } = criacaoCatalogo;

const ROTULO_IM = 'Talento Iniciado em Magia e as magias dele';

/** Estado proposto pelo popup: `campo` passa a ser `valor` e `mudar` marca as escolhas do popup. */
function propor(antes, campo, valor, mudar = () => {}) {
  const proposto = structuredClone(antes);
  proposto.personagem[campo] = valor;
  mudar(proposto.personagem, proposto.escolhas);
  return proposto;
}

/** Marca no personagem as escolhas que o popup de `campo` oferece, com os valores de `alvo`. */
function escolhasDoPopup(campo, alvo) {
  const b = structuredClone(alvo.personagem);
  return (p) => {
    if (campo === 'classe') {
      Object.assign(p.escolhas_classe, b.escolhas_classe);
      for (const chave of ['ordem_divina', 'ordem_primal', 'extras_classe']) {
        if (Object.keys(b[chave]).length) p[chave] = b[chave];
      }
    } else if (campo === 'especie') {
      p.tracos_escolhidos = b.tracos_escolhidos;
      for (const chave of ['pericia_especie', 'pericias_especie', 'ferramenta_especie', 'talento_versatil']) {
        if (b[chave]) p[chave] = b[chave];
      }
      if (b.escolhas_talento?.versatil) (p.escolhas_talento ||= {}).versatil = b.escolhas_talento.versatil;
    } else {
      Object.assign(p.escolhas_antecedente, b.escolhas_antecedente);
      if (b.escolhas_talento?.antecedente) (p.escolhas_talento ||= {}).antecedente = b.escolhas_talento.antecedente;
    }
  };
}

/** Congela em profundidade: alterar o parâmetro vira erro. */
function congelar(valor) {
  if (valor && typeof valor === 'object') {
    Object.values(valor).forEach(congelar);
    Object.freeze(valor);
  }
  return valor;
}

/** Aplica a troca com os parâmetros congelados e o catálogo das duas classes. */
function trocar(antes, proposto) {
  return aplicarTroca(congelar(antes), congelar(proposto),
    catalogoDe(proposto.personagem.classe, antes.personagem.classe));
}

/** Tira vazios e ordena listas, para comparar conteúdo e não a ordem em que foi escolhido. */
function normalizar(valor) {
  if (Array.isArray(valor)) {
    return valor.map(normalizar).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (!valor || typeof valor !== 'object') return valor;
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, normalizar(v)])
    .filter(([, v]) => v !== '' && v !== null && v !== undefined
      && !(typeof v === 'object' && !Object.keys(v).length))
    .sort(([a], [b]) => a.localeCompare(b)));
}

const nomesDe = (lista) => (lista || []).map((m) => m.nome);
const origensDe = (estado) => estado.personagem.iniciado_em_magia_instancias.map((i) => i.origem);

test('Guerreiro para Clérigo: a Ordem Divina escolhida no popup fica, o Estilo de Luta sai', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  assert.equal(antes.personagem.escolhas_classe.estilo_luta.length, 1);
  const r = trocar(antes, propor(antes, 'classe', 'Clérigo', (p) => {
    p.escolhas_classe.ordem_divina = ['Protetor'];
    p.ordem_divina = 'Protetor';
  }));
  const p = r.estado.personagem;
  assert.deepEqual(p.escolhas_classe, { ordem_divina: ['Protetor'] });
  assert.equal(p.ordem_divina, 'Protetor');
  assert.equal(p.extras_classe.ordem, 'Protetor');
  assert.ok(r.sai.includes('Estilo de Luta: Arquearia'), r.sai.join(' | '));
  assert.ok(r.refazer.includes('Equipamento da classe'));
  assert.ok(r.continua.includes('Espécie Anão') && r.continua.includes('Antecedente Sábio'));
  assert.ok(r.continua.includes(ROTULO_IM));
});

test('Mago para Guerreiro: as magias da classe saem e o Iniciado em Magia do Sábio fica', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Sábio');
  antes.personagem.espacos_magia = { 1: { total: 2, usados: 0 } };
  const im = structuredClone(antes.personagem.iniciado_em_magia_instancias);
  assert.equal(im[0].truques.length, 2);
  const r = trocar(antes, propor(antes, 'classe', 'Guerreiro'));
  const p = r.estado.personagem;
  assert.deepEqual([p.grimorio, p.magias_preparadas, p.magias_conhecidas, p.espacos_magia], [[], [], [], {}]);
  assert.deepEqual(p.iniciado_em_magia_instancias, im);
  assert.ok(r.sai.includes('Truques e magias de Mago'));
  assert.ok(!r.refazer.some((x) => /Truques|Magias/.test(x)), 'Guerreiro não tem magia a escolher');
});

test('Mago para Clérigo: truques e magias da classe voltam como escolha', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Sábio');
  const r = trocar(antes, propor(antes, 'classe', 'Clérigo'));
  assert.ok(r.refazer.includes('Truques da classe') && r.refazer.includes('Magias da classe'));
});

test('classe trocada: a perícia das duas listas continua, a outra sai e é escolhida de novo', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  antes.escolhas.pericias_classe_sel = ['Intuição', 'Acrobacia'];
  antes.personagem.pericias_proficientes = ['Arcanismo', 'História', 'Intuição', 'Acrobacia'];
  const r = trocar(antes, propor(antes, 'classe', 'Clérigo'));
  assert.deepEqual(r.estado.escolhas.pericias_classe_sel, ['Intuição']);
  assert.deepEqual(r.estado.personagem.pericias_proficientes, ['Arcanismo', 'História', 'Intuição']);
  assert.ok(r.refazer.includes('Perícias da classe'));
  assert.ok(!r.continua.includes('Perícias da classe'));
});

test('classe com menos perícias: as que passam do limite saem', () => {
  const antes = estadoCompleto('Ladino', 'Anão', 'Sábio');
  antes.escolhas.pericias_classe_sel = ['Atletismo', 'Intimidação', 'Intuição', 'Persuasão'];
  const r = trocar(antes, propor(antes, 'classe', 'Paladino'));
  assert.deepEqual(r.estado.escolhas.pericias_classe_sel, ['Atletismo', 'Intimidação']);
  assert.ok(!r.refazer.includes('Perícias da classe'));
  assert.ok(r.sai.includes('Perícias da classe: Intuição, Persuasão'), r.sai.join(' | '));
});

test('Sábio para Nobre: História, agora concedida, sai das perícias da classe', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  antes.escolhas.pericias_classe_sel = ['História', 'Acrobacia'];
  const r = trocar(antes, propor(antes, 'antecedente', 'Nobre', (p) => {
    p.escolhas_antecedente.jogos_escolhido = 'Baralho';
    p.escolhas_talento = { antecedente: ['Kit de Veneno', 'Kit de Disfarce', 'Kit de Herbalismo'] };
  }));
  assert.deepEqual(r.estado.escolhas.pericias_classe_sel, ['Acrobacia']);
  const historia = r.estado.personagem.pericias_proficientes.filter((x) => x === 'História');
  assert.equal(historia.length, 1);
  assert.ok(r.refazer.includes('Perícias da classe'));
});

test('Charlatão para Nobre: a perícia que o Nobre já concede sai das escolhas do Habilidoso', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Charlatão');
  antes.personagem.escolhas_talento.antecedente = ['História', 'Arcanismo', 'Kit de Veneno'];
  const r = trocar(antes, propor(antes, 'antecedente', 'Nobre'));
  assert.deepEqual(r.estado.personagem.escolhas_talento.antecedente, ['Arcanismo', 'Kit de Veneno']);
  assert.ok(r.refazer.includes('Talento Habilidoso'));
});

test('Charlatão para Escriba: a ferramenta que o Escriba já concede sai das escolhas do Habilidoso', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Charlatão');
  antes.personagem.escolhas_talento.antecedente = ['Suprimentos de Calígrafo', 'Arcanismo', 'Kit de Veneno'];
  const r = trocar(antes, propor(antes, 'antecedente', 'Escriba'));
  assert.deepEqual(r.estado.personagem.escolhas_talento.antecedente, ['Arcanismo', 'Kit de Veneno']);
  assert.ok(r.refazer.includes('Talento Habilidoso'));
});

test('classe trocada: subclasse, instrumento da classe e proficiências extras saem', () => {
  const antes = estadoCompleto('Monge', 'Anão', 'Sábio');
  Object.assign(antes.personagem, {
    subclasse: 'Guerreiro da Mão Aberta', instrumento_classe_escolhido: 'Flauta', proficiencias_extra: ['Flauta'] });
  const r = trocar(antes, propor(antes, 'classe', 'Guerreiro'));
  const p = r.estado.personagem;
  assert.deepEqual([p.subclasse, p.instrumento_classe_escolhido, p.proficiencias_extra], ['', null, []]);
  assert.ok(r.sai.includes('Subclasse Guerreiro da Mão Aberta'));
});

test('antecedente trocado no modo +1, +1 e +1: o modo e os três atributos saem', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Sábio');
  delete antes.escolhas.bonus2;
  delete antes.escolhas.bonus1;
  Object.assign(antes.escolhas, { modo_bonus: '111', bonus111: ['Constituição', 'Inteligência', 'Sabedoria'] });
  antes.personagem.bonus_antecedente = { constituicao: 1, inteligencia: 1, sabedoria: 1 };
  recalcularAtributos(antes);
  const r = trocar(antes, propor(antes, 'antecedente', 'Nobre'));
  assert.ok(!('modo_bonus' in r.estado.escolhas) && !('bonus111' in r.estado.escolhas));
  assert.deepEqual(r.estado.personagem.atributos, r.estado.personagem.atributos_base);
});

test('Sábio para Nobre: bônus, talento e magias do antecedente antigo saem', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Sábio');
  assert.notDeepEqual(antes.personagem.atributos, antes.personagem.atributos_base);
  const r = trocar(antes, propor(antes, 'antecedente', 'Nobre'));
  const { personagem: p, escolhas: e } = r.estado;
  assert.deepEqual(p.bonus_antecedente, {});
  assert.deepEqual(p.atributos, p.atributos_base);
  assert.ok(!('iniciado_em_magia_instancias' in p), 'criado direto, o Nobre não tem o campo');
  assert.deepEqual(p.talentos, ['Habilidoso']);
  assert.ok(!('bonus2' in e) && !('bonus1' in e));
  assert.ok(!p.proficiencias_ferramentas.includes('Suprimentos de Calígrafo'));
  assert.ok(r.refazer.includes('Bônus de atributos') && r.refazer.includes('Equipamento do antecedente'));
  assert.ok(r.sai.includes(ROTULO_IM));
  assert.ok(r.sai.includes('Perícias do antecedente: Arcanismo'), 'História vem também do Nobre');
  assert.ok(r.continua.includes('Classe Mago') && r.continua.includes('Equipamento da classe'));
});

test('escolhas_talento vazio sai do personagem, menos com o Versátil, que sempre o cria', () => {
  const nobre = estadoCompleto('Mago', 'Anão', 'Nobre');
  assert.equal(nobre.personagem.escolhas_talento.antecedente.length, 3);
  assert.ok(!('escolhas_talento' in trocar(nobre, propor(nobre, 'antecedente', 'Sábio')).estado.personagem));
  const humano = estadoCompleto('Mago', 'Humano', 'Nobre');
  assert.deepEqual(trocar(humano, propor(humano, 'antecedente', 'Sábio')).estado.personagem.escolhas_talento, {});
});

test('Humano com Iniciado em Magia e Acólito, para Anão: fica só a instância do Acólito', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Acólito');
  assert.deepEqual(origensDe(antes), ['antecedente', 'versatil']);
  const r = trocar(antes, propor(antes, 'especie', 'Anão'));
  const p = r.estado.personagem;
  assert.deepEqual(p.iniciado_em_magia_instancias, [antes.personagem.iniciado_em_magia_instancias[0]]);
  assert.ok(p.iniciado_em_magia_instancias[0].magia);
  assert.deepEqual(p.talentos, ['Iniciado em Magia (Clérigo)']);
  assert.ok(!('talento_versatil' in p) && !('pericia_especie' in p));
  assert.ok(r.sai.includes(`${ROTULO_IM} (Versátil)`) && r.continua.includes(`${ROTULO_IM} (Acólito)`),
    `${r.sai.join(' | ')} // ${r.continua.join(' | ')}`);
});

test('o mesmo personagem, Acólito para Soldado: fica só a instância do Versátil', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Acólito');
  const r = trocar(antes, propor(antes, 'antecedente', 'Soldado'));
  assert.deepEqual(r.estado.personagem.iniciado_em_magia_instancias,
    [antes.personagem.iniciado_em_magia_instancias[1]]);
  assert.deepEqual(r.estado.personagem.talentos, ['Atacante Selvagem', 'Iniciado em Magia']);
});

test('instâncias sem origem são reconhecidas pela posição e passam a ter origem', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Acólito');
  const versatil = antes.personagem.iniciado_em_magia_instancias[1];
  antes.personagem.iniciado_em_magia_instancias.forEach((i) => delete i.origem);
  const r = trocar(antes, propor(antes, 'antecedente', 'Soldado'));
  assert.deepEqual(r.estado.personagem.iniciado_em_magia_instancias, [{ ...versatil, origem: 'versatil' }]);
});

test('trocar o talento do Versátil na mesma espécie tira o Iniciado em Magia dele', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Soldado');
  const r = trocar(antes, propor(antes, 'talento_versatil', 'Alerta'));
  assert.ok(!('iniciado_em_magia_instancias' in r.estado.personagem));
  assert.deepEqual(r.estado.personagem.talentos, ['Atacante Selvagem', 'Alerta']);
  assert.deepEqual([r.sai, r.refazer], [[ROTULO_IM], []]);
});

test('trocar na mesma espécie o talento do Versátil com escolhas avisa que ele sai', () => {
  const comIniciado = estadoCompleto('Bárbaro', 'Humano', 'Soldado');
  const habilidoso = trocar(comIniciado, propor(comIniciado, 'talento_versatil', 'Habilidoso', (p) => {
    p.escolhas_talento = { versatil: ['Arcanismo', 'História', 'Medicina'] };
  })).estado;
  assert.equal(habilidoso.personagem.escolhas_talento.versatil.length, 3);
  const para = (antes, talento) => trocar(antes, propor(antes, 'talento_versatil', talento, (p) => {
    delete p.escolhas_talento?.versatil;
  }));

  const vigoroso = para(habilidoso, 'Vigoroso');
  assert.deepEqual(vigoroso.sai, ['Talento Habilidoso']);
  assert.ok(!vigoroso.estado.personagem.escolhas_talento?.versatil);
  assert.deepEqual(para(habilidoso, 'Iniciado em Magia').sai, ['Talento Habilidoso']);
  assert.deepEqual(para(vigoroso.estado, 'Alerta').sai, [], 'talento sem escolhas sai sem aviso');
  assert.deepEqual(para(comIniciado, 'Vigoroso').sai, [ROTULO_IM], 'o Iniciado em Magia aparece uma vez só');
  const anao = trocar(habilidoso, propor(habilidoso, 'especie', 'Anão'));
  assert.equal(anao.sai.filter((x) => x === 'Talento Habilidoso').length, 1);
});

test('lista livre do Versátil igual à lista fixa do antecedente novo: a do Versátil é escolhida de novo', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Soldado');
  assert.equal(antes.personagem.iniciado_em_magia_instancias[0].lista, 'Clérigo');
  const r = trocar(antes, propor(antes, 'antecedente', 'Acólito'));
  assert.equal(r.estado.personagem.iniciado_em_magia_instancias[0].lista, '');
  assert.ok(r.refazer.includes(`${ROTULO_IM} (Versátil)`), r.refazer.join(' | '));
  assert.ok(!r.continua.some((x) => x.startsWith(ROTULO_IM)), r.continua.join(' | '));
});

test('Acólito para Sábio com o Versátil: o que se escolhe de novo é o do Sábio, o do Versátil continua', () => {
  const antes = estadoCompleto('Guerreiro', 'Humano', 'Acólito');
  antes.personagem.iniciado_em_magia_instancias[1].lista = 'Druida';
  const r = trocar(antes, propor(antes, 'antecedente', 'Sábio'));
  assert.ok(r.refazer.includes(`${ROTULO_IM} (Sábio)`), r.refazer.join(' | '));
  assert.ok(r.continua.includes(`${ROTULO_IM} (Versátil)`), r.continua.join(' | '));
});

test('truque repetido com a espécie, com dois Iniciado em Magia: o rótulo diz de qual é', () => {
  const antes = estadoCompleto('Guerreiro', 'Humano', 'Acólito');
  antes.personagem.iniciado_em_magia_instancias[0].truques = ['Luz', 'Orientação'];
  const catalogo = { ...catalogoDe('Guerreiro'), truquesDaEspecie: () => ['Luz'] };
  const r = aplicarTroca(antes, structuredClone(antes), catalogo);
  assert.deepEqual(r.refazer, [`${ROTULO_IM} (Acólito)`]);
  assert.ok(r.continua.includes(`${ROTULO_IM} (Versátil)`) && !r.continua.includes(`${ROTULO_IM} (Acólito)`));
});

test('casarInstancias: pela origem quando existe, pela posição quando não', () => {
  const origens = [{ origem: 'antecedente' }, { origem: 'versatil' }];
  const versatil = { origem: 'versatil', lista: 'Druida' };
  assert.deepEqual(casarInstancias([versatil], origens), [null, versatil]);
  assert.deepEqual(casarInstancias([{ lista: 'A' }, { lista: 'B' }], origens), [{ lista: 'A' }, { lista: 'B' }]);
  assert.deepEqual(casarInstancias([], origens), [null, null]);
});

test('classe nova sem opções suficientes: as perícias livres da lista dela voltam como escolha', () => {
  const antes = estadoCompleto('Guerreiro', 'Humano', 'Artesão', null, { versatil: 'Habilidoso' });
  const p = antes.personagem;
  p.escolhas_talento.versatil = ['Intuição', 'Medicina', 'Religião'];
  const r = trocar(antes, propor(antes, 'classe', 'Clérigo'));
  const concedidas = ['Investigação', 'Persuasão', p.pericia_especie, ...r.estado.personagem.escolhas_talento.versatil];
  const elegiveis = BASE.classes['Clérigo'].pericias_opcoes.filter((x) => !concedidas.includes(x));
  assert.ok(elegiveis.length >= 2, `só restou ${elegiveis.join(', ')}`);
  assert.ok(r.refazer.includes('Talento Habilidoso'), r.refazer.join(' | '));
  assert.equal(r.estado.personagem.pericia_especie, 'Acrobacia', 'fora da lista da classe, não muda');
});

test('classe nova sem opções suficientes: vale também para a Memória Kenku', () => {
  const antes = estadoCompleto('Guerreiro', 'Kenku', 'Acólito');
  antes.personagem.pericias_especie = ['História', 'Medicina'];
  const r = trocar(antes, propor(antes, 'classe', 'Clérigo'));
  assert.ok(!r.estado.personagem.pericias_especie?.length);
  assert.ok(r.refazer.includes('Memória Kenku'));
});

/** Lista começando em `inicio` e dando a volta. */
function girar(lista, inicio) {
  const n = lista.length ? inicio % lista.length : 0;
  return [...lista.slice(n), ...lista.slice(0, n)];
}

/** Preenche as caixas como no popup: cada uma recebe a primeira opção oferecida que não está em outra. */
function marcarCaixas(caixas, cabe, preferidas, rotulo) {
  const marcadas = [];
  for (const opcoes of caixas) {
    const escolha = [...preferidas.filter((x) => opcoes.includes(x)), ...opcoes]
      .find((o) => !marcadas.includes(o) && cabe(o, marcadas, opcoes));
    assert.ok(escolha, `${rotulo}: caixa sem nenhuma opção`);
    marcadas.push(escolha);
  }
  return marcadas;
}

/** Marca na classe as primeiras perícias livres de `preferidas` até completar o número dela. */
function completarClasse(estado, preferidas) {
  const { num_pericias: qtd } = BASE.classes[estado.personagem.classe];
  const { concedidas } = regraDoPopup(estado, null, [], BASE);
  const atuais = estado.escolhas.pericias_classe_sel || [];
  const livres = preferidas.filter((x) => !concedidas.includes(x) && !atuais.includes(x));
  const novo = structuredClone(estado);
  novo.escolhas.pericias_classe_sel = [...atuais, ...livres].slice(0, qtd);
  assert.equal(novo.escolhas.pericias_classe_sel.length, qtd, 'a classe ficou sem opções suficientes');
  return novo;
}

/** Abre o popup da espécie, marca as caixas e confirma: o que foi marcado tem de continuar. */
function popupDaEspecie(antes, especie, versatil, preferidas, rotulo) {
  const { pericia, talento } = BASE.escolhasEspecie[especie] || {};
  const { concedidas, cabe } = regraDoPopup(antes, 'especie', [], BASE);
  const caixas = Array(pericia?.qtd || 0).fill(pericia?.opcoes || BASE.pericias);
  const doTalento = BASE.opcoesTalento(talento && versatil).filter((x) => !concedidas.includes(x));
  caixas.push(...Array(BASE.numEscolhasTalento(talento && versatil)).fill(doTalento));
  const marcadas = marcarCaixas(caixas, cabe, preferidas, rotulo);
  const daEspecie = marcadas.slice(0, pericia?.qtd || 0);
  const livres = marcadas.slice(daEspecie.length);
  const { estado } = trocar(antes, propor(antes, 'especie', especie, (p) => {
    if (pericia) p[pericia.campo] = pericia.qtd > 1 ? daEspecie : daEspecie[0];
    if (talento) p.talento_versatil = versatil;
    if (livres.length) (p.escolhas_talento ||= {}).versatil = livres;
  }));
  const p = estado.personagem;
  assert.deepEqual([p[pericia?.campo] || []].flat(), daEspecie, `${rotulo}: perícia da espécie`);
  assert.deepEqual(p.escolhas_talento?.versatil || [], livres, `${rotulo}: escolhas do Versátil`);
  return completarClasse(estado, preferidas);
}

/** Abre o popup do antecedente, marca as caixas e confirma: o que foi marcado tem de continuar. */
function popupDoAntecedente(antes, dados, preferidas, rotulo) {
  const novas = dados.pericias.split(', ');
  const escolha = BASE.escolhasAntecedente[dados.nome];
  const ferramenta = escolha ? escolha.opcoes[0] : dados.ferramentas;
  const talento = dados.talento.replace(/\s*\(veja.*\)/, '');
  const { concedidas, cabe } = regraDoPopup(antes, 'antecedente', novas, BASE);
  const opcoes = BASE.opcoesTalento(talento).filter((x) => x !== ferramenta && !concedidas.includes(x));
  const marcadas = marcarCaixas(Array(BASE.numEscolhasTalento(talento)).fill(opcoes), cabe, preferidas, rotulo);
  const { estado } = trocar(antes, propor(antes, 'antecedente', dados.nome, (p) => {
    if (escolha) p.escolhas_antecedente = { [escolha.campo]: ferramenta };
    if (marcadas.length) (p.escolhas_talento ||= {}).antecedente = marcadas;
  }));
  assert.deepEqual(estado.personagem.escolhas_talento?.antecedente || [], marcadas, rotulo);
  return completarClasse(estado, preferidas);
}

test('tudo o que os popups de espécie e antecedente deixam marcar sobrevive à troca', () => {
  const especies = [['Anão'], ['Elfo'], ['Kenku'], ['Warforged'], ['Humano', 'Alerta'], ['Humano', 'Habilidoso']];
  for (const classe of CLASSES) {
    const lista = BASE.classes[classe].pericias_opcoes || BASE.pericias;
    const completo = estadoCompleto(classe, 'Anão', 'Criminoso');
    const vazio = trocar(completo, propor(completo, 'antecedente', '')).estado;
    for (let giro = 0; giro < Math.min(lista.length, 7); giro++) {
      const preferidas = girar(lista, giro);
      const inicio = completarClasse({ ...vazio, escolhas: { ...vazio.escolhas, pericias_classe_sel: [] } }, preferidas);
      for (const [especie, versatil] of especies) {
        const rotulo = `${classe}, ${especie} ${versatil || ''}, giro ${giro}`;
        const comEspecie = popupDaEspecie(inicio, especie, versatil, preferidas, rotulo);
        for (const dados of ANTECEDENTES) {
          const pronto = popupDoAntecedente(comEspecie, dados, preferidas, `${rotulo}, ${dados.nome}`);
          // A escolha da espécie continua, menos a que o antecedente também concede.
          const fixas = dados.pericias.split(', ');
          const { opcoes } = BASE.escolhasEspecie[especie]?.pericia || {};
          const dadas = [...fixas, ...Object.values(pronto.personagem.escolhas_talento || {}).flat()];
          const semOutra = opcoes?.every((x) => dadas.includes(x));
          for (const campo of ['pericia_especie', 'pericias_especie']) {
            const [antesDele, depois] = [comEspecie, pronto].map((x) => [x.personagem[campo] || []].flat());
            assert.deepEqual(depois, antesDele.filter((x) => semOutra || !fixas.includes(x)), `${rotulo}, ${dados.nome}`);
          }
          const outra = especies[(giro + especies.findIndex((x) => x[0] === especie) + 1) % especies.length];
          popupDaEspecie(pronto, outra[0], outra[1], preferidas, `${rotulo}, ${dados.nome}, depois ${outra[0]}`);
        }
      }
    }
  }
});

test('popup do Habilidoso: perícia já marcada na classe é oferecida enquanto sobra opção para ela', () => {
  const antes = estadoCompleto('Clérigo', 'Anão', 'Criminoso');
  antes.escolhas.pericias_classe_sel = ['Intuição', 'Religião'];
  const { cabe } = regraDoPopup(antes, 'antecedente', ['História', 'Persuasão'], BASE);
  assert.ok(cabe('Intuição', []) && cabe('Religião', []) && cabe('Medicina', []));
  assert.ok(!cabe('Religião', ['Intuição']) && !cabe('Medicina', ['Intuição']));
  assert.ok(cabe('Acrobacia', ['Intuição']), 'fora da lista da classe');
});

test('escolhas do talento do antecedente antigo não seguram a perícia repetida da espécie', () => {
  const antes = estadoCompleto('Mago', 'Elfo', 'Charlatão');
  antes.personagem.pericia_especie = 'Percepção';
  antes.personagem.escolhas_talento.antecedente = ['Intuição', 'Sobrevivência', 'Acrobacia'];
  antes.escolhas.pericias_classe_sel = ['Arcanismo', 'História'];
  const { estado, refazer } = trocar(antes, propor(antes, 'antecedente', 'Guarda'));
  assert.equal(estado.personagem.pericia_especie, undefined);
  assert.ok(refazer.includes('Sentidos Aguçados'));
});

test('caixa em que nenhuma nova cabe na classe oferece só as novas, que pedem refazer o talento', () => {
  const antes = estadoCompleto('Guardião', 'Anão', 'Escriba');
  antes.personagem.escolhas_talento.antecedente = ['Atletismo', 'Furtividade', 'Natureza'];
  antes.escolhas.pericias_classe_sel = ['Lidar com Animais', 'Intuição', 'Sobrevivência'];
  const { opcoes } = BASE.escolhasEspecie.Elfo.pericia;
  const { concedidas, cabe } = regraDoPopup(antes, 'especie', [], BASE);
  assert.deepEqual(opcoes.filter((x) => concedidas.includes(x)), ['Percepção']);
  const novas = ['Intuição', 'Sobrevivência'];
  assert.deepEqual(opcoes.filter((x) => cabe(x, [], opcoes)).sort(), novas);

  for (const pericia of novas) {
    const { estado, refazer } = trocar(antes, propor(antes, 'especie', 'Elfo', (p) => { p.pericia_especie = pericia; }));
    assert.equal(estado.personagem.pericia_especie, pericia);
    assert.ok(refazer.includes('Talento Habilidoso'), pericia);
    completarClasse(estado, BASE.classes['Guardião'].pericias_opcoes);
  }
});

test('caixa com alguma perícia nova que cabe continua sem as que não cabem', () => {
  const antes = estadoCompleto('Clérigo', 'Anão', 'Criminoso');
  const { cabe } = regraDoPopup(antes, 'antecedente', ['História', 'Persuasão'], BASE);
  assert.ok(!cabe('Religião', ['Intuição'], BASE.opcoesTalento('Habilidoso')));
});

test('popup da espécie não oferece perícia já concedida nem a marcada em outra caixa', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Sábio');
  const { cabe } = regraDoPopup(antes, 'especie', [], BASE);
  const caixa = BASE.pericias;
  assert.ok(!cabe('Arcanismo', [], caixa) && !cabe('História', [], caixa), 'o Sábio já concede');
  assert.ok(cabe('Atletismo', [], caixa));
  assert.ok(!cabe('Atletismo', ['Atletismo'], caixa), 'já marcada em outra caixa');
});

test('lista fixa toda já concedida continua oferecida: sem ela o popup não fecharia', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Nobre');
  const { opcoes } = BASE.escolhasEspecie.Elfo.pericia;
  antes.personagem.escolhas_talento.antecedente = [...opcoes];
  const { cabe } = regraDoPopup(antes, 'especie', [], BASE);
  assert.deepEqual(opcoes.filter((x) => cabe(x, [], opcoes)), opcoes);
});

test('antecedente novo que concede a perícia livre da espécie: ela volta como escolha, com o motivo', () => {
  for (const [especie, campo, traco, livres, restam] of [
    ['Humano', 'pericia_especie', 'Hábil', 'Arcanismo', undefined],
    ['Kenku', 'pericias_especie', 'Memória Kenku', ['Arcanismo', 'Atletismo'], ['Atletismo']],
  ]) {
    const antes = estadoCompleto('Mago', especie, 'Soldado', null, { versatil: 'Alerta' });
    antes.personagem[campo] = livres;
    const r = trocar(antes, propor(antes, 'antecedente', 'Sábio'));
    assert.deepEqual(r.estado.personagem[campo], restam, especie);
    assert.ok(r.refazer.includes(traco), r.refazer.join(' | '));
    assert.deepEqual(r.avisos, [`Arcanismo já vem do antecedente: escolha outra em ${traco}.`]);
  }
});

test('antecedente novo que concede perícia ou ferramenta do Habilidoso do Versátil: a vaga volta', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Soldado', null, { versatil: 'Habilidoso' });
  antes.personagem.pericia_especie = 'Atletismo';
  antes.personagem.escolhas_talento.versatil = ['Investigação', 'Suprimentos de Calígrafo', 'Atuação'];
  const r = trocar(antes, propor(antes, 'antecedente', 'Escriba'));
  assert.deepEqual(r.estado.personagem.escolhas_talento.versatil, ['Atuação']);
  assert.ok(r.refazer.includes('Talento Habilidoso'));
});

test('Sentidos Aguçados repetido pelo antecedente só volta se restar perícia nova na lista', () => {
  const antes = estadoCompleto('Mago', 'Elfo', 'Soldado');
  antes.personagem.pericia_especie = 'Percepção';
  const r = trocar(antes, propor(antes, 'antecedente', 'Escriba'));
  assert.ok(!('pericia_especie' in r.estado.personagem));
  assert.ok(r.refazer.includes('Sentidos Aguçados'));

  const cheio = propor(antes, 'antecedente', 'Escriba', (p) => {
    p.escolhas_talento = { antecedente: ['Intuição', 'Sobrevivência', 'Atletismo'] };
  });
  assert.equal(trocar(antes, cheio).estado.personagem.pericia_especie, 'Percepção');
});

test('mesma perícia em Hábil e no Habilidoso do Versátil: fica a de Hábil', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Sábio', null, { versatil: 'Habilidoso' });
  antes.personagem.pericia_especie = 'Atletismo';
  antes.personagem.escolhas_talento.versatil = ['Atletismo', 'Acrobacia', 'Atuação'];
  const r = trocar(antes, structuredClone(antes));
  assert.equal(r.estado.personagem.pericia_especie, 'Atletismo');
  assert.deepEqual(r.estado.personagem.escolhas_talento.versatil, ['Acrobacia', 'Atuação']);
});

test('truque que a espécie nova concede sai dos escolhidos da classe', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Soldado');
  antes.personagem.magias_conhecidas[1] = { nome: 'Luz', circulo: 0, classe: 'Mago' };
  const r = trocar(antes, propor(antes, 'especie', 'Aasimar'));
  assert.equal(r.estado.personagem.magias_conhecidas.length, 2);
  assert.ok(!nomesDe(r.estado.personagem.magias_conhecidas).includes('Luz'));
  assert.ok(r.refazer.includes('Truques da classe'));
});

test('truque que a espécie nova concede sai do Iniciado em Magia', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Acólito');
  antes.personagem.iniciado_em_magia_instancias[0].truques = ['Luz', 'Orientação'];
  const r = trocar(antes, propor(antes, 'especie', 'Aasimar'));
  assert.deepEqual(r.estado.personagem.iniciado_em_magia_instancias[0].truques, ['Orientação']);
  assert.ok(r.refazer.includes(ROTULO_IM));
});

test('mudar o legado na mesma espécie também libera o truque repetido', () => {
  const antes = estadoCompleto('Mago', 'Tiferino', 'Soldado');
  antes.personagem.magias_conhecidas[0] = { nome: 'Raio de Fogo', circulo: 0, classe: 'Mago' };
  const r = trocar(antes, propor(antes, 'especie', 'Tiferino', (p) => { p.tracos_escolhidos = ['Infernal']; }));
  assert.ok(!nomesDe(r.estado.personagem.magias_conhecidas).includes('Raio de Fogo'));
  assert.deepEqual(r.sai, []);
});

test('Taumaturgo para Protetor: sai só o último truque; a volta pede mais um', () => {
  const antes = estadoCompleto('Clérigo', 'Anão', 'Soldado', { personagem: { escolhas_classe: { ordem_divina: ['Taumaturgo'] } } });
  const truques = nomesDe(antes.personagem.magias_conhecidas);
  assert.equal(truques.length, 4);
  const mudarOrdem = (ordem) => (p) => { p.escolhas_classe.ordem_divina = [ordem]; p.ordem_divina = ordem; };
  const r = trocar(antes, propor(antes, 'classe', 'Clérigo', mudarOrdem('Protetor')));
  assert.deepEqual(nomesDe(r.estado.personagem.magias_conhecidas), truques.slice(0, 3));
  assert.deepEqual(r.sai, [`Truque ${truques[3]}`]);
  assert.deepEqual(r.refazer, []);
  assert.equal(r.estado.personagem.extras_classe.truques_extra, undefined);

  const volta = trocar(r.estado, propor(r.estado, 'classe', 'Clérigo', mudarOrdem('Taumaturgo')));
  assert.deepEqual(volta.refazer, ['Truques da classe']);
  assert.deepEqual(volta.sai, []);
});

/** Personagem com o pacote B (50 PO) do Sábio, `gasto` PO já usados e um item comprado. */
function comPacoteDeDinheiro(gasto) {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  const p = antes.personagem;
  p.escolha_equip_classe = null;
  p.escolha_equip_antecedente = 'B';
  p.inventario = [COMPRADO];
  p.moedas = { ...moedas.criarCarteiraVazia(), po: 50 - gasto };
  return antes;
}

test('pacote de 50 PO trocado sem gastar: a carteira perde 50 PO', () => {
  const antes = comPacoteDeDinheiro(0);
  antes.personagem.moedas.pp = 7;
  const r = trocar(antes, propor(antes, 'antecedente', 'Soldado'));
  assert.deepEqual(r.estado.personagem.moedas, { ...moedas.criarCarteiraVazia(), pp: 7 });
  assert.deepEqual(r.estado.personagem.inventario, [COMPRADO]);
  assert.equal(r.estado.personagem.escolha_equip_antecedente, null);
  assert.deepEqual(r.avisos, []);
  assert.ok(r.continua.includes('Itens comprados'));
});

test('pacote de 50 PO trocado com 30 PO gastos: carteira zerada, item mantido e um aviso', () => {
  const antes = comPacoteDeDinheiro(30);
  const r = trocar(antes, propor(antes, 'antecedente', 'Soldado'));
  assert.deepEqual(r.estado.personagem.moedas, moedas.criarCarteiraVazia());
  assert.deepEqual(r.estado.personagem.inventario, [COMPRADO]);
  assert.equal(r.avisos.length, 1);
  assert.ok(r.sai.includes('Itens e dinheiro do equipamento do antecedente'));
});

/** Catálogo sem a tabela de preços do pacote `nome`: a opção marcada não é encontrada no livro. */
function semPacoteNoLivro(nome) {
  return montarCatalogo({
    antecedentes: ANTECEDENTES.map((a) => (a.nome === nome ? { ...a, equipamento: '' } : a)),
    especies: ESPECIES, classeData: CLASSE_DATA['Guerreiro'],
  });
}

test('pacote que o livro não tem mais: saem só os itens e um aviso diz que o dinheiro continua', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  const r = aplicarTroca(antes, propor(antes, 'antecedente', 'Soldado'), semPacoteNoLivro('Sábio'));
  assert.ok(!r.estado.personagem.inventario.some((i) => i.origemTipo === 'antecedente'));
  assert.deepEqual(r.estado.personagem.moedas, antes.personagem.moedas);
  assert.ok(r.sai.includes('Itens do equipamento do antecedente'), r.sai.join(' | '));
  assert.ok(!r.sai.some((x) => x.includes('dinheiro')));
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /não pôde ser conferido e continua na carteira/);
});

test('pacote desconhecido e sem itens: nada sai, só o aviso', () => {
  const antes = comPacoteDeDinheiro(0);
  const r = aplicarTroca(antes, propor(antes, 'antecedente', 'Soldado'), semPacoteNoLivro('Sábio'));
  assert.ok(!r.sai.some((x) => /^Itens/.test(x)), r.sai.join(' | '));
  assert.equal(r.avisos.length, 1);
  assert.equal(r.estado.personagem.moedas.po, 50);
});

test('pacote conhecido e sem dinheiro: saem só os itens, sem aviso', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  const catalogo = { ...catalogoDe('Guerreiro'), dinheiroDoPacote: () => ({ tipo: 'po', qtd: 0 }) };
  const r = aplicarTroca(antes, propor(antes, 'antecedente', 'Soldado'), catalogo);
  assert.ok(r.sai.includes('Itens do equipamento do antecedente'), r.sai.join(' | '));
  assert.deepEqual(r.estado.personagem.moedas, antes.personagem.moedas);
  assert.deepEqual(r.avisos, []);
});

test('troca de classe com pacote escolhido e sem os dados da classe antiga: erro de quem chama', () => {
  const antes = estadoCompleto('Guerreiro', 'Anão', 'Sábio');
  const proposto = propor(antes, 'classe', 'Mago');
  assert.throws(() => aplicarTroca(antes, proposto, catalogoDe('Mago')), /classeDataAnterior.*Guerreiro/);
  assert.throws(() => aplicarTroca(antes, proposto, catalogoDe('Mago', 'Bardo')), /classeDataAnterior.*Guerreiro/);
  antes.personagem.escolha_equip_classe = null;
  proposto.personagem.escolha_equip_classe = null;
  assert.doesNotThrow(() => aplicarTroca(antes, proposto, catalogoDe('Mago')));
});

test('dinheiroDoPacote: classe atual, classe anterior, antecedente e pacote inexistente', () => {
  const cat = catalogoDe('Mago', 'Guerreiro');
  assert.deepEqual(cat.dinheiroDoPacote('classe', 'Mago', 'B'), { tipo: 'po', qtd: 55 });
  assert.deepEqual(cat.dinheiroDoPacote('classe', 'Guerreiro', 'C'), { tipo: 'po', qtd: 155 });
  assert.deepEqual(cat.dinheiroDoPacote('antecedente', 'Sábio', 'A'), { tipo: 'po', qtd: 8 });
  assert.equal(cat.dinheiroDoPacote('classe', 'Bardo', 'A'), null);
  assert.equal(cat.dinheiroDoPacote('antecedente', 'Sábio', 'Z'), null);
  const semDinheiro = montarCatalogo({ antecedentes: [{ nome: 'Teste', equipamento: 'Escolha A ou B: (A) Corda; ou (B) 50 PO' }] });
  assert.deepEqual(semDinheiro.dinheiroDoPacote('antecedente', 'Teste', 'A'), { tipo: 'po', qtd: 0 });
  const comAnterior = { ...catalogoDe('Mago'), classeDataAnterior: CLASSE_DATA['Bardo'] };
  assert.deepEqual(comAnterior.dinheiroDoPacote('classe', 'Bardo', 'B'), { tipo: 'po', qtd: 90 });
});

test('Artesão, só a ferramenta muda: o pacote é remontado e a proficiência antiga não fica', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Artesão');
  const antiga = antes.personagem.escolhas_antecedente.ferramenta_escolhida;
  const r = trocar(antes, propor(antes, 'antecedente', 'Artesão', (p) => {
    p.escolhas_antecedente.ferramenta_escolhida = 'Ferramentas de Ferreiro';
  }));
  const ferramentas = r.estado.personagem.proficiencias_ferramentas;
  assert.equal(r.remontarPacote, true);
  assert.deepEqual([r.sai, r.refazer], [[], []]);
  assert.ok(ferramentas.includes('Ferramentas de Ferreiro') && !ferramentas.includes(antiga));
  assert.deepEqual(r.estado.escolhas.ferramentaAntecedenteAtual,
    { valor: 'Ferramentas de Ferreiro', campo: 'ferramenta_escolhida' });
});

test('mesma opção, nada mudou: estado igual e listas vazias', () => {
  for (const [classe, especie, antecedente] of [
    ['Clérigo', 'Humano', 'Acólito'], ['Artífice', 'Warforged', 'Artesão'], ['Ladino', 'Kenku', 'Artista'], ['Mago', 'Elfo', 'Nobre']]) {
    const antes = estadoCompleto(classe, especie, antecedente);
    const r = trocar(antes, structuredClone(antes));
    assert.deepEqual(r.estado, antes);
    assert.deepEqual([r.refazer, r.sai, r.avisos, r.remontarPacote], [[], [], [], false]);
  }
});

test('personagem só com a classe escolhida: a primeira escolha e a troca não listam nada', () => {
  const vazio = { personagem: store.criarPersonagemVazio(), escolhas: {} };
  const primeira = trocar(vazio, propor(vazio, 'classe', 'Bárbaro'));
  assert.deepEqual([primeira.refazer, primeira.sai, primeira.avisos], [[], [], []]);
  assert.deepEqual(primeira.estado.escolhas, {});
  const r = trocar(primeira.estado, propor(primeira.estado, 'classe', 'Monge'));
  assert.deepEqual([r.refazer, r.sai, r.avisos], [[], [], []]);
});

test('+2 muda de atributo: o total acompanha e o valor base não', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Sábio');
  const comInt = propor(antes, 'bonus_antecedente', { inteligencia: 2, constituicao: 1 });
  recalcularAtributos(comInt);
  const r = trocar(comInt, propor(comInt, 'bonus_antecedente', { sabedoria: 2, constituicao: 1 }));
  const p = r.estado.personagem;
  assert.deepEqual(p.atributos_base, antes.personagem.atributos_base);
  assert.deepEqual([p.atributos.inteligencia, p.atributos.sabedoria, p.atributos.constituicao], [15, 16, 14]);
});

test('tamanho: fica se a espécie nova permite; senão passa para o dela', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Sábio');
  antes.personagem.tamanho = 'Pequeno';
  assert.equal(trocar(antes, propor(antes, 'especie', 'Tiferino')).estado.personagem.tamanho, 'Pequeno');
  assert.equal(trocar(antes, propor(antes, 'especie', 'Anão')).estado.personagem.tamanho, 'Médio');
});

test('tamanho: o que a espécie antiga impunha não passa para a que deixa escolher', () => {
  for (const [especie, tamanho] of [['Pequenino', 'Pequeno'], ['Anão', 'Médio']]) {
    const antes = estadoCompleto('Bárbaro', especie, 'Soldado');
    antes.personagem.tamanho = tamanho;
    const r = trocar(antes, propor(antes, 'especie', 'Humano'));
    assert.equal(r.estado.personagem.tamanho, '', `${especie} para Humano`);
    assert.ok(![...r.sai, ...r.refazer].some((x) => x.startsWith('Tamanho')), 'o jogador não tinha escolhido o tamanho');
  }
});

test('tamanho: trocar a classe ou confirmar a mesma espécie não mexe nele', () => {
  const antes = estadoCompleto('Bárbaro', 'Humano', 'Soldado');
  antes.personagem.tamanho = 'Pequeno';
  assert.equal(trocar(antes, propor(antes, 'especie', 'Humano')).estado.personagem.tamanho, 'Pequeno');
  assert.equal(trocar(antes, propor(antes, 'classe', 'Monge')).estado.personagem.tamanho, 'Pequeno');
});

test('tamanho: conferido também quando a espécie anterior foi descartada', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Sábio');
  Object.assign(antes.personagem, { especie: '', tamanho: 'Pequeno' });
  const r = trocar(antes, propor(antes, 'especie', 'Anão'));
  assert.equal(r.estado.personagem.tamanho, 'Médio');
});

/** Personagem com talento, perícia e Iniciado em Magia vindos da espécie e do antecedente. */
const comTudo = () => estadoCompleto('Mago', 'Humano', 'Acólito');

for (const [nome, listas] of [
  ['null', { antecedentes: null, especies: null }],
  ['vazias', { antecedentes: [], especies: [] }],
  ['ausentes', {}],
]) {
  test(`livro não carregado (listas ${nome}): trocar A por A não apaga nada`, () => {
    for (const antes of [comTudo(), estadoCompleto('Mago', 'Warforged', 'Artesão'), estadoCompleto('Ladino', 'Anão', 'Nobre')]) {
      const catalogo = montarCatalogo({ ...listas, classeData: CLASSE_DATA[antes.personagem.classe] });
      const r = aplicarTroca(antes, structuredClone(antes), catalogo);
      assert.deepEqual(r.estado, antes);
      assert.deepEqual([r.refazer, r.sai, r.avisos, r.remontarPacote], [[], [], [], false]);
    }
  });
}

test('livro não carregado: trocar a classe não mexe em espécie, antecedente e idiomas', () => {
  const antes = comTudo();
  const catalogo = montarCatalogo({
    antecedentes: null, especies: null, classeData: CLASSE_DATA['Guerreiro'], classeDataAnterior: CLASSE_DATA['Mago'] });
  const r = aplicarTroca(antes, propor(antes, 'classe', 'Guerreiro'), catalogo);
  for (const campo of ['especie', 'antecedente', 'bonus_antecedente', 'talentos', 'iniciado_em_magia_instancias',
    'idiomas', 'escolhas_antecedente', 'proficiencias_ferramentas', 'escolha_equip_antecedente']) {
    assert.deepEqual(r.estado.personagem[campo], antes.personagem[campo], campo);
  }
  assert.deepEqual(r.estado.escolhas.pericias_antecedente, antes.escolhas.pericias_antecedente);
});

test('livro não carregado: a ferramenta escolhida no popup ainda troca a proficiência', () => {
  const antes = estadoCompleto('Mago', 'Anão', 'Artesão');
  const r = aplicarTroca(antes, propor(antes, 'antecedente', 'Artesão', (p) => {
    p.escolhas_antecedente.ferramenta_escolhida = 'Ferramentas de Ferreiro';
  }), montarCatalogo({ antecedentes: null, especies: null, classeData: CLASSE_DATA['Mago'] }));
  assert.ok(r.estado.personagem.proficiencias_ferramentas.includes('Ferramentas de Ferreiro'));
  assert.equal(r.estado.personagem.proficiencias_ferramentas.length, antes.personagem.proficiencias_ferramentas.length);
});

test('lista de espécies incompleta: a ausente fica; com a lista completa, é descartada', () => {
  const antes = estadoCompleto('Mago', 'Warforged', 'Sábio');
  const semWarforged = ESPECIES.filter((e) => e.nome !== 'Warforged');
  const dados = { antecedentes: ANTECEDENTES, especies: semWarforged, classeData: CLASSE_DATA['Mago'] };
  const parcial = aplicarTroca(antes, structuredClone(antes), montarCatalogo({ ...dados, especiesIncompletas: true }));
  assert.deepEqual(parcial.estado, antes);
  assert.deepEqual([parcial.refazer, parcial.sai], [[], []]);
  const completa = aplicarTroca(antes, structuredClone(antes), montarCatalogo(dados));
  assert.equal(completa.estado.personagem.especie, '');
  assert.ok(!('ferramenta_especie' in completa.estado.personagem));
});

test('getEspecies: avisa com `incompleta` só quando uma expansão não carrega', async () => {
  assert.ok(!('incompleta' in await db.getEspecies()));
  const fetchReal = globalThis.fetch;
  // Endereço com sufixo: cópia do módulo com o cache próprio, vazio.
  const copia = await import(new URL('../../../site/js/db.js?sem-expansao', import.meta.url).href);
  let fora = 'eberron/especies.json';
  globalThis.fetch = async (url) => (String(url).includes(fora) ? { ok: false, status: 503 } : fetchReal(url));
  // A falha simulada é registrada no console: silenciada para a saída do teste ficar limpa.
  const erroReal = console.error;
  console.error = () => {};
  try {
    const parcial = await copia.getEspecies();
    assert.equal(parcial.incompleta, true);
    assert.ok(!parcial.especies.some((e) => e.nome === 'Warforged'));
    fora = 'nenhum';
    const completa = await copia.getEspecies();
    assert.ok(!('incompleta' in completa) && completa.especies.some((e) => e.nome === 'Warforged'));
  } finally {
    console.error = erroReal;
    globalThis.fetch = fetchReal;
  }
});

test('opção que não existe mais é tratada como não escolhida', () => {
  const antes = estadoCompleto('Mago', 'Humano', 'Sábio');
  antes.personagem.especie = 'Espécie Extinta';
  const r = trocar(antes, structuredClone(antes));
  assert.equal(r.estado.personagem.especie, '');
  assert.ok(!('talento_versatil' in r.estado.personagem));
});

test('recortarEscolhas: só as chaves de CHAVES_ESCOLHAS que existem', () => {
  assert.deepEqual(recortarEscolhas({ attrMode: 'manual', classeData: {}, especies: [] }), { attrMode: 'manual' });
  assert.equal(CHAVES_ESCOLHAS.length, 15);
});

// Campos comparados com estadoCompleto(B) direto; as perícias e os truques que
// continuaram da opção antiga são conferidos pela comparação do personagem inteiro.
const CAMPOS_DIRETOS = ['talentos', 'proficiencias_ferramentas', 'proficiencias_instrumentos', 'tracos_escolhidos',
  'escolhas_classe', 'escolhas_antecedente', 'escolhas_talento', 'ordem_divina', 'ordem_primal', 'extras_classe',
  'pericia_especie', 'pericias_especie', 'ferramenta_especie', 'bonus_antecedente', 'atributos', 'inventario'];

/** Todos os pares (A, B) diferentes da lista. */
function pares(nomes) {
  return nomes.flatMap((a) => nomes.filter((b) => b !== a).map((b) => [a, b]));
}

/** Confere, para cada par, que trocar A por B e concluir dá o mesmo que começar em B. */
function conferirPares(campo, nomes, montar) {
  const completos = new Map(nomes.map((n) => [n, montar(n)]));
  for (const [a, b] of pares(nomes)) {
    const antes = completos.get(a);
    // O antecedente limita as escolhas da espécie: o alvo parte das que o personagem já tinha.
    const alvo = campo === 'antecedente' ? montar(b, antes) : completos.get(b);
    for (const popup of [true, false]) {
      const rotulo = `${a} para ${b}${popup ? ' com as escolhas do popup' : ''}`;
      const r = trocar(antes, propor(antes, campo, b, popup ? escolhasDoPopup(campo, alvo) : undefined));
      const final = completar(r.estado, alvo);
      assert.deepEqual(normalizar(final), normalizar(montar(b, final)), rotulo);
      assert.equal(moedas.totalEmCobre(final.personagem.moedas), moedas.totalEmCobre(alvo.personagem.moedas), rotulo);
      if (popup) {
        const recorte = ({ personagem }) => normalizar(Object.fromEntries(CAMPOS_DIRETOS.map((c) => [c, personagem[c]])));
        assert.deepEqual(recorte(final), recorte(alvo), rotulo);
      }
      for (const estado of [r.estado, final]) {
        const denovo = trocar(estado, structuredClone(estado));
        assert.deepEqual(normalizar(denovo.estado), normalizar(estado), `${rotulo}, repetida`);
        assert.deepEqual([denovo.refazer, denovo.sai, denovo.avisos], [[], [], []], `${rotulo}, repetida`);
      }
    }
  }
}

test('propriedade: todos os pares de classe', () => {
  conferirPares('classe', CLASSES, (c, pref) => estadoCompleto(c, 'Anão', 'Sábio', pref));
});

for (const versatil of ['Iniciado em Magia', 'Habilidoso']) {
  test(`propriedade: todos os pares de espécie (Versátil: ${versatil})`, () => {
    conferirPares('especie', ESPECIES.map((e) => e.nome),
      (e, pref) => estadoCompleto('Mago', e, 'Sábio', pref, { versatil }));
  });
  test(`propriedade: todos os pares de antecedente (Versátil: ${versatil})`, () => {
    conferirPares('antecedente', ANTECEDENTES.map((a) => a.nome),
      (a, pref) => estadoCompleto('Mago', 'Humano', a, pref, { versatil }));
  });
}
