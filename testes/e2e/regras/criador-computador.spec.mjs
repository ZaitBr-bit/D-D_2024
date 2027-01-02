// ============================================================
// Criador no computador: a partir de 1.100 px, 1.160 px de largura e duas
// colunas nos sete passos; abaixo disso, a ordem do celular (1440 x 900).
// ============================================================
import { expect, test } from '@playwright/test';
import { PASSOS, estado, irPara, marcarPrimeiros, preencherAte } from './criador-helpers.mjs';
import { abrirSite, assentar } from './helpers-regras.mjs';

test.use({ viewport: { width: 1440, height: 900 } });

const MAGO = {
  classe: 'Mago', pericias: 2, equip: ['A', 'A'], truques: 3, magias: 6, preparadasMago: 4,
  especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
  iniciado: [{ atributo: 'inteligencia' }],
};

/** Posição e tamanho do primeiro elemento do seletor, na janela. */
const caixa = (page, seletor) => page.locator(seletor).first().evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
});

/** Largura que passa da janela. */
const sobraLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Volta ao topo da página, sem animação. */
const aoTopo = (page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

/** Redimensiona a janela e espera a tela assentar. */
async function redimensionar(page, width, height = 900) {
  await page.setViewportSize({ width, height });
  await assentar(page);
  await aoTopo(page);
}

/** Confere que os seletores aparecem um abaixo do outro, na ordem dada. */
async function conferirOrdem(page, seletores) {
  let anterior = { bottom: -Infinity };
  for (const seletor of seletores) {
    const atual = await caixa(page, seletor);
    expect(atual.top, `${seletor} abaixo do bloco anterior`).toBeGreaterThanOrEqual(anterior.bottom - 1);
    anterior = atual;
  }
}

/** Confere largura de 1.160 px, colunas lado a lado no mesmo topo e nada de rolagem lateral. */
async function conferirColunas(page, passo) {
  await aoTopo(page);
  for (const seletor of ['#app-content', '.wizard-steps-sticky', '.wizard-nav-inner', '#criador-falta', '#rodape-atribuicao']) {
    const { width } = await caixa(page, seletor);
    expect(Math.abs(width - 1160), `passo ${passo}: ${seletor} mede ${width}`).toBeLessThanOrEqual(2);
  }
  const principal = await caixa(page, '.criador-principal');
  const lateral = await caixa(page, '.criador-lateral');
  expect(Math.abs(principal.top - lateral.top), `passo ${passo}: topos`).toBeLessThanOrEqual(2);
  expect(principal.right, `passo ${passo}: colunas sem sobreposição`).toBeLessThanOrEqual(lateral.left);
  if (passo < 3) {
    const trocar = await caixa(page, '.criador-trocar');
    expect(trocar.top, `passo ${passo}: Trocar abaixo da escolha`).toBeGreaterThanOrEqual(principal.bottom - 1);
    expect(trocar.right, `passo ${passo}: Trocar à esquerda`).toBeLessThanOrEqual(lateral.left);
  }
}

test('os sete passos têm 1.160 px e duas colunas no mesmo topo', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 6);
  for (let passo = 0; passo <= 6; passo++) {
    await irPara(page, passo);
    await conferirColunas(page, passo);
    expect(await sobraLateral(page), `passo ${passo} a 1440 px`).toBeLessThanOrEqual(0);
    await redimensionar(page, 1100);
    expect(await sobraLateral(page), `passo ${passo} a 1100 px`).toBeLessThanOrEqual(0);
    const principal = await caixa(page, '.criador-principal');
    expect(principal.right).toBeLessThanOrEqual((await caixa(page, '.criador-lateral')).left);
    await redimensionar(page, 1440);
  }
  expect(erros).toEqual([]);
});

test('sem classe escolhida a grade ocupa a largura toda', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await page.locator('#grid-classes').waitFor();
  expect(Math.abs((await caixa(page, '#grid-classes')).width - 1128)).toBeLessThanOrEqual(2);
  await expect(page.locator('.criador-colunas')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('Magias: 4 cards por linha e "Escolhidas" fixa ao lado, com o detalhe no nome', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 4);
  await irPara(page, 5);
  const cards = page.locator('#magias-lista .opcao-card');
  await cards.first().waitFor();
  await aoTopo(page);
  const topos = await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(topos.filter((t) => t === topos[0])).toHaveLength(4);
  expect(Math.round((await caixa(page, '#magias-escolhidas')).width)).toBe(320);

  const nome = await page.locator('#magias-lista [data-magia-nome]').first().getAttribute('data-magia-nome');
  await marcarPrimeiros(page, '#magias-lista [data-magia-nome]', '[data-creator-check]', 1);
  const escolhida = page.locator(`#magias-escolhidas [data-magia-info="${nome}"]`);
  await expect(escolhida).toBeVisible();

  await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }));
  const trilha = await caixa(page, '.wizard-steps-sticky');
  const fixa = await caixa(page, '#magias-escolhidas');
  expect(fixa.top).toBeGreaterThanOrEqual(trilha.bottom);
  expect(fixa.top).toBeLessThanOrEqual(trilha.bottom + 16);

  await escolhida.click();
  await expect(page.locator('#modal-titulo')).toHaveText(nome);
  expect(erros).toEqual([]);
});

