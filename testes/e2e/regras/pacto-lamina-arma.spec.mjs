// ============================================================
// Issue #160: arma do Pacto da Lâmina (vincular arma mágica ou conjurar do catálogo, Carisma, proficiência, tipo de dano).
// Todos os botões novos são clicados.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

/** Maça mágica do acervo (marca `magico_id`): o vínculo do pacto só aceita arma mágica. */
const MACA = {
  nome: 'Maça', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
  dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d6 Contundente', propriedades: '—', maestria: 'Lentidão', peso: '2 kg', magico_id: 'arma-mais-1', raridade: 'Incomum', requer_sintonizacao: false },
};

/** Bruxo 3 com Pacto da Lâmina, Car 16 e For 10, e uma Maça equipada. */
const BRUXO_3 = {
  classe: 'Bruxo', nivel: 3, xp: 900, atributos: { ...ATRIBUTOS_REGRAS, forca: 10, carisma: 16 },
  pericias_proficientes: ['Arcanismo', 'Enganação'],
  inventario: [MACA],
  recursos: { bruxo: { invocacoes: [{ nome: 'Pacto da Lâmina' }] } },
};

/** Abre o popup da arma do pacto pelo botão do card. */
async function abrirPopup(page) {
  await clicarSeletorFicha(page, '[data-pacto-lamina-acao="abrir"]', { esperar: '#btn-confirmar-arma-pacto' });
}

/** Linha de ataque do item (seção Ataques). */
const linha = (page, nome) => page.locator('#secao-ataques .ataque-item', { hasText: nome });

test('vincular a Maça: Carisma, proficiência e selo; tipo de dano escolhido; conjurar troca o vínculo; encerrar remove a conjurada', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, BRUXO_3, 'pacto-lamina-arma');
  await assentar(page).catch(() => {});
  expect((await personagemSalvo(page)).inventario[0].dados.arma_pacto, 'controle: sem vínculo').toBeFalsy();
  await expect(linha(page, 'Maça').locator('[data-selo-atributo]')).toContainText('FOR');

  // Cenário A: vincular a Maça do inventário, com dano Necrótico.
  await abrirPopup(page);
  await page.locator('#pacto-lamina-lista [data-opcao="0"]').click();
  await page.locator('[data-pacto-dano="Necrótico"]').click();
  await page.locator('#btn-confirmar-arma-pacto').click();
  await assentar(page).catch(() => {});
  let salvo = await personagemSalvo(page);
  expect(salvo.inventario[0].dados.arma_pacto).toBe(true);
  expect(salvo.inventario[0].dados.tipo_dano_pacto).toBe('Necrótico');
  await expect(linha(page, 'Maça').locator('[data-selo-atributo="carisma"]')).toContainText('CAR');
  await expect(linha(page, 'Maça')).toContainText('Arma do pacto');
  await expect(linha(page, 'Maça')).toContainText('Necrótico');
  await expect(page.locator('[data-arma-pacto-atual]')).toContainText('Maça');

  // Cenário B: conjurar a Espada Longa; a Maça continua no inventário, sem a marca.
  await abrirPopup(page);
  await page.locator('[data-pacto-lamina-acao="conjurar"]').click();
  await page.locator('#pacto-lamina-lista [data-opcao="Espada Longa"]').click();
  await page.locator('[data-pacto-dano="Radiante"]').click();
  await page.locator('#btn-confirmar-arma-pacto').click();
  await assentar(page).catch(() => {});
  salvo = await personagemSalvo(page);
  const espada = salvo.inventario.find(i => i.nome === 'Espada Longa');
  expect(espada?.dados.arma_pacto).toBe(true);
  expect(espada.origem.tipo).toBe('pacto_lamina');
  expect(espada.dados.tipo_dano_pacto).toBe('Radiante');
  // Espada Longa é Marcial e o Bruxo não tem a proficiência: só o vínculo a concede (Car +3, proficiência +2).
  await expect(linha(page, 'Espada Longa')).toContainText('Atq +5');
  await expect(linha(page, 'Espada Longa')).toContainText('Radiante');
  const maca = salvo.inventario.find(i => i.nome === 'Maça');
  expect(maca, 'a arma do jogador continua no inventário').toBeTruthy();
  expect(maca.dados.arma_pacto).toBeFalsy();

  // Cenário C: encerrar o vínculo remove a conjurada e mantém a Maça.
  await clicarSeletorFicha(page, '[data-pacto-lamina-acao="encerrar"]');
  await expect.poll(async () => (await personagemSalvo(page)).inventario.map(i => i.nome)).toEqual(['Maça']);
  await expect(page.locator('[data-arma-pacto-atual]')).toContainText('nenhuma');

  // Vincular a Maça e depois conjurar: trocar o vínculo nunca apaga a arma do jogador.
  await abrirPopup(page);
  await page.locator('#pacto-lamina-lista [data-opcao="0"]').click();
  await page.locator('#btn-confirmar-arma-pacto').click();
  await expect.poll(async () => (await personagemSalvo(page)).inventario[0].dados.arma_pacto).toBe(true);
  await abrirPopup(page);
  await page.locator('[data-pacto-lamina-acao="conjurar"]').click();
  await page.locator('#pacto-lamina-lista [data-opcao="Espada Longa"]').click();
  await page.locator('#btn-confirmar-arma-pacto').click();
  await expect.poll(async () => (await personagemSalvo(page)).inventario.map(i => i.nome)).toEqual(['Espada Longa', 'Maça']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('multiclasse Guerreiro 5/Bruxo 3 com For 18 e Car 14: o selo continua FOR; Bruxo como segunda classe oferece o vínculo', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8, xp: 34000,
    atributos: { ...ATRIBUTOS_REGRAS, forca: 18, carisma: 14 },
    inventario: [MACA],
    recursos: { bruxo: { invocacoes: [{ nome: 'Pacto da Lâmina' }] } },
    classes: [
      { classe: 'Guerreiro', subclasse: 'Campeão', nivel: 5, ordem: 0 },
      { classe: 'Bruxo', subclasse: '', nivel: 3, ordem: 1 },
    ],
    schema_versao: 2,
  }, 'pacto-lamina-multi');
  await assentar(page).catch(() => {});
  await abrirPopup(page);
  await page.locator('#pacto-lamina-lista [data-opcao="0"]').click();
  await page.locator('#btn-confirmar-arma-pacto').click();
  await expect.poll(async () => (await personagemSalvo(page)).inventario[0].dados.arma_pacto).toBe(true);
  await expect(linha(page, 'Maça').locator('[data-selo-atributo]')).toContainText('FOR');
  await expect(linha(page, 'Maça')).toContainText('Arma do pacto');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('arma marcada sem Pacto da Lâmina: atributo normal, sem selo; com o pacto o popup mostra Padrão (CAR)', async ({ context }) => {
  const macaPacto = { ...MACA, dados: { ...MACA.dados, arma_pacto: true } };
  const semPacto = await abrirFicha(context, { ...BRUXO_3, inventario: [macaPacto], recursos: { bruxo: { invocacoes: [] } } }, 'pacto-lamina-sem-pacto');
  await assentar(semPacto.page).catch(() => {});
  await expect(linha(semPacto.page, 'Maça').locator('[data-selo-atributo]')).toContainText('FOR');
  await expect(linha(semPacto.page, 'Maça')).not.toContainText('Arma do pacto');
  await expect(semPacto.page.locator('.inv-item', { hasText: 'Maça' }).first()).not.toContainText('Arma do pacto');
  expect(semPacto.erros, `erros: ${semPacto.erros.join('; ')}`).toEqual([]);

  const comPacto = await abrirFicha(context, { ...BRUXO_3, inventario: [macaPacto] }, 'pacto-lamina-com-pacto');
  await assentar(comPacto.page).catch(() => {});
  await expect(linha(comPacto.page, 'Maça').locator('[data-selo-atributo]')).toContainText('CAR');
  await expect(linha(comPacto.page, 'Maça')).toContainText('Arma do pacto');
  await comPacto.page.locator('.inv-item', { hasText: 'Maça' }).first().locator('[data-info-inv-sheet]').first().click();
  await comPacto.page.waitForSelector('#sel-atributo-item', { timeout: 10_000 });
  await expect(comPacto.page.locator('#sel-atributo-item option').first()).toContainText('Padrão (CAR)');
});

