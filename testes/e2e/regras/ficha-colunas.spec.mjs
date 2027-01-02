// ============================================================
// Duas colunas da ficha a partir de 1.100 px: atributos e perícias à
// direita, acompanhando a rolagem quando cabem na janela.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirBlocosRecursos, abrirFicha, assentar, clicarSeletorFicha } from './helpers-regras.mjs';

const item = (nome, tipo, equipado, dados) => ({ nome, tipo, quantidade: 1, equipado, descricao: '', dados });
const INVENTARIO = [
  item('Adaga', 'arma', true, { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante', propriedades: 'Acuidade, Leve', peso: '0,5 kg' }),
  item('Armadura de Couro', 'armadura', true, { ca: '11 + Des', peso: '5 kg' }),
  ...['Corda', 'Tocha', 'Rações', 'Odre', 'Saco de Dormir', 'Poção de Cura'].map((n) => item(n, 'equipamento', false, { peso: '1 kg' })),
];
const BASE = {
  xp: 0, especie: 'Humano', atributos: ATRIBUTOS_REGRAS, inventario: INVENTARIO,
  pericias_proficientes: ['Atletismo', 'História'], pv_max: 50, pv_atual: 50,
};
const GUERREIRO = { ...BASE, classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8 };
const CLERIGO_MAGO = {
  ...BASE, classe: 'Clérigo', nivel: 10, schema_versao: 2,
  classes: [{ classe: 'Clérigo', subclasse: 'Domínio da Vida', nivel: 5, ordem: 0 }, { classe: 'Mago', subclasse: 'Evocador', nivel: 5, ordem: 1 }],
};
const MAGO20 = { ...BASE, classe: 'Mago', subclasse: 'Evocador', nivel: 20 };
const DRUIDA = { ...BASE, classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 5, recursos: { druida: { formas_conhecidas: ['Lobo'] } } };

/** Abre a ficha no tamanho pedido e espera a faixa de atalhos. */
async function ficha(context, campos, id, width = 1440, height = 900) {
  const lado = await abrirFicha(context, campos, id);
  await lado.page.setViewportSize({ width, height });
  await assentar(lado.page).catch(() => {});
  await expect(lado.page.locator('#ficha-atalhos')).toBeVisible();
  return lado;
}

/** Falha se houve erro de console ou de página. */
function semErros(erros) {
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
}

/** Retângulo do primeiro elemento do seletor, em coordenadas da janela. */
const caixa = (page, seletor) => page.locator(seletor).first().evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width };
});

/** Rola a página até o seletor ficar no alto, sem animação. */
const rolarAte = (page, seletor) => page.locator(seletor).first().evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'start' }));

const lateral = (page) => page.locator('.ficha-lateral');
const atalho = (page, chave) => page.locator(`#ficha-atalhos [data-atalho-ficha="${chave}"]`);
const ULTIMA_PERICIA = '#card-pericias .pericia-item >> nth=-1';

test('1440 x 900: coluna de 400 px à direita, que continua à vista no inventário', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'colunas-fixa');
  const turno = await caixa(page, '.ficha-turno');
  const coluna = await caixa(page, '.ficha-lateral');
  expect(coluna.left).toBeGreaterThanOrEqual(turno.right);
  expect(Math.round(coluna.width)).toBe(400);
  expect(Math.round(coluna.top)).toBe(Math.round(turno.top));
  expect(Math.round(coluna.right - turno.left)).toBe(1128);
  expect(Math.round((await caixa(page, '.ficha-atalhos-botoes')).width)).toBe(1160);
  await expect(lateral(page)).toHaveClass(/lateral-fixa/);

  const linhas = await page.locator('#card-atributos .atributo-box').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  expect(linhas).toBe(2);
  await expect(page.locator('#card-pericias .pericia-atributo-tag').first()).toBeHidden();
  const colunasPericias = await page.locator('#card-pericias .pericia-item').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
  expect(colunasPericias).toBe(2);

  await rolarAte(page, '#secao-inventario');
  const faixa = (await caixa(page, '#ficha-atalhos')).bottom;
  expect((await caixa(page, '#card-atributos')).top).toBeGreaterThanOrEqual(faixa);
  const ultima = await caixa(page, ULTIMA_PERICIA);
  expect(ultima.top).toBeGreaterThanOrEqual(faixa);
  expect(ultima.bottom).toBeLessThanOrEqual(900);
  semErros(erros);
});

