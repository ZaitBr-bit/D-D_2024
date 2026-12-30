// ============================================================
// Card Perícias: linha de Passivas no título e perícias em duas
// colunas, sem a sigla do atributo abaixo de 480 px.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar } from './helpers-regras.mjs';

const GUERREIRO = {
  classe: 'Guerreiro', nivel: 1, especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Percepção', 'Investigação'],
};

const LENTE = {
  nome: 'Lente Longa', tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true,
  dados: {
    magico_id: 'lente', requer_sintonizacao: true, passivos_versao: 1, recursos: null, magias: null,
    efeitos: [{ alvo: 'sentido', sentido: 'visao_as_cegas', metros: 18 }],
  },
};

// Ladino com Especialização nas duas perícias de nome longo e Vantagem de item.
const LADINO = {
  classe: 'Ladino', nivel: 5, especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Prestidigitação', 'Lidar com Animais'],
  pericias_expertise: ['Prestidigitação', 'Lidar com Animais'],
  inventario: [{
    nome: 'Luvas Ágeis', tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true,
    dados: {
      magico_id: 'luvas', requer_sintonizacao: true, passivos_versao: 1, recursos: null, magias: null,
      efeitos: ['Prestidigitação', 'Lidar com Animais'].map((pericia) => ({ alvo: 'vantagem', em: 'pericia', pericia })),
    },
  }],
};

/** Abre a ficha na largura pedida e devolve o card Perícias. */
async function abrirCard(context, campos, largura = 390) {
  const lado = await abrirFicha(context, campos);
  await lado.page.setViewportSize({ width: largura, height: 900 });
  return { ...lado, card: lado.page.locator('#card-pericias') };
}

/** Quantas posições horizontais distintas as perícias ocupam. */
function colunas(card) {
  return card.locator('.pericia-item').evaluateAll(
    (itens) => new Set(itens.map((i) => Math.round(i.getBoundingClientRect().left))).size,
  );
}

test('Passivas no título, sem card Sentidos Passivos, visíveis com o bloco recolhido', async ({ context }) => {
  const { page, card, erros } = await abrirCard(context, GUERREIRO);
  const linha = card.locator('summary .pericias-passivas');

  await expect(linha).toHaveText('Passivas: Percepção 13, Intuição 11, Investigação 13');
  await expect(page.locator('h2', { hasText: 'Sentidos Passivos' })).toHaveCount(0);

  await card.locator('summary h2').click();
  await expect(card.locator('.pericia-item').first()).toBeHidden();
  await expect(linha).toBeVisible();
  expect(erros).toEqual([]);
});

test('Visão no Escuro da espécie e Visão às Cegas de item cabem na linha', async ({ context }) => {
  const { card, erros } = await abrirCard(context, { ...GUERREIRO, especie: 'Anão', inventario: [LENTE] });
  const sentido = (nome) => card.locator('.pericias-passivas .sentido-item', { hasText: nome });

  await expect(sentido('Visão no Escuro').locator('.pericia-bonus')).toHaveText(/^\d+ m \(\d+ q\)$/);
  await expect(sentido('Visão às Cegas').locator('.pericia-bonus')).toHaveText('18 m (12 q)');
  await expect(sentido('Visão às Cegas')).toHaveAttribute('title', 'Lente Longa');

  const sobra = await card.evaluate((el) => {
    const borda = el.getBoundingClientRect().right;
    return Math.max(...[...el.querySelectorAll('.sentido-item')].map((s) => s.getBoundingClientRect().right - borda));
  });
  expect(sobra).toBeLessThanOrEqual(0);
  expect(erros).toEqual([]);
});

test('Colunas e sigla conforme a largura; o atributo fica no title', async ({ context }) => {
  const { page, card, erros } = await abrirCard(context, GUERREIRO);
  const sigla = card.locator('.pericia-atributo-tag').first();

  expect(await colunas(card)).toBe(2);
  await expect(sigla).toBeHidden();
  await expect(card.locator('.pericia-item', { hasText: 'Atletismo' })).toHaveAttribute('title', 'Força');
  await expect(card.locator('.pericia-item[title]')).toHaveCount(18);

  await page.setViewportSize({ width: 768, height: 900 });
  expect(await colunas(card)).toBe(2);
  await expect(sigla).toBeVisible();

  await page.setViewportSize({ width: 320, height: 900 });
  expect(await colunas(card)).toBe(1);
  expect(erros).toEqual([]);
});

for (const largura of [360, 390]) {
  test(`${largura} px: nome longo com Especialização e Vantagem sem corte nem sobreposição`, async ({ context }) => {
    const { card, erros } = await abrirCard(context, LADINO, largura);
    for (const nome of ['Prestidigitação', 'Lidar com Animais']) {
      const item = card.locator('.pericia-item', { hasText: nome });
      await expect(item.locator('.pericia-prof')).toHaveClass(/expertise/);
      await expect(item.locator('.pericia-vd-badge.vantagem')).toBeVisible();
      const medida = await item.evaluate((el) => {
        const caixa = (s) => el.querySelector(s).getBoundingClientRect();
        const rotulo = el.querySelector('.pericia-nome');
        return {
          corte: rotulo.scrollWidth - rotulo.clientWidth,
          sobreSelo: caixa('.pericia-nome').right - caixa('.pericia-vd-badge').left,
          fora: caixa('.pericia-vd-badge').right - el.getBoundingClientRect().right,
        };
      });
      expect(medida.corte, nome).toBeLessThanOrEqual(0);
      expect(medida.sobreSelo, nome).toBeLessThanOrEqual(0);
      expect(medida.fora, nome).toBeLessThanOrEqual(0);
    }
    expect(erros).toEqual([]);
  });
}

test('Trocar a ordem reordena e o bloco continua aberto', async ({ context }) => {
  const { page, card, erros } = await abrirCard(context, GUERREIRO);
  await page.selectOption('#sel-ordem-pericias', 'alfabetica');
  await expect(card.locator('.pericia-nome').first()).toHaveText('Acrobacia');
  await expect(card.locator('details')).toHaveAttribute('open', '');
  await expect(card.locator('.pericias-passivas')).toBeVisible();
  expect(erros).toEqual([]);
});

test('390 px: tocar no nome mostra o atributo; tocar no selo mostra só a explicação dele', async ({ context }) => {
  const { page, card, erros } = await abrirCard(context, LADINO);
  const item = card.locator('.pericia-item', { hasText: 'Prestidigitação' });
  const avisos = page.locator('#toast-container > *');

  await item.locator('.pericia-nome').click();
  await expect(avisos).toHaveText(['Prestidigitação: Destreza']);

  // Recarrega para o aviso anterior não entrar na contagem.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await item.locator('.pericia-vd-badge.vantagem').click();
  await expect(avisos).toHaveText(['Vantagem: Luvas Ágeis']);
  expect(erros).toEqual([]);
});
