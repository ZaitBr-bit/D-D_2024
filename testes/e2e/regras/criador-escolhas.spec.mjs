// ============================================================
// Criador: escolhas de perícia, ferramenta e talento em cards, nos popups de
// espécie e de antecedente (390 px).
// ============================================================
import { expect, test } from '@playwright/test';
import {
  confirmarPopup, estado, irPara, marcarOpcoes, opcoesOferecidas, passoClasse, passoEspecie,
} from './criador-helpers.mjs';
import { abrirSite, personagemEmCriacao } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const CLERIGO = { classe: 'Clérigo', escolhasClasse: ['Protetor'] };
const PERICIA = 'escolha-pericia-especie';
const FERRAMENTA = 'escolha-ferramenta-especie';
const VERSATIL = 'escolha-talento-versatil';
const DO_ANTECEDENTE = 'escolha-talento-antecedente';

/** Card de uma opção numa lista de escolha. */
const card = (page, id, nome) => page.locator(`#${id} [data-opcao="${nome}"]`);

/** Toca no círculo do card. */
const tocarCirculo = (page, id, nome) => card(page, id, nome).locator('.opcao-check').click();

/** Texto do contador da lista. */
const contador = (page, id) => page.locator(`#${id} .opcao-contagem`).first();

/** Abre a criação com o Clérigo confirmado (e o Anão, para passar de Espécie) e para no passo `passo`. */
async function abrirNoPasso(context, passo) {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, CLERIGO);
  await irPara(page, 1);
  if (passo > 1) {
    await passoEspecie(page, { especie: 'Anão' });
    await irPara(page, passo);
  }
  return { page, erros };
}

/** Sem rolagem lateral e sem erro no console. */
async function conferirTela(page, erros) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await page.locator('#modal-container').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(erros, erros.join('; ')).toEqual([]);
}

/** Abre o popup do Humano com o talento Habilidoso marcado. */
async function abrirHumanoHabilidoso(page) {
  await page.locator('[data-especie="Humano"]').click();
  await page.locator('#versatil-talento-lista .opcao-card[data-opcao="Habilidoso"] .opcao-check').click();
  await card(page, VERSATIL, 'Atletismo').waitFor();
}

test('Humano: perícia abre popup sem marcar, Habilidoso busca e conta, e cancelar desfaz', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await abrirHumanoHabilidoso(page);
  await expect(page.locator('#modal-corpo select')).toHaveCount(0);

  await card(page, PERICIA, 'Arcanismo').locator('.opcao-nome').click();
  const detalhe = page.locator('.sub-modal-overlay');
  await expect(detalhe).toContainText('Inteligência');
  await expect(detalhe).toContainText('Recordar conhecimentos sobre magias');
  await detalhe.locator('.modal-fechar').click();
  await expect(card(page, PERICIA, 'Arcanismo')).not.toHaveClass(/selecionada/);
  await tocarCirculo(page, PERICIA, 'Arcanismo');
  await expect(card(page, PERICIA, 'Arcanismo')).toHaveClass(/selecionada/);
  await expect(contador(page, PERICIA)).toHaveText('1 de 1');
  expect(await opcoesOferecidas(page, VERSATIL)).not.toContain('Arcanismo');

  const busca = page.locator(`#${VERSATIL} .opcao-busca`);
  await busca.fill('atl');
  // A lista da Hábil, acima, encolhe ao marcar: o card tocado não pode sair do lugar.
  await card(page, VERSATIL, 'Atletismo').scrollIntoViewIfNeeded();
  const antesY = (await card(page, VERSATIL, 'Atletismo').boundingBox()).y;
  await tocarCirculo(page, VERSATIL, 'Atletismo');
  await expect(busca).toHaveValue('atl');
  await expect(contador(page, VERSATIL)).toHaveText('1 de 3');
  expect(Math.abs((await card(page, VERSATIL, 'Atletismo').boundingBox()).y - antesY)).toBeLessThanOrEqual(2);
  expect(await opcoesOferecidas(page, VERSATIL)).toEqual(['Atletismo']);
  expect(await opcoesOferecidas(page, PERICIA)).not.toContain('Atletismo');
  await busca.fill('');
  await tocarCirculo(page, VERSATIL, 'Acrobacia');
  await tocarCirculo(page, VERSATIL, 'Ferramentas de Ferreiro');
  await expect(contador(page, VERSATIL)).toHaveText('3 de 3');

  // Um toque troca a escolha única; a perícia que saiu volta ao Habilidoso.
  await tocarCirculo(page, PERICIA, 'Natureza');
  await expect(card(page, PERICIA, 'Natureza')).toHaveClass(/selecionada/);
  await expect(card(page, PERICIA, 'Arcanismo')).not.toHaveClass(/selecionada/);
  expect(await opcoesOferecidas(page, VERSATIL)).toContain('Arcanismo');
  expect(await opcoesOferecidas(page, VERSATIL)).not.toContain('Natureza');
  await conferirTela(page, erros);

  await confirmarPopup(page, 'popup-confirmar-especie');
  const p = await personagemEmCriacao(page);
  expect(p.pericia_especie).toBe('Natureza');
  expect(p.escolhas_talento.versatil).toEqual(['Atletismo', 'Acrobacia', 'Ferramentas de Ferreiro']);

  const antes = await estado(page);
  await page.locator('#btn-alterar-especie').click();
  await expect(card(page, PERICIA, 'Natureza')).toHaveClass(/selecionada/);
  await expect(contador(page, VERSATIL)).toHaveText('3 de 3');
  await tocarCirculo(page, PERICIA, 'Religião');
  await tocarCirculo(page, VERSATIL, 'Atletismo');
  await tocarCirculo(page, VERSATIL, 'Atuação');
  await expect(card(page, VERSATIL, 'Atuação')).toHaveClass(/selecionada/);
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  expect(await estado(page)).toBe(antes);
  await conferirTela(page, erros);
});

