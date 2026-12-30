// ============================================================
// Limpeza de números e listas na leitura da ficha: valor de tipo errado
// vira o padrão, dado legítimo e texto do jogador ficam como estão.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { RAIZ, modulosApp } from './harness.mjs';

const { store } = await modulosApp();
const importarDoApp = (arquivo) => import(pathToFileURL(resolve(RAIZ, 'site/js', arquivo)).href);
const { sanearFicha, rotuloCampo } = await importarDoApp('regras-sanear-ficha.js');
const { registrarFamiliar } = await importarDoApp('regras-familiar.js');
const { registrarMortoVivo, registrarEspirito } = await importarDoApp('regras-necromante.js');
const { criarCompanheiro } = await importarDoApp('regras-criaturas-artifice.js');
const { assumirForma } = await importarDoApp('regras-forma-selvagem.js');
const { estadoInicialRecursos } = await importarDoApp('regras-recursos-itens.js');
const { classesDe } = await importarDoApp('regras-multiclasse.js');
const { ordenarFichas, agrupar } = await importarDoApp('regras-pastas.js');

/** Marcador de HTML usado como valor inválido. */
const RUIM = '<img src=x>';

/** Roda `fn` com a lista local trocada pela informada e restaura depois. */
async function comLista(lista, fn) {
  const original = localStorage.getItem('dnd_personagens');
  localStorage.setItem('dnd_personagens', JSON.stringify(lista));
  try { return await fn(); } finally {
    if (original === null) localStorage.removeItem('dnd_personagens');
    else localStorage.setItem('dnd_personagens', original);
  }
}

/** Ficha mínima válida. */
function fichaMinima(extra = {}) {
  return { id: 'san-1', nome: 'Nome', nivel: 3, classe: 'Guerreiro', atributos: { forca: 10 }, ...extra };
}

test('número em texto é convertido e número inválido vira o padrão', () => {
  const { ficha, corrigidos } = sanearFicha({ pv_max: '40', atributos: { forca: 'x', destreza: '14' }, xp: 1e999 });
  assert.equal(ficha.pv_max, 40);
  assert.equal(ficha.atributos.forca, 10);
  assert.equal(ficha.atributos.destreza, 14);
  assert.equal(ficha.xp, 0);
  assert.deepEqual(corrigidos.sort(), ['atributos.destreza', 'atributos.forca', 'pv_max', 'xp']);
  assert.equal(sanearFicha({ pv_max: '<img>' }).ficha.pv_max, 0);
  assert.equal(sanearFicha({ pv_max: '  ' }).ficha.pv_max, 0);
  assert.equal(sanearFicha({ dados_vida_total: {} }).ficha.dados_vida_total, 1);
});

test('pv_max_override ausente ou nulo fica; inválido é removido', () => {
  const ausente = sanearFicha({ pv_max: 10 });
  assert.equal('pv_max_override' in ausente.ficha, false);
  assert.deepEqual(ausente.corrigidos, []);
  const nulo = sanearFicha({ pv_max_override: null });
  assert.equal(nulo.ficha.pv_max_override, null);
  assert.deepEqual(nulo.corrigidos, []);
  const ruim = sanearFicha({ pv_max_override: '<img>' });
  assert.equal('pv_max_override' in ruim.ficha, false);
  assert.deepEqual(ruim.corrigidos, ['pv_max_override']);
  assert.equal(sanearFicha({ pv_max_override: '55' }).ficha.pv_max_override, 55);
});

test('listas descartam o que não é do tipo', () => {
  assert.deepEqual(sanearFicha({ condicoes: 'x' }).ficha.condicoes, []);
  const r = sanearFicha({ condicoes: ['Caído', 5, null] });
  assert.deepEqual(r.ficha.condicoes, ['Caído']);
  assert.deepEqual(r.corrigidos, ['condicoes']);
  const sortudo = { nome: 'Sortudo', origem: 'x' };
  assert.deepEqual(sanearFicha({ talentos: ['Alerta', sortudo, 7] }).ficha.talentos, ['Alerta', sortudo]);
  const nulo = sanearFicha({ condicoes: null });
  assert.equal(nulo.ficha.condicoes, null);
  assert.deepEqual(nulo.corrigidos, []);
});

