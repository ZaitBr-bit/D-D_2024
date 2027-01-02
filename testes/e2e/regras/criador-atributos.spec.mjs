// ============================================================
// Criador: passo Atributos compacto (390 px): caixas com a conta visível,
// método em barra e perícias da classe em cards.
// ============================================================
import { expect, test } from '@playwright/test';
import { estado, irPara, preencherAte } from './criador-helpers.mjs';
import { abrirSite, assentar, personagemEmCriacao } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const MAGO = { classe: 'Mago', especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'] };
const BARDO = { classe: 'Bardo', especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'] };
const CHAVES = ['forca', 'destreza', 'constituicao', 'inteligencia', 'sabedoria', 'carisma'];
const SUGESTAO_MAGO = [8, 12, 13, 15, 14, 10];

/** Abre a criação e para no passo Atributos com o personagem do roteiro. */
async function abrirAtributos(context, roteiro) {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, roteiro, 2);
  await irPara(page, 3);
  return { page, erros };
}

/** Caixa de um atributo no passo. */
const caixa = (page, chave) => page.locator(`#attr-content .atributo-box[data-key="${chave}"]`);

/** Rádio do método de distribuição. */
const metodo = (page, valor) => page.locator(`[name="attr-mode"][value="${valor}"]`);

/** Card de uma perícia da classe. */
const pericia = (page, nome) => page.locator(`#pericias-content [data-pericia="${nome}"]`);

/** Distância do título das perícias ao topo da página. */
const topoDasPericias = (page) => page.locator('.pericias-cabecalho')
  .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);

/** Valores base e finais do personagem, na ordem da ficha. */
async function atributos(page) {
  const p = await personagemEmCriacao(page);
  return {
    base: CHAVES.map((k) => p.atributos_base[k]),
    final: CHAVES.map((k) => p.atributos[k]),
  };
}

/** Totais esperados: base mais o bônus do roteiro (+2 Inteligência, +1 Constituição). */
const comBonus = (base) => base.map((v, i) => v + [0, 0, 1, 2, 0, 0][i]);

test('cada caixa mostra a conta e o modificador', async ({ context }) => {
  const { page, erros } = await abrirAtributos(context, MAGO);
  await expect(page.locator('#wizard-content h3')).toHaveText('Atributos e perícias');
  await expect(page.locator('.criador-atributos .segmentado span')).toHaveText(['Padrão', 'Pontos', '4d6', 'Manual']);
  await expect(page.locator('.atributos-instrucao'))
    .toHaveText('Distribua 15, 14, 13, 12, 10 e 8. Principal do Mago: Inteligência. O bônus do antecedente já entra na soma.');
  await expect(caixa(page, 'forca').locator('.atributo-mod')).toHaveText('–');
  await expect(caixa(page, 'forca').locator('.atributo-conta')).toHaveText('sem valor');
  await expect(caixa(page, 'inteligencia').locator('.atributo-conta')).toHaveText('sem valor · +2');

  await page.getByRole('button', { name: 'Usar a sugestão para Mago' }).click();
  await expect(caixa(page, 'inteligencia').locator('.atributo-conta')).toHaveText('15 + 2 = 17');
  await expect(caixa(page, 'inteligencia').locator('.atributo-mod')).toHaveText('+3');
  await expect(caixa(page, 'forca').locator('.atributo-conta')).toHaveText('total 8');
  // Ordem da conta: valor, soma e, com nome, o modificador.
  await expect(caixa(page, 'inteligencia').locator('.atributo-modificador')).toHaveText('Modificador +3');
  const topos = await caixa(page, 'inteligencia').locator('.atributo-linha, .atributo-conta, .atributo-modificador')
    .evaluateAll((els) => els.map((el) => [el.classList[0], el.getBoundingClientRect().top]));
  expect(topos.sort((a, b) => a[1] - b[1]).map(([nome]) => nome))
    .toEqual(['atributo-linha', 'atributo-conta', 'atributo-modificador']);
  await expect(caixa(page, 'inteligencia').locator('.atributo-linha')).not.toContainText('+3');
  await expect(caixa(page, 'forca').locator('.atributo-mod')).toHaveText('-1');
  await expect(caixa(page, 'inteligencia')).toHaveClass(/destaque/);

  await metodo(page, 'pointbuy').check();
  await expect(page.locator('.atributos-instrucao')).toHaveText('Pontos restantes: 27 de 27. Principal do Mago: Inteligência. O bônus do antecedente já entra na soma.');
  await expect(caixa(page, 'forca')).toContainText('custo: 0');
  await metodo(page, 'rolagem').check();
  await expect(page.locator('.atributos-instrucao'))
    .toHaveText('Role 4d6 para cada atributo e descarte o menor dado. Principal do Mago: Inteligência. O bônus do antecedente já entra na soma.');
  await expect(page.locator('#btn-dist-sugerida')).toHaveCount(0);
  await metodo(page, 'manual').check();
  await expect(page.locator('.atributos-instrucao')).toHaveText(
    'Digite seus valores (ex.: dados rolados na mesa), de 1 a 20 menos o bônus do antecedente. Principal do Mago: Inteligência. O bônus do antecedente já entra na soma.');
  expect(erros).toEqual([]);
});

