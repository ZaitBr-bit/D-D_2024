// ============================================================
// Criador, passo Equipamento: opções em uma linha, "O que você leva" compacto,
// item em popup e o bloco "Comprar ou adicionar itens" recolhido (390 px).
// ============================================================
import { expect, test } from '@playwright/test';
import { estado, irPara, passoEquipamento, preencherAte } from './criador-helpers.mjs';
import { abrirSite, assentar, personagemEmCriacao } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const GUERREIRO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const BARDO = {
  classe: 'Bardo', pericias: 3, especie: 'Anão', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'],
};
const CLERIGO = {
  classe: 'Clérigo', escolhasClasse: ['Protetor'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const AVISO_COTA = 'Você leva Cota de Malha, mas não está vestindo.';

const opcao = (page, tipo, letra) => page.locator(`[data-equip-tipo="${tipo}"][data-equip-letra="${letra}"]`);
const comprar = (page) => page.locator('details[data-details-id="criador-comprar"]');
const linhaDe = (page, nome) => page.locator('#lista-inventario .inv-item', { hasText: nome });
const dinheiro = (page) => page.locator('#equip-dinheiro');
const falta = (page) => page.locator('#criador-falta');
const popup = (page) => page.locator('#modal-container');
const subPopup = (page) => page.locator('.sub-modal-overlay').last();
const rolagem = (page) => page.evaluate(() => window.scrollY);

/** Abre a criação e vai ao passo Equipamento, sem escolher nada nele. */
async function noEquipamento(context, roteiro) {
  const aberto = await abrirSite(context, '#criar');
  await preencherAte(aberto.page, roteiro, 3);
  await irPara(aberto.page, 4);
  return aberto;
}

/** Abre a criação e escolhe as opções do roteiro no passo Equipamento. */
async function comPacotes(context) {
  const aberto = await noEquipamento(context, GUERREIRO);
  await passoEquipamento(aberto.page, GUERREIRO);
  return aberto;
}

/** Item do personagem em criação pelo nome. */
async function item(page, nome) {
  return (await personagemEmCriacao(page)).inventario.find((i) => i.nome === nome);
}

/** Abre o popup do item tocando no nome. */
async function abrirItem(page, nome) {
  await linhaDe(page, nome).locator('[data-info-inv]').click();
  await expect(page.locator('#modal-titulo')).toHaveText(nome);
}

test('a lista começa perto do topo e o opcional nasce recolhido', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(() => rolagem(page)).toBe(0);
  const lista = await page.locator('#lista-inventario').boundingBox();
  expect(lista.y).toBeLessThanOrEqual(620);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(844 * 2.5);
  await expect(dinheiro(page)).toHaveText('18 PO');
  await expect(comprar(page)).not.toHaveAttribute('open', '');
  await expect(comprar(page).locator('summary')).toContainText('Comprar ou adicionar itens');
  await expect(comprar(page).locator('summary')).toContainText('opcional');
  await expect(page.locator('#wizard-content')).toContainText('Da classe: Guerreiro');
  await expect(page.locator('#wizard-content')).toContainText('Do antecedente: Soldado');
  await expect(opcao(page, 'classe', 'C')).toContainText('155 PO (apenas dinheiro)');
  await expect(opcao(page, 'classe', 'A')).toHaveAttribute('aria-pressed', 'true');
  expect(erros).toEqual([]);
});

test('o aviso de armadura some ao equipar e a pendência não muda', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await expect(page.locator('#wizard-content')).toContainText(AVISO_COTA);
  await expect(falta(page)).toHaveText('Tudo certo neste passo');
  await expect(page.locator('#lista-inventario')).not.toContainText('Equipados');

  const botao = linhaDe(page, 'Cota de Malha').locator('[data-equip-idx]');
  await expect(botao).toHaveText('Equipar');
  await expect(botao).toHaveAttribute('aria-pressed', 'false');
  await botao.click();

  await expect(page.locator('#wizard-content')).not.toContainText('mas não está vestindo');
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  await expect(botao).toHaveText('Equipado ✓');
  await expect(botao).toBeFocused();
  expect((await item(page, 'Cota de Malha')).equipado).toBe(true);
  const textos = await page.locator('#lista-inventario > *').allInnerTexts();
  expect(textos[0].toUpperCase()).toContain('EQUIPADOS');
  expect(textos[1]).toContain('Cota de Malha');
  expect(textos[2].toUpperCase()).toContain('MOCHILA');
  await expect(falta(page)).toHaveText('Tudo certo neste passo');
  expect(erros).toEqual([]);
});

