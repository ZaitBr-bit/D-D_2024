// ============================================================
// Issue #127: blocos "círculo superior" e "Conjurando como Magia de Círculo" (ficha e impressão).
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';

await modulosApp();
const { blocosCirculoMagiaHtml } = await import('../../../site/js/utils.js');

const MAGIA = { circulo_superior: 'Mais 1d6.', conjuracao_circulo: 'Soma 1d6 por conjurador.' };

test('ficha: os dois blocos saem na caixa info-box com mt-1 por padrão e com margem inline quando pedida', () => {
  const h = blocosCirculoMagiaHtml(MAGIA, 1);
  assert.equal((h.match(/<div class="info-box info mt-1"><div class="md-content">/g) || []).length, 2);
  assert.ok(h.includes('Usando um Espaço de Magia de Círculo Superior.'));
  assert.ok(h.includes('Conjurando como Magia de Círculo.'));
  const m = blocosCirculoMagiaHtml(MAGIA, 1, { margem: 6 });
  assert.equal((m.match(/<div class="info-box info" style="margin-top:6px"><div class="md-content">/g) || []).length, 2);
});

test('só o bloco cujo campo existe é gerado; sem campos, vazio', () => {
  const so = blocosCirculoMagiaHtml({ conjuracao_circulo: 'Texto.' }, 2);
  assert.ok(so.includes('Conjurando como Magia de Círculo.') && !so.includes('Círculo Superior'));
  assert.equal(blocosCirculoMagiaHtml({}, 2), '');
  assert.equal(blocosCirculoMagiaHtml(null, 2), '');
});

test('impressão: cada bloco sai em print-spell-upcast, sem info-box', () => {
  const h = blocosCirculoMagiaHtml(MAGIA, 1, { impressao: true });
  assert.equal((h.match(/<div class="print-spell-upcast">/g) || []).length, 2);
  assert.ok(!h.includes('info-box'));
});

test('HTML no texto é escapado nos dois campos, na ficha e na impressão', () => {
  const perigoso = { circulo_superior: '<img src=x onerror=1>', conjuracao_circulo: '<img src=x onerror=1>' };
  for (const opcoes of [{}, { impressao: true }]) {
    const h = blocosCirculoMagiaHtml(perigoso, 1, opcoes);
    assert.ok(!h.includes('<img'), 'sem elemento img');
    assert.ok(h.includes('&lt;img'));
  }
});