test('no método Padrão, as perícias começam até 560 px do topo', async ({ context }) => {
  const { page, erros } = await abrirAtributos(context, MAGO);
  expect(await topoDasPericias(page)).toBeLessThanOrEqual(560);
  await page.locator('#btn-dist-sugerida').click();
  expect(await topoDasPericias(page)).toBeLessThanOrEqual(560);
  expect(erros).toEqual([]);
});

test('perícias da classe em cards: o círculo marca, o nome abre o popup e o limite vale', async ({ context }) => {
  const { page, erros } = await abrirAtributos(context, MAGO);
  await page.locator('#btn-dist-sugerida').click();
  const situacao = page.locator('.pericias-situacao');
  await expect(page.locator('.pericias-cabecalho h4')).toHaveText('Perícias da classe');
  await expect(situacao).toHaveText('0 de 2');
  await expect(page.locator('.pericias-origem'))
    .toHaveText(['Arcanismo e História já vêm do Sábio.', 'Cada perícia soma +2 (bônus de proficiência).']);

  await pericia(page, 'Investigação').locator('.opcao-nome').click();
  await expect(page.locator('#modal-titulo')).toHaveText('Investigação');
  await expect(page.locator('#modal-corpo')).toContainText('Atributo:');
  await expect(pericia(page, 'Investigação')).not.toHaveClass(/selecionada/);
  await page.locator('#modal-overlay .modal-fechar').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();

  await pericia(page, 'Investigação').locator('.opcao-check').click();
  await expect(situacao).toHaveText('1 de 2');
  await expect(page.locator('#criador-falta')).toHaveText('Falta: 1 perícia');

  await pericia(page, 'Intuição').locator('.opcao-check').click();
  await expect(situacao).toHaveText('2 de 2');
  await expect(pericia(page, 'Religião')).toHaveCSS('opacity', '0.5');
  await pericia(page, 'Religião').locator('.opcao-check').click();
  await expect(pericia(page, 'Religião')).not.toHaveClass(/selecionada/);
  await expect(situacao).toHaveText('2 de 2');
  await expect(page.locator('#criador-falta')).toHaveText('Tudo certo neste passo');
  const p = await personagemEmCriacao(page);
  expect([...p.pericias_proficientes].sort()).toEqual(['Arcanismo', 'História', 'Intuição', 'Investigação']);
  // A ordem é a da lista da classe, não a dos cliques: a troca de classe corta o excedente por ela.
  expect(JSON.parse(await estado(page)).escolhas.pericias_classe_sel).toEqual(['Intuição', 'Investigação']);
  expect(erros).toEqual([]);
});

