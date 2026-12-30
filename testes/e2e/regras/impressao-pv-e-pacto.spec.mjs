// ============================================================
// Folha impressa e cartão do PDF: PV máximo com o aumento temporário e
// espaços de pacto só na coluna "(Pacto)", com o gasto descontado.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar } from './helpers-regras.mjs';

/** HTML que a ficha manda para a impressão. */
async function htmlDeImpressao(page) {
  return page.evaluate(async () =>
    (await import(new URL('./js/sheet/impressao.js', location.href).href)).gerarHtmlImpressao());
}

/** Abre a ficha com um espaço de pacto gasto no círculo informado. */
async function abrirBruxo(context, circulo, classes, id) {
  const lado = await abrirFicha(context, {
    nome: 'Pactuário', especie: 'Humano', classe: classes[0].classe,
    subclasse: classes[0].subclasse, atributos: ATRIBUTOS_REGRAS,
    nivel: classes.reduce((soma, c) => soma + c.nivel, 0),
    classes, schema_versao: 2,
    espacos_magia: { conjuracao: {}, pacto: { [circulo]: 1 } },
  }, id);
  await assentar(lado.page).catch(() => {});
  return lado.page;
}

/** Afirma a coluna de pacto com 1 de 2 e a ausência da linha repetida. */
function conferirPacto(html, circulo) {
  expect(html).toMatch(new RegExp(`>1/2</div><div[^>]*>${circulo}º Círculo \\(Pacto\\)<`));
  expect(html).not.toContain('Espaços de Pacto:');
}

test('folha e cartão: PV máximo usa o aumento temporário', async ({ context }) => {
  const { page } = await abrirFicha(context, {
    nome: 'Ampliado', classe: 'Guerreiro', nivel: 3, atributos: ATRIBUTOS_REGRAS,
    pv_max: 30, pv_max_override: 40, pv_atual: 35,
  }, 'regras-impressao-pv');

  const html = await htmlDeImpressao(page);
  expect(html).toMatch(/PV Max<\/div>\s*<div class="print-hp-value">40</);

  const pv = await page.evaluate(async () => {
    const mod = await import(new URL('./js/sheet/pdf.js', location.href).href);
    return mod.montarDadosCartaoPdf().stats.find((s) => s.label === 'PV').value;
  });
  expect(pv).toBe('35/40');
});

test('folha: Bruxo 5 com um espaço gasto sai só na coluna de pacto', async ({ context }) => {
  const page = await abrirBruxo(context, 3,
    [{ classe: 'Bruxo', subclasse: 'Corruptor', nivel: 5, ordem: 0 }], 'regras-impressao-pacto');
  conferirPacto(await htmlDeImpressao(page), 3);
});

test('folha: Mago 5/Bruxo 3 com um espaço gasto sai só na coluna de pacto', async ({ context }) => {
  const page = await abrirBruxo(context, 2, [
    { classe: 'Mago', subclasse: 'Evocação', nivel: 5, ordem: 0 },
    { classe: 'Bruxo', subclasse: 'Corruptor', nivel: 3, ordem: 1 },
  ], 'regras-impressao-pacto-multi');
  conferirPacto(await htmlDeImpressao(page), 2);
});
