// ============================================================
// Conflito de envio de ficha de mesa: a nuvem mudou depois da base
// por fora deste aparelho.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { ehConflito } from '../../../site/js/sync-merge.js';

const BASE = '2026-01-01T10:00:00.000Z';
const ENVIADO = '2026-01-01T11:00:00.000Z';
const OUTRO = '2026-01-01T12:00:00.000Z';
const LOCAL = '2026-01-01T13:00:00.000Z';

const local = { atualizado_em: LOCAL };
const marca = { base: BASE, enviados: [ENVIADO] };
const nuvem = (atualizado_em) => ({ atualizado_em });

test('nuvem mudada por outro aparelho depois da base é conflito, mesmo com a cópia local mais nova', () => {
  assert.equal(ehConflito(local, nuvem(OUTRO), marca), true);
});

test('lápide depois da base é conflito', () => {
  assert.equal(ehConflito(local, { removido: true, removido_em: OUTRO, atualizado_em: OUTRO }, marca), true);
});

test('nuvem igual ou anterior à base não é conflito', () => {
  assert.equal(ehConflito(local, nuvem(BASE), marca), false);
  assert.equal(ehConflito(local, nuvem('2025-12-31T00:00:00.000Z'), marca), false);
});

test('carimbo enviado por este aparelho (resposta perdida) não é conflito', () => {
  assert.equal(ehConflito(local, nuvem(ENVIADO), marca), false);
});

test('nuvem com o próprio carimbo em envio não é conflito', () => {
  assert.equal(ehConflito(local, nuvem(LOCAL), marca), false);
});

test('sem base ou sem documento na nuvem não há conflito', () => {
  assert.equal(ehConflito(local, nuvem(OUTRO), null), false);
  assert.equal(ehConflito(local, null, marca), false);
});

test('sem base, cópia mais nova que ignora a mesa gravada na nuvem é conflito', () => {
  const naMesa = { atualizado_em: OUTRO, campanha_id: 'mesa-1' };
  assert.equal(ehConflito(local, naMesa, null), true);
  assert.equal(ehConflito({ ...local, campanha_id: 'mesa-2' }, naMesa, null), true);
  assert.equal(ehConflito({ ...local, campanha_id: 'mesa-1' }, naMesa, null), false);
  assert.equal(ehConflito({ atualizado_em: BASE }, naMesa, null), false);
  assert.equal(ehConflito(local, { ...naMesa, removido: true }, null), false);
});
