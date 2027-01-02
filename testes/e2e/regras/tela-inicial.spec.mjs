// Tela inicial com três cartões e tela Personagens (#137/#168).
import { test, expect } from '@playwright/test';
import { NOVO, semearPersonagem } from '../helpers.mjs';
import { abrirSite, assentar } from './helpers-regras.mjs';
import { instalarFirebaseFalso } from './firebase-falso.mjs';

test('login que responde depois não tira a ficha aberta da tela', async ({ context }) => {
  await instalarFirebaseFalso(context, { atrasoLoginMs: 1500 });
  const { page } = await abrirSite(context);
  await semearPersonagem(page, { nome: 'Lyra', classe: 'Guerreiro' }, 'p-lyra');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.goto(`${NOVO}#ficha/p-lyra`, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  await page.waitForTimeout(2500);

  await expect(page.locator('#header-titulo')).toContainText('Lyra');
  await expect(page.locator('#btn-login-google, #btn-logout')).toHaveCount(0);
});

/** Abre o site com duas fichas salvas, na tela inicial. */
async function abrirComFichas(context) {
  const lado = await abrirSite(context);
  await semearPersonagem(lado.page, { nome: 'Lyra', classe: 'Guerreiro' }, 'p-lyra');
  await semearPersonagem(lado.page, { nome: 'Borin', classe: 'Guerreiro' }, 'p-borin');
  await lado.page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  return lado;
}

test('a inicial mostra os três cartões; só HomeBrew fica desativado', async ({ context }) => {
  const { page, erros } = await abrirComFichas(context);

  await expect(page.locator('.area-card')).toHaveCount(3);
  await expect(page.locator('#btn-area-personagens')).toContainText('2 fichas');
  await expect(page.locator('.char-card')).toHaveCount(0);

  for (const nome of ['HomeBrew']) {
    const cartao = page.locator('.area-card', { hasText: nome });
    await expect(cartao).toContainText('em breve');
    await expect(cartao).toHaveAttribute('aria-disabled', 'true');
    expect(await cartao.evaluate((el) => el.tabIndex), `${nome} fora da ordem de foco`).toBe(-1);
    await expect(cartao.locator('.area-icone')).toHaveCSS('color', 'rgb(154, 154, 154)');
    await cartao.click({ force: true });
    await expect(page).not.toHaveURL(/#./);
  }
  await page.locator('#btn-area-mesas').click();
  await expect(page).toHaveURL(/#campanhas$/);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Personagens abre a lista e os caminhos de volta chegam nela', async ({ context }) => {
  const { page, erros } = await abrirComFichas(context);
  const voltar = page.locator('#btn-voltar');

  await page.locator('#btn-area-personagens').click();
  await expect(page).toHaveURL(/#personagens$/);
  await expect(page.locator('#header-titulo')).toContainText('Personagens');
  await expect(page.locator('.char-card')).toHaveCount(2);

  await page.locator('.char-card', { hasText: 'Lyra' }).click();
  await expect(page).toHaveURL(/#ficha\/p-lyra$/);
  await voltar.click();
  await expect(page).toHaveURL(/#personagens$/);

  await page.locator('#btn-novo-personagem').click();
  await expect(page).toHaveURL(/#criar$/);
  await voltar.click();
  await expect(page).toHaveURL(/#personagens$/);

  await voltar.click();
  await expect(page.locator('#btn-area-personagens')).toBeVisible();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('sem ficha nenhuma, a lista oferece criar e importar', async ({ context }) => {
  const { page } = await abrirSite(context);
  await expect(page.locator('#btn-area-personagens')).toContainText('0 fichas');
  await page.locator('#btn-area-personagens').click();
  await expect(page.locator('.empty-state')).toContainText('Nenhum personagem criado');
  await expect(page.locator('#btn-importar')).toBeVisible();
});

test('390px: entrar, sincronizar e sair pela inicial, sem estouro horizontal', async ({ context }) => {
  await instalarFirebaseFalso(context, {
    logado: false,
    documentos: { 'users/u-teste/personagens/p-nuvem': { id: 'p-nuvem', nome: 'Da Nuvem', atualizado_em: '2026-01-01T00:00:00.000Z' } },
  });
  const { page, erros } = await abrirSite(context);
  await page.setViewportSize({ width: 390, height: 800 });
  const cartao = page.locator('#btn-area-personagens');

  await page.locator('#btn-login-google').click();
  await expect(page.locator('#btn-logout')).toBeVisible();
  await expect(cartao).toContainText('1 ficha');

  await page.evaluate(() => {
    window.__fb.documentos['users/u-teste/personagens/p-outra'] =
      { id: 'p-outra', nome: 'Outra', atualizado_em: '2026-01-02T00:00:00.000Z' };
  });
  await page.locator('#btn-sync-cloud').click();
  await expect(cartao).toContainText('2 fichas');

  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);

  await page.locator('#btn-logout').click();
  await expect(page.locator('#btn-login-google')).toBeVisible();
  await expect(cartao).toContainText('0 fichas');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('aviso da nuvem sobre outra ficha não desenha essa ficha no lugar da que está abrindo', async ({ context }) => {
  await instalarFirebaseFalso(context);
  const { page } = await abrirSite(context);
  await semearPersonagem(page, { nome: 'Xis', classe: 'Guerreiro' }, 'p-x');
  await semearPersonagem(page, { nome: 'Yara', classe: 'Guerreiro' }, 'p-y');
  await page.goto(`${NOVO}#ficha/p-x`, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(page.locator('#header-titulo')).toContainText('Xis');

  await page.evaluate(() => {
    window.__fb.atrasos = { 'personagens/p-y': 1000 };
    location.hash = 'ficha/p-y';
    setTimeout(() => window.dispatchEvent(
      new CustomEvent('personagem-atualizado-da-nuvem', { detail: { id: 'p-x' } })), 200);
  });
  await page.waitForTimeout(2000);

  await expect(page.locator('#header-titulo')).toContainText('Yara');
});

test('mudar ordem ou pasta não relê as fichas da nuvem', async ({ context }) => {
  await instalarFirebaseFalso(context);
  const { page } = await abrirSite(context);
  await semearPersonagem(page, { nome: 'Xis', classe: 'Guerreiro' }, 'p-x');
  await page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(page.locator('#btn-sync-cloud')).toBeVisible();

  const leituras = () => page.evaluate(() => window.__fb.listagens);
  await page.waitForTimeout(500);
  const antes = await leituras();
  await page.locator('#btn-inverter-ordem').click();
  await page.locator('#sel-ordem').selectOption('nivel');
  await page.waitForTimeout(500);
  expect(await leituras()).toBe(antes);
});

test('gravar preferência é recusado se o documento mudou desde a leitura', async ({ context }) => {
  const caminho = 'users/u-teste/preferencias/pastas';
  await instalarFirebaseFalso(context, {
    documentos: { [caminho]: { versao: 1, pastas: [], fichas: {}, atualizado_em: '2030-01-01T00:00:00.000Z' } },
  });
  const { page } = await abrirSite(context);
  await expect(page.locator('#btn-logout')).toBeVisible();

  const resultado = await page.evaluate(async (c) => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    const velho = await auth.salvarPreferencia('pastas',
      { versao: 1, atualizado_em: '2031-01-01T00:00:00.000Z' }, '2029-01-01T00:00:00.000Z');
    return { velho, carimbo: window.__fb.documentos[c].atualizado_em };
  }, caminho);
  expect(resultado).toEqual({ velho: { gravado: false }, carimbo: '2030-01-01T00:00:00.000Z' });
});