test('Kenku: duas perícias numa lista só, e a terceira não entra', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await page.locator('[data-especie="Kenku"]').click();
  await expect(page.locator('#modal-corpo select')).toHaveCount(0);
  await expect(page.locator(`#${PERICIA} .opcao-busca`)).toHaveCount(1);
  await marcarOpcoes(page, PERICIA, ['Furtividade', 'Atuação']);
  await expect(contador(page, PERICIA)).toHaveText('2 de 2');
  await tocarCirculo(page, PERICIA, 'Acrobacia');
  await expect(card(page, PERICIA, 'Acrobacia')).not.toHaveClass(/selecionada/);
  await expect(page.locator(`#${PERICIA} [data-opcao].selecionada`)).toHaveCount(2);
  await conferirTela(page, erros);
  await confirmarPopup(page, 'popup-confirmar-especie');
  expect((await personagemEmCriacao(page)).pericias_especie).toEqual(['Furtividade', 'Atuação']);
});

test('Warforged: ferramenta com busca, e o card inteiro marca', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await page.locator('[data-especie="Warforged"]').click();
  await expect(page.locator('#modal-corpo select')).toHaveCount(0);
  await page.locator(`#${FERRAMENTA} .opcao-busca`).fill('venen');
  expect(await opcoesOferecidas(page, FERRAMENTA)).toEqual(['Kit de Veneno']);
  await card(page, FERRAMENTA, 'Kit de Veneno').locator('.opcao-nome').click();
  await expect(card(page, FERRAMENTA, 'Kit de Veneno')).toHaveClass(/selecionada/);
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await marcarOpcoes(page, PERICIA, ['Acrobacia']);
  await conferirTela(page, erros);
  await confirmarPopup(page, 'popup-confirmar-especie');
  expect(await personagemEmCriacao(page))
    .toMatchObject({ pericia_especie: 'Acrobacia', ferramenta_especie: 'Kit de Veneno' });
});

test('Nobre: Habilidoso no popup do antecedente', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 2);
  await page.locator('[data-antecedente="Nobre"]').click();
  await page.locator('[data-opcao-ant="Baralho"]').click();
  await expect(page.locator('#modal-corpo select')).toHaveCount(0);
  await expect(contador(page, DO_ANTECEDENTE)).toHaveText('0 de 3');
  await expect(page.locator(`#${DO_ANTECEDENTE} .opcao-filtro`)).toHaveText(['Perícias', 'Ferramentas']);
  await marcarOpcoes(page, DO_ANTECEDENTE, ['Arcanismo', 'Kit de Veneno', 'Atletismo']);
  await conferirTela(page, erros);
  await confirmarPopup(page, 'popup-confirmar-antecedente');
  expect((await personagemEmCriacao(page)).escolhas_talento.antecedente)
    .toEqual(['Arcanismo', 'Kit de Veneno', 'Atletismo']);
});

test('Artesão e Artista: a ferramenta marcada no popup sai da lista do talento', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 2);
  await page.locator('[data-antecedente="Artesão"]').click();
  await expect(page.locator('#modal-corpo select')).toHaveCount(0);
  await marcarOpcoes(page, DO_ANTECEDENTE, ['Ferramentas de Ferreiro']);
  await page.locator('[data-opcao-ant="Ferramentas de Ferreiro"]').click();
  expect(await opcoesOferecidas(page, DO_ANTECEDENTE)).not.toContain('Ferramentas de Ferreiro');
  await expect(contador(page, DO_ANTECEDENTE)).toHaveText('0 de 3');
  await conferirTela(page, erros);
  await page.locator('#modal-acoes').getByText('Cancelar').click();

  await page.locator('[data-antecedente="Artista"]').click();
  await expect(contador(page, DO_ANTECEDENTE)).toHaveText('0 de 3');
  await expect(page.locator('#modal-corpo')).toContainText('Escolhas — Músico');
  // Dez instrumentos: sem busca.
  await expect(page.locator(`#${DO_ANTECEDENTE} .opcao-busca`)).toHaveCount(0);
  await page.locator('[data-opcao-ant="Lira"]').click();
  expect(await opcoesOferecidas(page, DO_ANTECEDENTE)).not.toContain('Lira');
  await conferirTela(page, erros);
});

