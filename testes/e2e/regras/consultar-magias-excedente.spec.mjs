// Issue #163: na tela "Consultar Magias", a classe de magias "conhecidas" acima do limite
// tem de conseguir remover magia de círculo; no limite ou com contagem incerta, não.
import { test, expect } from '@playwright/test';
import {
  ATRIBUTOS_REGRAS, abrirFicha, assentar, clicarSeletorFicha, personagemSalvo,
} from './helpers-regras.mjs';

// Feiticeiro 3 prepara 6 magias: a sétima é o excedente.
const SETE = ['Mísseis Mágicos', 'Escudo Arcano', 'Raio de Bruxa', 'Leque Cromático', 'Queda Suave', 'Sono', 'Graxa'];

/** Entradas de 1º círculo de `magias_preparadas` carimbadas com a classe. */
function preparadas(classe, nomes) {
  return nomes.map((nome) => ({ nome, circulo: 1, classe }));
}

/** Ficha de Feiticeiro 3 com as magias preparadas informadas. */
function feiticeiro(magias) {
  return {
    classe: 'Feiticeiro', subclasse: 'Feitiçaria Aberrante', nivel: 3, xp: 900,
    especie: 'Humano', atributos: { ...ATRIBUTOS_REGRAS, carisma: 16 },
    pericias_proficientes: ['Arcanismo', 'Intuição'],
    magias_preparadas: magias,
  };
}

/** Ficha multiclasse Feiticeiro 3 / Bardo 1 com as magias preparadas informadas. */
function feiticeiroBardo(magias) {
  return {
    ...feiticeiro(magias),
    nivel: 4, xp: 2700, schema_versao: 2,
    atributos: { ...ATRIBUTOS_REGRAS, carisma: 16, destreza: 14 },
    classes: [
      { classe: 'Feiticeiro', subclasse: 'Feitiçaria Aberrante', nivel: 3, ordem: 0 },
      { classe: 'Bardo', subclasse: null, nivel: 1, ordem: 1 },
    ],
  };
}

/** Abre "Consultar Magias" no 1º círculo. */
async function abrirPrimeiroCirculo(page) {
  await page.click('#btn-add-magia');
  await page.waitForSelector('#resultado-magias', { state: 'visible', timeout: 20_000 });
  await page.locator('#tabs-gerenciar-magias [data-tab-mg="1"]').click();
  await assentar(page).catch(() => {});
}

/** Nomes salvos em `magias_preparadas` carimbados com a classe, em ordem alfabética. */
async function salvasDa(page, classe) {
  return (await personagemSalvo(page)).magias_preparadas
    .filter((m) => m.classe === classe).map((m) => m.nome).sort();
}

