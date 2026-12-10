// Issue #161: talento adicionado por engano tem de poder sair da ficha.
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar, irAteEscolhaDeTalento, personagemSalvo } from './helpers-regras.mjs';

test('Remover talento: confirma no popup e o talento sai da ficha salva', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Guerreiro', subclasse: '', nivel: 1, xp: 0,
    especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    pericias_proficientes: ['Atletismo', 'História'],
    talentos: ['Alerta', 'Sortudo'],
  }, 'regras-161-remover-talento');

  const botao = page.locator('[data-talento-acao="remover"][data-talento-nome="Sortudo"]');
  await page.locator('[data-talento-acao="remover"]').first().waitFor({ state: 'attached', timeout: 20_000 });
  await assentar(page).catch(() => {});
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await expect(botao, 'cada talento tem o botão de remover').toHaveCount(1);
  await botao.click();
  const confirmar = page.locator('#btn-confirmar-remover-talento');
  await expect(confirmar).toBeVisible();
  await confirmar.click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => (await personagemSalvo(page)).talentos).toEqual(['Alerta']);
  await expect(page.locator('[data-talento-acao="remover"][data-talento-nome="Sortudo"]')).toHaveCount(0);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Remover talento: Cancelar mantém o talento', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Guerreiro', subclasse: '', nivel: 1, xp: 0,
    especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    pericias_proficientes: ['Atletismo', 'História'],
    talentos: ['Alerta'],
  }, 'regras-161-cancelar');

  await page.locator('[data-talento-acao="remover"]').first().waitFor({ state: 'attached', timeout: 20_000 });
  await assentar(page).catch(() => {});
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await page.locator('[data-talento-acao="remover"][data-talento-nome="Alerta"]').click();
  await expect(page.locator('#btn-confirmar-remover-talento')).toBeVisible();
  await page.evaluate(() => window.fecharModal());
  await assentar(page).catch(() => {});
  expect((await personagemSalvo(page)).talentos).toEqual(['Alerta']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

// ---- Remover desfaz o que o talento concedeu (só talentos com registro) ----

const SEMENTE_CON13 = {
  classe: 'Guerreiro', subclasse: '', nivel: 4, xp: 2700, especie: 'Humano',
  atributos: { forca: 15, destreza: 14, constituicao: 13, inteligencia: 10, sabedoria: 10, carisma: 10 },
  pericias_proficientes: ['Atletismo', 'História'],
  salvaguardas_proficientes: ['Força'],
  pv_max: 40, pv_atual: 40,
  talentos: [],
};

/** Remove o talento `nome` pelo botão da ficha e confirma no popup. Devolve o texto do aviso. */
async function removerPelaFicha(page, nome) {
  await page.locator('[data-talento-acao="remover"]').first().waitFor({ state: 'attached', timeout: 20_000 });
  await assentar(page).catch(() => {});
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await page.locator(`[data-talento-acao="remover"][data-talento-nome="${nome}"]`).click();
  const aviso = await page.locator('#modal-overlay .info-box.warning').innerText();
  await page.locator('#btn-confirmar-remover-talento').click();
  await assentar(page).catch(() => {});
  return aviso;
}

test('Remover talento adicionado por "+ Talento": atributo, salvaguarda e PV voltam', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE_CON13, 'regras-161-desfaz-ficha');
  const antes = await personagemSalvo(page);

  await page.click('#btn-add-talento');
  await page.waitForSelector('#add-talento-lista', { state: 'visible', timeout: 5000 });
  const card = page.locator('#add-talento-lista .opcao-card[data-opcao="Resiliente"]');
  await card.waitFor({ state: 'visible', timeout: 5000 });
  await card.locator('.opcao-check').click();
  await page.click('#btn-confirmar-add-talento');
  const asi = page.locator('select#levelup-talento-asi');
  await asi.waitFor({ state: 'visible', timeout: 5000 });
  await asi.selectOption('constituicao');
  const btnAsi = page.locator('#btn-confirmar-add-talento-asi');
  await btnAsi.waitFor({ state: 'visible', timeout: 5000 });
  await btnAsi.click();
  await expect.poll(async () => (await personagemSalvo(page)).talentos).toContain('Resiliente');

  const com = await personagemSalvo(page);
  expect(com.atributos.constituicao).toBe(14);
  expect(com.salvaguardas_proficientes).toContain('Constituição');
  expect(com.pv_max).toBeGreaterThan(antes.pv_max);
  expect(com.talentos_concessoes?.[0]?.nome).toBe('Resiliente');

  const aviso = await removerPelaFicha(page, 'Resiliente');
  expect(aviso).toContain('Atributo e proficiências que ele concedeu também saem');
  await expect.poll(async () => (await personagemSalvo(page)).talentos).toEqual([]);
  const depois = await personagemSalvo(page);
  expect(depois.atributos.constituicao).toBe(13);
  expect(depois.salvaguardas_proficientes).toEqual(['Força']);
  expect(depois.pv_max).toBe(antes.pv_max);
  expect(depois.talentos_concessoes).toEqual([]);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Remover talento escolhido na subida de nível 3 para 4: atributo e salvaguarda voltam', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, { ...SEMENTE_CON13, nivel: 3, xp: 900 }, 'regras-161-desfaz-levelup');
  expect(await irAteEscolhaDeTalento(page), 'não chegou à tela de ASI/talento').toBe(true);
  await page.check('input[name="levelup-asi-modo"][value="talento"]', { timeout: 1500 }).catch(() => {});
  const card = page.locator('#levelup-talento-lista .opcao-card[data-opcao="Resiliente"]');
  await card.locator('.opcao-check').click();
  const asi = page.locator('select#levelup-talento-asi');
  await asi.waitFor({ state: 'visible', timeout: 5000 });
  await asi.selectOption('constituicao');
  await page.locator('#btn-step-proximo').click();
  const confirmarSubida = page.locator('#btn-confirmar-levelup');
  await confirmarSubida.waitFor({ state: 'visible', timeout: 5000 });
  await confirmarSubida.click();
  await expect.poll(async () => (await personagemSalvo(page)).talentos).toContain('Resiliente');

  const com = await personagemSalvo(page);
  expect(com.atributos.constituicao).toBe(14);
  expect(com.salvaguardas_proficientes).toContain('Constituição');
  const pvCom = com.pv_max;

  await page.evaluate(() => window.fecharModalTodos?.());
  await removerPelaFicha(page, 'Resiliente');
  await expect.poll(async () => (await personagemSalvo(page)).talentos).not.toContain('Resiliente');
  const depois = await personagemSalvo(page);
  expect(depois.atributos.constituicao).toBe(13);
  expect(depois.salvaguardas_proficientes).toEqual(['Força']);
  // Con 13 -> 14 vale +1 PV por nível (4 níveis): sem o talento o PV máximo volta ao valor anterior a ele.
  expect(depois.pv_max).toBe(pvCom - 4);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Remover talento sem registro (semente): o popup mostra o aviso antigo', async ({ context }) => {
  const { page } = await abrirFicha(context, { ...SEMENTE_CON13, talentos: ['Sortudo'] }, 'regras-161-aviso-antigo');
  const aviso = await removerPelaFicha(page, 'Sortudo');
  expect(aviso).toContain('não são desfeitos');
});
