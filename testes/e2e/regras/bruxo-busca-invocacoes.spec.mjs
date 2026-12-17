// ============================================================
// Busca de invocações do Bruxo: nome em inglês e aviso de lista vazia.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

const BRUXO = {
  classe: 'Bruxo', nivel: 5, xp: 14000, atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Arcanismo', 'Enganação'],
};

test('acha a invocação pelo nome em inglês, marca e salva', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, BRUXO, 'regras-bruxo-busca-ingles');
  await assentar(page).catch(() => {});
  await clicarSeletorFicha(page, '[data-bruxo-recursos]', { esperar: '#bruxo-inv-grid' });
  await assentar(page).catch(() => {});

  const busca = page.locator('#busca-inv-bruxo');
  const grid = page.locator('#bruxo-inv-grid');
  const cards = grid.locator('[data-inv-card]');
  const visao = grid.locator('[data-inv-card="Visão Diabólica"]');
  await expect(cards).toHaveCount(28);

  // Apóstrofo curvo, como o teclado do celular digita.
  await busca.fill('Devil’s Sight');
  await expect(cards).toHaveCount(1);
  await expect(visao).toContainText("Em inglês: Devil's Sight");
  await grid.locator('[data-inv-toggle="Visão Diabólica"]').click();
  await expect(visao).toHaveClass(/selecionada/);

  await busca.fill('xyz');
  await expect(cards).toHaveCount(0);
  await expect(grid).toContainText('Nenhuma invocação encontrada.');

  await busca.fill('');
  await expect(cards).toHaveCount(28);
  await expect(visao).toHaveClass(/selecionada/);
  await expect(grid).not.toContainText('Em inglês:');

  await busca.fill('visao diabolica');
  await expect(visao).toBeVisible();
  await expect(grid).not.toContainText('Em inglês:');

  await clicarSeletorFicha(page, '#btn-salvar-bruxo-recursos');
  await assentar(page).catch(() => {});
  const salvo = await personagemSalvo(page);
  expect((salvo?.recursos?.bruxo?.invocacoes || []).map((i) => i.nome)).toEqual(['Visão Diabólica']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
