// ============================================================
// Forma Selvagem: o que cada druida ainda conjura na forma (Círculo da Lua,
// Druida 18) e o item mágico fundido, que não conjura. Fichas semeadas já em forma.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirBlocosRecursos, abrirFicha, abrirMagiasDeItensSozinho, assentar, clicarBotaoFicha, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';
import { PASSIVOS_VERSAO } from '../../../site/js/regras-recursos-itens.js';

/** Ficha de Druida já em Forma Selvagem (Lobo). */
function druidaEmForma({ nivel, subclasse, preparadas = [] }) {
  return {
    classe: 'Druida', nivel, subclasse, xp: 355000, atributos: ATRIBUTOS_REGRAS,
    pericias_proficientes: ['Natureza', 'Sobrevivência'],
    magias_preparadas: preparadas.map(([nome, circulo]) => ({ nome, circulo, classe: 'Druida' })),
    recursos: { druida: { forma_selvagem_ativa: true, forma_selvagem_atual: { forma: 'Lobo', horas: 3, pv_temporarios: nivel } } },
  };
}

/** Espaços de magia gastos no círculo dado. */
async function gastos(page, circulo) {
  return Number((await personagemSalvo(page)).espacos_magia?.conjuracao?.[circulo] || 0);
}

/** Clica em Conjurar da magia preparada. */
async function conjurar(page, nome) {
  await clicarSeletorFicha(page, `[data-conjurar="${nome}"]`);
  await assentar(page).catch(() => {});
}

test('Círculo da Lua em forma: conjura magia do Círculo e recusa as demais', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, druidaEmForma({
    nivel: 6, subclasse: 'Círculo da Lua', preparadas: [['Raio Lunar', 2], ['Emaranhar', 1]],
  }), 'forma-magias-lua');
  await conjurar(page, 'Emaranhar');
  await expect(page.locator('#toast-container')).toContainText('Círculo da Lua');
  expect(await gastos(page, 1), 'não gasta espaço').toBe(0);

  await conjurar(page, 'Raio Lunar');
  await expect.poll(() => gastos(page, 2), { message: 'a magia do Círculo gasta o espaço' }).toBe(1);
  await expect(page.locator('#card-forma-selvagem')).toContainText('só as magias do Círculo da Lua');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Druida 18 em forma: conjura, menos magia com Material caro ou consumido', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, druidaEmForma({
    nivel: 18, subclasse: 'Círculo da Terra', preparadas: [['Emaranhar', 1], ['Reencarnar', 5]],
  }), 'forma-magias-18');

  await conjurar(page, 'Reencarnar');
  await expect(page.locator('#toast-container')).toContainText('Material');
  expect(await gastos(page, 5), 'não gasta espaço').toBe(0);

  await conjurar(page, 'Emaranhar');
  await expect.poll(() => gastos(page, 1), { message: 'magia sem Material caro gasta o espaço' }).toBe(1);
  await expect(page.locator('#card-forma-selvagem')).toContainText('todas, exceto com Material caro ou consumido');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Item fundido à forma não conjura e não gasta carga', async ({ context }) => {
  const { page, erros } = await abrirMagiasDeItensSozinho(await abrirFicha(context,
    druidaEmForma({ nivel: 6, subclasse: 'Círculo da Terra' }), 'forma-magias-item'));
  await clicarBotaoFicha(page, 'btn-add-inv', { esperar: '#lista-inv-cat' });
  await page.locator('#sel-inv-cat').selectOption('magicos');
  await page.locator('#busca-inv-cat').fill('Mísseis Mágicos');
  await page.locator('[data-item-magico]', { hasText: 'Varinha de Mísseis Mágicos' }).first().click();
  await page.click('#btn-confirmar-item-magico');
  await expect(page.locator('#toast-container')).toContainText('adicionado');
  await page.evaluate(() => window.fecharModalTodos());
  await assentar(page).catch(() => {});
  const equipar = page.locator('.inv-item[data-idx]', { hasText: 'Varinha de Mísseis Mágicos' }).locator('[data-sheet-equip]');
  if (await equipar.count()) await equipar.check();
  await assentar(page).catch(() => {});

  const cargas = async () => (await personagemSalvo(page)).inventario
    .find((i) => i.nome.includes('Mísseis Mágicos'))?.estado_recursos?.cargas;
  const antes = await cargas();
  await clicarSeletorFicha(page, '.magias-de-itens [data-conjurar-item]');
  await assentar(page).catch(() => {});
  await expect(page.locator('#toast-container')).toContainText('Forma Selvagem');
  await expect(page.locator('#modal-overlay'), 'a escolha do custo não abre').toBeHidden();
  expect(await cargas(), 'a carga continua igual').toBe(antes);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

/** Druida (Terra) em forma com uma segunda classe. */
function multiclasseEmForma({ druida = 2, classe, subclasse, nivel, recursos = {}, ...extra }) {
  const base = druidaEmForma({ nivel: druida, subclasse: druida >= 3 ? 'Círculo da Terra' : '' });
  return {
    ...base, ...extra,
    classe, subclasse, nivel: druida + nivel, schema_versao: 2,
    classes: [
      { classe, subclasse, nivel, ordem: 0 },
      { classe: 'Druida', subclasse: base.subclasse, nivel: druida, ordem: 1 },
    ],
    recursos: { ...base.recursos, ...recursos },
  };
}