test('o Escudo do pacote não conta como armadura no aviso', async ({ context }) => {
  const { page, erros } = await noEquipamento(context, CLERIGO);
  await passoEquipamento(page, CLERIGO);
  const aviso = page.locator('.equip-aviso');
  await expect(aviso).toHaveText('Você leva Cota de Malha Parcial, mas não está vestindo.');
  await linhaDe(page, 'Escudo').locator('[data-equip-idx]').click();
  await expect(aviso, 'só o escudo vestido').toHaveText('Você leva Cota de Malha Parcial, mas não está vestindo.');
  await linhaDe(page, 'Cota de Malha Parcial').locator('[data-equip-idx]').click();
  await expect(aviso).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('Enter duas vezes no nome do item abre um popup só', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await linhaDe(page, 'Azagaia').locator('[data-info-inv]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-titulo')).toHaveText('Azagaia');
  await assentar(page);
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(page.locator('.equip-popup')).toHaveCount(1);
  expect(erros).toEqual([]);
});

test('o popup do item muda a quantidade, remove com confirmação e abre as propriedades', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await expect(linhaDe(page, 'Azagaia')).toContainText('×8');

  await abrirItem(page, 'Azagaia');
  await expect(popup(page).locator('[data-equip-idx]'), 'a arma já tem o botão na linha').toHaveCount(0);
  await popup(page).locator('[data-qty-plus-inv]').click();
  await expect(popup(page).locator('.equip-qtd-valor')).toHaveText('9');
  await expect(linhaDe(page, 'Azagaia')).toContainText('×9');
  await popup(page).locator('[data-qty-minus-inv]').click();
  await expect(popup(page).locator('.equip-qtd-valor')).toHaveText('8');
  await popup(page).locator('[data-remover-idx]').click();
  await expect(subPopup(page)).toContainText('Deseja realmente remover');
  await subPopup(page).locator('#btn-confirmar-rem-inv').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(linhaDe(page, 'Azagaia')).toHaveCount(0);
  expect(await item(page, 'Azagaia')).toBeUndefined();

  // O Kit de Explorador de Masmorras entra como itens soltos (KITS_EXPANSAO); o de Curandeiro é um item só.
  await abrirItem(page, 'Kit de Curandeiro');
  await expect(popup(page).locator('.equip-descricao')).not.toBeEmpty();
  const equipar = popup(page).locator('[data-equip-idx]');
  await expect(equipar).toHaveText('Equipar');
  await equipar.click();
  await expect(equipar).toHaveAttribute('aria-pressed', 'true');
  expect((await item(page, 'Kit de Curandeiro')).equipado).toBe(true);
  await page.locator('.modal-fechar').click();

  await abrirItem(page, 'Espada Grande');
  await expect(page.locator('#modal-corpo details')).toHaveCount(0);
  const propriedade = page.locator('#modal-corpo [data-info]').first();
  const nome = await propriedade.getAttribute('data-info');
  await propriedade.click();
  await expect(subPopup(page).locator('h2')).toHaveText(nome);
  await subPopup(page).locator('[data-fechar-sub]').click();
  await page.locator('.modal-fechar').click();
  expect(erros).toEqual([]);
});

test('quantidade zero remove o item e fecha o popup', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await abrirItem(page, 'Espada Grande');
  await popup(page).locator('[data-qty-minus-inv]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(linhaDe(page, 'Espada Grande')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('o bloco de compra continua aberto, com o campo e a rolagem, depois de redesenhar e de voltar', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await comprar(page).locator('summary').click();
  await page.locator('#input-moeda-po').fill('5');
  await expect(dinheiro(page)).toHaveText('5 PO');

  const botao = linhaDe(page, 'Cota de Malha').locator('[data-equip-idx]');
  await botao.evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const antes = await rolagem(page);
  await botao.click();
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  await assentar(page);
  await expect(comprar(page)).toHaveAttribute('open', '');
  await expect(page.locator('#input-moeda-po')).toHaveValue('5');
  expect(Math.abs(await rolagem(page) - antes)).toBeLessThanOrEqual(2);

  await irPara(page, 6);
  await irPara(page, 4);
  await expect(comprar(page)).toHaveAttribute('open', '');
  await expect(page.locator('#input-moeda-po')).toHaveValue('5');
  expect(erros).toEqual([]);
});

