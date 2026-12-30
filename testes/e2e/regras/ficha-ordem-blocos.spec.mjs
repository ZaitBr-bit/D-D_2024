// ============================================================
// Ordem dos blocos da ficha conforme o personagem: o bloco do turno
// (Ataques ou Magias) vem logo abaixo do card de combate.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirBlocosRecursos, abrirFicha, assentar, clicarSeletorFicha, marcarCondicao, personagemSalvo } from './helpers-regras.mjs';

// Ataques só aparece com arma equipada: toda semente leva uma.
const ADAGA = {
  nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
  dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante', propriedades: 'Acuidade, Leve', peso: '0,5 kg' },
};
const BASE = { xp: 0, atributos: ATRIBUTOS_REGRAS, pericias_proficientes: ['Atletismo', 'História'], inventario: [ADAGA] };
const GUERREIRO = { ...BASE, classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8 };
// Só Mestre da Batalha e Combatente Psíquico dão card de Recursos ao Guerreiro.
const MESTRE_BATALHA = { ...GUERREIRO, subclasse: 'Mestre da Batalha' };
const MAGO = {
  ...BASE, classe: 'Mago', nivel: 5,
  grimorio: [{ nome: 'Mísseis Mágicos', circulo: 1 }],
  magias_preparadas: [{ nome: 'Mísseis Mágicos', circulo: 1, classe: 'Mago' }],
};

/** Título do card de cada bloco de primeiro nível da ficha, de cima para baixo. */
async function titulos(page) {
  return page.locator('#app-content .card').evaluateAll((cards) => cards
    .filter((card) => !card.parentElement.closest('.card'))
    .map((card) => card.querySelector('h2, h3.card-title')?.textContent.trim())
    .filter(Boolean));
}

/** Confere que os títulos aparecem na ficha nessa ordem relativa. */
async function esperarOrdem(page, ...esperados) {
  const lista = await titulos(page);
  const posicoes = esperados.map((t) => lista.indexOf(t));
  expect(posicoes, `${esperados.join(' < ')} em: ${lista.join(' | ')}`).not.toContain(-1);
  expect(posicoes, `${esperados.join(' < ')} em: ${lista.join(' | ')}`).toEqual([...posicoes].sort((a, b) => a - b));
}

/** Abre a ficha e espera a página assentar. */
async function ficha(context, campos, id) {
  const lado = await abrirFicha(context, campos, id);
  await assentar(lado.page).catch(() => {});
  return lado;
}

/** Falha se houve erro de console ou de página. */
function semErros(erros) {
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
}

test('Guerreiro 8: Ataques e Recursos vêm antes dos Atributos, sem Magias', async ({ context }) => {
  const { page, erros } = await ficha(context, MESTRE_BATALHA, 'ordem-guerreiro');
  await esperarOrdem(page, 'Ataques', 'Recursos de Classe', 'Atributos e salvaguardas');
  expect(await titulos(page)).not.toContain('Magias');
  semErros(erros);
});

test('Mago 5: Magias antes de Ataques', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'ordem-mago');
  await esperarOrdem(page, 'Magias', 'Ataques', 'Atributos e salvaguardas');
  semErros(erros);
});

test('Paladino 5: Ataques antes de Magias', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...BASE, classe: 'Paladino', nivel: 5 }, 'ordem-paladino');
  await esperarOrdem(page, 'Ataques', 'Magias', 'Atributos e salvaguardas');
  semErros(erros);
});

const GUERREIRO_MAGO = {
  ...MAGO, classe: 'Guerreiro', nivel: 9, schema_versao: 2,
  classes: [{ classe: 'Guerreiro', subclasse: 'Mestre da Batalha', nivel: 8, ordem: 0 }, { classe: 'Mago', subclasse: '', nivel: 1, ordem: 1 }],
};

test('Guerreiro 8 / Mago 1: Ataques, Magias, Recursos', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO_MAGO, 'ordem-multiclasse');
  await esperarOrdem(page, 'Ataques', 'Magias', 'Recursos de Classe', 'Atributos e salvaguardas');
  semErros(erros);
});

test('Lâmina Cantante: Canção da Lâmina depois de Magias e logo acima de Ataques', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...MAGO, nivel: 6, subclasse: 'Lâmina Cantante' }, 'ordem-lamina');
  await esperarOrdem(page, 'Magias', 'Canção da Lâmina', 'Ataques', 'Atributos e salvaguardas');
  const lista = await titulos(page);
  expect(lista.indexOf('Ataques'), lista.join(' | ')).toBe(lista.indexOf('Canção da Lâmina') + 1);
  semErros(erros);
});

