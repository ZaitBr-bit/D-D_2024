// ============================================================
// Magia ativa visível nas listas de card fora de Preparadas/Grimório:
// Magias via Invocações e Pacto do Tomo (Bruxo) e Magias de Itens.
// Cada card ganha a classe `magia-ativa`, o selo e (magia_ativa) o botão Encerrar.
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirFicha, assentar, clicarSeletorFicha, personagemSalvo, ATRIBUTOS_REGRAS, abrirMagiasDeItensSozinho, clicarBotaoFicha } from './helpers-regras.mjs';

/** Abre os <details> da ficha (nascem fechados). */
async function abrirTudo(page) {
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
}

/** Semeia um Bruxo com Pacto do Tomo, Máscara das Muitas Faces e magias do Livro das Sombras. */
async function bruxoComTomo(context, id) {
  const lado = await abrirFicha(context, {
    nome: 'Bruxo T', especie: 'Humano', classe: 'Bruxo', subclasse: 'Corruptor',
    nivel: 5, atributos: ATRIBUTOS_REGRAS,
    classes: [{ classe: 'Bruxo', subclasse: 'Corruptor', nivel: 5, ordem: 0 }],
    schema_versao: 2,
    recursos: { bruxo: {
      invocacoes: [{ nome: 'Pacto do Tomo' }, { nome: 'Mascara das Muitas Faces' }],
      pacto_tomo: { truques: [{ nome: 'Luz', classe: 'Clérigo' }], rituais: [{ nome: 'Alarme', classe: 'Mago' }] },
    } },
  }, id);
  await assentar(lado.page).catch(() => {});
  await abrirTudo(lado.page);
  return lado.page;
}

test('Magias via Invocações: Disfarçar-se conjurada marca o card e o Encerrar o limpa', async ({ context }) => {
  const page = await bruxoComTomo(context, 'magia-ativa-listas-1');
  const card = page.locator('.magia-item[data-magia-nome="Disfarçar-se"]');
  await expect(card.locator('[data-magia-ativa-selo]')).toHaveCount(0);

  await clicarSeletorFicha(page, '[data-conjurar-pacto="Disfarçar-se"]');
  await assentar(page).catch(() => {});
  await abrirTudo(page);

  await expect(card).toHaveClass(/magia-ativa/);
  await expect(card.locator('[data-magia-ativa-selo]')).toContainText('1 hora');
  await clicarSeletorFicha(page, '.magia-item[data-magia-nome="Disfarçar-se"] [data-encerrar-magia-ativa="Disfarçar-se"]');
  await assentar(page).catch(() => {});
  await abrirTudo(page);
  await expect(page.locator('.magia-item.magia-ativa[data-magia-nome="Disfarçar-se"]')).toHaveCount(0);
  const efeitos = (await personagemSalvo(page)).efeitos_magicos || [];
  expect(efeitos.filter((e) => e.tipo === 'magia_ativa' && e.nome === 'Disfarçar-se')).toHaveLength(0);
});

test('Pacto do Tomo: truque e ritual conjurados marcam o card', async ({ context }) => {
  const page = await bruxoComTomo(context, 'magia-ativa-listas-2');
  for (const nome of ['Luz', 'Alarme']) {
    const botao = `.magia-item[data-magia-nome="${nome}"] [data-conjurar-pacto="${nome}"]`;
    await clicarSeletorFicha(page, botao);
    await assentar(page).catch(() => {});
    await abrirTudo(page);
    const card = page.locator(`.magia-item[data-magia-nome="${nome}"]`).first();
    await expect(card, `${nome} precisa ficar marcada`).toHaveClass(/magia-ativa/);
    await expect(card.locator('[data-magia-ativa-selo]')).toBeVisible();
  }
});

test('Magias de Itens: Manto Aracnídeo conjurando Teia marca o card do item', async ({ context }) => {
  const lado = await abrirMagiasDeItensSozinho(await abrirFicha(context, { classe: 'Monge', nivel: 1, atributos: ATRIBUTOS_REGRAS }, 'magia-ativa-listas-3'));
  const { page } = lado;
  await clicarBotaoFicha(page, 'btn-add-inv', { esperar: '#lista-inv-cat' });
  await page.locator('#sel-inv-cat').selectOption('magicos');
  await page.locator('#busca-inv-cat').fill('Manto Aracnídeo');
  await page.locator('[data-item-magico]', { hasText: 'Manto Aracnídeo' }).first().click();
  await page.click('#btn-confirmar-item-magico');
  await expect(page.locator('#toast-container')).toContainText('adicionado');
  await page.evaluate(() => window.fecharModalTodos());
  await assentar(page).catch(() => {});
  const linha = page.locator('.inv-item[data-idx]', { hasText: 'Manto Aracnídeo' });
  await linha.locator('[data-sheet-equip]').check();
  await assentar(page).catch(() => {});
  const caixa = linha.locator('[data-sintonizar]');
  await caixa.click();
  const mesmoAssim = page.locator('#btn-sintonizar-mesmo-assim');
  await expect.poll(async () => (await mesmoAssim.isVisible()) || (await caixa.isChecked())).toBe(true);
  if (await mesmoAssim.isVisible()) await mesmoAssim.click();
  await assentar(page).catch(() => {});

  const cardItem = page.locator('.magias-de-itens .magia-item', { hasText: 'Teia' });
  await expect(cardItem.locator('[data-magia-ativa-selo]')).toHaveCount(0);
  await cardItem.locator('[data-conjurar-item]').click();
  await expect(page.locator('#toast-container')).toContainText('Teia conjurada com Manto Aracnídeo');
  await assentar(page).catch(() => {});
  await expect(cardItem).toHaveClass(/magia-ativa/);
  await expect(cardItem.locator('[data-magia-ativa-selo]')).toBeVisible();
});
