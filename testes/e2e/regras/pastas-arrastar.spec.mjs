// Arrastar fichas e pastas pela alça ☰, com mouse e com toque (#137).
import { test, expect } from '@playwright/test';
import { NOVO, semearPersonagem } from '../helpers.mjs';
import { abrirSite, assentar } from './helpers-regras.mjs';

test.use({ hasTouch: true });

const registro = (pastas, fichas) => ({
  versao: 1,
  pastas: pastas.map((nome) => ({ id: nome, nome })),
  fichas,
  ordem: { criterio: 'nome', invertida: false },
  atualizado_em: '2026-01-01T00:00:00.000Z',
});

/** Abre Personagens com as fichas e as pastas dadas. */
async function abrir(context, { fichas = ['Ana', 'Bia'], pastas = ['Um', 'Dois'], abertas = [] } = {}) {
  const lado = await abrirSite(context);
  for (const nome of fichas) await semearPersonagem(lado.page, { nome, classe: 'Guerreiro' }, nome);
  await lado.page.evaluate(({ reg, abertas }) => {
    localStorage.setItem('dnd_pastas', JSON.stringify(reg));
    localStorage.setItem('dnd_pastas_abertas', JSON.stringify(abertas));
  }, { reg: registro(pastas, {}), abertas });
  await lado.page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  return lado;
}

const titulo = (page, nome) => page.locator(`details[data-pasta-id="${nome}"] > summary`);
const ficha = (page, nome) => page.locator(`.char-card[data-id="${nome}"]`);
const pastaDaFicha = (page, nome) => ficha(page, nome).locator('xpath=ancestor::*[@data-pasta-id]');
const ordemPastas = (page) => page.locator('details.pasta').evaluateAll((els) => els.map((e) => e.dataset.pastaId));

