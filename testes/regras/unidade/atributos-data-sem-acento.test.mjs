// Atributo data-* acentuado não casa com o seletor do handler e o botão fica morto (issue #165).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from './harness.mjs';

const RE = /data-[a-z-]*[à-öø-ÿ][\p{L}-]*(?==)/giu;

/** Lista os .js de um diretório, recursivamente, sem entrar em `vendor`. */
function listarJs(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'vendor') return [];
    const caminho = join(dir, e.name);
    if (e.isDirectory()) return listarJs(caminho);
    return e.name.endsWith('.js') ? [caminho] : [];
  });
}

test('nenhum atributo data-* com acento em site/js', () => {
  const achados = [];
  for (const caminho of listarJs(join(RAIZ, 'site', 'js'))) {
    const rel = caminho.slice(RAIZ.length + 1).replace(/\\/g, '/');
    readFileSync(caminho, 'utf-8').split('\n').forEach((linha, i) => {
      for (const m of linha.matchAll(RE)) achados.push(`${rel}:${i + 1} ${m[0]}`);
    });
  }
  assert.deepEqual(achados, []);
});
