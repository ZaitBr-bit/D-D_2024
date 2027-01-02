// Tela Personagens: busca a partir de 8 fichas e ordem "Alterados por último".
import { test, expect } from '@playwright/test';
import { NOVO, semearPersonagem } from '../helpers.mjs';
import { abrirSite, assentar, clicarBotaoFicha, escolherNoMenu } from './helpers-regras.mjs';
import { instalarFirebaseFalso } from './firebase-falso.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const FICHAS = [
  { id: 'p-vorak', nome: 'Vorak', classe: 'Mago', nivel: 8, especie: 'Humano' },
  { id: 'p-reste', nome: 'Reste', classe: 'Druida', nivel: 2, especie: 'Elfo' },
  { id: 'p-krokk', nome: 'Krokk', classe: 'Guerreiro', nivel: 7, especie: 'Humano' },
  { id: 'p-elandra', nome: 'Elandra', classe: 'Clérigo', nivel: 1, especie: 'Elfo' },
  { id: 'p-tharn', nome: 'Tharn', classe: 'Paladino', nivel: 5, especie: 'Anão' },
  { id: 'p-mirela', nome: 'Mirela', classe: 'Bardo', nivel: 3, especie: 'Tiferino' },
  { id: 'p-brom', nome: 'Brom', classe: 'Bárbaro', nivel: 4, especie: 'Golias' },
  { id: 'p-lia', nome: 'Lia', classe: 'Ladino', nivel: 6, especie: 'Pequenino' },
];

/** Grava a pasta "Old" com a ficha pedida, pelo próprio registro do app. */
const criarPastaOld = (page, pid) => page.evaluate(async (ficha) => {
  const regras = await import(new URL('./js/regras-pastas.js', location.href).href);
  const pastas = await import(new URL('./js/pastas.js', location.href).href);
  pastas.alterarPastas((r) => regras.moverFicha(regras.criarPasta(r, 'Old', 'pasta-old').registro, ficha, 'pasta-old'));
}, pid);

/** Abre a tela Personagens com as `quantas` primeiras fichas; `pid` vai para a pasta Old. */
async function abrirLista(context, quantas, pid = null) {
  const lado = await abrirSite(context);
  for (const { id, ...campos } of FICHAS.slice(0, quantas)) await semearPersonagem(lado.page, campos, id);
  if (pid) await criarPastaOld(lado.page, pid);
  await lado.page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  return lado;
}

/** Campo de busca. */
const busca = (page) => page.locator('#busca-personagens');
/** Card da ficha na lista. */
const cartao = (page, id) => page.locator(`.char-card[data-id="${id}"]`);
/** Botão ⋯ da ficha. */
const menuDaFicha = (page, id) => cartao(page, id).locator('[data-ficha-menu]');
/** Pasta "Old" semeada. */
const pastaOld = (page) => page.locator('details.pasta[data-pasta-id="pasta-old"]');
/** Nomes dos cards desenhados, na ordem. */
const nomes = (page, escopo = '.char-card') => page.locator(`${escopo} .char-nome`).allTextContents();

test('a busca aparece com 8 fichas e some abaixo disso', async ({ context }) => {
  const { page, erros } = await abrirLista(context, 7);
  await expect(page.locator('.char-card')).toHaveCount(7);
  await expect(busca(page)).toHaveCount(0);

  await escolherNoMenu(page, menuDaFicha(page, 'p-vorak'), '[data-action="duplicar"]');
  await expect(page.locator('.char-card')).toHaveCount(8);
  await expect(busca(page)).toHaveAttribute('placeholder', 'Buscar por nome, classe ou mesa...');
  // A lupa vem do CSS de .search-box.
  await expect(page.locator('.search-box > #busca-personagens')).toHaveCount(1);
  expect((await busca(page).boundingBox()).height).toBeGreaterThanOrEqual(44);
  for (const width of [320, 360, 390, 768, 1100, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, `rolagem lateral em ${width}`).toBeLessThanOrEqual(0);
  }
  expect(erros, erros.join('; ')).toEqual([]);
});

