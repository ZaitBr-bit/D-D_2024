// ============================================================
// Issue #127 -- campo "Conjurando como Magia de Círculo" e formulário
// compacto da magia personalizada (seções recolhíveis).
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirFicha, assentar, personagemSalvo, abrirSecoesMagiaCustom, ATRIBUTOS_REGRAS } from './helpers-regras.mjs';

const MAGO_5 = {
  nome: 'Aluno', especie: 'Humano', classe: 'Mago', subclasse: '',
  nivel: 5, xp: 6500, atributos: ATRIBUTOS_REGRAS,
  classes: [{ classe: 'Mago', subclasse: '', nivel: 5, ordem: 0 }], schema_versao: 2,
};

const TEXTO = 'Cada conjurador extra soma 1d6.';

test('#127 criar com "Magia de Círculo": grava, mostra no detalhe e reabre com a seção aberta', async ({ context }) => {
  const { page } = await abrirFicha(context, MAGO_5, 'regras-issue-127');
  await assentar(page).catch(() => {});
  await page.locator('#btn-add-magia-custom').click();
  await assentar(page).catch(() => {});
  await abrirSecoesMagiaCustom(page);
  await page.locator('#mc-nome').fill('Ritual Coletivo');
  await page.locator('#mc-circulo').selectOption('1');
  await page.locator('#mc-escola').selectOption('__personalizado__');
  await page.locator('#mc-escola-personalizada').fill('Evocação');
  await page.locator('#mc-tempo').selectOption('Ação');
  await page.locator('#mc-alcance').fill('18 metros');
  await page.locator('#mc-comp-v').check();
  await page.locator('#mc-duracao').selectOption('__personalizado__');
  await page.locator('#mc-duracao-texto').fill('Instantânea');
  await page.locator('#mc-conjuracao-circulo').fill(TEXTO);
  await page.locator('#btn-salvar-mc').click();
  await assentar(page).catch(() => {});

  expect((await personagemSalvo(page)).magias_customizadas[0].conjuracao_circulo).toBe(TEXTO);

  await page.locator('summary', { hasText: /1º Círculo/ }).first().click().catch(() => {});
  await page.locator('.magia-item[data-magia-custom-index="0"]').first().locator('.magia-nome').click();
  const desc = page.locator('.magia-item.expandida .magia-desc');
  await expect(desc).toContainText('Conjurando como Magia de Círculo.');
  await expect(desc).toContainText('Cada conjurador extra soma');

  await page.locator('[data-editar-magia-custom]').first().click();
  await page.waitForSelector('#mc-nome', { state: 'visible' });
  await expect(page.locator('details.mc-secao[data-mc-secao="textos-extras"]')).toHaveJSProperty('open', true);
  await expect(page.locator('#mc-conjuracao-circulo')).toHaveValue(TEXTO);
});

test('#127 formulário novo: seções nascem fechadas e o essencial fica visível', async ({ context }) => {
  const { page } = await abrirFicha(context, MAGO_5, 'regras-issue-127-compacto');
  await assentar(page).catch(() => {});
  await page.locator('#btn-add-magia-custom').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('#mc-nome')).toBeVisible();
  const secoes = page.locator('details.mc-secao');
  await expect(secoes).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(secoes.nth(i)).toHaveJSProperty('open', false);
});

/** Magia personalizada de círculo 1 já preenchida, com os campos extras dados. */
const magiaCustom = (extra = {}) => ({
  nome: 'Ritual Coletivo', circulo: 1, escola: 'Evocação', tempo_conjuracao: 'Ação', alcance: '18 metros',
  componentes: 'V', duracao: 'Instantânea', ...extra,
});

/** Abre o detalhe da primeira magia personalizada da ficha. */
async function abrirDetalheCustom(page) {
  await page.locator('summary', { hasText: /1º Círculo/ }).first().click().catch(() => {});
  await page.locator('.magia-item[data-magia-custom-index="0"]').first().locator('.magia-nome').click();
}

test('#127 editar magia com valor em cada seção recolhida abre as três seções', async ({ context }) => {
  const { page } = await abrirFicha(context, {
    ...MAGO_5,
    magias_customizadas: [magiaCustom({ descricao: 'Um ritual.', circulo_superior: 'Mais 1d6.', fonte: 'Homebrew' })],
  }, 'regras-issue-127-secoes');
  await assentar(page).catch(() => {});
  await page.locator('summary', { hasText: /1º Círculo/ }).first().click().catch(() => {});
  await page.locator('[data-editar-magia-custom]').first().click();
  await page.waitForSelector('#mc-nome', { state: 'visible' });
  for (const secao of ['descricao', 'textos-extras', 'fonte-classes']) {
    await expect(page.locator(`details.mc-secao[data-mc-secao="${secao}"]`), secao).toHaveJSProperty('open', true);
  }
});

test('#127 magia antiga sem "Magia de Círculo": abre, edita e salva sem gravar o campo vazio', async ({ context }) => {
  const { page } = await abrirFicha(context, { ...MAGO_5, magias_customizadas: [magiaCustom()] }, 'regras-issue-127-legado');
  await assentar(page).catch(() => {});
  await page.locator('summary', { hasText: /1º Círculo/ }).first().click().catch(() => {});
  await page.locator('[data-editar-magia-custom]').first().click();
  await page.waitForSelector('#mc-nome', { state: 'visible' });
  await expect(page.locator('#mc-conjuracao-circulo')).toHaveValue('');
  await page.locator('#mc-nome').fill('Ritual Coletivo II');
  await page.locator('#btn-salvar-mc').click();
  await assentar(page).catch(() => {});
  const salva = (await personagemSalvo(page)).magias_customizadas[0];
  expect(salva.nome).toBe('Ritual Coletivo II');
  expect('conjuracao_circulo' in salva).toBe(false);
});

test('#127 "Magia de Círculo" com HTML aparece como texto, sem criar elemento', async ({ context }) => {
  const perigoso = '<img src=x onerror="window.__xss=1"> texto';
  const { page } = await abrirFicha(context, { ...MAGO_5, magias_customizadas: [magiaCustom({ conjuracao_circulo: perigoso })] }, 'regras-issue-127-escape');
  await assentar(page).catch(() => {});
  await abrirDetalheCustom(page);
  const desc = page.locator('.magia-item.expandida .magia-desc');
  await expect(desc).toContainText('Conjurando como Magia de Círculo.');
  await expect(desc).toContainText('<img src=x');
  await expect(desc.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});
