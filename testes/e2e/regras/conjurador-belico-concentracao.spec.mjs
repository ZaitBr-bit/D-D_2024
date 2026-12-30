// Conjurador Bélico: com Concentração ativa, a salvaguarda de Constituição mostra o selo V*
// de Vantagem para manter a Concentração; sem Concentração, não mostra.
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar } from './helpers-regras.mjs';

const BASE = {
  classe: 'Clérigo', nivel: 3, xp: 900, especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  talentos: ['Conjurador Bélico'],
};
const SELO = (page) => page.locator('[data-atributo="constituicao"] .salva-item')
  .locator('[data-vd-info*="Conjurador Bélico"]');

test('Conjurador Bélico concentrando: Constituição mostra V* de Vantagem na Concentração', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    ...BASE,
    efeitos_magicos: [{
      nome: 'Escudo da Fé', tipo: 'concentracao_generica', concentracao: true,
      circulo: 1, rotulo: 'Concentrando em Escudo da Fé',
    }],
  }, 'regras-belico-concentrando');
  await assentar(page).catch(() => {});

  await expect(SELO(page)).toHaveCount(1);
  await expect(SELO(page)).toHaveAttribute('data-vd-info', /Concentração/);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Conjurador Bélico sem Concentração ativa: Constituição não mostra o selo', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, BASE, 'regras-belico-sem-concentracao');
  await assentar(page).catch(() => {});

  await expect(page.locator('[data-atributo="constituicao"] .salva-item')).toHaveCount(1);
  await expect(SELO(page)).toHaveCount(0);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