test('com 7/6 a magia escolhida tem check e a remoção volta para 6', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, feiticeiro(preparadas('Feiticeiro', SETE)), 'regras-163-excedente');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  const sono = page.locator('[data-circ-check="Sono"]');
  await expect(sono, 'acima do limite, a escolhida tem check').toHaveCount(1);
  await expect(page.locator('[data-detalhe-magia="Mãos Flamejantes"]')).toHaveCount(1);
  await expect(page.locator('[data-circ-check="Mãos Flamejantes"]'), 'não escolhida segue sem check').toHaveCount(0);
  await sono.click();
  await assentar(page).catch(() => {});

  await expect.poll(() => salvasDa(page, 'Feiticeiro')).toEqual(SETE.filter((n) => n !== 'Sono').sort());
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('com 6/6 nenhuma escolhida tem check', async ({ context }) => {
  const seis = SETE.slice(0, 6);
  const { page, erros } = await abrirFicha(context, feiticeiro(preparadas('Feiticeiro', seis)), 'regras-163-no-limite');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  for (const nome of seis) {
    await expect(page.locator(`[data-detalhe-magia="${nome}"]`)).toHaveCount(1);
    await expect(page.locator(`[data-circ-check="${nome}"]`), nome).toHaveCount(0);
  }
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('magia concedida não tem check e permanece após a remoção', async ({ context }) => {
  // Orbe Cromático é concedida pela Dracônica: 'sempre' fora da subclasse é podada ao abrir a ficha.
  const concedida = { nome: 'Orbe Cromático', circulo: 1, origem: 'sempre' };
  const ficha = { ...feiticeiro([...preparadas('Feiticeiro', SETE), concedida]), subclasse: 'Feitiçaria Dracônica' };
  const { page, erros } = await abrirFicha(context, ficha, 'regras-163-concedida');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  await expect(page.locator('[data-detalhe-magia="Orbe Cromático"]')).toHaveCount(1);
  await expect(page.locator('[data-circ-check="Orbe Cromático"]')).toHaveCount(0);
  await page.locator('[data-circ-check="Sono"]').click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).magias_preparadas.map((m) => m.nome))
    .not.toContain('Sono');
  expect((await personagemSalvo(page)).magias_preparadas.map((m) => m.nome)).toContain('Orbe Cromático');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('multiclasse: só a classe excedente remove, sem mexer na outra', async ({ context }) => {
  const bardo = ['Palavra Curativa', 'Sussurros Dissonantes'];
  const ficha = feiticeiroBardo([...preparadas('Feiticeiro', SETE), ...preparadas('Bardo', bardo)]);
  const { page, erros } = await abrirFicha(context, ficha, 'regras-163-multiclasse');
  await assentar(page).catch(() => {});

  await clicarSeletorFicha(page, '[data-tab-superficie="Bardo"]', { esperar: '[data-tab-superficie="Bardo"].active' });
  await abrirPrimeiroCirculo(page);
  for (const nome of bardo) {
    await expect(page.locator(`[data-detalhe-magia="${nome}"]`)).toHaveCount(1);
    await expect(page.locator(`[data-circ-check="${nome}"]`), nome).toHaveCount(0);
  }
  await page.keyboard.press('Escape');
  await page.reload();
  await assentar(page).catch(() => {});

  await clicarSeletorFicha(page, '[data-tab-superficie="Feiticeiro"]', { esperar: '[data-tab-superficie="Feiticeiro"].active' });
  await abrirPrimeiroCirculo(page);
  await page.locator('[data-circ-check="Sono"]').click();
  await assentar(page).catch(() => {});

  await expect.poll(() => salvasDa(page, 'Feiticeiro')).toEqual(SETE.filter((n) => n !== 'Sono').sort());
  expect(await salvasDa(page, 'Bardo')).toEqual([...bardo].sort());
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('multiclasse com magia sem classe: contagem incerta, nenhuma escolhida tem check', async ({ context }) => {
  const ficha = feiticeiroBardo([...preparadas('Feiticeiro', SETE), { nome: 'Enfeitiçar Pessoa', circulo: 1 }]);
  const { page, erros } = await abrirFicha(context, ficha, 'regras-163-sem-classe');
  await assentar(page).catch(() => {});
  await clicarSeletorFicha(page, '[data-tab-superficie="Feiticeiro"]', { esperar: '[data-tab-superficie="Feiticeiro"].active' });
  await abrirPrimeiroCirculo(page);

  for (const nome of SETE) {
    await expect(page.locator(`[data-detalhe-magia="${nome}"]`)).toHaveCount(1);
    await expect(page.locator(`[data-circ-check="${nome}"]`), nome).toHaveCount(0);
  }
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('classe única: magia carimbada com outra classe não tem check de remoção', async ({ context }) => {
  const ficha = feiticeiro([...preparadas('Feiticeiro', SETE), ...preparadas('Bardo', ['Mãos Flamejantes'])]);
  const { page, erros } = await abrirFicha(context, ficha, 'regras-163-outra-classe');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  await expect(page.locator('[data-circ-check="Sono"]')).toHaveCount(1);
  await expect(page.locator('[data-detalhe-magia="Mãos Flamejantes"]')).toHaveCount(1);
  await expect(page.locator('[data-circ-check="Mãos Flamejantes"]')).toHaveCount(0);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('nome repetido em entradas de duas classes: remove a da classe ativa', async ({ context }) => {
  const ficha = feiticeiro([...preparadas('Bardo', ['Sono']), ...preparadas('Feiticeiro', SETE)]);
  const { page, erros } = await abrirFicha(context, ficha, 'regras-163-nome-repetido');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  await page.locator('[data-circ-check="Sono"]').click();
  await assentar(page).catch(() => {});

  await expect.poll(() => salvasDa(page, 'Feiticeiro')).toEqual(SETE.filter((n) => n !== 'Sono').sort());
  expect(await salvasDa(page, 'Bardo')).toEqual(['Sono']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('círculo gravado como texto: a escolhida aparece marcada e pode ser removida', async ({ context }) => {
  const emTexto = preparadas('Feiticeiro', SETE).map((m) => ({ ...m, circulo: '1' }));
  const { page, erros } = await abrirFicha(context, feiticeiro(emTexto), 'regras-163-circulo-texto');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  await page.locator('.opcao-card.selecionada [data-circ-check="Sono"]').click();
  await assentar(page).catch(() => {});

  await expect.poll(() => salvasDa(page, 'Feiticeiro')).toEqual(SETE.filter((n) => n !== 'Sono').sort());
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('mesmo nome gravado em dois círculos: remove a entrada do círculo clicado', async ({ context }) => {
  const ficha = feiticeiro([{ nome: 'Sono', circulo: 2, classe: 'Feiticeiro' }, ...preparadas('Feiticeiro', SETE)]);
  const { page, erros } = await abrirFicha(context, ficha, 'regras-163-dois-circulos');
  await assentar(page).catch(() => {});
  await abrirPrimeiroCirculo(page);

  await page.locator('[data-circ-check="Sono"]').click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).magias_preparadas
    .filter((m) => m.nome === 'Sono').map((m) => Number(m.circulo))).toEqual([2]);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