test('cada método guarda os próprios valores, e o personagem segue o método aberto', async ({ context }) => {
  const { page, erros } = await abrirAtributos(context, MAGO);
  await pericia(page, 'Investigação').locator('.opcao-check').click();
  const marcada = await pericia(page, 'Investigação').elementHandle();

  /** Confere o personagem e o modificador da Força no método aberto. */
  const conferir = async (base) => {
    await expect.poll(async () => (await atributos(page)).base).toEqual(base);
    expect((await atributos(page)).final).toEqual(comBonus(base));
    await expect(caixa(page, 'forca').locator('.atributo-conta')).toHaveText(`total ${base[0]}`);
  };

  await page.locator('#btn-dist-sugerida').click();
  await conferir(SUGESTAO_MAGO);

  await metodo(page, 'pointbuy').check();
  for (const chave of ['forca', 'destreza', 'constituicao']) {
    for (let i = 0; i < 7; i++) await page.locator(`[data-pb-key="${chave}"][data-dir="+1"]`).click();
  }
  await expect(page.locator('.atributos-instrucao')).toHaveText('Pontos restantes: 0 de 27. Principal do Mago: Inteligência. O bônus do antecedente já entra na soma.');
  await expect(caixa(page, 'forca')).toContainText('custo: 9');
  const pontos = [15, 15, 15, 8, 8, 8];
  await conferir(pontos);

  await metodo(page, 'rolagem').check();
  await page.locator('#btn-rolar-todos').click();
  await page.locator('[data-rolar-key="forca"]').click();
  await expect(caixa(page, 'forca').locator('.atributo-dado')).toHaveCount(4);
  const rolados = (await atributos(page)).base;
  await conferir(rolados);

  await metodo(page, 'manual').check();
  await page.locator('[data-manual-key="forca"]').fill('11');
  await page.locator('[data-manual-key="forca"]').blur();
  const manual = [11, ...rolados.slice(1)];
  await conferir(manual);

  await metodo(page, 'standard').check();
  await conferir(SUGESTAO_MAGO);
  await expect(page.locator('[data-attr-key="forca"] option:checked')).toHaveText('8');
  await metodo(page, 'pointbuy').check();
  await conferir(pontos);
  await metodo(page, 'rolagem').check();
  await conferir(rolados);
  await expect(caixa(page, 'forca').locator('.atributo-dado')).toHaveCount(4);
  await metodo(page, 'manual').check();
  await conferir(manual);
  await expect(page.locator('[data-manual-key="forca"]')).toHaveValue('11');

  await expect(page.locator('.pericias-situacao')).toHaveText('1 de 2');
  expect(await marcada.evaluate((el) => el.isConnected), 'trocar de método não redesenha as perícias').toBe(true);
  expect(erros).toEqual([]);
});

test('com muitas perícias há busca, e de 360 a 600 px nada é cortado nem rola de lado', async ({ context }) => {
  const { page, erros } = await abrirAtributos(context, BARDO);
  const busca = page.locator('#pericias-content .opcao-busca');
  await expect(busca).toBeVisible();
  const larguraDaLista = await page.locator('#pericias-content .pericias-seletor').evaluate((el) => el.clientWidth);
  expect((await busca.boundingBox()).width, 'a busca ocupa a largura da lista').toBeGreaterThanOrEqual(larguraDaLista - 2);

  /** Nomes e caixas que passam da própria largura, e a sobra lateral da página. */
  const medir = () => page.evaluate(() => {
    const alvos = '.segmentado span, .atributo-box, .atributo-nome, .atributo-linha, .atributo-conta, .atributo-modificador,'
      + ' .opcao-card, .opcao-nome, .pericias-cabecalho';
    const cortados = [...document.querySelectorAll('.criador-atributos')]
      .flatMap((raiz) => [...raiz.querySelectorAll(alvos)])
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.className}: ${el.textContent.trim().slice(0, 30)}`);
    return { cortados, sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });

  for (const width of [600, 540, 481, 390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    for (const valor of ['standard', 'pointbuy', 'rolagem', 'manual']) {
      await metodo(page, valor).check();
      if (valor === 'standard') await page.locator('#btn-dist-sugerida').click();
      if (valor === 'rolagem') await page.locator('#btn-rolar-todos').click();
      await assentar(page);
      await expect(page.locator('#attr-content .atributo-box')).toHaveCount(6);
      expect(await medir(), `${valor} em ${width} px`).toEqual({ cortados: [], sobra: 0 });
    }
  }
  expect(erros).toEqual([]);
});

test('em 320 px, o 4d6 não passa das caixas', async ({ context }) => {
  const { page, erros } = await abrirAtributos(context, MAGO);
  await page.setViewportSize({ width: 320, height: 844 });
  await metodo(page, 'rolagem').check();
  await page.locator('#btn-rolar-todos').click();
  await assentar(page);
  const cortados = await page.locator('#attr-content').evaluate((raiz) => [...raiz.querySelectorAll('.atributo-box, .atributo-linha')]
    .filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent.trim().slice(0, 30)));
  expect(cortados).toEqual([]);
  expect(erros).toEqual([]);
});
