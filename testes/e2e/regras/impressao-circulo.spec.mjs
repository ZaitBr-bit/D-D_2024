// ============================================================
// Círculo de magia vindo de ficha importada não pode virar HTML na folha
// impressa, e círculo em texto não pode travar o catálogo sem a expansão.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha } from './helpers-regras.mjs';

const CARGA = '<img src=x onerror="window.__xss=1">';

test('impressão: círculo com HTML não é interpolado na folha', async ({ context }) => {
  const { page } = await abrirFicha(context, {
    nome: 'Intruso', classe: 'Bruxo', nivel: 3, atributos: ATRIBUTOS_REGRAS,
    magias_preparadas: [{ nome: 'Intrusa', circulo: CARGA }],
    recursos: { bruxo: { pactos: ['Pacto do Tomo'], livro_sombras: { rituais: [{ nome: 'Alarme', circulo: CARGA }] } } },
  }, 'regras-impressao-circulo');

  const html = await page.evaluate(async () =>
    (await import(new URL('./js/sheet/impressao.js', location.href).href)).gerarHtmlImpressao());
  expect(html).toContain('Intrusa');
  expect(html).not.toContain('<img src=x');
});

test('db: círculo fora de 0 a 9 não é carregado', async ({ context }) => {
  const { page } = await abrirFicha(context, {
    nome: 'Catálogo', classe: 'Mago', nivel: 1, atributos: ATRIBUTOS_REGRAS,
  }, 'regras-circulo-texto');

  const devolvidos = await page.evaluate(async () => {
    const db = await import(new URL('./js/db.js', location.href).href);
    return Promise.all(['1', 10, -1, 1.5].map((c) => db.getMagiasPorCirculo(c)));
  });
  expect(devolvidos).toEqual([null, null, null, null]);
});