test('Druida do Círculo da Terra: em Forma Selvagem Ataques sobe, e volta ao sair', async ({ context }) => {
  const { page, erros } = await ficha(context, {
    ...BASE, classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 5,
    magias_preparadas: [{ nome: 'Curar Ferimentos', circulo: 1, classe: 'Druida' }],
    recursos: { druida: { formas_conhecidas: ['Lobo'] } },
  }, 'ordem-druida');
  await esperarOrdem(page, 'Magias', 'Ataques');

  await abrirBlocosRecursos(page);
  await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-confirmar-forma-selvagem' });
  await page.locator('[data-familiar-toggle="Lobo"]').click();
  await page.locator('#btn-confirmar-forma-selvagem').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('#card-forma-selvagem')).toContainText('Lobo');
  await esperarOrdem(page, 'Ataques da Fera', 'Magias');

  await page.locator('#card-forma-selvagem [data-druida-forma-acao="encerrar"]').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('#card-forma-selvagem')).toHaveCount(0);
  await esperarOrdem(page, 'Magias', 'Ataques');
  semErros(erros);
});

test.describe('celular 390 x 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const [nome, campos, titulo] of [
    ['Guerreiro 8', GUERREIRO, 'Ataques'], ['Mago 5', MAGO, 'Magias'],
    ['Paladino 5', { ...BASE, classe: 'Paladino', nivel: 5 }, 'Ataques'], ['Guerreiro 8 / Mago 1', GUERREIRO_MAGO, 'Ataques'],
  ]) {
    test(`${nome}: ${titulo} começa até 760 px do topo, sem rolagem lateral`, async ({ context }) => {
      const { page, erros } = await ficha(context, campos, `ordem-altura-${nome.replace(/\W+/g, '-').toLowerCase()}`);
      const topo = await page.locator('#app-content .card', { has: page.locator('h2, h3.card-title', { hasText: new RegExp(`^${titulo}$`) }) })
        .first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      expect(topo).toBeLessThanOrEqual(760);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      semErros(erros);
    });
  }

  test('redesenho mantém a rolagem e o bloco Perícias recolhido', async ({ context }) => {
    const { page, erros } = await ficha(context, MAGO, 'ordem-rolagem');
    const pericias = page.locator('details[data-details-id="pericias"]');
    await pericias.locator('summary').click();
    await expect(pericias).not.toHaveAttribute('open', '');
    await page.locator('.card', { has: page.locator('#inspiracao-toggle') }).evaluate((el) => el.scrollIntoView());
    await expect(page.locator('#inspiracao-toggle')).toBeInViewport({ ratio: 1 });
    const antes = await page.evaluate(() => window.scrollY);
    await page.locator('#inspiracao-toggle').click();
    await expect(page.locator('#inspiracao-toggle')).toHaveClass(/hp-inspiracao-ativa/);
    await assentar(page).catch(() => {});
    expect(Math.abs(await page.evaluate(() => window.scrollY) - antes)).toBeLessThanOrEqual(5);
    await expect(pericias).not.toHaveAttribute('open', '');
    semErros(erros);
  });
});

/** `n` Esqueletos registrados, com 19 PV cada. */
const esqueletos = (n) => Array.from({ length: n }, (_, i) => (
  { id: `mv${i + 1}`, nome: 'Esqueleto', pv_max: 19, pv_atual: 19, pv_temporarios: 0, dados_de_vida: 2 }));

/** Necromante 6 com os mortos-vivos dados e, se pedido, o familiar Gato. */
const necromante = (mortos, familiar = false) => ({
  ...MAGO, nivel: 6, xp: 14000, subclasse: 'Necromante',
  atributos: { ...ATRIBUTOS_REGRAS, inteligencia: 16 },
  recursos: {
    mago: { subclasses: { necromante: { mortos_vivos: mortos } } },
    ...(familiar ? { familiar: { forma: 'Gato', tipo: 'Feérico', especial: false, pv_max: 2, pv_atual: 2, situacao: 'ativo' } } : {}),
  },
});

/** Mortos-vivos gravados no personagem. */
async function mortosSalvos(page) {
  return (await personagemSalvo(page)).recursos.mago.subclasses.necromante.mortos_vivos;
}

