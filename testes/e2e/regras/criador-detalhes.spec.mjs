// ============================================================
// Criador, passo Detalhes ("Últimos detalhes"): idiomas e tamanho em botões,
// blocos opcionais recolhidos e "Confira seu personagem" (390 px).
// ============================================================
import { expect, test } from '@playwright/test';
import { irPara, preencherAte } from './criador-helpers.mjs';
import { abrirSite, assentar, passoAtual, personagemEmCriacao, personagemSalvo } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const GUERREIRO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const HUMANO = { ...GUERREIRO, especie: 'Humano', periciaEspecie: ['Natureza'], versatil: 'Habilidoso' };
const MAGO = {
  classe: 'Mago', pericias: 2, equip: ['A', 'A'], truques: 3, magias: 6, preparadasMago: 4,
  especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
  iniciado: [{ atributo: 'inteligencia' }],
};
const BLOCOS = ['criador-alinhamento', 'criador-aparencia', 'criador-historia', 'criador-conferir'];
const CHAVE_RASCUNHO = 'dnd_rascunho_criacao';

/** Linha "Falta" do rodapé. */
const falta = (page) => page.locator('#criador-falta');
/** Bloco recolhível pelo id. */
const bloco = (page, id) => page.locator(`details[data-details-id="${id}"]`);
/** Card do alinhamento pela sigla. */
const alinhamento = (page, valor) => page.locator(`[data-alinhamento="${valor}"]`);
/** Linha de "Confira seu personagem" que leva ao passo. */
const linhaConferir = (page, passo) => page.locator(`[data-conferir-passo="${passo}"]`);

/** Abre a criação, preenche os passos anteriores e para em Detalhes sem preencher nada. */
async function emDetalhes(context, roteiro = GUERREIRO) {
  const aberto = await abrirSite(context, '#criar');
  await preencherAte(aberto.page, roteiro, 5);
  await irPara(aberto.page, 6);
  return aberto;
}

/** Abre o bloco recolhido. */
async function abrirBloco(page, id) {
  await bloco(page, id).locator('summary').click();
  await expect(bloco(page, id)).toHaveAttribute('open', '');
}