test('arma comum do inventário não é oferecida para vincular; sem arma mágica o popup orienta e o conjurar segue disponível', async ({ context }) => {
  const comum = { ...MACA, dados: { ...MACA.dados, magico_id: undefined, raridade: undefined, requer_sintonizacao: undefined } };
  const { page, erros } = await abrirFicha(context, { ...BRUXO_3, inventario: [comum] }, 'pacto-lamina-comum');
  await assentar(page).catch(() => {});
  await abrirPopup(page);
  await expect(page.locator('#pacto-lamina-lista [data-opcao]')).toHaveCount(0);
  await expect(page.locator('[data-pacto-lamina-vazio]')).toContainText('Conjurar arma');
  await page.locator('[data-pacto-lamina-acao="conjurar"]').click();
  await expect(page.locator('#pacto-lamina-lista [data-opcao="Espada Longa"]')).toBeVisible();
  expect(erros, `erros: ${erros.join('; ')}`).toEqual([]);
});

test('conjurar sem mãos livres cria a arma desequipada e avisa; desfazer a conjurada avisa', async ({ context }) => {
  const adaga = { nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante', propriedades: 'Leve' } };
  const { page, erros } = await abrirFicha(context, { ...BRUXO_3, inventario: [MACA, adaga] }, 'pacto-lamina-maos');
  await assentar(page).catch(() => {});
  await abrirPopup(page);
  await page.locator('[data-pacto-lamina-acao="conjurar"]').click();
  await page.locator('#pacto-lamina-lista [data-opcao="Espada Longa"]').click();
  await page.locator('#btn-confirmar-arma-pacto').click();
  await expect(page.locator('.toast', { hasText: 'Sem mãos livres' })).toBeVisible();
  await expect.poll(async () => (await personagemSalvo(page)).inventario.find(i => i.nome === 'Espada Longa')?.equipado).toBe(false);
  await clicarSeletorFicha(page, '[data-pacto-lamina-acao="encerrar"]');
  await expect(page.locator('.toast', { hasText: 'Arma conjurada desfeita' })).toBeVisible();
  expect(erros, `erros: ${erros.join('; ')}`).toEqual([]);
});
