// ============================================================
// Magia ativa visível: o card, a faixa "Magias ativas" e o botão Encerrar
// para magia de duração longa conjurada (Cão Fiel de Mordenkainen, 8 horas).
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar, clicarBotaoFicha, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

const CAO = 'Cão Fiel de Mordenkainen';

/** Abre os <details> da ficha (nascem fechados) e espera o card da magia aparecer. */
async function abrirListas(page, nome) {
  const card = page.locator(`.magia-item[data-magia-nome="${nome}"]`).first();
  await expect(async () => {
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    await expect(card).toBeVisible({ timeout: 1000 });
  }).toPass();
  return card;
}

/** Quantas entradas `magia_ativa` do Cão Fiel há na ficha salva. */
async function entradasAtivas(page) {
  const c = await personagemSalvo(page);
  return (c.efeitos_magicos || []).filter((e) => e.tipo === 'magia_ativa' && e.nome === CAO).length;
}

/** Clica em Conjurar da magia (clique por DOM: a ficha re-renderiza e fecha os <details>). */
async function conjurar(page, nome) {
  await abrirListas(page, nome);
  await clicarSeletorFicha(page, `[data-conjurar="${nome}"]`);
  await assentar(page).catch(() => {});
  await abrirListas(page, nome);
}

test('Magia ativa: marca no card, faixa, Encerrar, Descanso Longo e Concentração', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Mago', nivel: 9, xp: 48000, atributos: ATRIBUTOS_REGRAS,
    magias_preparadas: [
      { nome: CAO, circulo: 4 },
      { nome: 'Clarividência', circulo: 3 },
    ],
    grimorio: [{ nome: CAO, circulo: 4 }, { nome: 'Clarividência', circulo: 3 }],
  }, 'regras-magia-ativa-visivel');

  // 1. Antes de conjurar: nada de selo nem faixa.
  await abrirListas(page, CAO);
  await expect(page.locator('[data-magia-ativa-selo]')).toHaveCount(0);
  await expect(page.locator('#faixa-magias-ativas')).toHaveCount(0);

  // 2. Conjurar: card marcado, selo com a duração, entrada salva e faixa.
  await conjurar(page, CAO);
  const card = page.locator(`.magia-item[data-magia-nome="${CAO}"]`).first();
  await expect(card).toHaveClass(/magia-ativa/);
  await expect(card.locator('[data-magia-ativa-selo]')).toContainText('8 horas');
  expect(await entradasAtivas(page)).toBe(1);
  await expect(page.locator('#faixa-magias-ativas')).toContainText(CAO);

  // 3. Encerrar pelo card: tudo some, inclusive da ficha salva.
  await clicarSeletorFicha(page, `[data-encerrar-magia-ativa="${CAO}"]`);
  await assentar(page).catch(() => {});
  await expect(page.locator('[data-magia-ativa-selo]')).toHaveCount(0);
  await expect(page.locator('#faixa-magias-ativas')).toHaveCount(0);
  await expect(page.locator(`.magia-item.magia-ativa[data-magia-nome="${CAO}"]`)).toHaveCount(0);
  expect(await entradasAtivas(page)).toBe(0);

  // 3b. Encerrar pelo chip da faixa.
  await conjurar(page, CAO);
  expect(await entradasAtivas(page)).toBe(1);
  await clicarSeletorFicha(page, `#faixa-magias-ativas [data-encerrar-faixa-magia-ativa="${CAO}"]`);
  await assentar(page).catch(() => {});
  await expect(page.locator('#faixa-magias-ativas')).toHaveCount(0);
  await expect(page.locator('[data-magia-ativa-selo]')).toHaveCount(0);
  expect(await entradasAtivas(page)).toBe(0);

  // 4. Descanso Longo remove a magia ativa.
  await conjurar(page, CAO);
  expect(await entradasAtivas(page)).toBe(1);
  await clicarBotaoFicha(page, 'btn-descanso-longo');
  await assentar(page).catch(() => {});
  if (await page.locator('#btn-pular-troca-dl').isVisible().catch(() => false)) await page.locator('#btn-pular-troca-dl').click();
  await assentar(page).catch(() => {});
  expect(await entradasAtivas(page)).toBe(0);

  // 5. Concentração com a magia ativa: a ativa fica, e perder a Concentração não a remove.
  await conjurar(page, CAO);
  await conjurar(page, 'Clarividência');
  let c = await personagemSalvo(page);
  expect((c.efeitos_magicos || []).filter((e) => e.concentracao).map((e) => e.nome)).toEqual(['Clarividência']);
  expect(await entradasAtivas(page)).toBe(1);
  await clicarSeletorFicha(page, '[data-quebrar-concentracao]');
  await assentar(page).catch(() => {});
  c = await personagemSalvo(page);
  expect((c.efeitos_magicos || []).filter((e) => e.concentracao)).toEqual([]);
  expect(await entradasAtivas(page)).toBe(1);
  await abrirListas(page, CAO);
  await expect(page.locator(`.magia-item.magia-ativa[data-magia-nome="${CAO}"]`).first()).toBeVisible();

  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
