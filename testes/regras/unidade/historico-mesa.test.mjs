// Histórico da mesa: comparação de fichas, junção de salvamentos seguidos e fila local.
import test from 'node:test';
import assert from 'node:assert/strict';

const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => { memoria.set(k, String(v)); },
  removeItem: (k) => { memoria.delete(k); },
};

globalThis.window = { addEventListener() {}, dispatchEvent() {} };

const { compararFichas, juntarEntradas, mudancasSeguras, descreverMudanca } =
  await import('../../../site/js/regras-historico-mesa.js');
const { registrarAlteracao, lerFilaHistorico, gravarFilaHistorico } = await import('../../../site/js/fila-historico.js');
const store = await import('../../../site/js/store.js');

const BASE = {
  id: 'f1', nome: 'Ana', campanha_id: 'mesa1', campanha_dono: 'u1', atualizado_em: '2026-01-01T00:00:00.000Z',
  classes: [{ classe: 'Mago', subclasse: '', nivel: 5 }, { classe: 'Paladino', subclasse: '', nivel: 2 }],
  atributos: { forca: 10, inteligencia: 16 },
  pv_max: 40, pv_atual: 32, pv_temporario: 0, exaustao: 0, condicoes: [],
  espacos_magia: { conjuracao: {}, pacto: {} }, recursos: {}, usos_habilidades: {},
  inventario: [{ nome: 'Corda', quantidade: 1 }], moedas: { po: 10 },
  magias_preparadas: [{ nome: 'Escudo Arcano', circulo: 1 }], magias_conhecidas: [], grimorio: [],
  notas: 'segredo antigo', aparencia: '',
};

/** Cópia da ficha base com os campos trocados. */
const com = (campos) => ({ ...structuredClone(BASE), ...campos });

test('fichas iguais, ou só com o carimbo diferente, não geram mudança', () => {
  assert.deepEqual(compararFichas(BASE, com({})), []);
  assert.deepEqual(compararFichas(BASE, com({ atualizado_em: '2026-02-02T00:00:00.000Z' })), []);
  // Campos criados pela tela com valor vazio não são mudança.
  assert.deepEqual(compararFichas(BASE, com({
    recursos: { furia_ativa: false, furia_usos_gastos: 0, bruxo: { invocacoes: [] } }, morte_falhas: 0,
  })), []);
});

test('PV 32→22 é uma única mudança, em texto', () => {
  assert.deepEqual(compararFichas(BASE, com({ pv_atual: 22 })), [{ campo: 'PV', antes: '32', depois: '22' }]);
  assert.equal(descreverMudanca({ campo: 'PV', antes: '32', depois: '22' }), 'PV 32 → 22');
});

test('cobre PV temporário, condições, exaustão, espaços, recursos, inventário, moedas, classes, atributos e magias', () => {
  const casos = [
    [{ pv_temporario: 5 }, 'PV temporário', '0', '5'],
    [{ pv_max_override: 45 }, 'PV máximo', '40', '45'],
    [{ condicoes: ['Caído'] }, 'Condição Caído', 'não', 'sim'],
    [{ exaustao: 2 }, 'Exaustão', '0', '2'],
    [{ espacos_magia: { conjuracao: { 1: 2 }, pacto: {} } }, 'Espaços de magia 1º gastos', '0', '2'],
    [{ espacos_magia: { conjuracao: {}, pacto: { 3: 1 } } }, 'Espaços de pacto 3º gastos', '0', '1'],
    [{ dados_vida: { 6: { total: 5, usados: 1 } } }, 'Dados de vida d6 gastos', '0', '1'],
    [{ recursos: { furia_usos_gastos: 1 } }, 'Recurso furia usos gastos', '0', '1'],
    [{ recursos: { bruxo: { arcanum: { 6: { usado: true } } } } }, 'Recurso bruxo arcanum 6 usado', 'não', 'sim'],
    [{ usos_habilidades: { canalizar: 2 } }, 'Uso canalizar', '0', '2'],
    [{ inventario: [{ nome: 'Corda', quantidade: 3, equipado: true }] }, 'Item Corda', '1', '3, equipado'],
    [{ inventario: [] }, 'Item Corda', '1', 'nenhum'],
    [{ moedas: { po: 4 } }, 'Moedas PO', '10', '4'],
    [{ atributos: { forca: 12, inteligencia: 16 } }, 'Força', '10', '12'],
    [{ magias_preparadas: [] }, 'Magia preparada Escudo Arcano', 'sim', 'não'],
    [{ magias_conhecidas: [{ nome: 'Luz' }] }, 'Magia conhecida Luz', 'não', 'sim'],
    [{ grimorio: [{ nome: 'Alarme' }] }, 'Grimório Alarme', 'não', 'sim'],
    [{ talentos: ['Alerta'] }, 'Talento Alerta', 'não', 'sim'],
  ];
  for (const [campos, campo, antes, depois] of casos) {
    assert.deepEqual(compararFichas(BASE, com(campos)), [{ campo, antes, depois }], campo);
  }
});

