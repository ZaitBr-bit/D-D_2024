// ============================================================
// Issue #73 -- prova de tela: os traços de um Draconato nível 5 saem por
// nível, sem seções "Habilidades Ativas"/"Habilidades Passivas". Com uso, à
// vista: Ataque de Sopro (1) antes de Voo Dracônico (5); Visão no Escuro (1) no grupo.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar } from './helpers-regras.mjs';

const DRACONATO_5 = {
  classe: 'Guerreiro', subclasse: '', nivel: 5, xp: 6500,
  especie: 'Draconato', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Intimidação'],
  tracos_escolhidos: ['Vermelho'],
};

test('Traços de espécie: Ataque de Sopro (Nv.1) vem antes de Voo Dracônico (Nv.5) e Visão no Escuro fica no grupo, sem seções Ativas/Passivas', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, DRACONATO_5, 'regras-tracos-especie-1');
  await assentar(page).catch(() => {});

  const card = page.locator('#card-talentos');
  await expect(card).toBeVisible();
  await expect(card).not.toContainText('Habilidades Ativas');
  await expect(card).not.toContainText('Habilidades Passivas');

  const texto = await card.innerText();
  const idxSopro = texto.indexOf('Ataque de Sopro');
  const idxVoo = texto.indexOf('Voo Dracônico');
  expect(idxSopro, 'Ataque de Sopro tem de estar à vista').toBeGreaterThan(-1);
  expect(idxVoo, 'Voo Dracônico tem de estar no card de um Draconato 5').toBeGreaterThan(-1);
  expect(idxSopro, 'nível 1 antes de nível 5').toBeLessThan(idxVoo);
  await expect(card.locator('[data-details-id="tracos-especie"] > details > summary', { hasText: 'Visão no Escuro' })).toContainText('Nv.1');

  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
