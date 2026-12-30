// ============================================================
// Regras da Forma Selvagem (Druida, PHB 2024): tabela Formas de Feras,
// formas elegíveis, PV temporários, duração, Círculo da Lua e estado.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAIZ } from './harness.mjs';

const R = await import(pathToFileURL(resolve(RAIZ, 'site/js/regras-forma-selvagem.js')).href);
const criaturas = JSON.parse(readFileSync(resolve(RAIZ, 'dados/apendices/criaturas.json'), 'utf-8')).criaturas;
const por = (nome) => criaturas.find((c) => c.nome === nome);
const nomes = (nivel, sub = '') => R.formasElegiveis(criaturas, nivel, sub).map((c) => c.nome);

test('tabela Formas de Feras: conhecidas, ND máximo e voo por nível', () => {
  assert.equal(R.limitesFormas(1), null, 'nível 1 não tem Forma Selvagem');
  assert.deepEqual(R.limitesFormas(2), { conhecidas: 4, nd: 0.25, voo: false });
  assert.deepEqual(R.limitesFormas(3), { conhecidas: 4, nd: 0.25, voo: false });
  assert.deepEqual(R.limitesFormas(4), { conhecidas: 6, nd: 0.5, voo: false });
  assert.deepEqual(R.limitesFormas(8), { conhecidas: 8, nd: 1, voo: true });
  assert.deepEqual(R.limitesFormas(20), { conhecidas: 8, nd: 1, voo: true });
});

test('ND do apêndice vira número', () => {
  assert.equal(R.ndNumero('0 (XP 10; BP +2)'), 0);
  assert.equal(R.ndNumero('1/4 (XP 50; BP +2)'), 0.25);
  assert.equal(R.ndNumero('1/2 (XP 100; BP +2)'), 0.5);
  assert.equal(R.ndNumero('4 (XP 1.100; BP +2)'), 4);
});

test('nível 2: Feras de ND até 1/4 sem voo, e só Feras', () => {
  const n = nomes(2);
  for (const forma of R.FORMAS_RECOMENDADAS) assert.ok(n.includes(forma), `${forma} é recomendada pelo livro`);
  assert.ok(!n.includes('Coruja'), 'Coruja voa');
  assert.ok(!n.includes('Lobo Atroz'), 'ND 1 passa do limite');
  assert.ok(!n.includes('Esqueleto') && !n.includes('Zumbi'), 'não são Feras');
  assert.ok(!n.includes('Urso Negro'), 'ND 1/2 passa do limite do nível 2');
});

test('nível 4 sobe o ND; nível 8 libera voo', () => {
  assert.ok(nomes(4).includes('Urso Negro'));
  assert.ok(!nomes(4).includes('Lobo Atroz'));
  assert.ok(nomes(8).includes('Lobo Atroz'));
  assert.ok(nomes(8).includes('Coruja'), 'a partir do 8 pode ter Deslocamento de Voo');
});

test('Círculo da Lua: ND = nível ÷ 3, PV temporários triplos e CA mínima 13 + Sab', () => {
  assert.equal(R.limitesFormas(6, R.SUBCLASSE_LUA).nd, 2);
  assert.equal(R.limitesFormas(3, R.SUBCLASSE_LUA).nd, 1);
  assert.ok(nomes(6, R.SUBCLASSE_LUA).includes('Urso Pardo'), 'ND 1 no nível 3 em diante');
  assert.equal(R.pvTemporariosDaForma(5), 5);
  assert.equal(R.pvTemporariosDaForma(5, R.SUBCLASSE_LUA), 15);
  assert.equal(R.caNaForma(por('Lobo'), R.SUBCLASSE_LUA, 3), 16, '13 + 3 supera a CA do Lobo');
  assert.equal(R.caNaForma(por('Lobo'), '', 3), parseInt(por('Lobo').ca, 10));
});

test('duração e PV temporários', () => {
  assert.equal(R.duracaoHoras(2), 1);
  assert.equal(R.duracaoHoras(7), 3);
  assert.equal(R.duracaoHoras(20), 10);
  assert.equal(R.pvTemporariosDaForma(2), 2);
});

