// Issues #157/#158: texto das opções de Metamagia vem do livro (dados/classes/feiticeiro.json),
// e a Magia Persistente vale para duração de 1 minuto ou mais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { duracaoDeUmMinutoOuMais, textosMetamagia } from '../../../site/js/regras-metamagia.js';

const feiticeiro = JSON.parse(readFileSync(new URL('../../../dados/classes/feiticeiro.json', import.meta.url), 'utf8'));
const NOMES = ['Magia Acelerada', 'Magia Agravada', 'Magia Buscadora', 'Magia Cautelosa', 'Magia Distante',
  'Magia Duplicada', 'Magia Persistente', 'Magia Potencializada', 'Magia Sutil', 'Magia Transmutada'];

test('as dez opções de Metamagia têm texto do livro, sem a linha de custo', () => {
  const textos = textosMetamagia(feiticeiro.texto_completo);
  assert.deepEqual(Object.keys(textos).sort(), [...NOMES].sort());
  for (const nome of NOMES) assert.doesNotMatch(textos[nome], /Custo:/, nome);
  assert.match(textos['Magia Cautelosa'], /não sofre dano se normalmente sofreria metade do dano/);
  assert.match(textos['Magia Persistente'], /dobrar sua duração para até o máximo de 24 horas/);
  assert.match(textos['Magia Persistente'], /Vantagem em qualquer salvaguarda/);
});

test('Magia Persistente: duração de 1 minuto ou mais', () => {
  assert.equal(duracaoDeUmMinutoOuMais('Concentração, até 1 hora'), true);
  assert.equal(duracaoDeUmMinutoOuMais('8 horas'), true);
  assert.equal(duracaoDeUmMinutoOuMais('1 minuto'), true);
  assert.equal(duracaoDeUmMinutoOuMais('Instantânea'), false);
  assert.equal(duracaoDeUmMinutoOuMais('1 rodada'), false);
});
