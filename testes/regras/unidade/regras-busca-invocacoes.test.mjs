// ============================================================
// Busca de invocações do Bruxo pelo nome em português ou em inglês.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INVOCACOES_EM_INGLES, idiomaDaBusca, normalizarBusca } from '../../../site/js/regras-busca-invocacoes.js';

/** Nomes das invocações no texto do livro, na ordem em que aparecem. */
function invocacoesDoLivro() {
  const url = new URL('../../../dados/classes/bruxo.json', import.meta.url);
  const texto = JSON.parse(readFileSync(url, 'utf8')).texto_completo;
  const secao = texto.split('## Opções de Invocações Místicas')[1].split('## Lista de Magias de Bruxo')[0];
  return [...secao.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim());
}

test('toda invocação do livro tem um nome em inglês próprio', () => {
  const doLivro = invocacoesDoLivro();
  assert.equal(doLivro.length, 28);
  assert.deepEqual(Object.keys(INVOCACOES_EM_INGLES).sort(), [...doLivro].sort());
  assert.equal(new Set(Object.values(INVOCACOES_EM_INGLES)).size, 28);
});

test('acha pelo inglês com qualquer apóstrofo, sem apóstrofo e com espaço sobrando', () => {
  for (const texto of ["Devil's Sight", 'Devil’s Sight', 'devils sight', ' DEVIL ']) {
    assert.equal(idiomaDaBusca('Visão Diabólica', texto), 'en', texto);
  }
});

test('o português tem prioridade quando os dois nomes casam', () => {
  assert.equal(idiomaDaBusca('Visão Diabólica', 'visao diab'), 'pt');
  assert.equal(idiomaDaBusca('Máscara das Muitas Faces', 'faces'), 'pt');
});

test('sem correspondência devolve null, inclusive para nome fora da tabela', () => {
  assert.equal(idiomaDaBusca('Visão Diabólica', 'xyz'), null);
  assert.equal(idiomaDaBusca('Inexistente', 'devil'), null);
});

test('normalizarBusca tira acento, apóstrofo e espaço das pontas', () => {
  assert.equal(normalizarBusca(' Visão Devil’s '), 'visao devils');
  assert.equal(normalizarBusca(undefined), '');
});
