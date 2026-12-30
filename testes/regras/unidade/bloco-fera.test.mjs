// ============================================================
// Leitura do bloco da Fera em números (Forma Selvagem), sobre as
// 66 Feras do apêndice e do bestiário.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAIZ } from './harness.mjs';

const { lerBlocoFera } = await import(pathToFileURL(resolve(RAIZ, 'site/js/regras-bloco-fera.js')).href);
const ler = (arq) => JSON.parse(readFileSync(resolve(RAIZ, arq), 'utf-8')).criaturas;
const feras = [...ler('dados/apendices/criaturas.json'), ...ler('dados/monstros/criaturas.json')]
  .filter((c) => /^Fera/.test(String(c.tipo_tamanho || '')));

/** Bloco lido da Fera com o nome dado. */
const bloco = (nome) => lerBlocoFera(feras.find((c) => c.nome === nome));
/** Linha de ação ou traço da Fera pelo nome. */
const linha = (fera, nome) => bloco(fera).linhas.find((l) => l.nome === nome);
/** Só os valores dos três atributos físicos. */
const fisicos = (nome) => ['forca', 'destreza', 'constituicao'].map((k) => bloco(nome).atributos[k].valor);

test('as 66 Feras: atributos, CA, iniciativa, deslocamento e ataques', () => {
  assert.equal(feras.length, 66);
  for (const c of feras) {
    const b = lerBlocoFera(c);
    for (const k of ['forca', 'destreza', 'constituicao', 'inteligencia', 'sabedoria', 'carisma']) {
      const a = b.atributos[k];
      assert.ok(a && [a.valor, a.mod, a.sg].every(Number.isInteger), `${c.nome}: ${k}`);
      assert.equal(a.mod, Math.floor((a.valor - 10) / 2), `${c.nome}: modificador de ${k}`);
    }
    assert.ok(Number.isInteger(b.ca), `${c.nome}: CA`);
    assert.ok(Number.isInteger(b.iniciativa), `${c.nome}: iniciativa`);
    assert.ok(b.deslocamento > 0, `${c.nome}: deslocamento`);
    for (const l of b.linhas.filter((x) => x.texto.includes('Jogada de Ataque'))) {
      assert.ok(Number.isInteger(l.ataque), `${c.nome}: ataque de ${l.nome}`);
      // Língua do Sapo-Boi Gigante tem "Acerto:" no livro, sem dano.
      if (l.texto.includes('Dano:')) assert.ok(l.dano, `${c.nome}: dano de ${l.nome}`);
      else assert.equal(l.nome, 'Língua', `${c.nome}: ${l.nome} sem dano`);
    }
  }
});

test('Lobo: atributos, defesa, perícias, sentidos e Mordida', () => {
  const b = bloco('Lobo');
  assert.deepEqual(b.atributos.forca, { valor: 14, mod: 2, sg: 2 });
  assert.equal(b.atributos.sabedoria.valor, 12);
  assert.deepEqual([b.ca, b.iniciativa, b.deslocamento], [12, 2, 12]);
  assert.deepEqual(b.velocidades, []);
  assert.deepEqual(b.pericias, { Furtividade: 4, 'Percepção': 5 });
  assert.deepEqual(b.sentidos, [{ rotulo: 'Visão no Escuro', metros: 18 }]);
  assert.deepEqual(b.resistencias, []);
  const m = linha('Lobo', 'Mordida');
  assert.deepEqual([m.grupo, m.ataque, m.dano, m.cd], ['acao', 4, '5 (1d6 + 2) Perfurante', null]);
  assert.equal(linha('Lobo', 'Táticas de Grupo').grupo, 'traco');
  assert.equal(lerBlocoFera(feras.find((c) => c.nome === 'Lobo')), b, 'resultado guardado por criatura');
});

test('Urso Pardo: escalada, Ataques Múltiplos e Garras', () => {
  assert.deepEqual(bloco('Urso Pardo').velocidades, [{ modo: 'Escalada', metros: 9 }]);
  const multi = linha('Urso Pardo', 'Ataques Múltiplos');
  assert.deepEqual([multi.ataque, multi.dano, multi.cd], [null, null, null]);
  assert.equal(linha('Urso Pardo', 'Garras').dano, '5 (1d4 + 3) Cortante');
});

test('decimal, CD, resistência, sinal negativo e ações bônus', () => {
  const cavalo = bloco('Cavalo Marinho Gigante');
  assert.equal(cavalo.deslocamento, 1.5);
  assert.deepEqual(cavalo.velocidades, [{ modo: 'Natação', metros: 12 }]);
  assert.equal(linha('Aranha Gigante', 'Teia (Recarga 5–6)').cd, 13);
  assert.deepEqual(bloco('Texugo').resistencias, ['Venenoso']);
  assert.deepEqual(bloco('Texugo').sentidos, [{ rotulo: 'Visão no Escuro', metros: 9 }], 'só no texto completo');
  assert.equal(bloco('Hatori').iniciativa, 2);
  assert.equal(bloco('Hatori').atributos.destreza.mod, -1);
  assert.equal(linha('Hatori', 'Engolir').grupo, 'bonus');
});

test('Gavião e Morcego: atributos físicos corrigidos', () => {
  assert.deepEqual(fisicos('Gavião'), [5, 16, 8]);
  assert.deepEqual(fisicos('Morcego'), [2, 15, 8]);
});

test('as seções Ações Bônus e Reações do texto saem no grupo certo', () => {
  for (const c of feras) {
    for (const [titulo, grupo] of [['Ações Bônus', 'bonus'], ['Reações', 'reacao']]) {
      const secao = String(c.texto_completo || '').split(`### ${titulo}\n`)[1];
      if (!secao) continue;
      const nomes = [...secao.split('\n### ')[0].matchAll(/^\*\*(.+?)\.\*\*/gm)].map((m) => m[1]);
      assert.ok(nomes.length, `${c.nome}: seção ${titulo} sem entradas`);
      assert.deepEqual(lerBlocoFera(c).linhas.filter((l) => l.grupo === grupo).map((l) => l.nome), nomes,
        `${c.nome}: ${titulo}`);
    }
  }
});

test('dano: corta na vírgula e no "ou", e mantém o texto completo', () => {
  for (const [fera, acao, dano] of [
    ['Cabra', 'Cabeçada Aríete', '1 Contundente'],
    ['Cavalo Marinho Gigante', 'Cabeçada Aríete', '9 (2d6 + 2) Contundente'],
    ['Pantera', 'Bote', '4 (1d4 + 2) Cortante'],
    ['Percevejo-Assassino Gigante', 'Probóscide', '5 (1d6 + 2) Perfurante'],
    ['Aranha Gigante', 'Mordida', '7 (1d8 + 3) Perfurante mais 7 (2d6) Venenoso'],
  ]) assert.equal(linha(fera, acao).dano, dano, fera);
  assert.match(linha('Pantera', 'Bote').texto, /se teve Vantagem na jogada de ataque\.$/);
});
