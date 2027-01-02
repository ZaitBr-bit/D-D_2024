// Pastas e ordenação na tela Personagens (#137).
import { test, expect } from '@playwright/test';
import { NOVO, semearPersonagem } from '../helpers.mjs';
import { abrirSite, assentar, clicarBotaoFicha, escolherNoMenu } from './helpers-regras.mjs';

const FICHAS = [
  { id: 'p-ana', nome: 'Ana', classe: 'Mago', nivel: 1, especie: 'Humano', criado_em: '2026-01-01T00:00:00.000Z' },
  { id: 'p-bia', nome: 'Bia', classe: 'Bárbaro', nivel: 5, especie: 'Elfo', criado_em: '2026-03-01T00:00:00.000Z' },
  { id: 'p-caio', nome: 'Caio', classe: 'Clérigo', nivel: 3, especie: 'Anão', criado_em: '2026-02-01T00:00:00.000Z' },
];

/** Abre a tela Personagens com as três fichas. */
async function abrirLista(context) {
  const lado = await abrirSite(context);
  for (const { id, ...campos } of FICHAS) await semearPersonagem(lado.page, campos, id);
  await lado.page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  return lado;
}

/** Escolhe uma ação do menu ⋯ da lista. */
const daLista = (page, acao) => escolherNoMenu(page, page.locator('#btn-mais-lista'), acao);

/** Escolhe uma ação do menu ⋯ da ficha do cartão. */
const daFicha = (page, cartao, acao) => escolherNoMenu(page, cartao.locator('[data-ficha-menu]'), acao);

/** Escolhe uma ação do menu ⋯ da pasta. */
const daPasta = (page, nome, acao) => escolherNoMenu(page, pasta(page, nome).locator('[data-pasta-menu]'), acao);

/** Cria uma pasta pelo popup. */
async function criar(page, nome) {
  await daLista(page, '#btn-nova-pasta');
  await page.locator('#pasta-nome').fill(nome);
  await page.locator('#btn-salvar-pasta').click();
  await expect(page.locator('#pasta-nome')).toBeHidden();
}

/** Move a ficha pelo popup, escolhendo o card do destino. */
async function mover(page, nomeFicha, destino) {
  await daFicha(page, page.locator('.char-card', { hasText: nomeFicha }), '[data-ficha-acao="mover"]');
  await page.locator('#modal-corpo .opcao-card', { hasText: destino }).click();
}

const pasta = (page, nome) => page.locator('details.pasta', { hasText: nome });
const soltas = (page) => page.locator('.pasta-solta .char-nome');
const nomes = (page) => page.locator('.char-nome');

test('sem pastas não há título "Sem pasta" nem alças', async ({ context }) => {
  const { page } = await abrirLista(context);
  await expect(page.locator('.char-card')).toHaveCount(3);
  await expect(page.getByText('Sem pasta')).toHaveCount(0);
  await expect(page.locator('[data-ficha-alca], [data-pasta-alca]')).toHaveCount(0);
});

