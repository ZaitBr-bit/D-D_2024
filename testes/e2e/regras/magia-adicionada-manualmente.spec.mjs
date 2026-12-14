// Magia adicionada manualmente: botão, seletor com teto de círculo, card, motivo e remoção.
import { test, expect } from '@playwright/test';
import { abrirFicha, assentar, personagemSalvo, ATRIBUTOS_REGRAS } from './helpers-regras.mjs';

const CLERIGO_3 = {
  nome: 'Devoto', especie: 'Humano', classe: 'Clérigo', subclasse: '', nivel: 3, xp: 900,
  atributos: ATRIBUTOS_REGRAS,
  classes: [{ classe: 'Clérigo', subclasse: '', nivel: 3, ordem: 0 }],
  magias_preparadas: [{ nome: 'Bênção', circulo: 1, classe: 'Clérigo' }],
  magias_conhecidas: [{ nome: 'Luz', circulo: 0, classe: 'Clérigo' }],
  schema_versao: 2,
};

const MAGO_3_CLERIGO_1 = {
  nome: 'Sábio', especie: 'Humano', classe: 'Mago', subclasse: '', nivel: 4, xp: 2700,
  atributos: ATRIBUTOS_REGRAS,
  classes: [{ classe: 'Mago', subclasse: '', nivel: 3, ordem: 0 }, { classe: 'Clérigo', subclasse: '', nivel: 1, ordem: 1 }],
  schema_versao: 2,
};

/** Abre todos os blocos recolhidos para os cards ficarem visíveis. */
async function abrirBlocos(page) {
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
}

/** Abre o modal, marca a magia pelo círculo do card e confirma. */
async function adicionar(page, nome, { motivo, classe } = {}) {
  await page.locator('#btn-add-magia-manual').click();
  await page.locator('#magia-manual-seletor .opcao-busca').fill(nome);
  await page.locator(`#magia-manual-seletor [data-opcao="${nome}"] .opcao-check`).click();
  await expect(page.locator('#magia-manual-motivo')).toHaveCount(0);
  await page.locator('#btn-confirmar-magia-manual').click();
  if (motivo) await page.locator('#magia-manual-motivo').fill(motivo);
  if (classe) await page.locator('#magia-manual-classe').selectOption(classe);
  await page.locator('#btn-salvar-magia-manual').click();
  await expect(page.locator('#modal-overlay')).not.toBeVisible();
  await assentar(page);
  await abrirBlocos(page);
}

const cardDe = (page, nome) => page.locator(`.magia-item[data-magia-nome="${nome}"]`);
const contadores = (page) => page.locator('.magia-contador', { hasText: /Preparadas|Conhecidas/ }).first().innerText();

test('adiciona com motivo, mantém o limite, persiste e remove', async ({ context }) => {
  const { page } = await abrirFicha(context, CLERIGO_3, 'regras-magia-manual-1');
  await assentar(page);
  const antes = await contadores(page);

  await page.locator('#btn-add-magia-manual').click();
  await expect(page.locator('#magia-manual-seletor .opcao-filtros')).toContainText('2º Círculo');
  await expect(page.locator('#magia-manual-seletor .opcao-filtros')).not.toContainText('3º Círculo');
  await expect(page.locator('#magia-manual-seletor [data-opcao="Bênção"]')).toHaveClass(/bloqueada/);
  await expect(page.locator('#btn-confirmar-magia-manual')).toBeDisabled();
  await page.evaluate(() => window.fecharModal());

  await adicionar(page, 'Mísseis Mágicos', { motivo: '<b>Anel</b> do mestre' });
  const card = cardDe(page, 'Mísseis Mágicos');
  await expect(card).toContainText('Adicionada manualmente');
  expect(await contadores(page)).toBe(antes);

  await card.locator('.magia-nome').click();
  await expect(card.locator('.magia-motivo-manual')).toContainText('<b>Anel</b> do mestre');
  await expect(card.locator('.magia-motivo-manual b')).toHaveCount(0);

  await page.reload();
  await assentar(page);
  await abrirBlocos(page);
  await expect(card).toBeVisible();
  await expect(cardDe(page, 'Bênção').locator('[data-magia-manual-acao]')).toHaveCount(0);

  await card.locator('[data-magia-manual-acao="remover"]').click();
  await page.locator('#btn-confirmar-remover-magia-manual').click();
  await assentar(page);
  await expect(card).toHaveCount(0);
});

test('truque adicionado não conta no limite e pode ser removido', async ({ context }) => {
  const { page } = await abrirFicha(context, CLERIGO_3, 'regras-magia-manual-2');
  await assentar(page);
  await abrirBlocos(page);
  const resumo = page.locator('summary', { hasText: /Truques \(/ }).first();
  const antes = (await resumo.innerText()).match(/Truques \((\d+)/)[1];

  await adicionar(page, 'Raio de Fogo');
  const card = cardDe(page, 'Raio de Fogo');
  await expect(card).toContainText('Adicionada manualmente');
  await expect(resumo).toContainText(`Truques (${antes}`);
  await expect(resumo).toContainText('adicionada');
  await card.locator('.magia-nome').click();
  await expect(card.locator('.magia-motivo-manual')).toHaveCount(0);

  await card.locator('[data-magia-manual-acao="remover"]').click();
  await page.locator('#btn-confirmar-remover-magia-manual').click();
  await assentar(page);
  await expect(card).toHaveCount(0);
});

test('multiclasse: a classe escolhida é gravada na magia', async ({ context }) => {
  const { page } = await abrirFicha(context, MAGO_3_CLERIGO_1, 'regras-magia-manual-3');
  await assentar(page);
  await adicionar(page, 'Escudo Arcano', { classe: 'Clérigo' });
  const salvo = await personagemSalvo(page);
  const entrada = salvo.magias_preparadas.find(m => m.nome === 'Escudo Arcano');
  expect(entrada.classe).toBe('Clérigo');
  expect(entrada.origem).toBe('adicionada_manual');
});

const MAGO_3_GRIMORIO = {
  nome: 'Escriba', especie: 'Humano', classe: 'Mago', subclasse: '', nivel: 3, xp: 900,
  atributos: ATRIBUTOS_REGRAS,
  classes: [{ classe: 'Mago', subclasse: '', nivel: 3, ordem: 0 }],
  grimorio: [{ nome: 'Escudo Arcano', circulo: 1 }],
  schema_versao: 2,
};

test('grimório não desprepara nem remove a magia adicionada manualmente', async ({ context }) => {
  const { page } = await abrirFicha(context, MAGO_3_GRIMORIO, 'regras-magia-manual-4');
  await assentar(page);
  await adicionar(page, 'Escudo Arcano', { motivo: 'mesa' });
  await expect(page.locator('[data-despreparar-grimorio="Escudo Arcano"]')).toHaveCount(0);
  await page.locator('[data-remover-grimorio="Escudo Arcano"]').click();
  await page.locator('#btn-confirmar-remover-grimorio').click();
  await assentar(page);
  const salvo = await personagemSalvo(page);
  expect(salvo.grimorio).toEqual([]);
  expect(salvo.magias_preparadas.find(m => m.nome === 'Escudo Arcano')?.origem).toBe('adicionada_manual');
});