/** Rola até o fim e confere coluna abaixo da faixa, inteira na janela e sem cobrir o rodapé. */
async function conferirFimDaPagina(page, altura) {
  await expect(lateral(page)).toHaveClass(/lateral-fixa/);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const faixa = (await caixa(page, '#ficha-atalhos')).bottom;
  expect((await caixa(page, '#card-atributos')).top).toBeGreaterThanOrEqual(faixa);
  expect((await caixa(page, ULTIMA_PERICIA)).bottom).toBeLessThanOrEqual(altura);
  const coluna = await caixa(page, '.ficha-lateral');
  for (const texto of await page.locator('#rodape-atribuicao p').all()) {
    expect(await texto.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(coluna.left);
  }
  expect(Math.round((await caixa(page, '#rodape-atribuicao p')).left)).toBe(Math.round((await caixa(page, '.ficha-turno')).left));
}

for (const altura of [900, 950]) {
  test(`1440 x ${altura}, no fim da página: coluna abaixo da faixa e sem cobrir o rodapé`, async ({ context }) => {
    const { page, erros } = await ficha(context, GUERREIRO, `colunas-fim-${altura}`, 1440, altura);
    await conferirFimDaPagina(page, altura);

    // Coluna esquerda mais baixa que a direita.
    await page.addStyleTag({ content: '.ficha-resto { display: none; }' });
    const alturas = await page.evaluate(() => ['.ficha-turno', '.ficha-lateral'].map((s) => document.querySelector(s).offsetHeight));
    expect(alturas[0]).toBeLessThan(alturas[1]);
    await conferirFimDaPagina(page, altura);
    semErros(erros);
  });
}

for (const [classe, subclasse] of [['Guerreiro', 'Campeão'], ['Mago', 'Evocador']]) {
  test(`1440 x 900: Pequenino ${classe}, com selo no alto dos atributos, ainda fixa a coluna`, async ({ context }) => {
    const { page } = await ficha(context, { ...GUERREIRO, classe, subclasse, especie: 'Pequenino' }, 'colunas-pequenino');
    await expect(page.locator('#card-atributos .badge', { hasText: 'Sorte' })).toBeVisible();
    await expect(lateral(page)).toHaveClass(/lateral-fixa/);
  });
}

test('1440 x 600: a coluna rola com a página e a última perícia é alcançável', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'colunas-baixa', 1440, 600);
  await expect(lateral(page)).toBeVisible();
  await expect(lateral(page)).not.toHaveClass(/lateral-fixa/);
  await page.locator(ULTIMA_PERICIA).evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await expect(page.locator(ULTIMA_PERICIA)).toBeInViewport({ ratio: 1 });
  semErros(erros);
});

test('a coluna passa a acompanhar ou deixa de acompanhar quando ela ou a janela muda', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'colunas-muda');
  const resumo = page.locator('#card-pericias summary');
  await expect(lateral(page)).toHaveClass(/lateral-fixa/);
  await page.setViewportSize({ width: 1440, height: 600 });
  await expect(lateral(page)).not.toHaveClass(/lateral-fixa/);
  await resumo.click();
  await expect(lateral(page)).toHaveClass(/lateral-fixa/);
  await resumo.click();
  await expect(lateral(page)).not.toHaveClass(/lateral-fixa/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(lateral(page)).toHaveClass(/lateral-fixa/);

  // Redesenho: o observador passa para a coluna nova.
  await page.evaluate(async () => {
    const { renderFichaCompleta } = await import(new URL('./js/sheet/ficha.js', location.href).href);
    renderFichaCompleta();
    renderFichaCompleta();
  });
  await expect(lateral(page)).toHaveClass(/lateral-fixa/);
  await page.setViewportSize({ width: 1440, height: 600 });
  await expect(lateral(page)).not.toHaveClass(/lateral-fixa/);
  semErros(erros);
});

test('sem atalho Perícias em duas colunas; em 1099 px, uma coluna com o atalho', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'colunas-atalhos', 1099, 900);
  // Navegador sem checkVisibility (Safari anterior ao 17.4).
  await page.evaluate(() => { delete Element.prototype.checkVisibility; });
  await expect(atalho(page, 'pericias')).toBeVisible();
  expect((await caixa(page, '.ficha-lateral')).left).toBe((await caixa(page, '.ficha-turno')).left);
  await atalho(page, 'pericias').click();
  await expect(atalho(page, 'pericias')).toHaveAttribute('aria-current', 'true');

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(atalho(page, 'pericias')).toBeHidden();
  await expect(atalho(page, 'pericias')).not.toHaveAttribute('aria-current', 'true');

  // Em 600 px de altura a coluna rola com a página, e Perícias passa por baixo da faixa.
  for (const height of [900, 600]) {
    await page.setViewportSize({ width: 1440, height });
    const marcas = await page.evaluate(async () => {
      const vistas = new Set();
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 100) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        vistas.add(document.querySelector('#ficha-atalhos [aria-current="true"]')?.dataset.atalhoFicha);
      }
      return [...vistas];
    });
    expect(marcas, `${height} px`).toEqual(['combate', 'tracos', 'itens']);
  }
  semErros(erros);
});

