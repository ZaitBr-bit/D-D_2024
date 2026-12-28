// Issue #162: entrar em Ladino por multiclasse tem de pedir a Especialização e o
// idioma da Gíria do Ladrão no passo "Proficiências da Classe Nova".
import { test, expect } from '@playwright/test';
import {
  ATRIBUTOS_REGRAS, abrirFicha, abrirModalLevelUp, assentar, personagemSalvo, lerToastErro,
} from './helpers-regras.mjs';

const CARD_CLASSE = '#levelup-escolha-classe';
const PROXIMO = '#btn-step-proximo';
const CONFIRMAR = '#btn-confirmar-levelup';
const PERICIA = '#select-pericia-classe-nova';
const IDIOMA = '#select-idioma-classe-nova';
const CONTADOR = '#ladino-esp-inicial-count';
// Seletor da caixa de Especialização inicial da perícia.
const esp = (nome) => `[data-ladino-esp-inicial="${nome}"]`;

const GUERREIRO = {
  classe: 'Guerreiro', subclasse: '', nivel: 1, xp: 355000,
  especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Percepção'], idiomas: ['Comum'],
};

/** Avança o assistente até o seletor pedido aparecer. */
async function avancarAte(page, seletor) {
  for (let i = 0; i < 8 && !(await page.locator(seletor).count()); i++) {
    await page.locator(PROXIMO).click();
    await assentar(page).catch(() => {});
  }
  await expect(page.locator(seletor)).toBeVisible();
}

/** Volta até o card da classe do nível. */
async function voltarAoCardDeClasse(page) {
  for (let i = 0; i < 8 && !(await page.locator(CARD_CLASSE).count()); i++) {
    await page.locator('#btn-step-anterior').click();
    await assentar(page).catch(() => {});
  }
}

/** Marca a classe que sobe no card de classe. */
async function escolherClasse(page, classe) {
  await page.locator(`${CARD_CLASSE} input[name="classe-que-sobe"][data-classe="${classe}"]`).click();
  await expect(page.locator(CARD_CLASSE)).toHaveAttribute('data-classe-ctx', classe);
  await assentar(page).catch(() => {});
}

/** Abre o grid de magias pelo botão pedido, marca as N primeiras e confirma. */
async function escolherNoGrid(page, botao, quantidade) {
  await page.locator(botao).click();
  await assentar(page).catch(() => {});
  const grupo = page.locator('#grid-magias details[data-grid-circulo]:not([open]) > summary');
  if (await grupo.count()) await grupo.first().click();
  const checks = page.locator('#grid-magias [data-grid-check]');
  for (let i = 0; i < quantidade; i++) await checks.nth(i).click();
  await page.locator('.modal-acoes button', { hasText: 'Confirmar Seleção' }).last().click();
  await assentar(page).catch(() => {});
}

/** Abre o assistente e chega ao passo de proficiências da classe escolhida. */
async function abrirPassoProficiencias(page, classe) {
  expect(await abrirModalLevelUp(page, { pularEscolhaDeClasse: false })).toBe(true);
  await escolherClasse(page, classe);
  await avancarAte(page, PERICIA);
}

test('Guerreiro entra em Ladino: Especialização segue a perícia nova, limita em 2 e exige idioma', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, GUERREIRO, 'regras-162-ladino');
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirPassoProficiencias(page, 'Ladino');

  await page.locator(PERICIA).selectOption('Furtividade');
  await expect(page.locator(esp('Furtividade'))).toBeVisible();
  await page.locator(esp('Furtividade')).check();
  await expect(page.locator(CONTADOR)).toHaveText('1');

  await page.locator(PERICIA).selectOption('Acrobacia');
  await expect(page.locator(esp('Furtividade'))).toHaveCount(0);
  await expect(page.locator(CONTADOR)).toHaveText('0');

  await page.locator(esp('Acrobacia')).check();
  await page.locator(esp('Percepção')).check();
  await page.locator(esp('Atletismo')).click();
  await expect(page.locator(esp('Atletismo'))).not.toBeChecked();
  await expect(page.locator(CONTADOR)).toHaveText('2');

  const semRolagem = await page.locator('#modal-corpo').evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(semRolagem, 'o passo não pode rolar na horizontal em 390 px').toBe(true);

  await avancarAte(page, CONFIRMAR);
  await page.locator(CONFIRMAR).click();
  await assentar(page).catch(() => {});
  expect(await lerToastErro(page)).toContain('idioma');
  expect((await personagemSalvo(page)).classes?.some((c) => c.classe === 'Ladino') || false).toBe(false);

  for (let i = 0; i < 8 && !(await page.locator(IDIOMA).count()); i++) {
    await page.locator('#btn-step-anterior').click();
    await assentar(page).catch(() => {});
  }
  await page.locator(IDIOMA).selectOption('Élfico');
  await avancarAte(page, CONFIRMAR);
  await expect(page.locator('#modal-corpo')).toContainText('Acrobacia, Percepção');
  await expect(page.locator('#modal-corpo')).toContainText('Élfico');
  await page.locator(CONFIRMAR).click();
  await assentar(page).catch(() => {});

  const salvo = await personagemSalvo(page);
  expect(salvo.classes.map((c) => `${c.classe} ${c.nivel}`)).toEqual(['Guerreiro 1', 'Ladino 1']);
  expect(salvo.escolhas_classe?.especialista_ladino).toEqual(['Acrobacia', 'Percepção']);
  expect(salvo.idiomas).toEqual(expect.arrayContaining(['Élfico', 'Gíria dos Ladrões']));
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Trocar de Ladino para Bardo dentro do assistente não grava nada do Ladino', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, GUERREIRO, 'regras-162-troca');
  await abrirPassoProficiencias(page, 'Ladino');
  await page.locator(PERICIA).selectOption('Furtividade');
  await page.locator(esp('Furtividade')).check();
  await page.locator(esp('Percepção')).check();
  await page.locator(IDIOMA).selectOption('Élfico');

  await voltarAoCardDeClasse(page);
  await escolherClasse(page, 'Bardo');
  await avancarAte(page, PERICIA);
  await expect(page.locator('[data-ladino-esp-inicial]')).toHaveCount(0);
  await expect(page.locator(IDIOMA)).toHaveCount(0);
  await page.locator(PERICIA).selectOption('Furtividade');
  await page.locator('#select-instrumento-classe-nova').selectOption({ index: 1 });
  // O Bardo de 1º nível pede 2 truques e 4 magias.
  await page.locator('.levelup-progress .levelup-step', { hasText: 'Seleção de Magias' }).click();
  await assentar(page).catch(() => {});
  await escolherNoGrid(page, '#btn-lvlup-truques', 2);
  await escolherNoGrid(page, '#btn-lvlup-magias', 4);
  await avancarAte(page, CONFIRMAR);
  await page.locator(CONFIRMAR).click();
  await assentar(page).catch(() => {});

  const salvo = await personagemSalvo(page);
  expect(salvo.classes.map((c) => `${c.classe} ${c.nivel}`)).toEqual(['Guerreiro 1', 'Bardo 1']);
  expect(salvo.escolhas_classe?.especialista_ladino).toBeUndefined();
  expect(salvo.idiomas).toEqual(['Comum']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