test('Elfo: só as três perícias dos Sentidos Aguçados, sem busca', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await passoEspecie(page, { especie: 'Elfo', traco: 'Drow', periciaEspecie: ['Percepção'] });
  await page.locator('#btn-alterar-especie').click();
  expect(await opcoesOferecidas(page, PERICIA)).toEqual(['Intuição', 'Percepção', 'Sobrevivência']);
  await expect(page.locator(`#${PERICIA} .opcao-busca`)).toHaveCount(0);
  await expect(card(page, PERICIA, 'Percepção')).toHaveClass(/selecionada/);
  await conferirTela(page, erros);
});

test('sem os dados do livro, o popup da perícia mostra só o atributo', async ({ context }) => {
  await context.route('**/capitulo1_regras.json', (rota) => rota.abort());
  const { page } = await abrirNoPasso(context, 1);
  await page.locator('[data-especie="Humano"]').click();
  await card(page, PERICIA, 'Arcanismo').locator('.opcao-nome').click();
  await expect(page.locator('.sub-modal-overlay .modal-corpo')).toHaveText('Atributo: Inteligência');
});

test('Warforged reaberto: a ferramenta que veio do antecedente ou do talento dele não é oferecida', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await passoEspecie(page, { especie: 'Warforged', periciaEspecie: ['Acrobacia'], ferramentaEspecie: 'Kit de Veneno' });
  await irPara(page, 2);
  await page.locator('[data-antecedente="Charlatão"]').click();
  await marcarOpcoes(page, DO_ANTECEDENTE, ['Ferramentas de Ferreiro', 'Arcanismo', 'Natureza']);
  await confirmarPopup(page, 'popup-confirmar-antecedente');
  await irPara(page, 1);
  await page.locator('#btn-alterar-especie').click();
  const oferecidas = await opcoesOferecidas(page, FERRAMENTA);
  expect(oferecidas).not.toContain('Kit de Falsificação');
  expect(oferecidas).not.toContain('Ferramentas de Ferreiro');
  expect(oferecidas).toContain('Ferramentas de Ladrão');
  await expect(card(page, FERRAMENTA, 'Kit de Veneno')).toHaveClass(/selecionada/);
  await conferirTela(page, erros);
});

test('Warforged reaberto: a ferramenta já marcada continua mesmo se o antecedente também a der', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await passoEspecie(page, { especie: 'Warforged', periciaEspecie: ['Acrobacia'], ferramentaEspecie: 'Ferramentas de Ladrão' });
  await irPara(page, 2);
  await page.locator('[data-antecedente="Criminoso"]').click();
  await confirmarPopup(page, 'popup-confirmar-antecedente');
  await irPara(page, 1);
  await page.locator('#btn-alterar-especie').click();
  await expect(card(page, FERRAMENTA, 'Ferramentas de Ladrão')).toHaveClass(/selecionada/);
  await conferirTela(page, erros);
});

/** Grava campos no personagem em criação, como viriam de um rascunho antigo. */
const gravar = (page, campos) => page.evaluate(async (novos) => {
  const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
  Object.assign(wizard.personagem, novos);
}, campos);

test('Warforged: o talento do antecedente não oferece a ferramenta da espécie', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await passoEspecie(page, { especie: 'Warforged', periciaEspecie: ['Acrobacia'], ferramentaEspecie: 'Kit de Veneno' });
  await irPara(page, 2);
  for (const nome of ['Charlatão', 'Nobre']) {
    await page.locator(`[data-antecedente="${nome}"]`).click();
    expect(await opcoesOferecidas(page, DO_ANTECEDENTE), nome).not.toContain('Kit de Veneno');
    expect(await opcoesOferecidas(page, DO_ANTECEDENTE), nome).toContain('Kit de Herbalismo');
    await page.locator('#modal-acoes').getByText('Cancelar').click();
  }
  await conferirTela(page, erros);
});

