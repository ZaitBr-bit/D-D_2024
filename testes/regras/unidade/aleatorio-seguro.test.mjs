// Ids e códigos de convite vêm do gerador criptográfico e sem viés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarCodigoConvite } from '../../../site/js/regras-campanha.js';

// `utils.js` publica funções em `window` ao carregar.
globalThis.window ??= globalThis;
const { gerarId } = await import('../../../site/js/utils.js');

test('gerarId usa o gerador criptográfico e mantém o formato xxxx-xxxx-xxxx', (t) => {
  const fraco = t.mock.method(Math, 'random');
  const ids = Array.from({ length: 200 }, () => gerarId());
  assert.equal(fraco.mock.callCount(), 0);
  for (const id of ids) assert.match(id, /^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/);
  assert.equal(new Set(ids).size, ids.length);
});

test('código de convite: cada caractere sai do mesmo número de bytes', () => {
  const contagem = {};
  for (let byte = 0; byte < 256; byte++) {
    // O byte em teste vem primeiro; se for descartado, o código só tem o caractere do byte 0.
    let primeiro = true;
    const codigo = gerarCodigoConvite(() => { const b = primeiro ? byte : 0; primeiro = false; return b; });
    assert.match(codigo, /^[A-HJKMNP-Z2-9]{6}$/);
    contagem[codigo[0]] = (contagem[codigo[0]] || 0) + 1;
  }
  // Os 8 bytes descartados aparecem como 'A', o caractere do byte 0.
  const { A, ...resto } = contagem;
  assert.equal(A, 16);
  assert.equal(Object.keys(resto).length, 30);
  assert.ok(Object.values(resto).every((n) => n === 8), JSON.stringify(contagem));
});
