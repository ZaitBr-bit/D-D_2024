// ============================================================
// Card "Atributos e salvaguardas": cada caixa junta atributo e
// salvaguarda; selos de imunidade e de espécie ficam no alto.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha } from './helpers-regras.mjs';

const GUERREIRO = {
  classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8, xp: 34000,
  especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'História'],
  salvaguardas_proficientes: ['Força', 'Constituição'],
};

const AMULETO = {
  nome: 'Amuleto da Bravura', tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true,
  dados: {
    magico_id: 'bravura', requer_sintonizacao: true, passivos_versao: 1, recursos: null, magias: null,
    efeitos: [{ alvo: 'imunidade_condicao', condicao: 'Amedrontado' }],
  },
};

/** Abre a ficha na largura pedida e devolve o card de atributos. */
async function abrirCard(context, campos, largura = 390) {
  const lado = await abrirFicha(context, campos);
  await lado.page.setViewportSize({ width: largura, height: 900 });
  return { ...lado, card: lado.page.locator('#card-atributos') };
}

/** Quantas caixas há em cada linha da grade, de cima para baixo. */
async function caixasPorLinha(card) {
  return card.locator('.atributo-box').evaluateAll((caixas) => {
    const linhas = new Map();
    for (const c of caixas) linhas.set(c.offsetTop, (linhas.get(c.offsetTop) || 0) + 1);
    return [...linhas.values()];
  });
}

