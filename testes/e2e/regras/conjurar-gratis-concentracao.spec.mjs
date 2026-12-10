// ============================================================
// Botão "Grátis" com magia de Concentração enquanto outra está ativa: abre o modal de troca
// e, confirmado, a nova substitui a anterior e o uso grátis é gasto.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar, personagemSalvo } from './helpers-regras.mjs';

test('Grátis de Concentração com outra Concentração ativa pede a troca e conjura', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Guardião', nivel: 1, xp: 0, atributos: ATRIBUTOS_REGRAS,
    magias_preparadas: [{ nome: 'Marca do Caçador', circulo: 1, origem: 'sempre' }],
    efeitos_magicos: [{
      nome: 'Escudo da Fé', tipo: 'concentracao_generica', concentracao: true,
      circulo: 1, rotulo: 'Concentrando em Escudo da Fé',
    }],
  }, 'regras-conjurar-gratis-concentracao');

  const botaoGratis = page.locator('[data-magia-nome="Marca do Caçador"]').first()
    .locator('[data-conjurar-gratis="Marca do Caçador"]');
  // A seção de círculo nasce recolhida e pode ser re-renderizada depois da abertura.
  await expect(async () => {
    await page.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
    });
    await expect(botaoGratis).toBeVisible({ timeout: 1000 });
  }).toPass();
  await botaoGratis.click();

  const confirmar = page.locator('#conc-confirmar');
  await expect(confirmar).toBeVisible().catch((e) => {
    throw new Error(`modal de troca não abriu; erros da página: ${erros.join('; ')}\n${e.message}`);
  });
  await confirmar.click();
  await assentar(page).catch(() => {});

  const c = await personagemSalvo(page);
  expect((c.efeitos_magicos || []).filter((e) => e.concentracao).map((e) => e.nome)).toEqual(['Marca do Caçador']);
  expect(c.recursos?.guardiao?.inimigo_favorito_usos_gastos).toBe(1);

  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