test('multiclasse: subir a segunda classe e abrir a terceira', () => {
  const depois = com({
    classes: [
      { classe: 'Mago', subclasse: '', nivel: 5 },
      { classe: 'Paladino', subclasse: 'Juramento da Devoção', nivel: 3 },
      { classe: 'Bruxo', subclasse: '', nivel: 1 },
    ],
  });
  assert.deepEqual(compararFichas(BASE, depois), [
    { campo: 'Nível', antes: '7', depois: '9' },
    { campo: 'Classe Paladino', antes: 'nível 2', depois: 'nível 3 (Juramento da Devoção)' },
    { campo: 'Classe Bruxo', antes: 'nenhuma', depois: 'nível 1' },
  ]);
});

test('texto livre sai como "alterado", sem o conteúdo', () => {
  const mudancas = compararFichas(BASE, com({ notas: 'segredo novo', aparencia: 'cicatriz' }));
  assert.deepEqual(mudancas, [
    { campo: 'Aparência', antes: '', depois: 'alterado' },
    { campo: 'Anotações', antes: '', depois: 'alterado' },
  ]);
  assert.doesNotMatch(JSON.stringify(mudancas), /segredo|cicatriz/);
  assert.equal(descreverMudanca(mudancas[1]), 'Anotações alterado');
});

test('juntar 32→30 e 30→22 dá 32→22; 32→30→32 não sobra nada', () => {
  const um = compararFichas(BASE, com({ pv_atual: 30 }));
  assert.deepEqual(juntarEntradas(um, compararFichas(com({ pv_atual: 30 }), com({ pv_atual: 22 }))),
    [{ campo: 'PV', antes: '32', depois: '22' }]);
  assert.deepEqual(juntarEntradas(um, compararFichas(com({ pv_atual: 30 }), BASE)), []);
});

test('formato inesperado não lança', () => {
  for (const ruim of [null, undefined, 'x', 7, [], {}, { classes: 'a', inventario: {}, condicoes: 3, recursos: [null] }]) {
    assert.doesNotThrow(() => compararFichas(ruim, BASE));
    assert.doesNotThrow(() => compararFichas(BASE, ruim));
    assert.doesNotThrow(() => juntarEntradas(ruim, ruim));
  }
  assert.deepEqual(mudancasSeguras([null, 'x', { campo: {}, depois: 'a' }, { campo: 'PV', antes: 3, depois: '2' }]),
    [{ campo: 'PV', antes: '3', depois: '2' }]);
  assert.deepEqual(mudancasSeguras('x'), []);
});

test('fila: só ficha em mesa, do próprio vínculo; salvamentos seguidos viram uma entrada', () => {
  memoria.clear();
  registrarAlteracao(com({ campanha_id: undefined, pv_atual: 1 }), BASE);
  registrarAlteracao(com({ campanha_dono: undefined, pv_atual: 1 }), BASE);
  // Entrada na mesa: a anterior ainda não apontava para ela.
  registrarAlteracao(com({ pv_atual: 1 }), com({ campanha_id: undefined }));
  assert.deepEqual(lerFilaHistorico(), []);

  registrarAlteracao(com({ pv_atual: 30 }), BASE);
  registrarAlteracao(com({ pv_atual: 22 }), com({ pv_atual: 30 }));
  const fila = lerFilaHistorico();
  assert.equal(fila.length, 1);
  assert.deepEqual([fila[0].cid, fila[0].pid, fila[0].dono], ['mesa1', 'f1', 'u1']);
  assert.deepEqual(fila[0].mudancas, [{ campo: 'PV', antes: '32', depois: '22' }]);
  assert.equal(typeof fila[0].em, 'string');
  assert.ok(fila[0].id.length > 10);

  registrarAlteracao(BASE, com({ pv_atual: 22 }));
  assert.deepEqual(lerFilaHistorico(), []);
});