test('assumir a forma: grava, soma PV temporários sem acumular e permite sair', () => {
  const p = { pv_temporario: 3, recursos: { druida: {} } };
  const r = R.assumirForma(p, por('Lobo'), { nivel: 5 });
  assert.deepEqual([r.forma, r.pvTemporarios, r.horas], ['Lobo', 5, 2]);
  assert.equal(p.pv_temporario, 5, 'vale o maior, não a soma');
  assert.equal(R.estadoFormaSelvagem(p).forma, 'Lobo');
  assert.equal(p.recursos.druida.forma_selvagem_ativa, true);
  p.pv_temporario = 9;
  R.assumirForma(p, por('Aranha'), { nivel: 5 });
  assert.equal(p.pv_temporario, 9, 'não reduz PV temporários maiores');
  assert.equal(R.sairDaForma(p), true);
  assert.equal(R.estadoFormaSelvagem(p), null);
  assert.equal(p.recursos.druida.forma_selvagem_ativa, false);
  assert.equal(R.sairDaForma(p), false);
});

test('conjuração: bloqueada na forma, salvo Círculo da Lua', () => {
  const p = { recursos: { druida: {} } };
  assert.equal(R.podeConjurarEmForma(p, ''), true, 'fora da forma conjura');
  R.assumirForma(p, por('Lobo'), { nivel: 5 });
  assert.equal(R.podeConjurarEmForma(p, ''), false);
  assert.equal(R.podeConjurarEmForma(p, R.SUBCLASSE_LUA), true);
});

test('formas conhecidas: únicas e limitadas ao máximo', () => {
  const p = {};
  assert.deepEqual(R.definirFormasConhecidas(p, ['Lobo', 'Lobo', 'Rato', 'Aranha', 'Gato', 'Cabra'], 4), ['Lobo', 'Rato', 'Aranha', 'Gato']);
  assert.deepEqual(R.formasConhecidas(p, 2), ['Lobo', 'Rato']);
  assert.deepEqual(R.formasConhecidas({}), []);
});

/** Personagem em Forma Selvagem (Lobo), com as classes dadas e o equipamento escolhido. */
function emForma(classes, equipamento = 'fundido') {
  return {
    classes: classes.map(([classe, nivel, subclasse = ''], ordem) => ({ classe, nivel, subclasse, ordem })),
    recursos: { druida: { forma_selvagem_atual: { forma: 'Lobo', equipamento } } },
  };
}

const CARO = 'V, S, M (poeira de diamante no valor de 100 ou mais PO, que a magia consome)';

test('Magias do Círculo da Lua: igual à tabela do livro em dados/classes/druida.json', () => {
  const druida = JSON.parse(readFileSync(resolve(RAIZ, 'dados/classes/druida.json'), 'utf-8'));
  const texto = JSON.stringify(druida.subclasses);
  const descricao = texto.slice(texto.indexOf('Magias de Círculo Druídico'));
  const tabela = {};
  for (const [, nivel, magias] of descricao.slice(0, descricao.indexOf('"}')).matchAll(/\|\s*(\d+)\s*\|\s*\*([^*]+)\*/g)) {
    tabela[nivel] = magias.split(',').map((m) => m.trim());
  }
  assert.deepEqual(R.MAGIAS_CIRCULO_LUA, tabela);
});

