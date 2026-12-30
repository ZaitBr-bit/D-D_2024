// ============================================================
// Contas de apresentação do card de combate (regras-resumo-ficha.js).
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atalhoVisivel, estadoPv, percentualPv } from '../../../site/js/regras-resumo-ficha.js';
import { CLASSES_INFO } from '../../../site/js/dados-classes.js';
import { SUBCLASSES_CONJURADORAS } from '../../../site/js/regras-conjuracao-subclasse.js';
import { conjuraPorAlgumaClasse } from '../../../site/js/regras-multiclasse-conjuracao.js';

// utils.js publica funções em `window` ao ser carregado.
globalThis.window ??= {};
const { conjuracoesPorClasse } = await import('../../../site/js/utils.js');

test('estadoPv: até 25% é crítico, até 50% é alerta', () => {
  assert.equal(estadoPv(10, 40), 'critico');
  assert.equal(estadoPv(11, 40), 'alerta');
  assert.equal(estadoPv(20, 40), 'alerta');
  assert.equal(estadoPv(21, 40), 'ok');
});

test('percentualPv: inteiro de 0 a 100, sem dividir por zero', () => {
  assert.equal(percentualPv(52, 76), 68);
  assert.equal(percentualPv(0, 76), 0);
  assert.equal(percentualPv(90, 76), 100);
  assert.equal(percentualPv(-3, 76), 0);
  assert.equal(percentualPv(5, 0), 0);
});

test('atalhoVisivel: último bloco acima do limite; no topo é combate, no fim é itens', () => {
  const b = [{ chave: 'magias', topo: 500 }, { chave: 'pericias', topo: 1200 }, { chave: 'itens', topo: 3000 }];
  assert.equal(atalhoVisivel(b, 100, false), 'combate');
  assert.equal(atalhoVisivel(b, 500, false), 'magias');
  assert.equal(atalhoVisivel(b, 1300, false), 'pericias');
  assert.equal(atalhoVisivel(b, 1300, true), 'itens');
});

test('quem tem CD de magia conjura por alguma classe, e portanto tem o card Magias', () => {
  const semCard = [];
  let comCd = 0;
  for (const classe of Object.keys(CLASSES_INFO)) {
    for (const subclasse of ['', ...SUBCLASSES_CONJURADORAS]) {
      for (let nivel = 1; nivel <= 20; nivel++) {
        const p = { classe, subclasse, nivel, classes: [{ classe, subclasse, nivel, ordem: 0 }], atributos: {} };
        if (!conjuracoesPorClasse(p).length) continue;
        comCd++;
        if (!conjuraPorAlgumaClasse(p)) semCard.push(`${classe} ${subclasse} ${nivel}`);
      }
    }
  }
  assert.ok(comCd > 0, 'nenhum conjurador medido');
  assert.deepEqual(semCard, []);
});