/** Centro do elemento na janela. */
async function centro(locator) {
  const b = await locator.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Arrasta com o mouse, da alça até o ponto. */
async function arrastarMouse(page, alca, destino) {
  const de = await centro(alca);
  await page.mouse.move(de.x, de.y);
  await page.mouse.down();
  await page.mouse.move(destino.x, destino.y, { steps: 8 });
  await page.mouse.up();
}

/** Arrasta com o dedo, pelo protocolo do navegador (gera rolagem e pointercancel reais). */
async function arrastarToque(page, de, destino) {
  const cdp = await page.context().newCDPSession(page);
  const toque = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await toque('touchStart', de);
  for (let i = 1; i <= 10; i++) {
    await toque('touchMove', { x: de.x + (destino.x - de.x) * i / 10, y: de.y + (destino.y - de.y) * i / 10 });
  }
  await toque('touchEnd');
  await cdp.detach();
}

const MODOS = {
  mouse: (page, alca, destino) => arrastarMouse(page, alca, destino),
  toque: async (page, alca, destino) => arrastarToque(page, await centro(alca), destino),
};

for (const [modo, arrastar] of Object.entries(MODOS)) {
  test(`${modo}: ficha entra em pasta fechada ou aberta, sai para "Sem pasta" e volta se solta fora`, async ({ context }) => {
    const { page, erros } = await abrir(context, { abertas: ['Dois'] });
    const alca = (nome) => ficha(page, nome).locator('[data-ficha-alca]');

    await arrastar(page, alca('Ana'), await centro(titulo(page, 'Um')));
    await expect(pastaDaFicha(page, 'Ana')).toHaveAttribute('data-pasta-id', 'Um');

    await arrastar(page, alca('Bia'), await centro(titulo(page, 'Dois')));
    await expect(pastaDaFicha(page, 'Bia')).toHaveAttribute('data-pasta-id', 'Dois');

    await arrastar(page, alca('Bia'), await centro(page.locator('.pasta-solta h3')));
    await expect(pastaDaFicha(page, 'Bia')).toHaveAttribute('data-pasta-id', '');

    await arrastar(page, alca('Bia'), { x: 5, y: 5 });
    await expect(pastaDaFicha(page, 'Bia')).toHaveAttribute('data-pasta-id', '');
    await expect(page.locator('.arrastar-clone, .arrastar-origem, .arrastar-alvo')).toHaveCount(0);
    await expect(page).toHaveURL(/#personagens$/);
    expect(erros, erros.join('; ')).toEqual([]);
  });

  test(`${modo}: pasta solta sobre outra troca a ordem; "Sem pasta" não se move`, async ({ context }) => {
    const { page } = await abrir(context);
    await expect(page.locator('.pasta-solta [data-pasta-alca]')).toHaveCount(0);

    await arrastar(page, titulo(page, 'Dois').locator('[data-pasta-alca]'), await centro(titulo(page, 'Um')));
    expect(await ordemPastas(page)).toEqual(['Dois', 'Um']);

    await arrastar(page, titulo(page, 'Dois').locator('[data-pasta-alca]'), await centro(page.locator('.pasta-solta h3')));
    expect(await ordemPastas(page)).toEqual(['Dois', 'Um']);
    await expect(page.locator('details.pasta[open]')).toHaveCount(0);
  });
}

const MUITAS = Array.from({ length: 14 }, (_, i) => `F${String(i).padStart(2, '0')}`);

test('390px: o dedo sobre o cartão rola a página sem arrastar; a alça perto da borda rola sozinha', async ({ context }) => {
  const { page } = await abrir(context, { fichas: MUITAS });
  await page.setViewportSize({ width: 390, height: 700 });
  const rolagem = () => page.evaluate(() => window.scrollY);

  const nome = await centro(ficha(page, 'F01').locator('.char-nome'));
  await arrastarToque(page, nome, { x: nome.x, y: nome.y - 250 });
  await expect.poll(rolagem).toBeGreaterThan(50);
  await expect(page.locator('.arrastar-clone')).toHaveCount(0);
  await expect(page).toHaveURL(/#personagens$/);

  await page.evaluate(() => window.scrollTo(0, 0));
  const alca = await centro(ficha(page, 'F00').locator('[data-ficha-alca]'));
  await page.mouse.move(alca.x, alca.y);
  await page.mouse.down();
  await page.mouse.move(alca.x, 690, { steps: 5 });
  await expect.poll(rolagem).toBeGreaterThan(200);
  await page.mouse.up();
  await expect(page.locator('.arrastar-clone')).toHaveCount(0);
});

test('toque cancelado remove o clone e não move a ficha', async ({ context }) => {
  const { page } = await abrir(context);
  const de = await centro(ficha(page, 'Ana').locator('[data-ficha-alca]'));
  const cdp = await page.context().newCDPSession(page);
  const toque = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });

  await toque('touchStart', de);
  await toque('touchMove', await centro(titulo(page, 'Um')));
  await expect(page.locator('.arrastar-clone')).toHaveCount(1);
  await toque('touchCancel');

  await expect(page.locator('.arrastar-clone, .arrastar-origem, .arrastar-alvo')).toHaveCount(0);
  await expect(pastaDaFicha(page, 'Ana')).toHaveAttribute('data-pasta-id', '');
});

test('mouse: desistir do arraste sobre o próprio item não abre a ficha nem a pasta', async ({ context }) => {
  const { page } = await abrir(context);
  const alcaFicha = ficha(page, 'Ana').locator('[data-ficha-alca]');
  await arrastarMouse(page, alcaFicha, await centro(ficha(page, 'Ana').locator('.char-nome')));
  await expect(page).toHaveURL(/#personagens$/);

  const alcaPasta = titulo(page, 'Um').locator('[data-pasta-alca]');
  await arrastarMouse(page, alcaPasta, await centro(titulo(page, 'Um').locator('.pasta-nome')));
  await expect(page.locator('details.pasta[open]')).toHaveCount(0);

  // O clique seguinte continua valendo.
  await titulo(page, 'Um').locator('.pasta-nome').click();
  await expect(page.locator('details.pasta[open]')).toHaveCount(1);
});