test('Material caro ou consumido: só o que tem custo em PO ou PP, ou é consumido', () => {
  assert.equal(R.temMaterialCaro(CARO), true);
  assert.equal(R.temMaterialCaro('S, M (uma arma Corpo a Corpo que vale 1 ou mais PP)'), true);
  assert.equal(R.temMaterialCaro('V, S, M (2 Peças de Cobre, que a magia consome)'), true);
  assert.equal(R.temMaterialCaro('V, S, M (uma folha de dama-da-noite)'), false);
  assert.equal(R.temMaterialCaro('V, S, M (uma pitada de pó de ferro)'), false);
  for (const forma of ['consumido pela magia', 'consumida pela magia', 'que a magia vai consumir', 'que se consomem']) {
    assert.equal(R.temMaterialCaro(`V, M (pó de prata, ${forma})`), true, forma);
  }
  assert.equal(R.temMaterialCaro('V, S, M (um pouco de musgo)'), false);
  assert.equal(R.temMaterialCaro('V, S (consumido), M (uma folha)'), false, 'fora do M (...) não conta');
  assert.equal(R.temMaterialCaro('V, S, M (1 Peça de Cobre)'), true);
  assert.equal(R.temMaterialCaro('V, S, M (um pedaço de cobre)'), false);
  assert.equal(R.temMaterialCaro('V, S'), false);
  assert.equal(R.temMaterialCaro(''), false);
});

test('bloqueio: Círculo da Lua conjura só as magias do Círculo do seu nível', () => {
  const lua = emForma([['Druida', 6, R.SUBCLASSE_LUA]]);
  assert.equal(R.bloqueioDeMagia(lua, { nome: 'Raio Lunar' }), null);
  assert.equal(R.bloqueioDeMagia(lua, { nome: 'Invocar Animais' }), null);
  assert.equal(R.bloqueioDeMagia(lua, { nome: 'Fonte do Luar' }), 'circulo');
  assert.equal(R.bloqueioDeMagia(lua, { nome: 'Emaranhar' }), 'circulo');
  assert.equal(R.bloqueioDeMagia(emForma([['Druida', 6, 'Círculo da Terra']]), { nome: 'Curar Ferimentos' }), 'forma');
});

test('bloqueio: Druida 18 conjura tudo menos Material caro; Lua 18 soma as permissões', () => {
  const terra = emForma([['Druida', 18, 'Círculo da Terra']]);
  assert.equal(R.bloqueioDeMagia(terra, { nome: 'Emaranhar', componentes: 'V, S' }), null);
  assert.equal(R.bloqueioDeMagia(terra, { nome: 'Reencarnar', componentes: CARO }), 'material');
  assert.equal(R.bloqueioDeMagia(terra, { nome: 'Magia Própria' }), null, 'sem componentes conta como permitida');
  const lua = emForma([['Druida', 18, R.SUBCLASSE_LUA]]);
  assert.equal(R.bloqueioDeMagia(lua, { nome: 'Raio Lunar', componentes: CARO }), null);
  assert.equal(R.bloqueioDeMagia(lua, { nome: 'Reencarnar', componentes: CARO }), 'material');
  assert.equal(R.bloqueioDeMagia(emForma([['Druida', 17], ['Guerreiro', 3]]), { nome: 'Emaranhar' }), 'forma');
  assert.equal(R.bloqueioDeMagia(emForma([['Guerreiro', 2], ['Druida', 18]]), { nome: 'Emaranhar' }), null);
  assert.equal(R.podeConjurarEmForma(terra, 'Círculo da Terra', 18), true);
  assert.equal(R.podeConjurarEmForma(terra, 'Círculo da Terra', 17), false);
});

test('bloqueio: item fundido não conjura para ninguém; fora da forma nada é bloqueado', () => {
  const nome = 'Raio Lunar';
  for (const classes of [[['Druida', 18]], [['Druida', 6, R.SUBCLASSE_LUA]]]) {
    assert.equal(R.bloqueioDeMagia(emForma(classes), { nome, deItem: true }), 'item_fundido');
  }
  assert.equal(R.bloqueioDeMagia(emForma([['Druida', 18]], 'usado'), { nome, deItem: true }), null);
  assert.equal(R.bloqueioDeMagia(emForma([['Druida', 5]], 'usado'), { nome, deItem: true }), 'forma');
  const fora = { classes: [{ classe: 'Druida', nivel: 5, subclasse: '', ordem: 0 }] };
  assert.equal(R.bloqueioDeMagia(fora, { nome, componentes: CARO, deItem: true }), null);
});


