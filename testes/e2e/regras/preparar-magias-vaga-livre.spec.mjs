// Issue #156: classe de magias "conhecidas" (Feiticeiro) com vaga sobrando, porque um
// truque escolhido passou a vir de graça pela subclasse, tem de conseguir preencher a vaga.
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar, personagemSalvo } from './helpers-regras.mjs';

// Feiticeiro 3 tem 4 truques. Talho Mental foi escolhido no nível 1 e virou
// truque da Feitiçaria Aberrante: sobram 3 de classe, uma vaga livre.
const FEITICEIRO_ABERRANTE = {
  classe: 'Feiticeiro', subclasse: 'Feitiçaria Aberrante', nivel: 3, xp: 900,
  especie: 'Humano', atributos: { ...ATRIBUTOS_REGRAS, carisma: 16 },
  pericias_proficientes: ['Arcanismo', 'Intuição'],
  magias_conhecidas: [
    { nome: 'Raio de Fogo', circulo: 0, classe: 'Feiticeiro' },
    { nome: 'Luz', circulo: 0, classe: 'Feiticeiro' },
    { nome: 'Mãos Mágicas', circulo: 0, classe: 'Feiticeiro' },
    { nome: 'Talho Mental', circulo: 0, origem: 'sempre' },
  ],
};

/** Abre "Consultar Magias" na aba de truques. */
async function abrirAbaTruques(page) {
  await page.click('#btn-add-magia');
  await page.waitForSelector('#resultado-magias', { state: 'visible', timeout: 20_000 });
  await page.locator('#tabs-gerenciar-magias [data-tab-mg="truques"]').click();
  await assentar(page).catch(() => {});
}

// Feiticeiro 3 prepara 6 magias; com 5 de classe sobra uma vaga.
test('Feiticeiro com vaga de magia livre consegue marcar uma magia de 1º círculo, só até o limite', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    ...FEITICEIRO_ABERRANTE,
    magias_preparadas: [
      { nome: 'Mísseis Mágicos', circulo: 1, classe: 'Feiticeiro' },
      { nome: 'Escudo Arcano', circulo: 1, classe: 'Feiticeiro' },
      { nome: 'Raio de Bruxa', circulo: 1, classe: 'Feiticeiro' },
      { nome: 'Leque Cromático', circulo: 1, classe: 'Feiticeiro' },
      { nome: 'Queda Suave', circulo: 1, classe: 'Feiticeiro' },
    ],
  }, 'regras-156-vaga-magia');
  await assentar(page).catch(() => {});
  await page.click('#btn-add-magia');
  await page.waitForSelector('#resultado-magias', { state: 'visible', timeout: 20_000 });
  await page.locator('#tabs-gerenciar-magias [data-tab-mg="1"]').click();
  await assentar(page).catch(() => {});

  const nova = page.locator('[data-circ-check="Sono"]');
  await expect(nova, 'com vaga livre, a magia não preparada tem check').toHaveCount(1);
  await nova.click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).magias_preparadas
    .filter((m) => m.classe === 'Feiticeiro').map((m) => m.nome).sort())
    .toEqual(['Escudo Arcano', 'Leque Cromático', 'Mísseis Mágicos', 'Queda Suave', 'Raio de Bruxa', 'Sono']);
  await expect(page.locator('[data-circ-check="Graxa"]'), 'vaga preenchida: volta a ser só consulta').toHaveCount(0);
  // A adicionada nesta sessão mantém o check (desfaz toque errado); a que já existia segue só consulta.
  await expect(page.locator('[data-circ-check="Sono"]')).toHaveCount(1);
  await expect(page.locator('[data-circ-check="Mísseis Mágicos"]')).toHaveCount(0);
  await page.locator('[data-circ-check="Sono"]').click();
  await expect.poll(async () => (await personagemSalvo(page)).magias_preparadas.map((m) => m.nome)).not.toContain('Sono');
  await expect(page.locator('[data-circ-check="Graxa"]'), 'vaga de volta: outras magias com check').toHaveCount(1);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Feiticeiro com vaga de truque livre consegue marcar um truque novo, só até o limite', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, FEITICEIRO_ABERRANTE, 'regras-156-vaga-truque');
  await assentar(page).catch(() => {});
  await abrirAbaTruques(page);

  await expect(page.locator('#gm-contador-truques')).toContainText('3/4');
  const novo = page.locator('[data-truque-check="Prestidigitação Arcana"]');
  await expect(novo, 'com vaga livre, o truque não escolhido tem check').toHaveCount(1);
  await novo.click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).magias_conhecidas
    .filter((m) => m.circulo === 0 && !m.origem).map((m) => m.nome).sort())
    .toEqual(['Luz', 'Mãos Mágicas', 'Prestidigitação Arcana', 'Raio de Fogo']);
  // Vaga preenchida: os outros truques voltam a ficar sem check (consulta).
  await expect(page.locator('[data-truque-check="Ilusão Menor"]')).toHaveCount(0);
  // O truque adicionado nesta sessão mantém o check e pode ser desfeito; o que já existia segue só consulta.
  await expect(page.locator('[data-truque-check="Luz"]')).toHaveCount(0);
  await expect(page.locator('[data-truque-check="Prestidigitação Arcana"]')).toHaveCount(1);
  await page.locator('[data-truque-check="Prestidigitação Arcana"]').click();
  await expect.poll(async () => (await personagemSalvo(page)).magias_conhecidas.map((m) => m.nome)).not.toContain('Prestidigitação Arcana');
  await expect(page.locator('[data-truque-check="Ilusão Menor"]'), 'vaga de volta: outros truques com check').toHaveCount(1);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