test('fila: passados 3 s, ou com a entrada já em envio, nasce outra', () => {
  memoria.clear();
  registrarAlteracao(com({ pv_atual: 30 }), BASE);
  const [primeira] = lerFilaHistorico();
  memoria.set('campanha_fila_historico', JSON.stringify([{ ...primeira, criada: primeira.criada - 3001 }]));
  registrarAlteracao(com({ pv_atual: 22 }), com({ pv_atual: 30 }));
  assert.equal(lerFilaHistorico().length, 2);

  const [a, b] = lerFilaHistorico();
  memoria.set('campanha_fila_historico', JSON.stringify([a, { ...b, enviando: true }]));
  registrarAlteracao(com({ pv_atual: 10 }), com({ pv_atual: 22 }));
  assert.equal(lerFilaHistorico().length, 3);
});

test('texto digitado em recursos, usos e modificadores sai como "alterado"', () => {
  const depois = com({
    recursos: {
      bruxo: { protetores_nomes: ['Segredo Um'] },
      artifice: { armazenar: { objeto: 'Segredo Dois', magia: 'Luz', circulo: 1, usos_gastos: 0 } },
      campo_futuro: 'Segredo Três',
    },
    usos_habilidades: { nota: 'Segredo Quatro' },
    efeitos_magicos: [{ nome: 'Segredo Cinco', tipo: 'modificador_manual', alvo: 'ca', valor: 3, manual: true }],
  });
  const mudancas = compararFichas(BASE, depois);
  assert.doesNotMatch(JSON.stringify(mudancas), /Segredo/);
  const por = Object.fromEntries(mudancas.map((m) => [m.campo, m.depois]));
  assert.equal(por['Recurso bruxo protetores nomes'], 'alterado');
  assert.equal(por['Recurso artifice armazenar objeto'], 'alterado');
  assert.equal(por['Recurso artifice armazenar magia'], 'Luz');
  assert.equal(por['Recurso campo futuro'], 'alterado');
  assert.equal(por['Uso nota'], 'alterado');
  assert.equal(por['Modificador ca'], '3');
  // Nome de magia e de opção escolhida continua visível.
  const nomes = compararFichas(BASE, com({ recursos: {
    furia_animal: 'Urso', bruxo: { arcanum: { 6: { magia: 'Palavra', usado: false } }, pacto_tomo: { truques: ['Luz'] } },
  } }));
  assert.deepEqual(nomes.map((m) => [m.campo, m.depois]), [
    ['Recurso furia animal', 'Urso'], ['Recurso bruxo arcanum 6 magia', 'Palavra'], ['Recurso bruxo pacto tomo truques Luz', 'sim'],
  ]);
});

test('compara o valor inteiro e corta só na exibição, por code point', () => {
  const longo = 'x'.repeat(100);
  assert.equal(compararFichas(com({ nome: `${longo}a` }), com({ nome: `${longo}b` })).length, 1);
  assert.equal(compararFichas(com({ inventario: [{ nome: `${longo}a` }] }), com({ inventario: [{ nome: `${longo}b` }] })).length, 2);
  const linha = descreverMudanca({ campo: 'Nome', antes: '🐉'.repeat(100), depois: 'Ana' });
  assert.equal(linha, `Nome ${'🐉'.repeat(80)}… → Ana`);
  // Listas longas: cada nome é um campo.
  const condicoes = Array.from({ length: 12 }, (_, i) => `Condição inventada ${i}`);
  assert.deepEqual(compararFichas(com({ condicoes }), com({ condicoes: condicoes.slice(0, 11) })),
    [{ campo: 'Condição Condição inventada 11', antes: 'sim', depois: 'não' }]);
  const invocacoes = (nomes) => com({ recursos: { bruxo: { invocacoes: nomes.map((nome) => ({ nome })) } } });
  assert.deepEqual(compararFichas(invocacoes(['A', 'B']), invocacoes(['A'])),
    [{ campo: 'Recurso bruxo invocacoes B', antes: 'sim', depois: 'não' }]);
});