/** Druida em forma de Lobo com o PV e as condições dados. */
const emLobo = (pv, condicoes = [], extra = {}) => ({
  pv_atual: pv, condicoes,
  recursos: { druida: { forma_selvagem_ativa: true, forma_selvagem_atual: { forma: 'Lobo', equipamento: 'usado', ...extra } } },
});

test('fim da forma: 0 PV e as cinco condições que incapacitam; Contido não encerra', () => {
  assert.equal(R.motivoFimDaForma(emLobo(5)), null);
  assert.equal(R.motivoFimDaForma(emLobo(0)), '0 PV');
  assert.equal(R.motivoFimDaForma({ ...emLobo(0), pv_max: 0 }), null, 'ficha sem PV calculado não caiu');
  for (const c of ['Incapacitado', 'Atordoado', 'Inconsciente', 'Paralisado', 'Petrificado']) {
    assert.equal(R.motivoFimDaForma(emLobo(5, [c])), c);
  }
  assert.equal(R.motivoFimDaForma(emLobo(5, ['Contido'])), null);
  assert.equal(R.motivoFimDaForma({ pv_atual: 0 }), null, 'fora da forma');
  assert.equal(R.motivoFimDaForma(emLobo(0, ['Paralisado'], { mantida: true })), null, 'mantida pelo jogador');
});

test('forma mantida: a marca só sai quando não há mais motivo', () => {
  const de = (p) => p.recursos.druida.forma_selvagem_atual;
  const curado = emLobo(5, [], { mantida: true });
  assert.equal(R.atualizarFormaMantida(curado), true);
  assert.equal('mantida' in de(curado), false);
  assert.equal(R.atualizarFormaMantida(curado), false, 'sem marca, nada muda');
  const caido = emLobo(0, [], { mantida: true });
  assert.equal(R.atualizarFormaMantida(caido), false);
  assert.equal(de(caido).mantida, true);
  assert.equal(R.atualizarFormaMantida({}), false);
});

test('retomar a forma: devolve a guardada como mantida, sem passar por cima de outra', () => {
  const p = emLobo(0);
  const guardada = structuredClone(R.estadoFormaSelvagem(p));
  R.sairDaForma(p);
  p.pv_temporario = 2;
  assert.equal(R.retomarForma(p, guardada), true);
  assert.deepEqual(R.estadoFormaSelvagem(p), { forma: 'Lobo', equipamento: 'usado', mantida: true });
  assert.equal(p.recursos.druida.forma_selvagem_ativa, true);
  assert.equal(p.pv_temporario, 2, 'não mexe nos PV temporários');
  assert.equal(R.retomarForma(p, { forma: 'Rato' }), false);
  assert.equal(R.estadoFormaSelvagem(p).forma, 'Lobo');
});

test('assumir a forma começa sem a marca de mantida', () => {
  const p = emLobo(5, [], { mantida: true });
  R.assumirForma(p, por('Lobo'), { nivel: 5 });
  assert.equal('mantida' in R.estadoFormaSelvagem(p), false);
});

test('bloqueio: em uso, item de mão e pergaminho não conjuram; item vestido segue a regra comum', () => {
  const p = emForma([['Druida', 18]], 'usado');
  assert.equal(R.bloqueioDeMagia(p, { nome: 'Raio Lunar', deItem: true, itemDeMao: true }), 'item_de_mao');
  assert.equal(R.bloqueioDeMagia(p, { nome: 'Raio Lunar', deItem: true, itemDeMao: false }), null);
  const fundido = emForma([['Druida', 18]]);
  assert.equal(R.bloqueioDeMagia(fundido, { nome: 'Raio Lunar', deItem: true, itemDeMao: true }), 'item_fundido');
});

test('material caro: aceita po e pp minúsculos sem casar com "pó"', () => {
  assert.equal(R.temMaterialCaro('V, S, M (uma joia que vale 50 po)'), true);
  assert.equal(R.temMaterialCaro('V, S, M (um anel que vale 1 pp)'), true);
  for (const sem of ['uma pitada de pó de ferro', 'um frasco de poção', 'um punhado de po\u0301']) {
    assert.equal(R.temMaterialCaro(`V, S, M (${sem})`), false, sem);
  }
});
