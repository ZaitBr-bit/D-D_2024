// ============================================================
// Issue #165 -- Surto de Ação: o botão do card tem de descontar o uso
// e o Descanso Curto tem de devolvê-lo.
// ============================================================
import { test, expect } from '@playwright/test';
import {
  abrirFicha, assentar, personagemSalvo, clicarBotaoFicha, ATRIBUTOS_REGRAS,
} from './helpers-regras.mjs';

const BASE = {
  nome: 'Brom', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'História'], schema_versao: 2,
};
const GUERREIRO_2 = {
  ...BASE, classe: 'Guerreiro', subclasse: '', nivel: 2, xp: 300,
  classes: [{ classe: 'Guerreiro', subclasse: '', nivel: 2, ordem: 0 }],
};
const MAGO_GUERREIRO = {
  ...BASE, classe: 'Mago', subclasse: '', nivel: 3, xp: 900,
  classes: [
    { classe: 'Mago', subclasse: '', nivel: 1, ordem: 0 },
    { classe: 'Guerreiro', subclasse: '', nivel: 2, ordem: 1 },
  ],
};

/** Localiza o card "Surto de Ação" na ficha. */
function cardSurto(page) {
  return page.locator('details').filter({ has: page.locator(':scope > summary', { hasText: 'Surto de Ação' }) }).last();
}

/** Abre o card, clica no botão e confere o uso gasto na tela e no personagem salvo. */
async function usarSurto(page) {
  const card = cardSurto(page);
  const resumo = card.locator(':scope > summary');
  await expect(resumo).toContainText('1/1');
  await card.evaluate((el) => {
    for (let d = el; d; d = d.parentElement?.closest('details')) d.open = true;
  });
  await card.locator('[data-guerreiro-acao="usar-surto"]').click({ timeout: 10_000 });
  await assentar(page).catch(() => {});
  await expect.poll(async () => (await personagemSalvo(page)).recursos.guerreiro.surto_acao_usos_gastos).toBe(1);
  await expect(resumo).toContainText('0/1');
  await expect(card.locator('[data-guerreiro-acao="usar-surto"]')).toBeDisabled();
}

test('Surto de Ação desconta o uso e volta no Descanso Curto', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, GUERREIRO_2, 'regras-surto-1');
  await usarSurto(page);
  await clicarBotaoFicha(page, 'btn-descanso-curto');
  await assentar(page).catch(() => {});
  await expect(cardSurto(page).locator(':scope > summary')).toContainText('1/1');
  expect((await personagemSalvo(page)).recursos.guerreiro.surto_acao_usos_gastos).toBe(0);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Surto de Ação desconta o uso com o Guerreiro como segunda classe', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, MAGO_GUERREIRO, 'regras-surto-2');
  await usarSurto(page);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