test('390 px: blocos na ordem de sempre', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'colunas-ordem', 390, 844);
  const titulos = (await page.locator('#app-content .card h2, #app-content .card h3.card-title').allTextContents()).map((t) => t.trim());
  const posicoes = ['Ataques', 'Atributos e salvaguardas', 'Perícias', 'Traços e talentos', 'Inventário'].map((t) => titulos.indexOf(t));
  expect(posicoes, titulos.join(' | ')).not.toContain(-1);
  expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
  expect((await caixa(page, '#card-combate')).top).toBeLessThan((await caixa(page, '#card-atributos')).top);
  semErros(erros);
});

/** Conta em `window.__contagem` os ouvintes de resize da janela e os ResizeObserver ligados. */
function contarOuvintes() {
  const ouvintes = new Set();
  const observadores = new Set();
  const { addEventListener, removeEventListener } = window;
  window.addEventListener = function (tipo, fn, ...resto) {
    if (tipo === 'resize') ouvintes.add(fn);
    return addEventListener.call(this, tipo, fn, ...resto);
  };
  window.removeEventListener = function (tipo, fn, ...resto) {
    if (tipo === 'resize') ouvintes.delete(fn);
    return removeEventListener.call(this, tipo, fn, ...resto);
  };
  window.ResizeObserver = class extends window.ResizeObserver {
    observe(...args) { observadores.add(this); super.observe(...args); }
    disconnect() { observadores.delete(this); super.disconnect(); }
  };
  window.__contagem = () => ({ resize: ouvintes.size, observadores: observadores.size });
}

test('sair da ficha tira o layout dela e desliga observador e ouvintes', async ({ context }) => {
  await context.addInitScript(contarOuvintes);
  const { page, erros } = await ficha(context, GUERREIRO, 'colunas-saida');
  const contagem = () => page.evaluate(() => window.__contagem());
  expect(Math.round((await caixa(page, '#app-content')).width)).toBe(1160);
  const aberta = await contagem();
  expect(aberta.observadores).toBe(1);
  await page.evaluate(async () => {
    const { renderFichaCompleta } = await import(new URL('./js/sheet/ficha.js', location.href).href);
    for (let i = 0; i < 3; i++) renderFichaCompleta();
  });
  expect(await contagem()).toEqual(aberta);

  await page.locator('#btn-voltar').click();
  await expect(page.locator('#header-titulo')).toContainText('Personagens');
  // A lista tem largura própria de 1.160 px; a classe é o que marca o layout da ficha.
  await expect(page.locator('html')).not.toHaveClass(/ficha-aberta/);
  const saida = await contagem();
  // Página recarregada fora da ficha: a contagem de quem nunca a abriu.
  await page.reload();
  await assentar(page);
  await expect(page.locator('#header-titulo')).toContainText('Personagens');
  const antes = await contagem();
  expect(antes.observadores).toBe(0);
  expect(saida).toEqual(antes);
  // Os dois da ficha: coluna e faixa de atalhos.
  expect(aberta.resize).toBe(antes.resize + 2);
  semErros(erros);
});

for (const [rotulo, campos] of [['Guerreiro 8', GUERREIRO], ['Clérigo 5 / Mago 5', CLERIGO_MAGO], ['Mago 20', MAGO20], ['Druida em Forma Selvagem', DRUIDA]]) {
  test(`${rotulo}: sem rolagem lateral de 320 a 1440 px`, async ({ context }) => {
    const { page, erros } = await ficha(context, campos, `colunas-larguras-${rotulo.replace(/\W+/g, '-').toLowerCase()}`);
    if (campos === DRUIDA) {
      await abrirBlocosRecursos(page);
      await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-confirmar-forma-selvagem' });
      await page.locator('[data-familiar-toggle="Lobo"]').click();
      await page.locator('#btn-confirmar-forma-selvagem').click();
      await expect(page.locator('.ficha-turno #card-forma-selvagem')).toContainText('Lobo');
    }
    for (const width of [320, 360, 390, 1099, 1100, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const sobra = await page.evaluate(() => [...document.querySelectorAll('#app-content .card')]
        .filter((c) => c.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((c) => c.id || c.className));
      expect(sobra, `${width} px`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width} px`).toBeLessThanOrEqual(0);
    }
    semErros(erros);
  });
}