test('inventário mantém só objetos e corrige a quantidade', () => {
  const item = { nome: 'Corda', quantidade: 1 };
  assert.deepEqual(sanearFicha({ inventario: [item, 'x', null] }).ficha.inventario, [item]);
  const r = sanearFicha({ inventario: [{ quantidade: '3' }, { quantidade: 'x' }, { nome: 'sem quantidade' }] });
  assert.deepEqual(r.ficha.inventario, [{ quantidade: 3 }, { quantidade: 1 }, { nome: 'sem quantidade' }]);
  assert.deepEqual(r.corrigidos, ['inventario.0.quantidade', 'inventario.1.quantidade']);
});

test('espaços de magia: as duas formas gravadas pelo app ficam intactas e valor inválido vira 0', () => {
  const porFonte = { conjuracao: { 1: 2 }, pacto: {} };
  const legado = { 1: { total: 4, usados: 1 } };
  for (const espacos of [porFonte, legado, {}]) {
    const r = sanearFicha({ espacos_magia: structuredClone(espacos) });
    assert.deepEqual(r.ficha.espacos_magia, espacos);
    assert.deepEqual(r.corrigidos, []);
  }
  const ruim = sanearFicha({ espacos_magia: { conjuracao: { 1: '<img>' }, 2: { total: '3', usados: 'x' } } });
  assert.deepEqual(ruim.ficha.espacos_magia, { conjuracao: { 1: 0 }, 2: { total: 3, usados: 0 } });
});

test('grimório não é tocado', () => {
  const magia = { nome: 'Escudo', circulo: 1 };
  const r = sanearFicha({ grimorio: magia });
  assert.equal(r.ficha.grimorio, magia);
  assert.deepEqual(r.corrigidos, []);
});

test('nivel inválido vira a soma das classes, ou 1 sem classes', () => {
  const classes = [{ classe: 'Mago', nivel: 3 }, { classe: 'Bruxo', nivel: 2 }];
  assert.equal(sanearFicha({ classes, nivel: 'x' }).ficha.nivel, 5);
  assert.equal(sanearFicha({ classes, nivel: '3' }).ficha.nivel, 5);
  assert.equal(sanearFicha({ nivel: 'x' }).ficha.nivel, 1);
  assert.equal(sanearFicha({ nivel: '7' }).ficha.nivel, 7);
});

test('texto do jogador e campo desconhecido saem idênticos', () => {
  const r = sanearFicha({ notas: 'PV < 10 & "fuga"', campo_futuro: { a: 1 } });
  assert.equal(r.ficha.notas, 'PV < 10 & "fuga"');
  assert.deepEqual(r.ficha.campo_futuro, { a: 1 });
  assert.deepEqual(r.corrigidos, []);
});

test('ficha vazia do app preenchida não é alterada', () => {
  const ficha = Object.assign(store.criarPersonagemVazio(), {
    nome: 'Cheia', nivel: 5, xp: 6500, pv_max: 40, pv_atual: -2, pv_temporario: 3, pv_max_override: 50,
    exaustao: 1, morte_sucessos: 1, morte_falhas: 2,
    condicoes: ['Caído'], resistencias: ['Fogo'], vulnerabilidades: ['Frio'], imunidades: ['Veneno'],
    idiomas: ['Comum', 'Élfico'], pericias_proficientes: ['Atletismo'], pericias_expertise: ['Atletismo'],
    salvaguardas_proficientes: ['Força'], talentos: ['Alerta', { nome: 'Sortudo', origem: 'x' }],
    magias_conhecidas: [{ nome: 'Luz', circulo: 0 }], magias_preparadas: [{ nome: 'Escudo', circulo: 1 }],
    proficiencias_extra: ['Armas Marciais'], proficiencias_ferramentas: ['Ferreiro'],
    proficiencias_instrumentos: ['Alaúde'], tracos_escolhidos: ['Drow'],
    inventario: [{ nome: 'Corda', quantidade: 2, dados: { peso: '1 kg' } }],
    itens_customizados: [{ nome: 'Anel' }], magias_customizadas: [{ nome: 'Faísca', circulo: 1 }],
    efeitos_magicos: [{ nome: 'Faísca', tipo: 'magia_ativa' }],
    espacos_magia: { conjuracao: { 1: 1 }, pacto: {} },
  });
  const esperado = structuredClone(ficha);
  const r = sanearFicha(ficha);
  assert.deepEqual(r.ficha, esperado);
  assert.deepEqual(r.corrigidos, []);
});

test('entrada que não é ficha não lança', () => {
  for (const entrada of [null, [], 5, {}]) {
    assert.deepEqual(sanearFicha(entrada).corrigidos, []);
  }
});

