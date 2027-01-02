// Tela Personagens no computador: a partir de 1.100 px, 1.160 px de largura e fichas em duas colunas (1440 x 900).
import { test, expect } from '@playwright/test';
import { NOVO, semearPersonagem } from '../helpers.mjs';
import { abrirSite, assentar } from './helpers-regras.mjs';

test.use({ viewport: { width: 1440, height: 900 } });

const NOME_LONGO = 'A'.repeat(60);
const FICHAS = ['Ana', 'Bia', 'Caio', 'Duda', NOME_LONGO];
const REGISTRO = {
  versao: 1,
  pastas: [{ id: 'old', nome: 'Old' }, { id: 'um', nome: 'Um' }],
  fichas: { Caio: 'old', Duda: 'old', [NOME_LONGO]: 'um' },
  ordem: { criterio: 'nome', invertida: false },
  atualizado_em: '2026-01-01T00:00:00.000Z',
};

/** Abre Personagens com as pastas abertas: duas fichas soltas, duas em "Old" e uma em "Um". */
async function abrir(context) {
  const lado = await abrirSite(context);
  for (const nome of FICHAS) await semearPersonagem(lado.page, { nome, classe: 'Guerreiro' }, nome);
  await lado.page.evaluate((registro) => {
    localStorage.setItem('dnd_pastas', JSON.stringify(registro));
    localStorage.setItem('dnd_pastas_abertas', JSON.stringify(['old', 'um']));
  }, REGISTRO);
  await lado.page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  return lado;
}

/** Card da ficha. */
const ficha = (page, id) => page.locator(`.char-card[data-id="${id}"]`);
/** Posição e largura do elemento na janela. */
const caixa = (locator) => locator.boundingBox();
/** Largura que passa da janela. */
const sobraLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** Largura do contêiner da tela. */
const larguraConteudo = async (page) => (await caixa(page.locator('#app-content'))).width;

/** Elementos da lista com texto cortado ou fora da janela. */
const cortados = (page) => page.evaluate(() => {
  const alvos = document.querySelectorAll('.personagens-titulo, .personagens-titulo *, .pasta > summary, .pasta > summary *, .char-card, .char-card *');
  return [...alvos]
    .filter((el) => el.getClientRects().length && (
      (el.clientWidth && el.scrollWidth > el.clientWidth + 1) || el.getBoundingClientRect().right > window.innerWidth + 1))
    .map((el) => `${el.className || el.tagName}: ${el.textContent.trim().slice(0, 30)}`);
});

/** Confere duas fichas na mesma linha, a segunda à direita da primeira. */
async function conferirMesmaLinha(page, esquerda, direita) {
  const a = await caixa(ficha(page, esquerda));
  const b = await caixa(ficha(page, direita));
  expect(Math.abs(a.y - b.y), `${esquerda} e ${direita} no mesmo topo`).toBeLessThanOrEqual(1);
  expect(a.x + a.width, `${direita} à direita de ${esquerda}`).toBeLessThanOrEqual(b.x);
  expect(Math.abs(a.width - b.width), 'colunas iguais').toBeLessThanOrEqual(2);
}

test('1440 px: 1.160 px e duas colunas, também na pasta aberta; ficha sozinha não estica', async ({ context }) => {
  const { page, erros } = await abrir(context);
  for (const seletor of ['#app-content', '#rodape-atribuicao']) {
    const { width } = await caixa(page.locator(seletor));
    expect(Math.abs(width - 1160), `${seletor} mede ${width}`).toBeLessThanOrEqual(2);
  }
  await conferirMesmaLinha(page, 'Ana', 'Bia');
  await conferirMesmaLinha(page, 'Caio', 'Duda');
  expect((await caixa(ficha(page, NOME_LONGO))).width).toBeLessThan(600);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('1099 px fica com uma coluna; 1.100 e 1.440 px sem rolagem lateral nem texto cortado', async ({ context }) => {
  const { page, erros } = await abrir(context);
  await page.setViewportSize({ width: 1099, height: 900 });
  expect(await larguraConteudo(page)).toBeLessThanOrEqual(800);
  const ana = await caixa(ficha(page, 'Ana'));
  const bia = await caixa(ficha(page, 'Bia'));
  expect(bia.y).toBeGreaterThanOrEqual(ana.y + ana.height);
  expect(Math.abs(bia.x - ana.x)).toBeLessThanOrEqual(1);

  for (const width of [1100, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await conferirMesmaLinha(page, 'Ana', 'Bia');
    expect(await sobraLateral(page), `rolagem lateral em ${width}`).toBeLessThanOrEqual(0);
    expect(await cortados(page), `texto cortado em ${width}`).toEqual([]);
  }
  expect(erros, erros.join('; ')).toEqual([]);
});

test('arrastar pela alça a ficha da segunda coluna para a pasta Old a move', async ({ context }) => {
  const { page, erros } = await abrir(context);
  await conferirMesmaLinha(page, 'Ana', 'Bia');
  const alca = await caixa(ficha(page, 'Bia').locator('[data-ficha-alca]'));
  const titulo = await caixa(page.locator('details[data-pasta-id="old"] > summary'));
  await page.mouse.move(alca.x + alca.width / 2, alca.y + alca.height / 2);
  await page.mouse.down();
  await page.mouse.move(titulo.x + titulo.width / 2, titulo.y + titulo.height / 2, { steps: 8 });
  await page.mouse.up();

  await expect(page.locator('details[data-pasta-id="old"] .char-card[data-id="Bia"]')).toHaveCount(1);
  await expect(page.locator('.arrastar-clone, .arrastar-origem, .arrastar-alvo')).toHaveCount(0);
  await expect(page).toHaveURL(/#personagens$/);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('tela inicial, Mesas e ficha mantêm a largura de antes', async ({ context }) => {
  const { page, erros } = await abrir(context);
  const telas = [
    ['#home', '#btn-area-personagens', 800],
    ['#campanhas', '#header-titulo:has-text("Mesas")', 800],
    ['#ficha/Ana', '#card-identidade', 1160],
    // Depois de uma ficha, a inicial volta aos 800 px.
    ['#home', '#btn-area-personagens', 800],
  ];
  for (const [rota, pronto, largura] of telas) {
    await page.evaluate((hash) => { location.hash = hash; }, rota);
    await page.locator(pronto).first().waitFor({ state: 'attached' });
    await assentar(page);
    await expect.poll(() => larguraConteudo(page), { message: rota }).toBe(largura);
    expect((await caixa(page.locator('#rodape-atribuicao'))).width, `rodapé em ${rota}`).toBe(largura);
  }
  expect(erros, erros.join('; ')).toEqual([]);
});