test('ferramenta da espécie: a já marcada no talento continua, e espécie sem ferramenta não filtra', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await passoEspecie(page, { especie: 'Warforged', periciaEspecie: ['Acrobacia'], ferramentaEspecie: 'Kit de Veneno' });
  await irPara(page, 2);
  await page.locator('[data-antecedente="Charlatão"]').click();
  await marcarOpcoes(page, DO_ANTECEDENTE, ['Ferramentas de Ferreiro', 'Arcanismo', 'Natureza']);
  await confirmarPopup(page, 'popup-confirmar-antecedente');

  await gravar(page, { ferramenta_especie: 'Ferramentas de Ferreiro' });
  await page.locator('#btn-alterar-antecedente').click();
  await expect(card(page, DO_ANTECEDENTE, 'Ferramentas de Ferreiro')).toHaveClass(/selecionada/);
  await page.locator('#modal-acoes').getByText('Cancelar').click();

  await gravar(page, { especie: 'Anão', ferramenta_especie: 'Kit de Veneno' });
  await page.locator('#btn-alterar-antecedente').click();
  expect(await opcoesOferecidas(page, DO_ANTECEDENTE)).toContain('Kit de Veneno');
  await conferirTela(page, erros);
});

/** True se o primeiro elemento de `antes` vem antes do de `depois` no corpo do popup. */
const precede = (page, antes, depois) => page.locator('#modal-corpo').evaluate((corpo, [a, d]) =>
  Boolean(corpo.querySelector(a).compareDocumentPosition(corpo.querySelector(d)) & Node.DOCUMENT_POSITION_FOLLOWING),
[antes, depois]);

test('popups de classe, espécie e antecedente: as escolhas vêm antes dos dados e dos cards', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await page.locator('[data-classe="Clérigo"]').click();
  await page.locator('#popup-confirmar-classe').waitFor();
  expect(await precede(page, '[data-escolha-classe]', '.popup-dados'), 'classe: escolhas antes dos dados').toBe(true);
  expect(await precede(page, '.popup-dados', '[data-info]'), 'classe: dados antes dos cards').toBe(true);
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  await passoClasse(page, CLERIGO);

  await irPara(page, 1);
  await page.locator('[data-especie="Humano"]').click();
  await page.locator('#popup-confirmar-especie').waitFor();
  expect(await precede(page, `#${PERICIA}`, '.popup-dados'), 'espécie: perícia antes dos dados').toBe(true);
  expect(await precede(page, '#versatil-talento-lista', '.popup-dados'), 'espécie: talento antes dos dados').toBe(true);
  expect(await precede(page, '.popup-dados', '[data-info]'), 'espécie: dados antes dos traços').toBe(true);
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  await passoEspecie(page, { especie: 'Anão' });

  await irPara(page, 2);
  await page.locator('[data-antecedente="Nobre"]').click();
  await page.locator('#popup-confirmar-antecedente').waitFor();
  expect(await precede(page, '[data-escolha-ant]', '.popup-dados'), 'antecedente: kit antes dos dados').toBe(true);
  expect(await precede(page, `#${DO_ANTECEDENTE}`, '.popup-dados'), 'antecedente: talento antes dos dados').toBe(true);
  expect(await precede(page, '.popup-dados', '[data-info]'), 'antecedente: dados antes do card').toBe(true);
  await conferirTela(page, erros);
});

test('Artesão: a ferramenta da espécie não é oferecida, e a já marcada continua', async ({ context }) => {
  const { page, erros } = await abrirNoPasso(context, 1);
  await passoEspecie(page, { especie: 'Warforged', periciaEspecie: ['Acrobacia'], ferramentaEspecie: 'Ferramentas de Ferreiro' });
  await irPara(page, 2);
  const oferta = (nome) => page.locator(`[data-opcao-ant="${nome}"]`);
  await page.locator('[data-antecedente="Artesão"]').click();
  await expect(oferta('Ferramentas de Carpinteiro')).toHaveCount(1);
  await expect(oferta('Ferramentas de Ferreiro')).toHaveCount(0);
  await oferta('Ferramentas de Carpinteiro').click();
  await marcarOpcoes(page, DO_ANTECEDENTE);
  await confirmarPopup(page, 'popup-confirmar-antecedente');

  await gravar(page, { ferramenta_especie: 'Ferramentas de Carpinteiro' });
  await page.locator('#btn-alterar-antecedente').click();
  await expect(oferta('Ferramentas de Carpinteiro')).toHaveClass(/selecionada/);
  await page.locator('#modal-acoes').getByText('Cancelar').click();

  // Espécie sem ferramenta: o campo que sobrou de um rascunho não filtra.
  await gravar(page, { especie: 'Anão', ferramenta_especie: 'Ferramentas de Ferreiro' });
  await page.locator('#btn-alterar-antecedente').click();
  await expect(oferta('Ferramentas de Ferreiro')).toHaveCount(1);
  await conferirTela(page, erros);
});