test('390 px: seis caixas, três por linha, cada uma com a sua salvaguarda', async ({ context }) => {
  const { page, card, erros } = await abrirCard(context, GUERREIRO);

  await expect(card.locator('h2')).toHaveText('Atributos e salvaguardas');
  await expect(card.locator('.atributo-box')).toHaveCount(6);
  await expect(card.locator('.atributo-box .salva-item')).toHaveCount(6);
  expect(await caixasPorLinha(card)).toEqual([3, 3]);
  await expect(page.locator('#app-content h2', { hasText: /^Salvaguardas$/ })).toHaveCount(0);

  const forca = card.locator('[data-atributo="forca"] .salva-item');
  await expect(forca).toHaveClass(/proficiente/);
  await expect(forca.locator('.pericia-nome')).toHaveText('Salv.');
  await expect(forca.locator('.pericia-bonus')).toHaveText(/^[+-]\d+$/);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('salvaguarda proficiente se distingue sem depender de cor', async ({ context }) => {
  const { card } = await abrirCard(context, GUERREIRO);
  const marca = card.locator('[data-atributo="forca"] .pericia-prof');
  const vazia = card.locator('[data-atributo="destreza"] .pericia-prof');
  const fundo = (l) => l.evaluate((el) => getComputedStyle(el).backgroundColor);

  await expect(marca).toHaveAttribute('aria-label', 'proficiente');
  await expect(vazia).not.toHaveAttribute('aria-label', 'proficiente');
  expect(await fundo(vazia)).toBe('rgba(0, 0, 0, 0)');
  expect(await fundo(marca)).not.toBe('rgba(0, 0, 0, 0)');
});

test('selo da salvaguarda de Destreza explica a condição ao toque', async ({ context }) => {
  const { page, card } = await abrirCard(context, { ...GUERREIRO, condicoes: ['Contido'] });
  await card.locator('[data-atributo="destreza"] .salva-item .pericia-vd-badge').click();
  await expect(page.locator('.toast').last()).toContainText('Contido');
});

test('selos da espécie e de imunidade ficam no alto do card', async ({ context }) => {
  const { card } = await abrirCard(context, { ...GUERREIRO, especie: 'Pequenino', inventario: [AMULETO] });
  const sorte = card.locator('.badge', { hasText: 'Sorte: Re-roll nat 1' });
  const imune = card.locator('.badge', { hasText: 'Imune: Amedrontado (Amuleto da Bravura)' });
  await expect(sorte).toBeVisible();
  await expect(imune).toBeVisible();

  const topoCaixas = (await card.locator('.atributo-box').first().boundingBox()).y;
  for (const selo of [sorte, imune]) expect((await selo.boundingBox()).y).toBeLessThan(topoCaixas);
});

test('320 px: até três selos quebram linha sem cortar nem sobrepor', async ({ context }) => {
  const efeitos = [{ nome: 'Bola de Fogo', metamagia_persistente: true, concentracao: true }];
  const manto = {
    ...AMULETO, nome: 'Manto', dados: {
      ...AMULETO.dados, magico_id: 'manto',
      efeitos: [{ alvo: 'vantagem', em: 'salvaguarda', atributo: 'Constituição', contexto: 'contra magias' },
        { alvo: 'vantagem', em: 'salvaguarda', atributo: 'Constituição' }],
    },
  };
  const { page, card } = await abrirCard(context, { ...GUERREIRO, inventario: [manto], efeitos_magicos: efeitos }, 320);
  await expect(card.locator('[data-atributo="constituicao"] .pericia-vd-badge')).toHaveCount(3);

  const cortadas = await card.locator('.atributo-box').evaluateAll((caixas) => caixas
    .filter((c) => c.scrollWidth > c.clientWidth).map((c) => c.dataset.atributo));
  expect(cortadas).toEqual([]);
  const sobrepostos = await card.locator('[data-atributo="constituicao"] .salva-item > *').evaluateAll((itens) => {
    const r = itens.map((i) => i.getBoundingClientRect());
    return r.filter((a, i) => r.some((b, j) => j > i && a.left < b.right - 0.5 && b.left < a.right - 0.5
      && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length;
  });
  expect(sobrepostos).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('768 px: seis caixas em uma linha', async ({ context }) => {
  const { card } = await abrirCard(context, GUERREIRO, 768);
  expect(await caixasPorLinha(card)).toEqual([6]);
});

test('1440 x 900: na coluna direita os seis nomes cabem em uma linha', async ({ context }) => {
  const mago = { ...GUERREIRO, classe: 'Mago', subclasse: 'Evocador' };
  for (const campos of [GUERREIRO, mago]) {
    const { page, card } = await abrirCard(context, campos, 1440);
    await expect(page.locator('.ficha-lateral #card-atributos')).toBeVisible();
    const linhas = await card.locator('.atributo-nome').evaluateAll(
      (nomes) => nomes.map((el) => Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight))),
    );
    expect(linhas, campos.classe).toEqual([1, 1, 1, 1, 1, 1]);
    const respiros = await card.locator('.salva-item').evaluateAll(
      (itens) => itens.map((el) => el.getBoundingClientRect().top - el.previousElementSibling.getBoundingClientRect().bottom),
    );
    expect(Math.min(...respiros), `${campos.classe}: marca encostada no traço`).toBeGreaterThanOrEqual(4);
  }
});

test('multiclasse: o atributo primário de cada classe fica destacado', async ({ context }) => {
  const { page } = await abrirFicha(context, {
    classe: 'Clérigo', nivel: 6, xp: 14000, atributos: ATRIBUTOS_REGRAS,
    classes: [{ classe: 'Clérigo', nivel: 3 }, { classe: 'Mago', nivel: 3 }],
  }, 'atributos-primarios-multi');
  const destacados = page.locator('#card-atributos .atributo-box.destaque');
  await expect.poll(() => destacados.evaluateAll((els) => els.map((e) => e.dataset.atributo))).toEqual(['inteligencia', 'sabedoria']);
});

test('390 px: selo da salvaguarda aceita toque em 32 px de altura sem mudar de tamanho', async ({ context }) => {
  const { page } = await abrirFicha(context, {
    classe: 'Guerreiro', nivel: 1, atributos: ATRIBUTOS_REGRAS, condicoes: ['Contido'],
  }, 'atributos-alvo-selo');
  await page.setViewportSize({ width: 390, height: 844 });
  const selo = page.locator('[data-atributo="destreza"] .pericia-vd-badge').first();
  await selo.scrollIntoViewIfNeeded();
  const r = await selo.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const em = (dy) => document.elementFromPoint(left + width / 2, top + height / 2 + dy) === el;
    return { height, acima: em(-15), abaixo: em(15) };
  });
  expect(r).toEqual({ height: 18, acima: true, abaixo: true });
});