test('magia personalizada, cargas e usos de item e listas sem nome são acompanhados', () => {
  const magia = { nome: 'Raio Caseiro', circulo: 1, descricao: 'um' };
  assert.deepEqual(compararFichas(BASE, com({ magias_customizadas: [magia] })),
    [{ campo: 'Magia personalizada Raio Caseiro', antes: 'não', depois: 'sim' }]);
  assert.deepEqual(compararFichas(com({ magias_customizadas: [magia] }), com({ magias_customizadas: [{ ...magia, descricao: 'dois' }] })),
    [{ campo: 'Detalhes da magia personalizada Raio Caseiro', antes: '', depois: 'alterado' }]);

  const varinha = (cargas, usos) => com({ inventario: [{ nome: 'Varinha', estado_recursos: { cargas, usos: { Luz: usos } } }] });
  assert.deepEqual(compararFichas(varinha(7, 0), varinha(4, 1)), [
    { campo: 'Item Varinha cargas', antes: '7', depois: '4' },
    { campo: 'Item Varinha uso Luz', antes: '0', depois: '1' },
  ]);

  const planos = (ids) => com({ recursos: { artifice: { planos: ids.map((item) => ({ id: item, plano_id: 'p', item_id: item })) } } });
  assert.deepEqual(compararFichas(planos(['bolsa']), planos(['bolsa', 'anel'])),
    [{ campo: 'Recurso artifice planos anel', antes: 'não', depois: 'sim' }]);
  const objetos = (n) => com({ recursos: { qualquer: [{ x: n }] } });
  assert.deepEqual(compararFichas(objetos(1), objetos(2)), [{ campo: 'Recurso qualquer', antes: '', depois: 'alterado' }]);
});

test('ficha que não coube no armazenamento não gera entrada', () => {
  memoria.clear();
  memoria.set('dnd_personagens', JSON.stringify([BASE]));
  const gravar = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = (k, v) => {
    if (k === 'dnd_personagens') throw new Error('QuotaExceededError');
    gravar(k, v);
  };
  try {
    assert.throws(() => store.salvarPersonagem({ ...store.getPersonagem('f1'), pv_atual: 1 }), /Quota/);
  } finally {
    globalThis.localStorage.setItem = gravar;
  }
  assert.deepEqual(lerFilaHistorico(), []);
});

test('passado o limite da fila, o descarte é registrado', (t) => {
  memoria.clear();
  const aviso = t.mock.method(console, 'warn', () => {});
  gravarFilaHistorico(Array.from({ length: 301 }, (_, i) => ({ id: `e${i}` })));
  assert.equal(lerFilaHistorico().length, 300);
  assert.equal(aviso.mock.callCount(), 1);
});

test('ligar a opção de ignorar o limite de atributo é uma mudança; ficha sem config não gera nada', () => {
  assert.deepEqual(compararFichas(BASE, com({ config: { ignora_limite_atributo: true } })),
    [{ campo: 'Ignorar limite padrão dos atributos (30)', antes: 'não', depois: 'sim' }]);
  assert.deepEqual(compararFichas(BASE, com({ config: { ignora_limite_atributo: false } })), []);
  assert.deepEqual(compararFichas(BASE, com({ config: null })), []);
});

test('ligar a sobrecarga é uma mudança; desligada não gera nada', () => {
  assert.deepEqual(compararFichas(BASE, com({ config: { sobrecarga_afeta_deslocamento: true } })),
    [{ campo: 'Sobrecarga de peso reduz o Deslocamento', antes: 'não', depois: 'sim' }]);
  assert.deepEqual(compararFichas(BASE, com({ config: { sobrecarga_afeta_deslocamento: false } })), []);
});
