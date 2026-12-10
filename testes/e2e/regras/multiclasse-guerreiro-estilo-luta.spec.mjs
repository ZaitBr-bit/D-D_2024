// Issue #159: entrar em Guerreiro por multiclasse tem de pedir o Estilo de Luta
// do nível 1 de Guerreiro; o estilo que o personagem já tinha não pode sumir.
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, abrirModalLevelUp, assentar, personagemSalvo } from './helpers-regras.mjs';

const CARD_CLASSE = '#levelup-escolha-classe';
const PROXIMO = '#btn-step-proximo';
const STEP_ATIVO = '.levelup-step-ativo .levelup-step-label';
const GRADE_ESTILO = '#lvlup-estilo-luta-escolha';

/**
 * Sobe um nível de Guerreiro: escolhe a classe, marca o estilo pedido na grade
 * e confirma. Falha se a grade de Estilo de Luta nunca aparecer.
 */
async function subirGuerreiroEscolhendo(page, estilo) {
  expect(await abrirModalLevelUp(page, { pularEscolhaDeClasse: false })).toBe(true);
  await expect(page.locator(CARD_CLASSE)).toBeVisible();
  await page.locator(`${CARD_CLASSE} input[name="classe-que-sobe"][data-classe="Guerreiro"]`).click();
  await expect(page.locator(CARD_CLASSE)).toHaveAttribute('data-classe-ctx', 'Guerreiro');
  await assentar(page).catch(() => {});

  const confirmar = page.locator('#btn-confirmar-levelup');
  let estiloEscolhido = false;
  for (let i = 0; i < 8 && !(await confirmar.count()); i++) {
    const opcao = page.locator(`${GRADE_ESTILO} [data-opcao="${estilo}"]`);
    if (!estiloEscolhido && await opcao.count()) {
      await opcao.locator('.opcao-check').click();
      await assentar(page).catch(() => {});
      estiloEscolhido = true;
      continue;
    }
    if (!await page.locator(PROXIMO).isEnabled().catch(() => false)) break;
    await page.locator(PROXIMO).click();
    await assentar(page).catch(() => {});
  }
  expect(estiloEscolhido,
    `o 1º nível de Guerreiro tem de pedir o Estilo de Luta (step: "${await page.locator(STEP_ATIVO).textContent().catch(() => '?')}")`)
    .toBe(true);
  await expect(confirmar).toBeVisible();
  await confirmar.click();
  await assentar(page).catch(() => {});
}

test('Mago 5 entra em Guerreiro: o assistente pede o Estilo de Luta e grava o escolhido', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Mago', subclasse: '', nivel: 5, xp: 6500,
    especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    pericias_proficientes: ['Arcanismo', 'História'],
  }, 'regras-159-mago-guerreiro');

  await subirGuerreiroEscolhendo(page, 'Defensivo');

  const salvo = await personagemSalvo(page);
  expect(salvo.classes.map((c) => `${c.classe} ${c.nivel}`)).toEqual(['Mago 5', 'Guerreiro 1']);
  expect(salvo.escolhas_classe?.estilo_luta).toEqual(['Defensivo']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Paladino 2 com Duelismo entra em Guerreiro: o estilo novo entra ao lado e o antigo fica travado na grade', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Paladino', subclasse: '', nivel: 2, xp: 300,
    especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    pericias_proficientes: ['Atletismo', 'Religião'],
    classes: [{ classe: 'Paladino', subclasse: '', nivel: 2, ordem: 0 }],
    escolhas_classe: { estilo_luta: ['Duelismo'] },
    schema_versao: 2,
  }, 'regras-159-paladino-guerreiro');

  // O estilo que o personagem já tem não pode ser escolhido de novo: talento
  // de Estilo de Luta não se repete.
  expect(await abrirModalLevelUp(page, { pularEscolhaDeClasse: false })).toBe(true);
  await page.locator(`${CARD_CLASSE} input[name="classe-que-sobe"][data-classe="Guerreiro"]`).click();
  await expect(page.locator(CARD_CLASSE)).toHaveAttribute('data-classe-ctx', 'Guerreiro');
  await assentar(page).catch(() => {});
  for (let i = 0; i < 4 && !(await page.locator(GRADE_ESTILO).count()); i++) {
    if (!await page.locator(PROXIMO).isEnabled().catch(() => false)) break;
    await page.locator(PROXIMO).click();
    await assentar(page).catch(() => {});
  }
  await expect(page.locator(GRADE_ESTILO), 'a grade de Estilo de Luta tem de aparecer').toBeVisible();
  await expect(page.locator(`${GRADE_ESTILO} [data-opcao="Duelismo"]`),
    'Duelismo já é do personagem e aparece travado').toHaveClass(/bloqueada/);
  await page.evaluate(() => window.fecharModal?.());
  await assentar(page).catch(() => {});

  await subirGuerreiroEscolhendo(page, 'Defensivo');

  const salvo = await personagemSalvo(page);
  expect(salvo.classes.map((c) => `${c.classe} ${c.nivel}`)).toEqual(['Paladino 2', 'Guerreiro 1']);
  expect(salvo.escolhas_classe?.estilo_luta, 'o Duelismo do Paladino continua; o Defensivo entra ao lado')
    .toEqual(['Duelismo', 'Defensivo']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