test('cada passo cabe em até 1,5 tela com os blocos fechados', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  for (let passo = 0; passo <= 6; passo++) {
    await irPara(page, passo);
    await PASSOS[passo](page, MAGO);
    await aoTopo(page);
    await expect(page.locator('#wizard-content details[open]')).toHaveCount(0);
    let altura = await page.evaluate(() => document.documentElement.scrollHeight);
    // A lista de magias fica fora da conta.
    if (passo === 5) altura -= (await caixa(page, '#magias-painel')).height;
    expect(altura, `passo ${passo}`).toBeLessThanOrEqual(900 * 1.5);
  }
  expect(erros).toEqual([]);
});

test('abaixo de 1.100 px volta a uma coluna, sem perder escolhas e na ordem do celular', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 5);

  const magias = ['#tabs-magias', '#busca-magia', '#magias-painel'];
  let antes = await estado(page);
  await redimensionar(page, 1099);
  await expect(page.locator('#magias-escolhidas')).toBeHidden();
  await expect(page.locator('.criador-colunas')).toHaveCSS('display', 'block');
  await redimensionar(page, 390, 844);
  await conferirOrdem(page, magias);
  expect(await sobraLateral(page)).toBeLessThanOrEqual(0);
  expect(await estado(page)).toBe(antes);

  await redimensionar(page, 1440);
  await irPara(page, 4);
  antes = await estado(page);
  await redimensionar(page, 1099);
  await expect(page.locator('.criador-colunas')).toHaveCSS('display', 'block');
  await redimensionar(page, 390, 844);
  await conferirOrdem(page, ['#equip-classe-A', '#equip-antecedente-A', '.equip-leva', '[data-details-id="criador-comprar"]']);
  expect(await sobraLateral(page)).toBeLessThanOrEqual(0);
  expect(await estado(page)).toBe(antes);

  await redimensionar(page, 1440);
  await irPara(page, 2);
  await redimensionar(page, 390, 844);
  await conferirOrdem(page, ['.selecao-resumo', '#antecedente-distribuicao', '.escolha-dados', '.escolha-trocar']);
  expect(erros).toEqual([]);
});

test('a largura nova vale só para a criação na tela', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 3);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.criador-colunas')).toHaveCSS('display', 'block');
  await page.emulateMedia({ media: 'screen' });
  await page.goto(new URL('#', page.url()).href);
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  expect(Math.round((await caixa(page, '#app-content')).width)).toBe(800);
  expect(Math.round((await caixa(page, '#rodape-atribuicao')).width)).toBe(800);
  expect(erros).toEqual([]);
});

/** Textos que saem da própria caixa pelos lados, nos elementos do seletor. */
const textosCortados = (page, seletor) => page.locator(seletor).evaluateAll((caixas) => caixas.flatMap((caixa) => {
  const limite = caixa.getBoundingClientRect();
  const textos = document.createTreeWalker(caixa, NodeFilter.SHOW_TEXT);
  const fora = [];
  for (let no = textos.nextNode(); no; no = textos.nextNode()) {
    // Opção de lista suspensa não é desenhada na caixa.
    if (!no.textContent.trim() || no.parentElement.closest('option')) continue;
    const faixa = document.createRange();
    faixa.selectNodeContents(no);
    const sai = [...faixa.getClientRects()].some((r) => r.left < limite.left - 0.5 || r.right > limite.right + 0.5);
    if (sai) fora.push(`${no.textContent.trim()} (caixa de ${Math.round(limite.width)} px)`);
  }
  for (const parte of caixa.querySelectorAll('.selo-fonte, button, input, select')) {
    const r = parte.getBoundingClientRect();
    if (r.width && (r.left < limite.left - 0.5 || r.right > limite.right + 0.5)) fora.push(`${parte.className} (caixa de ${Math.round(limite.width)} px)`);
  }
  return fora;
}));

/** Confere a 1.100 e 1.440 px que os textos ficam inteiros dentro das caixas do seletor. */
async function conferirInteiros(page, seletor) {
  await page.locator(seletor).first().waitFor();
  for (const largura of [1100, 1440]) {
    await redimensionar(page, largura);
    expect.soft(await textosCortados(page, seletor), `${seletor} a ${largura} px`).toEqual([]);
  }
}

test('"Trocar": nome e selo inteiros nos cards de Classe, Espécie e Antecedente', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 2);
  for (const [passo, tipo] of [[0, 'classe'], [1, 'especie'], [2, 'antecedente']]) {
    await irPara(page, passo);
    await page.locator(`details[data-details-id="criador-trocar-${tipo}"] > summary`).click();
    await conferirInteiros(page, '.criador-trocar .opcao-card');
    await conferirInteiros(page, '.criador-lateral .card-info');
  }
  expect(erros).toEqual([]);
});

test('colunas de Atributos, Equipamento e Detalhes não cortam texto', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 5);
  await irPara(page, 3);
  for (const metodo of ['pointbuy', 'rolagem']) {
    await page.locator(`[name="attr-mode"][value="${metodo}"]`).check();
    if (metodo === 'rolagem') await page.locator('#btn-rolar-todos').click();
    await conferirInteiros(page, '.atributo-box');
  }
  await irPara(page, 4);
  await conferirInteiros(page, '.equip-leva, .equip-leva .inv-item, .equip-opcao, .equip-comprar');
  await page.locator('details[data-details-id="criador-comprar"] > summary').click();
  await conferirInteiros(page, '.equip-comprar');
  await irPara(page, 6);
  for (const resumo of await page.locator('.det-bloco > summary').all()) await resumo.click();
  await conferirInteiros(page, '.det-bloco, .det-alinhamentos .opcao-card, .det-conferir-linha, .det-idioma');
  expect(erros).toEqual([]);
});
