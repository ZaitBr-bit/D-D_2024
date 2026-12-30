// ============================================================
// Bônus de perícia por classe (Pau pra Toda Obra, Taumaturgo, Xamã) com a
// classe em qualquer posição, e CA mínima como último passo da conta.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';

const { utils } = await modulosApp();
const { calcBonusPericia, calcCA, calcPercepcaoPassiva } = utils;
const ATRIBUTOS = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 16, carisma: 10 };

/** Personagem montado de pares [classe, nível], com os espelhos da classe inicial. */
const pessoa = (classes, extra = {}) => ({
  classes: classes.map(([classe, nivel], ordem) => ({ classe, nivel, subclasse: '', ordem })),
  classe: classes[0][0], subclasse: '', nivel: classes.reduce((s, c) => s + c[1], 0),
  atributos: ATRIBUTOS, inventario: [], pericias_proficientes: [], ...extra,
});

test('Pau pra Toda Obra vale com Bardo em segunda classe, a partir de Bardo 2', () => {
  assert.equal(calcBonusPericia(pessoa([['Guerreiro', 3], ['Bardo', 2]]), 'História'), 1);
  assert.equal(calcBonusPericia(pessoa([['Guerreiro', 4], ['Bardo', 1]]), 'História'), 0);
  assert.equal(calcBonusPericia(pessoa([['Bardo', 1], ['Guerreiro', 4]]), 'História'), 0, 'o nível é o de Bardo, não o total');
  assert.equal(calcBonusPericia(pessoa([['Bardo', 5]]), 'História'), 1);
  assert.equal(calcPercepcaoPassiva(pessoa([['Guerreiro', 3], ['Bardo', 2]])), 14, 'a passiva segue a mesma regra');
});

test('Taumaturgo vale em segunda classe e pelas duas formas de gravar a ordem', () => {
  for (const ordem of [{ ordem_divina: 'Taumaturgo' }, { escolhas_classe: { ordem_divina: ['Taumaturgo'] } }]) {
    const p = pessoa([['Mago', 3], ['Clérigo', 1]], ordem);
    assert.equal(calcBonusPericia(p, 'Religião'), 3);
    assert.equal(calcBonusPericia(p, 'Natureza'), 0);
  }
  assert.equal(calcBonusPericia(pessoa([['Mago', 3], ['Clérigo', 1]], { ordem_divina: 'Protetor' }), 'Religião'), 0);
  assert.equal(calcBonusPericia(pessoa([['Mago', 3]], { ordem_divina: 'Taumaturgo' }), 'Religião'), 0, 'sem Clérigo não há bônus');
});

test('Xamã vale em segunda classe', () => {
  const p = pessoa([['Bárbaro', 3], ['Druida', 1]], { ordem_primal: 'Xamã' });
  assert.equal(calcBonusPericia(p, 'Natureza'), 3);
  assert.equal(calcBonusPericia(p, 'Religião'), 0);
});

test('CA mínima não depende da ordem dos efeitos nem recebe bônus por cima', () => {
  const minimo = { tipo_efeito: 'minimo', valor: 17 };
  const bonus = { tipo_efeito: 'bonus', valor: 2 };
  const manual = { tipo: 'modificador_manual', alvo: 'ca', valor: 1 };
  for (const efeitos_magicos of [[minimo, bonus, manual], [bonus, minimo, manual], [manual, bonus, minimo]]) {
    assert.equal(calcCA(pessoa([['Druida', 5]], { efeitos_magicos })), 17);
  }
  assert.equal(calcCA(pessoa([['Druida', 5]], { efeitos_magicos: [minimo, { ...bonus, valor: 9 }] })), 19, 'CA maior que a mínima fica');
});
