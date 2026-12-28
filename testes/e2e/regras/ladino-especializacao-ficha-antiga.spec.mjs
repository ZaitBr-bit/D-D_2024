// Issue #162: ficha que já entrou em Ladino por multiclasse sem escolher a
// Especialização do nível 1 ganha o botão no card "Especialista".
import { test, expect } from '@playwright/test';
import {
  ATRIBUTOS_REGRAS, abrirFicha, assentar, personagemSalvo, lerToastErro,
} from './helpers-regras.mjs';

const BOTAO = '[data-ladino-acao="escolher-especializacao"]';
const CONFIRMAR = '#btn-confirmar-esp-ladino';
// Seletor da caixa de Especialização da perícia.
const caixa = (nome) => `[data-esp-ladino="${nome}"]`;

const BASE = {
  nome: 'Vex', especie: 'Humano', atributos: ATRIBUTOS_REGRAS, xp: 355000, schema_versao: 2,
  idiomas: ['Comum'],
};

/** Ficha com as classes dadas; a primeira da lista é a inicial. */
function ficha(classes, extra = {}) {
  return {
    ...BASE,
    classe: classes[0][0], subclasse: '', nivel: classes.reduce((t, [, n]) => t + n, 0),
    classes: classes.map(([classe, nivel], ordem) => ({ classe, subclasse: '', nivel, ordem })),
    pericias_proficientes: ['Atletismo', 'Percepção', 'Furtividade'],
    ...extra,
  };
}

/** Card "Especialista" das características de classe. */
function cardEspecialista(page) {
  return page.locator('details').filter({ has: page.locator(':scope > summary', { hasText: 'Especialista' }) }).last();
}

/** Abre o card "Especialista" e os blocos que o contêm. */
async function abrirCard(page) {
  const card = cardEspecialista(page);
  await expect(card).toHaveCount(1);
  await card.evaluate((el) => {
    for (let d = el; d; d = d.parentElement?.closest('details')) d.open = true;
  });
  return card;
}

/** Bônus numérico mostrado na linha da perícia. */
async function bonusDe(page, pericia) {
  const texto = await page.locator('.pericia-item', { hasText: pericia }).locator('.pericia-bonus').textContent();
  return Number(texto.trim());
}

test('Guerreiro 1 / Ladino 1 sem registro escolhe a Especialização pela ficha', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, ficha([['Guerreiro', 1], ['Ladino', 1]]), 'regras-162-antiga');
  await page.setViewportSize({ width: 390, height: 844 });
  const antes = await bonusDe(page, 'Furtividade');

  const card = await abrirCard(page);
  await card.locator(BOTAO).click();
  await page.locator(caixa('Furtividade')).check();
  await page.locator(CONFIRMAR).click();
  expect(await lerToastErro(page)).toContain('Especialização');
  let salvo = await personagemSalvo(page);
  expect(salvo.escolhas_classe?.especialista_ladino).toBeUndefined();
  expect(salvo.pericias_expertise || []).toEqual([]);

  await page.locator(caixa('Percepção')).check();
  await page.locator(caixa('Atletismo')).click();
  await expect(page.locator(caixa('Atletismo'))).not.toBeChecked();
  await expect(page.locator('#esp-ladino-count')).toHaveText('2');
  const semRolagem = await page.locator('#modal-corpo').evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(semRolagem, 'o popup não pode rolar na horizontal em 390 px').toBe(true);
  await page.locator(CONFIRMAR).click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).escolhas_classe?.especialista_ladino)
    .toEqual(['Percepção', 'Furtividade']);
  salvo = await personagemSalvo(page);
  expect(salvo.pericias_expertise).toEqual(['Percepção', 'Furtividade']);
  await expect(page.locator(BOTAO)).toHaveCount(0);
  // Nível total 2: Bônus de Proficiência +2.
  expect(await bonusDe(page, 'Furtividade')).toBe(antes + 2);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await abrirCard(page);
  await expect(page.locator(BOTAO)).toHaveCount(0);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Ladino 6 de multiclasse com 2 Especializações escolhe entre as perícias restantes', async ({ context }) => {
  const campos = ficha([['Guerreiro', 1], ['Ladino', 6]], {
    pericias_proficientes: ['Atletismo', 'Percepção', 'Furtividade', 'Acrobacia'],
    pericias_expertise: ['Atletismo', 'Percepção'],
  });
  const { page, erros } = await abrirFicha(context, campos, 'regras-162-nivel6');
  const card = await abrirCard(page);
  await card.locator(BOTAO).click();
  await expect(page.locator('[data-esp-ladino]')).toHaveCount(2);
  await page.locator(caixa('Furtividade')).check();
  await page.locator(caixa('Acrobacia')).check();
  await page.locator(CONFIRMAR).click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).pericias_expertise)
    .toEqual(['Atletismo', 'Percepção', 'Furtividade', 'Acrobacia']);
  await expect(page.locator(BOTAO)).toHaveCount(0);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

for (const [rotulo, classes] of [
  ['sozinho', [['Ladino', 1]]],
  ['com Guerreiro como segunda classe', [['Ladino', 1], ['Guerreiro', 1]]],
]) {
  test(`Ladino como classe inicial (${rotulo}) não mostra o botão`, async ({ context }) => {
    const { page, erros } = await abrirFicha(context, ficha(classes), `regras-162-inicial-${classes.length}`);
    await abrirCard(page);
    await expect(page.locator(BOTAO)).toHaveCount(0);
    expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
  });
}
