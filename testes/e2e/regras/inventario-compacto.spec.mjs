// Inventário compacto: linha de um item, detalhe sem sobras e Remover / "Mover para" no popup do item.
import { test, expect } from '@playwright/test';
import {
  ATRIBUTOS_REGRAS, abrirFicha, abrirPopupItem, abrirSite, assentar, clicarBotaoFicha, irAtePassoEquipamento, moverItemPeloPopup,
  personagemSalvo, removerItemPeloPopup,
} from './helpers-regras.mjs';

// Monta um item de equipamento comum.
const comum = (nome) => ({ nome, tipo: 'equipamento', quantidade: 1, equipado: false, descricao: '', dados: { peso: '1 kg' } });
const COTA = { nome: 'Cota de Malha', tipo: 'armadura', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Pesada', ca: '16', peso: '27,5 kg' } };
const ADAGA = { nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante', propriedades: 'Acuidade, Leve', peso: '0,5 kg' } };
const P = {
  classe: 'Guerreiro', nivel: 3, xp: 900, atributos: { ...ATRIBUTOS_REGRAS },
  inventario: [COTA, ADAGA, ...['Corda', 'Tocha', 'Cantil', 'Pederneira', 'Saco', 'Giz'].map(comum)],
};
const NOME_LONGO = 'Amuletodoancestralesquecidodasprofundezas do reino de Aerindor'.slice(0, 60);
const PROPRIEDADES_BESTA = 'Munição (Alcance 30/120; Virote), Duas Mãos, Pesada, Recarga';
const DESCRICAO = 'Ilumina um raio de nove metros e mais nove de penumbra, queimando um frasco de óleo a cada seis horas de uso.';

// Linha do inventário com o nome dado.
const linha = (page, nome) => page.locator('.inv-item[data-idx]', { hasText: nome }).first();
// Nomes dos itens salvos, na ordem.
const nomes = async (page) => (await personagemSalvo(page)).inventario.map((i) => i.nome);

// Abre a ficha na largura pedida.
async function abrir(context, campos, id, largura = 390) {
  const lado = await abrirFicha(context, campos, id);
  await lado.page.setViewportSize({ width: largura, height: 844 });
  await assentar(lado.page).catch(() => {});
  return lado;
}

test('390 px: linha comum baixa, "Eq." ao lado da quantidade e botões com área de toque', async ({ context }) => {
  const { page, erros } = await abrir(context, P, 'inv-compacto-medidas');
  const corda = linha(page, 'Corda');
  expect((await corda.boundingBox()).height).toBeLessThanOrEqual(56);
  expect((await page.locator('#secao-inventario').boundingBox()).height).toBeLessThanOrEqual(620);
  const eq = await corda.locator('.inv-equip-label').boundingBox();
  const qtd = await corda.locator('.inv-qty-control').boundingBox();
  expect(Math.abs((eq.y + eq.height / 2) - (qtd.y + qtd.height / 2))).toBeLessThanOrEqual(2);
  expect(eq.x + eq.width).toBeLessThanOrEqual(qtd.x);
  for (const sel of ['[data-qty-minus]', '[data-qty-plus]']) {
    const b = await corda.locator(sel).boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(32);
    expect(b.height).toBeGreaterThanOrEqual(36);
  }
  await expect(page.locator('#sheet-inventario [data-sheet-rem-inv], #sheet-inventario [data-mover-inv]')).toHaveCount(0);
  await expect(page.locator('#secao-inventario h2')).toHaveText('Inventário');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('detalhe sem separador sobrando e dano da arma uma vez só', async ({ context }) => {
  const { page } = await abrir(context, P, 'inv-compacto-detalhe');
  await expect(linha(page, 'Corda').locator('.inv-item-detalhe')).toHaveText('1 kg');
  await expect(linha(page, 'Adaga').locator('.inv-item-detalhe')).toHaveText('Acuidade, Leve');
  const texto = await linha(page, 'Adaga').innerText();
  expect(texto.split('1d4+2 Perfurante')).toHaveLength(2);
  expect(texto).toContain('Dano 1d4+2 Perfurante');
});

for (const tipo of ['generico', 'customizado']) {
  test(`item ${tipo} com descrição longa: linha baixa e texto inteiro no popup`, async ({ context }) => {
    const item = { nome: 'Lanterna', tipo, quantidade: 1, equipado: false, descricao: DESCRICAO, dados: {} };
    const { page } = await abrir(context, { ...P, inventario: [item] }, `inv-compacto-desc-${tipo}`);
    expect((await linha(page, 'Lanterna').boundingBox()).height).toBeLessThanOrEqual(56);
    await expect(linha(page, 'Lanterna')).not.toContainText('Ilumina');
    await abrirPopupItem(page, 'Lanterna');
    await expect(page.locator('#modal-corpo')).toContainText(DESCRICAO);
  });
}

test('popup: Remover pede confirmação, Cancelar mantém e confirmar tira só o item', async ({ context }) => {
  const { page, erros } = await abrir(context, P, 'inv-compacto-remover');
  const antes = await nomes(page);
  await abrirPopupItem(page, 'Corda');
  await expect(page.locator('#modal-acoes [data-mover-inv]')).toHaveCount(0);
  await page.locator('#modal-acoes [data-sheet-rem-inv]').click();
  await page.locator('.sub-modal-overlay button', { hasText: 'Cancelar' }).click();
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await page.locator('#modal-fechar, #modal-overlay .modal-fechar').first().click();
  await expect(page.locator('.modal-overlay:visible')).toHaveCount(0);
  expect(await nomes(page)).toEqual(antes);
  await removerItemPeloPopup(page, 'Corda');
  expect(await nomes(page)).toEqual(antes.filter((n) => n !== 'Corda'));
  await expect(linha(page, 'Corda')).toHaveCount(0);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('remover a armadura equipada pelo popup muda a CA do cabeçalho', async ({ context }) => {
  const { page } = await abrir(context, P, 'inv-compacto-ca');
  const antes = await page.locator('.topo-ca').textContent();
  await removerItemPeloPopup(page, 'Cota de Malha');
  await expect(page.locator('.topo-ca')).not.toHaveText(antes);
});

test('popup aberto pelo card Ataques: Remover tira a linha do ataque', async ({ context }) => {
  const { page } = await abrir(context, P, 'inv-compacto-ataques');
  const ataque = page.locator('[data-ataque-info]', { hasText: 'Adaga' });
  await ataque.first().click();
  await page.locator('#modal-acoes [data-sheet-rem-inv]').click();
  await page.locator('#btn-confirmar-rem-inv-sheet').click();
  await expect(page.locator('.modal-overlay:visible')).toHaveCount(0);
  await expect(ataque).toHaveCount(0);
  expect(await nomes(page)).not.toContain('Adaga');
});

test('"Mover para" leva ao espaço, desequipa e fecha o popup', async ({ context }) => {
  const comLocal = { ...P, inventario_locais: [{ id: 'l1', nome: 'Bolsa', conta_peso: true }] };
  const { page, erros } = await abrir(context, comLocal, 'inv-compacto-mover');
  await abrirPopupItem(page, 'Adaga');
  await expect(page.locator('#modal-acoes label', { hasText: 'Mover para' })).toBeVisible();
  await page.locator('#modal-overlay .modal-fechar').first().click();
  await moverItemPeloPopup(page, 'Adaga', 'l1');
  const adaga = (await personagemSalvo(page)).inventario.find((i) => i.nome === 'Adaga');
  expect(adaga.local).toBe('l1');
  expect(adaga.equipado).toBe(false);
  await expect(page.locator('[data-inv-secao="local_l1"]')).toContainText('Bolsa (1)');
  await expect(page.locator('[data-ataque-info]', { hasText: 'Adaga' })).toHaveCount(0);
  expect(erros, erros.join('; ')).toEqual([]);
});

for (const acao of ['Remover', 'Mover para']) {
  test(`ficha trocada pela nuvem com o popup aberto: ${acao} não salva, fecha e avisa`, async ({ context }) => {
    const comLocal = { ...P, inventario_locais: [{ id: 'l1', nome: 'Bolsa', conta_peso: true }] };
    const { page, erros } = await abrir(context, comLocal, 'inv-compacto-nuvem');
    await abrirPopupItem(page, 'Corda');
    if (acao === 'Remover') await page.locator('#modal-acoes [data-sheet-rem-inv]').click();
    // Mesmo evento que a fila de sync emite ao adotar a versão da nuvem.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('personagem-atualizado-da-nuvem', { detail: { id: 'inv-compacto-nuvem' } })));
    await expect(page.locator('.toast', { hasText: 'foi atualizada' })).toBeVisible();
    await assentar(page);
    const antes = await personagemSalvo(page);
    if (acao === 'Remover') await page.locator('#btn-confirmar-rem-inv-sheet').click();
    else await page.locator('#modal-acoes [data-mover-inv]').selectOption('l1');
    await expect(page.locator('.toast', { hasText: 'A ficha foi atualizada. Abra o item de novo.' })).toBeVisible();
    await expect(page.locator('.modal-overlay:visible')).toHaveCount(0);
    expect(await personagemSalvo(page)).toEqual(antes);
    await expect(linha(page, 'Corda')).toBeVisible();
    expect(erros, erros.join('; ')).toEqual([]);
  });
}

test('320 px: propriedades longas da arma aparecem inteiras na linha', async ({ context }) => {
  const besta = { nome: 'Besta Pesada', tipo: 'arma', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Armas Marciais à Distância', dano: '1d10 Perfurante', propriedades: PROPRIEDADES_BESTA, peso: '9 kg' } };
  const { page } = await abrir(context, { ...P, inventario: [besta] }, 'inv-compacto-besta', 320);
  const detalhe = linha(page, 'Besta Pesada').locator('.inv-item-detalhe');
  await expect(detalhe).toHaveText(PROPRIEDADES_BESTA);
  const { total, visivel } = await detalhe.evaluate((el) => ({ total: el.scrollHeight, visivel: el.clientHeight }));
  expect(total).toBeLessThanOrEqual(visivel);
});

test('criador em 390 px: linha compacta, Equipar só em quem veste ou empunha e quantidade no popup', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await irAtePassoEquipamento(page, 'Guardião'), 'não chegou ao passo de equipamento').toBe(true);
  await clicarBotaoFicha(page, 'btn-add-item', { esperar: '#lista-inv-cat' });
  for (const [categoria, nome] of [['equipamento', 'Corda'], ['armas', 'Adaga']]) {
    await page.selectOption('#sel-inv-cat', categoria);
    await page.locator('#busca-inv-cat').fill(nome);
    await page.locator('#lista-inv-cat [data-add-cat]', { hasText: nome }).first().click();
    await page.locator('#btn-confirmar-add-item').click();
  }
  // O seletor continua aberto depois de adicionar.
  await page.locator('#modal-overlay .modal-fechar').first().click();
  await expect(page.locator('.modal-overlay:visible')).toHaveCount(0);

  const corda = linha(page, 'Corda');
  await expect(corda).toHaveCSS('padding', '2px 4px');
  expect((await corda.boundingBox()).height).toBeLessThanOrEqual(48);
  await expect(corda.locator('[data-equip-idx]')).toHaveCount(0);
  await expect(page.locator('#lista-inventario').locator('[data-qty-minus-inv], [data-qty-plus-inv], [data-remover-idx]'))
    .toHaveCount(0);
  const equipar = linha(page, 'Adaga').locator('[data-equip-idx]');
  await expect(equipar).toHaveText('Equipar');
  for (const alvo of [equipar, corda.locator('[data-info-inv]')]) {
    expect((await alvo.boundingBox()).height).toBeGreaterThanOrEqual(28);
  }

  await corda.locator('[data-info-inv]').click();
  for (const sel of ['[data-qty-minus-inv]', '[data-qty-plus-inv]']) {
    const b = await page.locator(`#modal-corpo ${sel}`).boundingBox();
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(28);
  }
  await expect(page.locator('#modal-corpo [data-remover-idx]')).toHaveText('Remover item');
});

test('detalhes de item na Loja não têm Remover nem "Mover para"', async ({ context }) => {
  const comLocal = { ...P, inventario_locais: [{ id: 'l1', nome: 'Bolsa', conta_peso: true }] };
  const { page } = await abrir(context, comLocal, 'inv-compacto-loja');
  await clicarBotaoFicha(page, 'btn-add-inv', { esperar: '#lista-inv-cat' });
  await page.locator('#sel-inv-cat').selectOption('equipamento');
  await page.locator('#busca-inv-cat').fill('corda');
  await page.locator('#lista-inv-cat [data-add-cat]', { hasText: 'Corda' }).first().click();
  await expect(page.locator('#btn-confirmar-add-item')).toBeVisible();
  await expect(page.locator('[data-sheet-rem-inv], [data-mover-inv]')).toHaveCount(0);
});

test('320 px: nome de 60 letras, sintonizado e equipado, sem passar da borda', async ({ context }) => {
  const item = {
    nome: NOME_LONGO, tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true, descricao: '',
    dados: { requer_sintonizacao: true, raridade: 'Muito Raro', linha_tipo: 'Item Maravilhoso' },
  };
  const { page } = await abrir(context, { ...P, inventario: [item] }, 'inv-compacto-320', 320);
  await expect(linha(page, NOME_LONGO).locator('[data-sintonizar]')).toBeChecked();
  const fora = await page.evaluate(() => {
    const card = document.getElementById('secao-inventario').getBoundingClientRect();
    const passam = [...document.querySelectorAll('#sheet-inventario .inv-item, #sheet-inventario .inv-item *')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.right > card.right + 0.5 || r.left < card.left - 0.5); });
    return { passam: passam.map((el) => el.className), pagina: document.documentElement.scrollWidth - window.innerWidth };
  });
  expect(fora).toEqual({ passam: [], pagina: 0 });
});

test('item destruído mantém "Restaurar" na linha', async ({ context }) => {
  const item = { nome: 'Talismã', tipo: 'magico', quantidade: 1, equipado: false, destruido: true, descricao: '', dados: {} };
  const { page } = await abrir(context, { ...P, inventario: [item] }, 'inv-compacto-destruido');
  await linha(page, 'Talismã').locator('[data-restaurar-item]').click();
  await expect.poll(async () => !!(await personagemSalvo(page)).inventario[0].destruido).toBe(false);
});

test('arrastar pela alça reordena com o mouse', async ({ context }) => {
  const { page } = await abrir(context, P, 'inv-compacto-arrastar');
  await linha(page, 'Giz').locator('.inv-drag-handle').dragTo(linha(page, 'Corda'));
  await expect.poll(async () => (await nomes(page)).slice(2, 4)).toEqual(['Giz', 'Corda']);
});

test('inventário vazio mostra "Inventário vazio"', async ({ context }) => {
  const { page } = await abrir(context, { ...P, inventario: [] }, 'inv-compacto-vazio');
  await expect(page.locator('#sheet-inventario')).toHaveText('Inventário vazio');
});

test('arrastar por toque: a cópia que segue o dedo mantém o formato da linha e soltar reordena', async ({ context }) => {
  const { page, erros } = await abrir(context, P, 'inv-compacto-toque');
  const medidas = await page.evaluate(() => {
    const linhas = [...document.querySelectorAll('#sheet-inventario .inv-item')];
    const [origem, alvo] = ['Corda', 'Saco'].map((nome) => linhas.find((l) => l.querySelector('.inv-item-nome').textContent.trim() === nome));
    alvo.scrollIntoView({ block: 'center' });
    const alca = origem.querySelector('.inv-drag-handle');
    // Dispara um evento de toque no centro do elemento dado.
    const tocar = (tipo, el) => {
      const r = el.getBoundingClientRect();
      const toque = new Touch({ identifier: 1, target: alca, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
      alca.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [toque], changedTouches: [toque] }));
    };
    tocar('touchstart', alca);
    const copia = [...document.querySelectorAll('.inv-item')].find((el) => el.style.position === 'fixed');
    const direcao = (el) => getComputedStyle(el.querySelector('.inv-item-acoes')).flexDirection;
    const resultado = { linha: direcao(origem), copia: direcao(copia) };
    tocar('touchmove', alvo);
    tocar('touchend', alvo);
    return { ...resultado, sobra: [...document.querySelectorAll('.inv-item')].filter((el) => el.style.position === 'fixed').length };
  });
  expect(medidas).toEqual({ linha: 'row', copia: 'row', sobra: 0 });
  const ordem = await nomes(page);
  expect(ordem.indexOf('Corda')).toBeGreaterThan(ordem.indexOf('Pederneira'));
  expect(erros).toEqual([]);
});