test('criar, renomear e excluir pasta; nome repetido é recusado', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  await criar(page, 'Mesa de terça');
  await expect(pasta(page, 'Mesa de terça')).not.toHaveAttribute('open', '');
  await expect(soltas(page)).toHaveCount(3);

  await daLista(page, '#btn-nova-pasta');
  await page.locator('#pasta-nome').fill('MESA DE TERCA');
  await page.locator('#btn-salvar-pasta').click();
  await expect(page.locator('#pasta-erro')).toHaveText('Já existe uma pasta com esse nome.');
  await page.locator('#modal-acoes button', { hasText: 'Cancelar' }).click();

  await mover(page, 'Ana', 'Mesa de terça');
  await daPasta(page, 'Mesa de terça', '[data-pasta-acao="renomear"]');
  await page.locator('#pasta-nome').fill('Antigas');
  await page.locator('#btn-salvar-pasta').click();
  await expect(pasta(page, 'Antigas').locator('.pasta-total')).toHaveText('1 ficha');

  await daPasta(page, 'Antigas', '[data-pasta-acao="excluir"]');
  await page.locator('#btn-confirmar-excluir-pasta').click();
  await expect(page.locator('details.pasta')).toHaveCount(0);
  await expect(page.locator('.char-card')).toHaveCount(3);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('mover cria pasta pelo popup, volta para "Sem pasta" e não toca na ficha', async ({ context }) => {
  const { page } = await abrirLista(context);
  /** Fichas e fila de envio como estão no aparelho. */
  const estado = () => page.evaluate(() =>
    [localStorage.getItem('dnd_personagens'), localStorage.getItem('dnd_sync_queue')]);
  const antes = await estado();

  await daFicha(page, page.locator('.char-card', { hasText: 'Bia' }), '[data-ficha-acao="mover"]');
  await page.locator('[data-mover-acao="nova"]').click();
  await page.locator('#pasta-nome').fill('Nova');
  await page.locator('#btn-salvar-pasta').click();
  await expect(pasta(page, 'Nova').locator('.pasta-total')).toHaveText('1 ficha');

  await pasta(page, 'Nova').locator('summary').click();
  await mover(page, 'Bia', 'Sem pasta');
  await expect(soltas(page)).toHaveCount(3);
  expect(await estado()).toEqual(antes);
  await expect(page).toHaveURL(/#personagens$/);
});

test('pasta aberta continua aberta depois de recarregar; alça e botões não abrem a ficha', async ({ context }) => {
  const { page } = await abrirLista(context);
  await criar(page, 'Mesa');
  await mover(page, 'Ana', 'Mesa');

  await pasta(page, 'Mesa').locator('[data-pasta-alca]').click();
  await expect(pasta(page, 'Mesa')).not.toHaveAttribute('open', '');
  await pasta(page, 'Mesa').locator('summary .pasta-nome').click();
  await expect(pasta(page, 'Mesa')).toHaveAttribute('open', '');
  await pasta(page, 'Mesa').locator('[data-ficha-alca]').click();
  await expect(page).toHaveURL(/#personagens$/);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(pasta(page, 'Mesa')).toHaveAttribute('open', '');
});

test('ordena por cada critério, inverte e lembra a escolha', async ({ context }) => {
  const { page } = await abrirLista(context);
  const esperado = {
    criacao: ['Bia', 'Caio', 'Ana'],
    nivel: ['Bia', 'Caio', 'Ana'],
    classe: ['Bia', 'Caio', 'Ana'],
    especie: ['Caio', 'Bia', 'Ana'],
    nome: ['Ana', 'Bia', 'Caio'],
  };
  for (const [criterio, ordem] of Object.entries(esperado)) {
    await page.locator('#sel-ordem').selectOption(criterio);
    await expect(nomes(page), criterio).toHaveText(ordem);
  }
  await page.locator('#btn-inverter-ordem').click();
  await expect(nomes(page)).toHaveText(['Caio', 'Bia', 'Ana']);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(nomes(page)).toHaveText(['Caio', 'Bia', 'Ana']);
  await expect(page.locator('#btn-inverter-ordem')).toHaveAttribute('aria-pressed', 'true');
});

test('duplicada fica na pasta; excluída sai da contagem; importada entra sem pasta', async ({ context }) => {
  const { page } = await abrirLista(context);
  await criar(page, 'Mesa');
  await mover(page, 'Ana', 'Mesa');
  await pasta(page, 'Mesa').locator('summary .pasta-nome').click();

  await daFicha(page, pasta(page, 'Mesa').locator('.char-card'), '[data-action="duplicar"]');
  await expect(pasta(page, 'Mesa').locator('.pasta-total')).toHaveText('2 fichas');

  await daFicha(page, pasta(page, 'Mesa').locator('.char-card').first(), '[data-action="excluir"]');
  await page.locator('#btn-confirmar-excluir').click();
  await expect(pasta(page, 'Mesa').locator('.pasta-total')).toHaveText('1 ficha');

  const escolha = page.waitForEvent('filechooser');
  await daLista(page, '#btn-importar');
  await (await escolha).setFiles({
    name: 'ficha.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify([{ id: 'p-imp', nome: 'Importada', classe: 'Mago', nivel: 1, atributos: {} }])),
  });
  await expect(soltas(page).filter({ hasText: 'Importada' })).toHaveCount(1);
});

test('390px: nome hostil não vira HTML e nome longo sem espaço não estoura', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  await page.setViewportSize({ width: 390, height: 800 });
  await criar(page, '<img src=x onerror="window.__xss=1">');
  await criar(page, 'W'.repeat(40));
  await mover(page, 'Ana', 'W'.repeat(40));
  await pasta(page, 'WWWW').locator('summary .pasta-nome').click();

  expect(await page.evaluate(() => window.__xss ?? null)).toBeNull();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);

  /** Largura que sobra para fora do corpo do popup ou dos cards dele. */
  const estouro = () => page.locator('#modal-corpo').evaluate((corpo) =>
    Math.max(...[corpo, ...corpo.querySelectorAll('.opcao-card')].map((el) => el.scrollWidth - el.clientWidth)));
  await daFicha(page, page.locator('.char-card', { hasText: 'Ana' }), '[data-ficha-acao="mover"]');
  expect(await estouro(), 'popup Mover para pasta').toBeLessThanOrEqual(1);
  await page.locator('#modal-acoes button', { hasText: 'Cancelar' }).click();
  await daPasta(page, 'WWWW', '[data-pasta-acao="excluir"]');
  expect(await estouro(), 'popup Excluir pasta').toBeLessThanOrEqual(1);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('voltar do navegador com popup aberto: salvar não desenha a lista sobre a inicial', async ({ context }) => {
  const { page } = await abrirSite(context);
  await page.locator('#btn-area-personagens').click();
  await semearPersonagem(page, { nome: 'Ana', classe: 'Mago' }, 'p-ana');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await daLista(page, '#btn-nova-pasta');
  await page.locator('#pasta-nome').fill('Mesa');
  await page.goBack();
  await expect(page.locator('#btn-area-personagens')).toBeVisible();
  await page.locator('#btn-salvar-pasta').click();

  await expect(page.locator('#btn-area-personagens')).toBeVisible();
  await expect(page.locator('.char-card')).toHaveCount(0);
});

test('destino que sumiu com o popup "Mover" aberto não tira a ficha da pasta', async ({ context }) => {
  const { page } = await abrirLista(context);
  await criar(page, 'Atual');
  await criar(page, 'Destino');
  await mover(page, 'Ana', 'Atual');
  await pasta(page, 'Atual').locator('summary .pasta-nome').click();
  await daFicha(page, pasta(page, 'Atual').locator('.char-card'), '[data-ficha-acao="mover"]');
  await page.evaluate(() => {
    const reg = JSON.parse(localStorage.getItem('dnd_pastas'));
    reg.pastas = reg.pastas.filter((p) => p.nome !== 'Destino');
    localStorage.setItem('dnd_pastas', JSON.stringify(reg));
  });
  await page.locator('#modal-corpo .opcao-card', { hasText: 'Destino' }).click();

  await expect(page.getByText('Essa pasta não existe mais.')).toBeVisible();
  await expect(pasta(page, 'Atual').locator('.pasta-total')).toHaveText('1 ficha');
});

test('excluir pela ficha tira o vínculo da pasta', async ({ context }) => {
  const { page } = await abrirLista(context);
  await criar(page, 'Mesa');
  await mover(page, 'Ana', 'Mesa');
  await page.goto(`${NOVO}#ficha/p-ana`, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  await clicarBotaoFicha(page, 'btn-excluir-char', { esperar: '#btn-confirmar-del' });
  await page.locator('#btn-confirmar-del').click();
  await expect(page).toHaveURL(/#personagens$/);

  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dnd_pastas')).fichas)).toEqual({});
});