/** Clica no botão com a ficha em forma: avisa o bloqueio e não muda o personagem salvo. */
async function recusaSemGastar(page, seletor) {
  await page.waitForSelector(seletor, { state: 'attached' });
  const antes = await personagemSalvo(page);
  await clicarSeletorFicha(page, seletor);
  await assentar(page).catch(() => {});
  await expect(page.locator('#toast-container')).toContainText('Forma Selvagem');
  await expect(page.locator('#modal-overlay'), 'nenhuma janela abre').toBeHidden();
  expect(await personagemSalvo(page), 'nada é gasto').toEqual(antes);
}

const TERRA_6 = { nivel: 6, subclasse: 'Círculo da Terra' };

/** Um caso por botão de conjurar que fica fora da lista de magias preparadas. */
const BOTOES = [
  ['magia personalizada', {
    ...druidaEmForma(TERRA_6),
    magias_customizadas: [{ nome: 'Raio Curto', circulo: 1, escola: 'Evocação', tempo_conjuracao: 'Ação', alcance: '9 metros', componentes: 'V', duracao: 'Instantânea', sempre_preparada: true }],
  }, '[data-conjurar-magia-custom="0"]'],
  ['invocação de pacto', multiclasseEmForma({
    classe: 'Bruxo', subclasse: '', nivel: 2,
    recursos: { bruxo: { invocacoes: [{ nome: 'Armadura de Sombras' }] } },
  }), '[data-conjurar-pacto="Armadura Arcana"]'],
  ['Recuperação Natural', druidaEmForma(TERRA_6), '[data-druida-subclasse-acao="recuperacao_magia"]'],
  ['Companheiro Selvagem', druidaEmForma(TERRA_6), '[data-druida-companheiro-acao="toggle"]'],
  ['Maestria de Magias', multiclasseEmForma({
    classe: 'Mago', subclasse: 'Evocação', nivel: 18,
    recursos: { mago: { maestria_magias: { c1: 'Mísseis Mágicos', c2: 'Invisibilidade' } } },
  }), '[data-mago-acao="maestria-1"]'],
  ['Assinatura Mágica', multiclasseEmForma({
    classe: 'Mago', subclasse: 'Evocação', nivel: 20,
    recursos: { mago: { assinaturas: { m1: 'Bola de Fogo', m2: 'Voo' } } },
  }), '[data-mago-acao="assinatura-1"]'],
  ['Companheiro Dracônico', multiclasseEmForma({
    classe: 'Feiticeiro', subclasse: 'Feitiçaria Dracônica', nivel: 18,
  }), '[data-feiticeiro-acao="companheiro-draconico"]'],
];

for (const [nome, ficha, seletor] of BOTOES) {
  test(`Em forma, ${nome} avisa e não gasta nada`, async ({ context }) => {
    const { page, erros } = await abrirFicha(context, ficha, 'forma-magias-botao');
    await recusaSemGastar(page, seletor);
    expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
  });
}

test('Druida 18 em forma: Companheiro Selvagem abre a escolha do familiar', async ({ context }) => {
  const { page, erros } = await abrirFicha(context,
    druidaEmForma({ nivel: 18, subclasse: 'Círculo da Terra' }), 'forma-magias-companheiro-18');
  await clicarSeletorFicha(page, '[data-druida-companheiro-acao="toggle"]', { esperar: '#btn-confirmar-familiar' });
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

/** Item equipado e sintonizado, com uma magia curada. */
const itemComMagia = (nome, linha, custo, extra = {}) => ({
  nome, tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true, ...extra,
  dados: {
    magico_id: 'teste', linha_tipo: linha, requer_sintonizacao: true, passivos_versao: PASSIVOS_VERSAO, efeitos: [],
    recursos: { cargas: { max: 10, recupera: 'todas' } }, magias: [{ nome: 'Curar Ferimentos', custo }],
  },
});

for (const [caso, item] of [
  ['cajado em uso', itemComMagia('Cajado de Teste', 'Cajado', { cargas: 1 })],
  ['pergaminho em uso', itemComMagia('Pergaminho Mágico (1º Círculo): Curar Ferimentos', 'Pergaminho', 'consome', { equipado: false })],
]) {
  test(`Druida 18 em forma, ${caso}: não conjura nem gasta`, async ({ context }) => {
    const ficha = druidaEmForma({ nivel: 18, subclasse: 'Círculo da Terra' });
    ficha.recursos.druida.forma_selvagem_atual.equipamento = 'usado';
    const { page, erros } = await abrirMagiasDeItensSozinho(
      await abrirFicha(context, { ...ficha, inventario: [item] }, 'forma-magias-mao'));
    await assentar(page).catch(() => {});
    const antes = (await personagemSalvo(page)).inventario;
    await clicarSeletorFicha(page, '.magias-de-itens [data-conjurar-item]');
    await assentar(page).catch(() => {});
    await expect(page.locator('#toast-container')).toContainText('itens de mão não contam');
    await expect(page.locator('#modal-overlay'), 'nenhuma janela abre').toBeHidden();
    expect((await personagemSalvo(page)).inventario, 'nada é gasto').toEqual(antes);
    expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
  });
}

test('Mestre Telecinético em forma: avisa e não gasta o uso', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, multiclasseEmForma({
    classe: 'Guerreiro', subclasse: 'Combatente Psíquico', nivel: 18,
  }), 'forma-magias-telecinese');
  await abrirBlocosRecursos(page);
  await recusaSemGastar(page, '[data-guerreiro-acao="mestre-telecinetico"]');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