/** Largura que passa da janela. */
const sobraLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('nome, idiomas e tamanho cabem na primeira tela e o opcional nasce recolhido', async ({ context }) => {
  const { page, erros } = await emDetalhes(context);
  await expect(page.locator('#wizard-content h3').first()).toHaveText('Últimos detalhes');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const rodape = await page.locator('.wizard-nav-fixed').boundingBox();
  for (const seletor of ['#det-nome', '#det-idiomas-grid', '#btn-tamanho-detalhes']) {
    const caixa = await page.locator(seletor).boundingBox();
    expect(caixa.y + caixa.height, seletor).toBeLessThanOrEqual(rodape.y);
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(844 * 1.5);
  for (const id of BLOCOS) await expect(bloco(page, id)).not.toHaveAttribute('open', '');
  await expect(bloco(page, 'criador-alinhamento').locator('summary')).toContainText('opcional');
  await expect(bloco(page, 'criador-historia').locator('summary')).toContainText('opcional');
  expect(erros).toEqual([]);
});

test('com nome e 2 idiomas a linha resume o personagem, e o terceiro idioma não marca', async ({ context }) => {
  const { page, erros } = await emDetalhes(context);
  await expect(falta(page)).toHaveText('Falta: nome, 2 idiomas');
  await expect(page.locator('#wizard-content')).toContainText('Idiomas, além de Comum');
  await expect(page.locator('[data-idioma="Comum"]')).toHaveCount(0);
  await expect(page.locator('#det-idiomas-contador')).toHaveText('0 de 2');
  await page.locator('#det-nome').fill('Durin');
  await page.locator('[data-idioma="Élfico"]').check();
  await page.locator('[data-idioma="Orc"]').check();
  await expect(page.locator('#det-idiomas-contador')).toHaveText('2 de 2');
  await expect(falta(page)).toHaveText('Anão Guerreiro, Soldado. PV 13');
  const terceiro = page.locator('[data-idioma="Gnômico"]');
  await expect(terceiro).toBeDisabled();
  await terceiro.click({ force: true });
  await expect(terceiro).not.toBeChecked();
  expect((await personagemEmCriacao(page)).idiomas).toEqual(['Comum', 'Élfico', 'Orc']);
  await page.locator('[data-idioma="Orc"]').uncheck();
  await expect(terceiro).toBeEnabled();
  await expect(falta(page)).toHaveText('Falta: 1 idioma');
  expect(erros).toEqual([]);
});

test('Humano escolhe o tamanho nos botões e o popup mostra altura e carga', async ({ context }) => {
  const { page, erros } = await emDetalhes(context, HUMANO);
  await expect(page.locator('[name="det-tamanho"][value="Médio"]')).toBeChecked();
  await page.locator('[name="det-tamanho"][value="Pequeno"]').check();
  await expect.poll(async () => (await personagemEmCriacao(page)).tamanho).toBe('Pequeno');

  await page.locator('#btn-tamanho-detalhes').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-titulo')).toHaveText('Tamanho');
  await expect(page.locator('.sub-modal-overlay'), 'Enter duas vezes não empilha popup').toHaveCount(0);
  const corpo = page.locator('#modal-corpo');
  for (const texto of ['permite escolher', 'Altura', 'Espaço em combate: 1,5 x 1,5 m', 'Capacidade de carga', 'Diferenças de tamanho']) {
    await expect(corpo).toContainText(texto);
  }
  await expect(corpo.locator('details')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('Anão tem o tamanho em texto, sem botões de escolha, e o popup de detalhes', async ({ context }) => {
  const { page, erros } = await emDetalhes(context);
  await expect(page.locator('#det-tamanho-fixo')).toHaveText('Médio');
  await expect(page.locator('[name="det-tamanho"]')).toHaveCount(0);
  await page.locator('#btn-tamanho-detalhes').click();
  await expect(page.locator('#modal-corpo')).toContainText('Capacidade de carga');
  await expect(page.locator('#modal-corpo')).toContainText('Altura');
  expect(erros).toEqual([]);
});

test('alinhamento: o nome abre o texto do livro e o círculo escolhe', async ({ context }) => {
  const { page, erros } = await emDetalhes(context);
  await abrirBloco(page, 'criador-alinhamento');
  await expect(page.locator('[data-alinhamento]')).toHaveCount(9);
  await expect(alinhamento(page, 'CN')).toContainText('Caótico e Neutro');

  await alinhamento(page, 'OB').locator('.opcao-nome').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-titulo')).toHaveText('Ordeiro e Bom');
  await expect(page.locator('#modal-corpo')).toContainText('Criaturas Ordeiras e Boas');
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  expect((await personagemEmCriacao(page)).alinhamento).toBe('');
  await page.locator('.modal-fechar').click();

  await alinhamento(page, 'OB').locator('.opcao-check').click();
  await expect(alinhamento(page, 'OB')).toHaveClass(/selecionada/);
  await expect(alinhamento(page, 'OB').locator('.opcao-check')).toHaveAttribute('aria-pressed', 'true');
  expect((await personagemEmCriacao(page)).alinhamento).toBe('OB');
  await bloco(page, 'criador-alinhamento').locator('summary').click();
  await expect(bloco(page, 'criador-alinhamento')).not.toHaveAttribute('open', '');
  await expect(bloco(page, 'criador-alinhamento').locator('summary')).toContainText('Ordeiro e Bom');
  expect(erros).toEqual([]);
});

test('sem o texto dos alinhamentos, o card inteiro escolhe', async ({ context }) => {
  await context.route('**/capitulo2_criacao.json', (rota) => rota.abort());
  const { page } = await emDetalhes(context);
  await abrirBloco(page, 'criador-alinhamento');
  await alinhamento(page, 'NM').locator('.opcao-nome').click();
  await expect(alinhamento(page, 'NM')).toHaveClass(/selecionada/);
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect((await personagemEmCriacao(page)).alinhamento).toBe('NM');
});

test('Confira leva ao passo, sem perder o texto nem fechar os blocos', async ({ context }) => {
  const { page, erros } = await emDetalhes(context);
  await abrirBloco(page, 'criador-historia');
  await page.locator('#det-historia').fill('Nasceu na montanha.');
  await expect(bloco(page, 'criador-historia').locator('summary')).toContainText('preenchido');
  await abrirBloco(page, 'criador-conferir');
  await expect(page.locator('[data-conferir-passo]')).toHaveCount(5);
  await expect(linhaConferir(page, 0)).toContainText('Guerreiro (Arquearia)');
  await expect(linhaConferir(page, 3)).toContainText('PV 13');
  await expect(linhaConferir(page, 4)).toContainText('PO');
  await linhaConferir(page, 4).click();
  await expect.poll(() => passoAtual(page)).toBe(4);
  await assentar(page);
  await irPara(page, 6);
  await expect(bloco(page, 'criador-historia')).toHaveAttribute('open', '');
  await expect(bloco(page, 'criador-conferir')).toHaveAttribute('open', '');
  await expect(bloco(page, 'criador-aparencia')).not.toHaveAttribute('open', '');
  await expect(page.locator('#det-historia')).toHaveValue('Nasceu na montanha.');
  expect(erros).toEqual([]);
});

test('Confira do Mago Sábio mostra os truques e o atributo do talento', async ({ context }) => {
  const { page, erros } = await emDetalhes(context, MAGO);
  await abrirBloco(page, 'criador-conferir');
  const p = await personagemEmCriacao(page);
  const magias = linhaConferir(page, 5);
  for (const { nome } of p.magias_conhecidas) await expect(magias).toContainText(nome);
  await expect(magias).toContainText('Talento (Mago, Inteligência)');
  expect(erros).toEqual([]);
});

// Rascunho no formato gravado pela versão do commit 1993247, montado à mão.
const RASCUNHO = {
  versao: 1,
  estado: {
    personagem: {
      id: 'rascunho-1993247', nome: '', classe: 'Mago', especie: 'Anão', antecedente: 'Sábio', nivel: 1,
      tamanho: '', alinhamento: '', idiomas: ['Comum'], talentos: ['Iniciado em Magia (Mago)'],
      talento_antecedente: 'Iniciado em Magia (Mago)',
      atributos: { forca: 8, destreza: 12, constituicao: 14, inteligencia: 17, sabedoria: 13, carisma: 10 },
      atributos_base: { forca: 8, destreza: 12, constituicao: 13, inteligencia: 15, sabedoria: 13, carisma: 10 },
      bonus_antecedente: { inteligencia: 2, constituicao: 1 },
      pericias_proficientes: ['Arcanismo', 'História', 'Intuição', 'Religião'],
      proficiencias_ferramentas: ['Suprimentos de Calígrafo'],
    },
    escolhas: {
      attrMode: 'standard',
      stdAssign: { forca: 5, destreza: 3, constituicao: 2, inteligencia: 0, sabedoria: 1, carisma: 4 },
      pericias_classe_sel: ['Intuição', 'Religião'],
      pericias_antecedente: ['Arcanismo', 'História'],
      atributos_antecedente: ['Constituição', 'Inteligência', 'Sabedoria'],
      bonus2: 'Inteligência', bonus1: 'Constituição',
    },
  },
};
const PENDENCIAS = {
  4: 'Falta: equipamento da classe, equipamento do antecedente',
  5: 'Falta: 3 truques, 6 do grimório, 4 preparadas, atributo do talento, 2 truques do talento, 1 magia do talento',
  6: 'Falta: nome, 2 idiomas',
};

for (const [passo, texto] of Object.entries(PENDENCIAS)) {
  test(`rascunho do formato anterior parado no passo ${Number(passo) + 1} abre com as pendências certas`, async ({ context }) => {
    const { page, erros } = await abrirSite(context, '#personagens');
    const rascunho = { ...RASCUNHO, passo: Number(passo), visitados: [...Array(Number(passo) + 1).keys()] };
    await page.evaluate(([chave, gravado]) => localStorage.setItem(chave, gravado), [CHAVE_RASCUNHO, JSON.stringify(rascunho)]);
    await page.evaluate(() => { location.hash = 'criar'; });
    await page.locator('#btn-rascunho-continuar').click();
    await expect(falta(page)).toHaveText(texto);
    await assentar(page);
    expect(await passoAtual(page)).toBe(Number(passo));
    expect((await personagemEmCriacao(page)).classe).toBe('Mago');
    expect(erros).toEqual([]);
  });
}

for (const largura of [360, 390]) {
  test(`concluir grava idiomas, tamanho, alinhamento e textos, sem rolagem lateral em ${largura} px`, async ({ context }) => {
    const { page, erros } = await emDetalhes(context, HUMANO);
    await page.setViewportSize({ width: largura, height: 844 });
    await page.locator('#det-nome').fill('Irmã Vela');
    await page.locator('[data-idioma="Élfico"]').check();
    await page.locator('[data-idioma="Anão"]').check();
    await page.locator('[name="det-tamanho"][value="Pequeno"]').check();
    for (const id of BLOCOS) await abrirBloco(page, id);
    await alinhamento(page, 'CB').locator('.opcao-check').click();
    const textos = {
      aparencia: 'Alta.', personalidade: 'Calma.', ideais: 'Justiça.', lacos: 'A vila.', defeitos: 'Teimosa.',
      historia: 'Nasceu longe.', notas: 'Nenhuma.',
    };
    for (const [campo, valor] of Object.entries(textos)) await page.locator(`#det-${campo}`).fill(valor);
    await expect(bloco(page, 'criador-aparencia').locator('summary')).toContainText('preenchido');
    expect(await sobraLateral(page)).toBeLessThanOrEqual(0);

    // Abrir a ficha migra e regrava o personagem: sem a navegação, lê-se o que o criador salvou.
    await page.evaluate(() => { window.navegar = (rota) => { window.__rotaFinal = rota; }; });
    await page.locator('#btn-finalizar').click();
    await expect.poll(() => page.evaluate(() => window.__rotaFinal)).toMatch(/^ficha\//);
    expect(await personagemSalvo(page)).toMatchObject({
      nome: 'Irmã Vela', idiomas: ['Comum', 'Anão', 'Élfico'], tamanho: 'Pequeno', alinhamento: 'CB',
      aparencia: 'Alta.', personalidade: 'Calma.', ideais: 'Justiça.', lacos: 'A vila.', defeitos: 'Teimosa.',
      historia_personagem: 'Nasceu longe.', notas: 'Nenhuma.',
    });
    expect(erros).toEqual([]);
  });
}