test.describe('card Em campo (390 x 844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('reúne mortos-vivos e familiar em linhas de até 56 px, entre Magias e Ataques', async ({ context }) => {
    const { page, erros } = await ficha(context, necromante(esqueletos(2), true), 'campo-necro');
    const card = page.locator('#card-em-campo');
    await expect(card.locator('#card-mortos-vivos')).toHaveCount(1);
    await expect(card.locator('#card-familiar')).toHaveCount(1);
    await expect(card.locator('h3')).toHaveText(['Mortos-Vivos', 'Familiar']);
    await esperarOrdem(page, 'Magias', 'Em campo', 'Ataques');
    const alturas = await card.locator('.campo-linha').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect().height));
    expect(alturas).toHaveLength(3);
    for (const h of alturas) expect(h).toBeLessThanOrEqual(56);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    semErros(erros);
  });

  test('20 mortos-vivos: 4 à vista, o resto recolhido e a lista aberta continua aberta depois de um Dano', async ({ context }) => {
    const { page, erros } = await ficha(context, necromante(esqueletos(20)), 'campo-vinte');
    const grupo = page.locator('#card-mortos-vivos');
    await expect(grupo.locator('.campo-linha:visible')).toHaveCount(4);
    const resto = grupo.locator('details[data-details-id="em-campo-mortos-vivos"]');
    await expect(resto).not.toHaveAttribute('open', '');
    await expect(resto.locator('summary')).toHaveText('Mais 16 mortos-vivos');
    await resto.locator('summary').click();
    const ultimo = grupo.locator('[data-morto-vivo="mv20"]');
    await ultimo.locator('[data-necromante-acao="dano"]').click();
    const campo = page.locator('#input-criatura-dano-manual');
    await campo.fill('1');
    await campo.blur();
    await page.locator('#btn-aplicar-dano-criatura').click();
    await assentar(page).catch(() => {});
    await expect(resto).toHaveAttribute('open', '');
    await expect(ultimo).toBeVisible();
    await expect(ultimo).toContainText('PV 18/19');
    semErros(erros);
  });

  test('popup da criatura: Dispensar fecha o popup e age uma vez', async ({ context }) => {
    const { page, erros } = await ficha(context, necromante(esqueletos(3)), 'campo-popup');
    await page.locator('[data-morto-vivo="mv2"] strong').click();
    const popup = page.locator('#familiar-popup-sobreposicao');
    await expect(popup).toContainText('2 Dado(s) de Vida');
    await expect(popup).toContainText('Golpe Debilitante');
    await expect(popup).toContainText('Necrose Esmagadora');
    await popup.locator('[data-necromante-acao="dispensar"]').click();
    await assentar(page).catch(() => {});
    await expect(popup).toHaveCount(0);
    await expect(page.locator('#card-mortos-vivos [data-morto-vivo]')).toHaveCount(2);
    expect((await mortosSalvos(page)).map((m) => m.id)).toEqual(['mv1', 'mv3']);
    semErros(erros);
  });

  test('nome de morto-vivo com HTML aparece como texto na linha e no popup', async ({ context }) => {
    const nome = '<img src=x onerror=alert(1)>';
    const { page, erros } = await ficha(context, necromante([{ ...esqueletos(1)[0], nome }]), 'campo-escape');
    const linha = page.locator('[data-morto-vivo="mv1"]');
    await expect(linha.locator('strong')).toHaveText(nome);
    await linha.locator('strong').click();
    const popup = page.locator('#familiar-popup-sobreposicao');
    await expect(popup.locator('h3')).toContainText(nome);
    await expect(popup.locator('[data-necromante-acao="dispensar"]')).toBeVisible();
    await expect(page.locator('#app-content img[src="x"], #familiar-popup-sobreposicao img')).toHaveCount(0);
    semErros(erros);
  });
});

test('Artífice Ferreiro de Batalha 5 sem companheiro: o card aparece com o botão Criar', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...BASE, classe: 'Artífice', subclasse: 'Ferreiro de Batalha', nivel: 5, xp: 6500 }, 'campo-artifice');
  await expect(page.locator('#card-em-campo #secao-companheiros-artifice [data-artifice-acao="companheiro-criar"]')).toHaveText('Criar');
  semErros(erros);
});

test('Guerreiro 5: sem criaturas não há card Em campo', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5 }, 'campo-sem');
  await expect(page.locator('#card-identidade')).toBeVisible();
  await expect(page.locator('#card-em-campo')).toHaveCount(0);
  semErros(erros);
});

const BOTAO_CONDICOES = '#card-combate #btn-gerenciar-condicoes';
const BOTAO_DEFESAS = '#card-combate #btn-gerenciar-defesas';

/** Card de primeiro nível da ficha cujo h2 começa pelo título. */
const cardDe = (page, titulo) => page.locator('#app-content .card', { has: page.locator('h2', { hasText: new RegExp(`^${titulo}`) }) }).first();