test('rotuloCampo traduz o caminho e devolve o próprio caminho sem rótulo', () => {
  assert.equal(rotuloCampo('pv_max'), 'PV máximo');
  assert.equal(rotuloCampo('condicoes'), 'Condições');
  assert.equal(rotuloCampo('atributos.forca'), 'Força');
  assert.equal(rotuloCampo('inventario.0.quantidade'), 'Quantidade do item 1');
  assert.equal(rotuloCampo('campo_futuro'), 'campo_futuro');
  assert.equal(rotuloCampo('constructor'), 'constructor');
});

test('uma ficha que derruba a migração não leva as outras', async () => {
  const lista = [
    fichaMinima({ id: 'san-a', po: 5 }),
    // `Number()` sobre este objeto lança TypeError dentro da migração de moedas.
    fichaMinima({ id: 'san-b', moedas: { po: { valueOf: null, toString: null } } }),
    fichaMinima({ id: 'san-c', po: 7 }),
  ];
  const erroOriginal = console.error;
  let erros = 0;
  console.error = () => { erros += 1; };
  try {
    await comLista(lista, () => {
      const lidas = store.listarPersonagens();
      assert.deepEqual(lidas.map((p) => p.id), ['san-a', 'san-b', 'san-c']);
      assert.equal(lidas[0].moedas.po, 5);
      assert.equal(lidas[2].moedas.po, 7);
      assert.equal(lidas[2].edicoes.versao, 1);
    });
  } finally {
    console.error = erroOriginal;
  }
  assert.equal(erros, 1, 'a migração da ficha do meio tinha de lançar');
});

test('listarPersonagens descarta o que não é objeto', async () => {
  await comLista([null, 'x', 5, [], fichaMinima()], () => {
    assert.deepEqual(store.listarPersonagens().map((p) => p.id), ['san-1']);
  });
});

test('listarPersonagens corrige na leitura sem mudar atualizado_em', async () => {
  const carimbo = '2026-10-01T10:00:00.000Z';
  await comLista([fichaMinima({ pv_max: '40', atualizado_em: carimbo })], () => {
    const [p] = store.listarPersonagens();
    assert.equal(p.pv_max, 40);
    assert.equal(p.atualizado_em, carimbo);
  });
});

test('importarPersonagensDetalhado relata os campos corrigidos por ficha', async () => {
  await comLista([], () => {
    const r = store.importarPersonagensDetalhado(JSON.stringify([
      fichaMinima({ pv_max: 'x' }),
      fichaMinima({ id: 'san-2', nome: 'Limpa' }),
    ]));
    assert.deepEqual(r.importados, ['Nome', 'Limpa']);
    assert.deepEqual(r.corrigidos, [{ nome: 'Nome', campos: ['pv_max'] }]);
  });
});

test('entrada de classes[] que não é objeto sai, e a lista segue desenhável e ordenável', async () => {
  const mago = { classe: 'Mago', nivel: 3 };
  const r = sanearFicha({ classes: [null, mago, 'x', 7, []] });
  assert.deepEqual(r.ficha.classes, [mago]);
  assert.deepEqual(r.corrigidos, ['classes']);
  assert.equal(rotuloCampo('classes'), 'Classes');

  const lista = [fichaMinima({ id: 'san-a' }), fichaMinima({ id: 'san-b', classes: [null], grimorio: [null] })];
  await comLista(lista, () => {
    const lidas = store.listarPersonagens();
    assert.doesNotThrow(() => lidas.map(classesDe));
    for (const criterio of ['nivel', 'classe']) {
      assert.doesNotThrow(() => ordenarFichas(lidas, { criterio }));
      assert.doesNotThrow(() => agrupar(lidas, { pastas: [], fichas: {}, ordem: { criterio } }));
    }
  });
});