test('com texto, uma lista só com a pasta escrita; limpar volta às pastas como estavam', async ({ context }) => {
  const { page, erros } = await abrirLista(context, 8, 'p-vorak');
  await expect(pastaOld(page)).not.toHaveAttribute('open', '');

  await busca(page).fill('vorak');
  await expect(page.locator('.char-card')).toHaveCount(1);
  await expect(cartao(page, 'p-vorak')).toBeVisible();
  await expect(cartao(page, 'p-vorak').locator('.char-pasta')).toHaveText('Pasta: Old');
  await expect(page.locator('details.pasta, .pasta-solta')).toHaveCount(0);
  await expect(page.locator('[data-ficha-alca]')).toHaveCount(0);
  await expect(page.locator('.char-list')).toHaveCount(1);

  await busca(page).fill('clerigo');
  await expect(cartao(page, 'p-elandra')).toBeVisible();
  await expect(cartao(page, 'p-elandra').locator('.char-pasta')).toHaveCount(0);

  await busca(page).fill('ninguem');
  await expect(page.getByText('Nenhuma ficha encontrada.')).toBeVisible();
  await expect(page.locator('.char-card')).toHaveCount(0);

  await busca(page).fill('');
  await expect(pastaOld(page)).not.toHaveAttribute('open', '');
  await expect(page.locator('.pasta-solta .char-card')).toHaveCount(7);
  await expect(page.locator('[data-ficha-alca]')).toHaveCount(8);

  await pastaOld(page).locator('summary .pasta-nome').click();
  await busca(page).fill('vorak');
  await busca(page).fill('');
  await expect(pastaOld(page)).toHaveAttribute('open', '');
  // O card redesenhado continua abrindo a ficha.
  await busca(page).fill('krokk');
  await cartao(page, 'p-krokk').locator('.char-nome').click();
  await expect(page).toHaveURL(/#ficha\/p-krokk$/);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('redesenho por sincronização mantém texto, foco, cursor e resultado', async ({ context }) => {
  const { page, erros } = await abrirLista(context, 8);
  await busca(page).fill('elfo');
  await busca(page).evaluate((el) => { el.dataset.antigo = '1'; el.setSelectionRange(2, 2); });
  await page.evaluate(async () => (await import(new URL('./js/conta.js', location.href).href)).redesenharTelaAtual());
  // O campo é outro elemento: prova que a tela foi redesenhada.
  await expect(page.locator('#busca-personagens[data-antigo]')).toHaveCount(0);
  await expect(busca(page)).toHaveValue('elfo');
  await expect(busca(page)).toBeFocused();
  expect(await busca(page).evaluate((el) => [el.selectionStart, el.selectionEnd])).toEqual([2, 2]);
  expect(await nomes(page)).toEqual(['Elandra', 'Reste']);

  await page.keyboard.type('x');
  await expect(busca(page)).toHaveValue('elxfo');
  await expect(page.getByText('Nenhuma ficha encontrada.')).toBeVisible();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('"Alterados por último": editar sobe a ficha, só abrir não; a escolha fica após recarregar', async ({ context }) => {
  const { page, erros } = await abrirLista(context, 3);
  const ordem = page.locator('#sel-ordem');
  await expect(ordem).toHaveValue('nome');
  await expect(ordem.locator('option').first()).toHaveText('Alterados por último');
  await ordem.selectOption('alteracao');
  await expect.poll(() => nomes(page)).toEqual(['Krokk', 'Reste', 'Vorak']);

  await cartao(page, 'p-vorak').locator('.char-nome').click();
  await clicarBotaoFicha(page, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  await page.locator('#input-dano-manual').fill('3');
  await page.locator('#input-dano-manual').dispatchEvent('change');
  await page.locator('#btn-aplicar-dano').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await page.locator('#btn-voltar').click();
  await expect.poll(() => nomes(page)).toEqual(['Vorak', 'Krokk', 'Reste']);

  await cartao(page, 'p-reste').locator('.char-nome').click();
  await page.waitForSelector('#card-identidade', { state: 'attached', timeout: 20_000 });
  await assentar(page);
  await page.locator('#btn-voltar').click();
  await expect.poll(() => nomes(page)).toEqual(['Vorak', 'Krokk', 'Reste']);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(ordem).toHaveValue('alteracao');
  expect(await nomes(page)).toEqual(['Vorak', 'Krokk', 'Reste']);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('excluir com a busca ativa atualiza; abaixo de 8 a busca cai; sair da tela a esquece', async ({ context }) => {
  const { page, erros } = await abrirLista(context, 8);
  await escolherNoMenu(page, menuDaFicha(page, 'p-reste'), '[data-action="duplicar"]');
  await busca(page).fill('elfo');
  await expect(page.locator('.char-card')).toHaveCount(3);

  await escolherNoMenu(page, menuDaFicha(page, 'p-elandra'), '[data-action="excluir"]');
  await page.locator('#btn-confirmar-excluir').click();
  await expect(page.locator('.char-card')).toHaveCount(2);
  await expect(busca(page)).toHaveValue('elfo');

  await escolherNoMenu(page, menuDaFicha(page, 'p-reste'), '[data-action="excluir"]');
  await page.locator('#btn-confirmar-excluir').click();
  await expect(busca(page)).toHaveCount(0);
  await expect(page.locator('.char-card')).toHaveCount(7);

  await escolherNoMenu(page, menuDaFicha(page, 'p-vorak'), '[data-action="duplicar"]');
  await expect(busca(page)).toHaveValue('');
  await busca(page).fill('krokk');
  await page.locator('#btn-voltar').click();
  await expect(page).toHaveURL(/#home$/);
  await page.evaluate(() => { location.hash = '#personagens'; });
  await expect(busca(page)).toHaveValue('');
  await expect(page.locator('.char-card')).toHaveCount(8);

  // Ida e volta antes de o primeiro hashchange ser entregue.
  await busca(page).fill('krokk');
  await page.evaluate(() => { location.hash = '#home'; location.hash = '#personagens'; });
  await expect(busca(page)).toHaveValue('');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('nome da mesa que chega depois refaz o filtro', async ({ context }) => {
  await instalarFirebaseFalso(context, {
    documentos: {
      'campanhas/mesa-1': { nome: 'Os Gatunos' },
      'campanhas/mesa-1/vinculos/p-vorak': { dono_uid: 'u-teste', ativo: true },
      'users/u-teste/campanhas/mesa-1': { nome: 'Os Gatunos' },
    },
  });
  await context.addInitScript(() => { Object.assign(window.__fb, { lerDoServidor: true, atrasos: { 'users/u-teste/campanhas/mesa-1': 3000 } }); });
  const { page, erros } = await abrirSite(context);
  for (const { id, ...campos } of FICHAS) {
    await semearPersonagem(page, id === 'p-vorak' ? { ...campos, campanha_id: 'mesa-1' } : campos, id);
  }
  await page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });

  await busca(page).fill('gatunos');
  await expect(page.getByText('Nenhuma ficha encontrada.')).toBeVisible();
  await expect(cartao(page, 'p-vorak').locator('.char-mesa')).toHaveText('Mesa: Os Gatunos');
  await expect(page.locator('.char-card')).toHaveCount(1);
  await expect(busca(page)).toBeFocused();
  expect(erros, erros.join('; ')).toEqual([]);
});
