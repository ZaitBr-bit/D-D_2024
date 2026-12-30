// ============================================================
// Issue #94, Fase 3 -- marcar Petrificado no gerenciador de condições
// (clique real) tem de fazer a seção Defesas mostrar Resistência a todo
// dano e Imunidade a Envenenado, mesmo num personagem sem nenhuma defesa
// fixa configurada.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, marcarCondicao, textoDefesas } from './helpers-regras.mjs';

const GUERREIRO_5 = {
  classe: 'Guerreiro', subclasse: '', nivel: 5, xp: 6500,
  especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'História'],
};

const BOTAO_VAZIO = '#card-combate #btn-gerenciar-defesas';

test('Petrificado marcado no gerenciador de condições dá Resistência a todo dano e Imunidade a Envenenado', async ({ context }) => {
  const id = 'regras-issue94-defesas-petrificado';
  const { page, erros } = await abrirFicha(context, GUERREIRO_5, id);

  await expect(page.locator(BOTAO_VAZIO)).toHaveText('Defesas: nenhuma');

  await marcarCondicao(page, 'Petrificado');

  for (const trecho of ['Ácido', 'Venenoso', '(Petrificado)', 'Envenenado']) {
    await expect.poll(() => textoDefesas(page)).toContain(trecho);
  }

  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Contraste: Amedrontado marcado não altera a seção Defesas', async ({ context }) => {
  const id = 'regras-issue94-defesas-amedrontado';
  const { page, erros } = await abrirFicha(context, GUERREIRO_5, id);

  await expect(page.locator(BOTAO_VAZIO)).toHaveText('Defesas: nenhuma');

  await marcarCondicao(page, 'Amedrontado');
  await expect(page.locator('#app-content h2', { hasText: 'Condições (1)' })).toHaveCount(1);

  await expect(page.locator(BOTAO_VAZIO), 'Amedrontado não dá resistência/imunidade nenhuma -- o botão continua vazio')
    .toHaveText('Defesas: nenhuma');

  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