test('cargas e usos de item: número inválido é corrigido', () => {
  const item = {
    dados: {
      recursos: { cargas: { max: RUIM, recupera: '1d6+1' }, usos: [{ nome: 'Teia', max: RUIM, circulo_max: RUIM }, null] },
      magias: [
        { nome: 'A', circulo_base: RUIM, custo: { cargas: RUIM, cargas_max: RUIM, circulo: RUIM }, conjuracao: { cd: RUIM, ataque: '5' } },
        { nome: 'B', custo: 'livre', conjuracao: 'conjurador' },
      ],
    },
    estado_recursos: { cargas: RUIM, usos: { Teia: RUIM }, recuperacao_pendente: '1d6+1' },
  };
  const r = sanearFicha({ inventario: [item] });
  const limpo = r.ficha.inventario[0];
  assert.deepEqual(limpo.dados.recursos, { cargas: { max: 1, recupera: '1d6+1' }, usos: [{ nome: 'Teia', max: 1, circulo_max: 1 }] });
  assert.deepEqual(limpo.dados.magias[0], { nome: 'A', circulo_base: 0, custo: { cargas: 1 }, conjuracao: { ataque: 5 } });
  assert.deepEqual(limpo.dados.magias[1], { nome: 'B', custo: 'livre', conjuracao: 'conjurador' });
  // Sem `cargas`, o app trata o estado como cheio.
  assert.deepEqual(limpo.estado_recursos, { usos: { Teia: 0 }, recuperacao_pendente: '1d6+1' });
  assert.ok(r.corrigidos.includes('inventario.0.estado_recursos.cargas'));
  assert.equal(rotuloCampo('inventario.0.estado_recursos.cargas'), 'Cargas e usos do item 1');
});

test('familiar, mortos-vivos, companheiros, forma selvagem e contadores exibidos são corrigidos', () => {
  const r = sanearFicha({
    _slots_magia_livre: RUIM, _slots_truque_livre: '2',
    recursos: {
      familiar: { forma: 'Gato', pv_atual: RUIM, pv_max: '2' },
      mago: { subclasses: {
        necromante: { mortos_vivos: [null, { id: 'a', pv_atual: RUIM, pv_max: RUIM, pv_temporarios: RUIM, dados_de_vida: RUIM, espirito: { forma: 'Pútrido', circulo: RUIM } }] },
        abjurador: { protecao_pv_atual: RUIM },
      } },
      artifice: { companheiros: { 'defensor-de-aco': [null, { pv_atual: RUIM }], 'servo-homunculo': [{ pv_atual: '7', circulo: RUIM }], 'canhao-mistico': RUIM } },
      druida: { forma_selvagem_atual: { forma: 'Lobo', horas: RUIM, pv_temporarios: RUIM } },
      feiticeiro: { subclasses: { mecanica: { bastiao_dados: RUIM }, aberrante: { telepatia_duracao_min: RUIM } } },
      clerigo: { intervencao_divina_descansos_restantes: RUIM },
      furia_implacavel_cd: RUIM,
    },
  });
  const x = r.ficha.recursos;
  assert.deepEqual(x.familiar, { forma: 'Gato', pv_atual: 0, pv_max: 2 });
  assert.deepEqual(x.mago.subclasses.necromante.mortos_vivos, [
    { id: 'a', pv_atual: 0, pv_max: 0, pv_temporarios: 0, dados_de_vida: 0, espirito: { forma: 'Pútrido', circulo: 3 } },
  ]);
  assert.equal(x.mago.subclasses.abjurador.protecao_pv_atual, 0);
  assert.deepEqual(x.artifice.companheiros, { 'defensor-de-aco': [{ pv_atual: 0 }], 'servo-homunculo': [{ pv_atual: 7, circulo: 2 }], 'canhao-mistico': [] });
  assert.deepEqual(x.druida.forma_selvagem_atual, { forma: 'Lobo', horas: 1, pv_temporarios: 0 });
  assert.equal(x.feiticeiro.subclasses.mecanica.bastiao_dados, 0);
  assert.equal(x.feiticeiro.subclasses.aberrante.telepatia_duracao_min, 0);
  assert.equal(x.clerigo.intervencao_divina_descansos_restantes, 0);
  assert.equal(x.furia_implacavel_cd, 10);
  assert.equal(r.ficha._slots_magia_livre, 0);
  assert.equal(r.ficha._slots_truque_livre, 2);
  assert.equal(rotuloCampo('recursos.familiar.pv_max'), 'Recursos de classe');
});