test('o peso acompanha a lista', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  const peso = page.locator('#equip-peso');
  // O bloco está fechado: `textContent` lê mesmo sem o elemento visível.
  const antes = (await peso.textContent()).trim();
  expect(antes).toMatch(/^Peso: [\d,]+ \/ [\d,]+ kg$/);
  await abrirItem(page, 'Cota de Malha');
  await popup(page).locator('[data-qty-plus-inv]').click();
  await expect(peso).not.toHaveText(antes);
  expect(erros).toEqual([]);
});

test('trocar a opção da classe troca os itens e o dinheiro', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await opcao(page, 'classe', 'B').click();
  await expect(opcao(page, 'classe', 'B')).toHaveAttribute('aria-pressed', 'true');
  await expect(opcao(page, 'classe', 'A')).toHaveAttribute('aria-pressed', 'false');
  await expect(linhaDe(page, 'Cimitarra')).toHaveCount(1);
  await expect(linhaDe(page, 'Cota de Malha')).toHaveCount(0);
  await expect(dinheiro(page)).toHaveText('25 PO');
  expect(erros).toEqual([]);
});

test('o instrumento do Bardo é escolhido em cards e a pendência leva a eles', async ({ context }) => {
  const { page, erros } = await noEquipamento(context, BARDO);
  await expect(page.locator('#wizard-content select')).toHaveCount(0);
  await opcao(page, 'classe', 'A').click();
  await opcao(page, 'antecedente', 'A').click();
  await expect(falta(page)).toHaveText('Falta: instrumento');
  await falta(page).click();
  await expect(page.locator('#escolha-instrumento-classe')).toHaveClass(/criador-alvo/);

  const lira = page.locator('#escolha-instrumento-classe [data-opcao="Lira"]');
  await lira.click();
  await expect(lira).toHaveClass(/selecionada/);
  await expect(linhaDe(page, 'Lira')).toHaveCount(1);
  await expect(falta(page)).toHaveText('Tudo certo neste passo');

  await lira.click();
  await expect(falta(page)).toHaveText('Falta: instrumento');
  expect(JSON.parse(await estado(page)).personagem.instrumento_classe_escolhido).toBeNull();
  expect(erros).toEqual([]);
});

/** Nomes dos itens do personagem em criação, na ordem. */
async function nomesDoInventario(page) {
  return (await personagemEmCriacao(page)).inventario.map((i) => i.nome);
}

/** Bardo no passo Equipamento com a opção A nos dois pacotes. */
async function bardoComPacotes(context) {
  const aberto = await noEquipamento(context, BARDO);
  await opcao(aberto.page, 'classe', 'A').click();
  await opcao(aberto.page, 'antecedente', 'A').click();
  return aberto;
}

test('Enter duas vezes em "Remover item" tira só o item escolhido', async ({ context }) => {
  const { page, erros } = await bardoComPacotes(context);
  const antes = await nomesDoInventario(page);
  await page.locator('#lista-inventario [data-info-inv="0"]').click();
  await popup(page).locator('[data-remover-idx]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('.sub-modal-overlay').first()).toBeVisible();
  const confirmacoes = await page.locator('.sub-modal-overlay').count();
  // Confirma todas as que abriram, da de cima para a de baixo.
  await page.evaluate(() => [...document.querySelectorAll('.sub-modal-overlay .btn-danger')].reverse()
    .forEach((botao) => botao.click()));
  expect(await nomesDoInventario(page)).toEqual(antes.slice(1));
  expect(confirmacoes, 'uma confirmação só').toBe(1);
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('instrumento fora da lista não muda ao desenhar, e Equipar alterna uma vez', async ({ context }) => {
  const { page, erros } = await bardoComPacotes(context);
  await page.evaluate(async () => {
    const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
    wizard.personagem.instrumento_classe_escolhido = 'Bandolim';
  });
  await irPara(page, 3);
  await irPara(page, 4);
  const botao = linhaDe(page, 'Adaga').locator('[data-equip-idx]').first();
  await botao.click();
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  expect((await personagemEmCriacao(page)).instrumento_classe_escolhido).toBe('Bandolim');
  expect(erros).toEqual([]);
});

test('sem rolagem lateral em 360 e 390 px', async ({ context }) => {
  const { page, erros } = await comPacotes(context);
  await comprar(page).locator('summary').click();
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBeLessThanOrEqual(width);
    await abrirItem(page, 'Espada Grande');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `popup, ${width} px`)
      .toBeLessThanOrEqual(width);
    await page.locator('.modal-fechar').click();
  }
  expect(erros).toEqual([]);
});
