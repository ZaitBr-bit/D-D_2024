// ============================================================
// Issue #151: troca de terreno do Círculo da Terra e extração das tabelas de magias sempre preparadas.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';

await modulosApp();
const levelup = await import('../../../site/js/levelup.js');

const TABELAS = [
  '**Terreno Árido**', '| Nível | Magias |', '|---|---|', '| 3 | *Mãos Flamejantes*, *Raio de Fogo* |', '',
  '**Terreno Polar**', '| Nível | Magias |', '|---|---|', '| 3 | *Névoa Obscurecente*, *Raio de Gelo* |',
].join('\n');
const TEXTO = 'Você tem magias preparadas.\n' + TABELAS;

/** Druida 3 do Círculo da Terra no terreno dado, com as listas dadas. */
function druida(terreno, extra = {}) {
  return {
    classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 3,
    classes: [{ classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 3, ordem: 0 }], schema_versao: 2,
    escolhas_classe: { circulo_terra_terreno: terreno }, magias_preparadas: [], magias_conhecidas: [], ...extra,
  };
}

const nomesSempre = (p) => [...p.magias_preparadas, ...p.magias_conhecidas].filter(m => m.origem === 'sempre').map(m => m.nome);

test('extrairMagiasSemprePreparadasTabela: com várias tabelas devolve só as do terreno escolhido; sem escolha, vazio', () => {
  const arido = levelup.extrairMagiasSemprePreparadasTabela(TEXTO, 3, 'Árido');
  const polar = levelup.extrairMagiasSemprePreparadasTabela(TEXTO, 3, 'Polar');
  assert.deepEqual([...arido].sort(), ['Mãos Flamejantes', 'Raio de Fogo']);
  assert.deepEqual([...polar].sort(), ['Névoa Obscurecente', 'Raio de Gelo']);
  assert.deepEqual([...levelup.extrairMagiasSemprePreparadasTabela(TEXTO, 3, '')], []);
});

test('extrairMagiasSemprePreparadasTabela: subclasse com tabela única mantém o resultado, com ou sem terreno', () => {
  const unica = 'Você sempre tem magias preparadas.\n| Nível | Magias |\n|---|---|\n| 3 | *Passo Nebuloso* |\n| 5 | *Relâmpago* |';
  assert.deepEqual([...levelup.extrairMagiasSemprePreparadasTabela(unica, 3)], ['Passo Nebuloso']);
  assert.deepEqual([...levelup.extrairMagiasSemprePreparadasTabela(unica, 3, 'Polar')], ['Passo Nebuloso']);
  assert.deepEqual([...levelup.extrairMagiasSemprePreparadasTabela(unica, 5)], ['Relâmpago']);
});

test('terreno do Círculo da Terra: Polar e Árido dão listas diferentes pelo livro', async () => {
  const arido = (await levelup.obterTodasMagiasSemprePreparadas('Druida', 'Círculo da Terra', 3, 'Árido')).map(m => m.nome);
  const polar = (await levelup.obterTodasMagiasSemprePreparadas('Druida', 'Círculo da Terra', 3, 'Polar')).map(m => m.nome);
  assert.ok(arido.length > 0 && polar.length > 0);
  assert.ok(arido.includes('Mãos Flamejantes') && !polar.includes('Mãos Flamejantes'));
  assert.ok(polar.includes('Névoa Obscurecente') && !arido.includes('Névoa Obscurecente'));
});

test('ida e volta Árido, Polar, Árido não duplica nem perde as sempre preparadas', async () => {
  const p = druida('Árido');
  await levelup.trocarTerrenoCirculoTerra(p, 'Árido');
  const base = nomesSempre(p).sort();
  assert.ok(base.length >= 3);
  await levelup.trocarTerrenoCirculoTerra(p, 'Polar');
  assert.ok(!nomesSempre(p).includes('Mãos Flamejantes'));
  await levelup.trocarTerrenoCirculoTerra(p, 'Árido');
  assert.deepEqual(nomesSempre(p).sort(), base);
  const todas = [...p.magias_preparadas, ...p.magias_conhecidas].map(m => m.nome);
  assert.equal(new Set(todas).size, todas.length, 'sem duplicatas');
});

test('magia da lista do terreno preparada à mão volta a ser preparada à mão depois da ida e volta', async () => {
  const p = druida('Polar', { magias_preparadas: [{ nome: 'Mãos Flamejantes', circulo: 1 }] });
  await levelup.trocarTerrenoCirculoTerra(p, 'Polar');
  await levelup.trocarTerrenoCirculoTerra(p, 'Árido');
  const promovida = p.magias_preparadas.find(m => m.nome === 'Mãos Flamejantes');
  assert.equal(promovida.origem, 'sempre');
  await levelup.trocarTerrenoCirculoTerra(p, 'Polar');
  const restaurada = p.magias_preparadas.find(m => m.nome === 'Mãos Flamejantes');
  assert.ok(restaurada, 'a magia preparada à mão continua preparada');
  assert.equal(restaurada.origem, undefined);
  assert.equal(restaurada.preparada_manual, undefined);
  assert.equal(p.magias_preparadas.filter(m => m.nome === 'Mãos Flamejantes').length, 1);
});