test('recursos gravados pelas regras do app saem idênticos', () => {
  const ficha = fichaMinima({ classes: [{ classe: 'Mago', subclasse: 'Necromante', nivel: 7 }] });
  registrarFamiliar(ficha, { nome: 'Gato', pv: '2 (1d4)' });
  registrarMortoVivo(ficha, { nome: 'Esqueleto', pv: '13 (2d8 + 4)' });
  registrarEspirito(ficha, 'Pútrido', 4);
  criarCompanheiro(ficha, 'servo-homunculo', 12, { circulo: 3 });
  criarCompanheiro(ficha, 'defensor-de-aco', 20);
  assumirForma(ficha, { nome: 'Lobo' }, { nivel: 4 });
  const recursos = { cargas: { max: 7, recupera: null, ultima_carga: null }, usos: [{ nome: 'Teia', max: 1, recupera: 'amanhecer' }] };
  ficha.inventario = [{ nome: 'Varinha', dados: { recursos }, estado_recursos: estadoInicialRecursos(recursos) }, { nome: 'Corda', dados: { recursos: null, magias: null } }];
  const esperado = structuredClone(ficha);
  const r = sanearFicha(ficha);
  assert.deepEqual(r.corrigidos, []);
  assert.deepEqual(r.ficha, esperado);
});

test('bônus de antecedente em texto inválido vira 0', () => {
  const r = sanearFicha(fichaMinima({ bonus_antecedente: { forca: '<img>', destreza: '2' } }));
  assert.deepEqual(r.ficha.bonus_antecedente, { forca: 0, destreza: 2 });
  assert.equal(rotuloCampo('bonus_antecedente.forca'), 'Força (antecedente)');
});

test('listas de escolhas e talento versátil de tipo errado são corrigidos', () => {
  const r = sanearFicha({
    inventario_locais: RUIM, maestrias_arma: { a: 1 }, adepto_elemental_tipos: 5, imunidades_condicao: RUIM,
    pericias_especie: ['História', 7, null], talento_versatil: { nome: 'Alerta' },
    escolhas_talento: { antecedente: RUIM, levelup_4: ['Atletismo', null], versatil: null },
  });
  assert.deepEqual(r.ficha, {
    inventario_locais: [], maestrias_arma: [], adepto_elemental_tipos: [], imunidades_condicao: [],
    pericias_especie: ['História'],
    escolhas_talento: { antecedente: [], levelup_4: ['Atletismo'], versatil: null },
  });
  for (const caminho of r.corrigidos) assert.doesNotMatch(rotuloCampo(caminho), /[._]/, `sem rótulo: ${caminho}`);
  assert.equal(r.corrigidos.length, 8);
  assert.deepEqual(sanearFicha({ escolhas_talento: [RUIM] }).ficha.escolhas_talento, {});
});

test('listas de escolhas com o formato gravado pelo app, ausentes ou nulas, saem idênticas', () => {
  const real = {
    inventario_locais: [{ id: 'l1', nome: 'Mochila', conta_peso: true }],
    maestrias_arma: ['Espada Longa'], adepto_elemental_tipos: ['Fogo'], imunidades_condicao: ['Envenenado'],
    pericias_especie: ['História', 'Intuição'], talento_versatil: 'Alerta',
    escolhas_talento: { antecedente: ['Atletismo', 'Alaúde'], versatil: [], levelup_4: ['Luz'] },
  };
  const nulos = Object.fromEntries(Object.keys(real).map((c) => [c, null]));
  for (const ficha of [real, nulos, {}]) {
    const r = sanearFicha(structuredClone(ficha));
    assert.deepEqual(r.ficha, ficha);
    assert.deepEqual(r.corrigidos, []);
  }
});

test('conjuracao e pacto que não são objeto viram {}', () => {
  const r = sanearFicha({ espacos_magia: { conjuracao: RUIM, pacto: 3 } });
  assert.deepEqual(r.ficha.espacos_magia, { conjuracao: {}, pacto: {} });
  assert.deepEqual(r.corrigidos, ['espacos_magia.conjuracao', 'espacos_magia.pacto']);
  const nulo = sanearFicha({ espacos_magia: { conjuracao: null, pacto: null } });
  assert.deepEqual(nulo.ficha.espacos_magia, { conjuracao: null, pacto: null });
  assert.deepEqual(nulo.corrigidos, []);
});