/** Confere que a ficha não tem card com esses títulos. */
async function semCards(page, ...nomes) {
  const lista = await titulos(page);
  expect(lista.filter((t) => nomes.some((n) => t.startsWith(n))), lista.join(' | ')).toEqual([]);
}

test.describe('Condições e Defesas (390 x 844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('vazias: botões no card de combate, sem cards próprios', async ({ context }) => {
    const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5 }, 'vazias-linha');
    await esperarOrdem(page, 'Ataques', 'Atributos e salvaguardas');
    await expect(page.locator(BOTAO_CONDICOES)).toHaveText('Condições: nenhuma');
    await expect(page.locator(BOTAO_DEFESAS)).toHaveText('Defesas: nenhuma');
    await semCards(page, 'Condições', 'Defesas');
    expect(await page.locator('.combate-estados').evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    semErros(erros);
  });

  test('marcar Envenenado sobe o card Condições; desmarcar devolve o botão', async ({ context }) => {
    const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5 }, 'vazias-condicao');
    await marcarCondicao(page, 'Envenenado');
    await esperarOrdem(page, 'Condições (1)', 'Ataques', 'Atributos e salvaguardas');
    await marcarCondicao(page, 'Envenenado');
    await expect(page.locator(BOTAO_CONDICOES)).toHaveText('Condições: nenhuma');
    await semCards(page, 'Condições');
    semErros(erros);
  });

  test('concentração sem condição fica no alto, e Quebrar devolve o botão', async ({ context }) => {
    const { page, erros } = await ficha(context, {
      ...MAGO, efeitos_magicos: [{ nome: 'Bênção', tipo: 'buff_d20', dado: '1d4', concentracao: true }],
    }, 'vazias-concentracao');
    await esperarOrdem(page, 'Condições', 'Magias');
    const quebrar = cardDe(page, 'Condições').locator('[data-quebrar-concentracao]');
    await expect(quebrar).toBeVisible();
    await quebrar.click();
    await assentar(page).catch(() => {});
    await expect(page.locator(BOTAO_CONDICOES)).toHaveText('Condições: nenhuma');
    await semCards(page, 'Condições');
    await expect(page.locator('[data-quebrar-concentracao]')).toHaveCount(0);
    semErros(erros);
  });

  test('botão de Defesas vazio abre o Gerenciar', async ({ context }) => {
    const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5 }, 'vazias-defesas');
    await page.locator(BOTAO_DEFESAS).click();
    await expect(page.locator('#modal-overlay')).toContainText('Gerenciar Defesas');
    semErros(erros);
  });
});

test.describe('Condições e Defesas em tela estreita', () => {
  for (const width of [360, 320]) {
    test(`${width} px: o texto dos botões de estado não é cortado`, async ({ context }) => {
      const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5 }, `vazias-${width}`);
      await page.setViewportSize({ width, height: 780 });
      const botoes = page.locator('.combate-estados button');
      await expect(botoes).toHaveCount(2);
      const cortados = await botoes.evaluateAll((ts) => ts.filter((t) => t.scrollWidth > t.clientWidth).length);
      expect(cortados).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      semErros(erros);
    });
  }
});

test('Petrificado: Condições e Defesas com conteúdo ficam acima de Ataques', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5, condicoes: ['Petrificado'] }, 'ordem-defesas-cheias');
  await esperarOrdem(page, 'Condições (1)', 'Defesas', 'Ataques', 'Atributos e salvaguardas');
  semErros(erros);
});

test.describe('Salvaguarda Contra Morte junto dos PV', () => {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    test(`PV 0 em ${width} px: fica entre os botões de PV e Dados de Vida; marca sucesso e some com Cura`, async ({ context }) => {
      const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 5, xp: 6500, pv_max: 44, pv_atual: 0 }, `morte-${width}`);
      await page.setViewportSize({ width, height });
      const titulo = page.getByText('Salvaguarda Contra Morte');
      const caixa = (alvo) => alvo.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
      const topo = (await caixa(titulo)).top;
      expect(topo).toBeGreaterThan((await caixa(page.locator('#hp-minus'))).bottom);
      expect(topo).toBeLessThan((await caixa(page.locator('.hp-dv-box .hp-sub-value'))).top);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      await page.locator('label.morte-check', { has: page.locator('[data-morte-sucesso="0"]') }).click();
      await expect.poll(async () => (await personagemSalvo(page)).morte_sucessos).toBe(1);

      await page.locator('#hp-plus').click();
      await page.locator('#btn-aplicar-cura').click();
      await expect(titulo).toHaveCount(0);
      semErros(erros);
    });
  }
});