test('rotuloCampo dá um nome legível a todo caminho que a limpeza informa', () => {
  const texto = ['pv_max', 'pv_max_override', 'xp', 'exaustao', 'pv_atual', 'pv_temporario', 'dados_vida_usados', 'dados_vida_total',
    'morte_sucessos', 'morte_falhas', '_slots_magia_livre', '_slots_truque_livre', 'condicoes', 'resistencias', 'vulnerabilidades',
    'imunidades', 'idiomas', 'pericias_proficientes', 'pericias_expertise', 'salvaguardas_proficientes', 'talentos',
    'magias_conhecidas', 'magias_preparadas', 'proficiencias_extra', 'proficiencias_ferramentas', 'proficiencias_instrumentos',
    'tracos_escolhidos', 'itens_customizados', 'magias_customizadas', 'efeitos_magicos'];
  const { corrigidos } = sanearFicha({
    ...Object.fromEntries(texto.map((c) => [c, RUIM])),
    nivel: RUIM, classes: [null],
    atributos: { forca: RUIM }, atributos_base: { destreza: RUIM }, bonus_antecedente: { carisma: RUIM },
    inventario: [{ quantidade: RUIM, dados: { magias: RUIM, recursos: { cargas: { max: RUIM }, usos: RUIM } }, estado_recursos: { cargas: RUIM, usos: { 'a.b': RUIM } } }],
    espacos_magia: { conjuracao: { 1: RUIM }, 2: { total: RUIM } },
    recursos: { familiar: { pv_max: RUIM }, furia_implacavel_cd: RUIM },
  });
  assert.ok(corrigidos.length > texto.length);
  for (const caminho of [...corrigidos, 'inventario', 'espacos_magia', 'recursos']) {
    assert.doesNotMatch(rotuloCampo(caminho), /[._]/, `sem rótulo: ${caminho}`);
  }
});

test('campanha_id e mesas_anteriores de tipo errado são descartados', () => {
  const ficha = fichaMinima({ campanha_id: 'a/b', campanha_dono: 3, mesas_anteriores: ['mesa-1', 7, RUIM] });
  sanearFicha(ficha);
  assert.equal('campanha_id' in ficha, false);
  assert.equal('campanha_dono' in ficha, false);
  assert.deepEqual(ficha.mesas_anteriores, ['mesa-1']);
  assert.equal(rotuloCampo('campanha_id'), 'Mesa');
  const boa = fichaMinima({ campanha_id: 'mesa-1', mesas_anteriores: 'x' });
  sanearFicha(boa);
  assert.equal(boa.campanha_id, 'mesa-1');
  assert.deepEqual(boa.mesas_anteriores, []);
});


test('forma selvagem: a marca de mantida só aceita booleano', () => {
  const de = (mantida) => sanearFicha({ recursos: { druida: { forma_selvagem_atual: { forma: 'Lobo', mantida } } } });
  assert.equal(de(true).ficha.recursos.druida.forma_selvagem_atual.mantida, true);
  assert.equal(de(false).ficha.recursos.druida.forma_selvagem_atual.mantida, false);
  for (const invalido of [RUIM, 'true', 1, null, {}]) {
    const r = de(invalido);
    assert.equal('mantida' in r.ficha.recursos.druida.forma_selvagem_atual, false, String(invalido));
    assert.ok(r.corrigidos.includes('recursos.druida.forma_selvagem_atual.mantida'));
  }
});

test('efeito ativo sem nome em texto recebe um nome, e o jogador consegue removê-lo', () => {
  const bom = { nome: 'Bênção', tipo: 'buff_d20' };
  for (const nome of [undefined, null, 7, '  ', {}]) {
    const r = sanearFicha({ efeitos_magicos: [bom, { nome, tipo: 'condicao', condicao: 'Caído' }] });
    assert.deepEqual(r.ficha.efeitos_magicos.map((e) => e.nome), ['Bênção', 'Efeito sem nome'], String(nome));
    assert.deepEqual(r.corrigidos.map(rotuloCampo), ['Efeitos ativos']);
  }
  assert.deepEqual(sanearFicha({ efeitos_magicos: [bom] }).corrigidos, []);
});

test('histórico de níveis: entrada sem nível de 1 a 20 ou sem dados em objeto sai', () => {
  const boa = { nivel: 4, dados: { pv_max: 10 } };
  const r = sanearFicha({ historico_niveis: [boa, null, { nivel: 0, dados: {} }, { nivel: 21, dados: {} }, { nivel: 3 }, { nivel: 3, dados: [] }] });
  assert.deepEqual(r.ficha.historico_niveis, [boa]);
  assert.ok(r.corrigidos.includes('historico_niveis'));
  assert.equal(rotuloCampo('historico_niveis'), 'Histórico de níveis');
  assert.deepEqual(sanearFicha({ historico_niveis: [boa] }).corrigidos, []);
  assert.deepEqual(sanearFicha({ historico_niveis: 'x' }).ficha.historico_niveis, []);
});
