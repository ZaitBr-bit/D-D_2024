// Tela Personagens: menus de ação (⋯) e lista compacta.
import { test, expect } from '@playwright/test';
import { NOVO, semearPersonagem } from '../helpers.mjs';
import { abrirSite, assentar, escolherNoMenu } from './helpers-regras.mjs';
import { instalarFirebaseFalso } from './firebase-falso.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const FICHAS = [
  { id: 'p-vorak', nome: 'Vorak', classe: 'Mago', nivel: 8, especie: 'Humano' },
  { id: 'p-reste', nome: 'Reste', classe: 'Druida', nivel: 2, especie: 'Elfo' },
  { id: 'p-krokk', nome: 'Krokk', classe: 'Guerreiro', nivel: 7, especie: 'Humano' },
  { id: 'p-velho', nome: 'Velho', classe: 'Bardo', nivel: 1, especie: 'Humano' },
];

/** Grava a pasta "Old" com a ficha p-velho, pelo próprio registro do app. */
const criarPastaOld = (page) => page.evaluate(async () => {
  const regras = await import(new URL('./js/regras-pastas.js', location.href).href);
  const pastas = await import(new URL('./js/pastas.js', location.href).href);
  pastas.alterarPastas((r) => regras.moverFicha(regras.criarPasta(r, 'Old', 'pasta-old').registro, 'p-velho', 'pasta-old'));
});

/** Abre a tela Personagens com quatro fichas, uma delas na pasta Old. */
async function abrirLista(context) {
  const lado = await abrirSite(context);
  for (const { id, ...campos } of FICHAS) await semearPersonagem(lado.page, campos, id);
  await criarPastaOld(lado.page);
  await lado.page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  return lado;
}

/** Card da ficha na lista. */
const cartao = (page, id) => page.locator(`.char-card[data-id="${id}"]`);
/** Botão ⋯ da ficha. */
const menuDaFicha = (page, id) => cartao(page, id).locator('[data-ficha-menu]');
/** Pasta "Old" semeada. */
const pastaOld = (page) => page.locator('details.pasta[data-pasta-id="pasta-old"]');
/** Popup global. */
const popup = (page) => page.locator('#modal-overlay');
/** Ids das fichas gravadas no aparelho. */
const idsSalvos = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('dnd_personagens')).map((p) => p.id));

/** O "×" fica sobre o ⋯ da ficha: espera a janela que descarta o toque repetido. */
const passarToqueRepetido = (page) => page.waitForTimeout(500);

/** Fecha o popup pelo "×". */
async function fechar(page) {
  await page.locator('#modal-header .modal-fechar').click();
  await expect(popup(page)).toBeHidden();
}

/** Rótulos e detalhes do menu aberto, na ordem. */
const itensDoMenu = (page) => page.locator('#modal-corpo .menu-acao').evaluateAll((botoes) => botoes.map((b) =>
  [b.querySelector('.menu-acao-rotulo').textContent, b.querySelector('small')?.textContent ?? '']));

/** Caixa do elemento (x, y, width, height). */
const caixa = (locator) => locator.boundingBox();

/** Afirma alvo de toque de pelo menos 44 × 44 px em cada elemento visível. */
async function alvos(locator, rotulo) {
  const visiveis = (await locator.all());
  let medidos = 0;
  for (const el of visiveis) {
    if (!await el.isVisible()) continue;
    const c = await caixa(el);
    expect(c.width, `${rotulo}: largura`).toBeGreaterThanOrEqual(44);
    expect(c.height, `${rotulo}: altura`).toBeGreaterThanOrEqual(44);
    medidos++;
  }
  expect(medidos, `${rotulo}: nada visível`).toBeGreaterThan(0);
}

test('390px: pasta até 230 px, primeira ficha solta até 320 px, ficha até 70 px e alvos de 44 px', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  const pasta = await caixa(pastaOld(page));
  const solta = await caixa(page.locator('.pasta-solta .char-card').first());
  expect(pasta.y).toBeLessThanOrEqual(230);
  expect(solta.y).toBeLessThanOrEqual(320);
  for (const card of await page.locator('.pasta-solta .char-card').all()) {
    expect((await caixa(card)).height).toBeLessThanOrEqual(70);
  }
  await alvos(page.locator('[data-ficha-menu]'), '⋯ da ficha');
  await alvos(page.locator('[data-pasta-menu]'), '⋯ da pasta');
  await alvos(page.locator('#btn-mais-lista'), '⋯ da lista');
  await alvos(page.locator('#btn-novo-personagem'), '+ Novo');
  await alvos(page.locator('#btn-inverter-ordem'), 'inverter');
  await alvos(page.locator('#btn-login-google'), 'Entrar com Google');
  await alvos(page.locator('[data-ficha-alca]'), 'alça da ficha');
  await alvos(page.locator('[data-pasta-alca]'), 'alça da pasta');
  expect(await page.locator('#btn-mais-lista').evaluate((el) => getComputedStyle(el).borderRadius)).not.toBe('50%');
  await expect(page.getByRole('heading', { name: 'Meus personagens 4' })).toBeVisible();
  await expect(page.locator('#btn-mais-lista')).toHaveAttribute('aria-label', 'Mais ações');
  const ordem = page.getByRole('combobox', { name: 'Ordenar por' });
  await expect(ordem).toHaveClass(/form-select/);
  await alvos(ordem, 'ordenar');
  await expect(page.getByText('Ordenar por:')).toHaveCount(0);
  await expect(menuDaFicha(page, 'p-vorak')).toHaveAttribute('aria-label', 'Ações de Vorak');
  await expect(page.locator('[data-pasta-menu]')).toHaveAttribute('aria-label', 'Ações da pasta Old');
  await expect(pastaOld(page).locator('.pasta-total')).toHaveText('1 ficha');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('⋯ da ficha: cinco ações na ordem, Excluir por último, e cada uma funciona', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  await menuDaFicha(page, 'p-vorak').click();
  await expect(page.locator('#modal-titulo')).toHaveText('Vorak');
  expect(await itensDoMenu(page)).toEqual([
    ['Mover para pasta', ''],
    ['Compartilhar', 'Link ou código para outra pessoa ver'],
    ['Exportar', 'Arquivo só com esta ficha'],
    ['Duplicar', ''],
    ['Excluir', ''],
  ]);
  await expect(page.locator('#modal-corpo .menu-acao').last()).toHaveClass(/perigo/);
  await expect(page.locator('#modal-corpo .menu-acao').first()).toBeFocused();
  await alvos(page.locator('#modal-corpo .menu-acao'), 'ação do menu');
  await passarToqueRepetido(page);
  await fechar(page);

  await escolherNoMenu(page, menuDaFicha(page, 'p-vorak'), '[data-ficha-acao="mover"]');
  await expect(page.locator('#modal-titulo')).toHaveText('Mover para pasta');
  await fechar(page);

  await escolherNoMenu(page, menuDaFicha(page, 'p-vorak'), '[data-ficha-acao="compartilhar"]');
  await expect(page.locator('#modal-titulo')).toHaveText('Compartilhar Vorak');
  await fechar(page);

  const baixando = page.waitForEvent('download');
  await escolherNoMenu(page, menuDaFicha(page, 'p-vorak'), '[data-action="exportar-individual"]');
  expect((await baixando).suggestedFilename()).toMatch(/^dnd_personagem_Vorak_/);
  await expect(popup(page)).toBeHidden();

  await pastaOld(page).locator('summary .pasta-nome').click();
  await escolherNoMenu(page, menuDaFicha(page, 'p-velho'), '[data-action="duplicar"]');
  await expect(pastaOld(page).locator('.pasta-total')).toHaveText('2 fichas');

  await escolherNoMenu(page, menuDaFicha(page, 'p-reste'), '[data-action="excluir"]');
  await expect(page.locator('#modal-titulo')).toHaveText('Excluir Personagem');
  expect(await idsSalvos(page)).toContain('p-reste');
  await page.locator('#btn-confirmar-excluir').click();
  await expect(cartao(page, 'p-reste')).toHaveCount(0);
  const ids = await idsSalvos(page);
  expect(ids).toHaveLength(4);
  expect(ids).not.toContain('p-reste');
  expect(erros, erros.join('; ')).toEqual([]);
});

const LISTA_SEM_CONTA = [
  ['Nova pasta', ''],
  ['Importar', 'Arquivo com uma ou várias fichas'],
  ['Exportar todos', 'A lista inteira em um arquivo'],
  ['Abrir com código', 'Ver a ficha que alguém compartilhou'],
];

test('⋯ da lista sem conta: quatro ações, e cada uma funciona', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  const mais = page.locator('#btn-mais-lista');
  await mais.click();
  expect(await itensDoMenu(page)).toEqual(LISTA_SEM_CONTA);
  await fechar(page);

  await escolherNoMenu(page, mais, '#btn-nova-pasta');
  await expect(page.locator('#pasta-nome')).toBeVisible();
  await fechar(page);

  const escolha = page.waitForEvent('filechooser');
  await escolherNoMenu(page, mais, '#btn-importar');
  await escolha;

  const baixando = page.waitForEvent('download');
  await escolherNoMenu(page, mais, '#btn-exportar');
  expect((await baixando).suggestedFilename()).toMatch(/^dnd_personagens_/);

  await escolherNoMenu(page, mais, '#btn-abrir-codigo');
  await expect(page.locator('#campo-codigo-ficha')).toBeVisible();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('⋯ da lista com conta: Sair volta ao botão Entrar e apaga o rascunho', async ({ context }) => {
  await instalarFirebaseFalso(context);
  const { page, erros } = await abrirLista(context);
  await expect(page.locator('#btn-sync-cloud')).toBeVisible();
  await expect(page.getByText('Sincronizado com a nuvem', { exact: true })).toBeVisible();
  const inicial = page.locator('.conta-linha .conta-inicial');
  await expect(inicial).toHaveText('C');
  expect(await caixa(inicial)).toMatchObject({ width: 32, height: 32 });
  await expect(page.locator('.conta-linha img')).toHaveCount(0);
  await expect(page.locator('#btn-logout')).toHaveCount(0);
  await alvos(page.locator('#btn-sync-cloud'), 'sincronizar');
  await page.evaluate(() => localStorage.setItem('dnd_rascunho_criacao', '{}'));

  await page.locator('#btn-mais-lista').click();
  expect(await itensDoMenu(page)).toEqual([...LISTA_SEM_CONTA, ['Sair da conta', '']]);
  await page.locator('#modal-corpo #btn-logout').click();

  await expect(page.locator('#btn-login-google')).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dnd_rascunho_criacao'))).toBeNull();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('⋯ da pasta: renomear e excluir, sem abrir nem fechar a pasta', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  const mais = page.locator('[data-pasta-menu]');

  await mais.click();
  await expect(page.locator('#modal-titulo')).toHaveText('Pasta Old');
  expect(await itensDoMenu(page)).toEqual([
    ['Renomear', ''],
    ['Excluir pasta', 'As fichas voltam para "Sem pasta"'],
  ]);
  await expect(pastaOld(page)).not.toHaveAttribute('open', '');
  await fechar(page);

  await pastaOld(page).locator('summary .pasta-nome').click();
  await escolherNoMenu(page, mais, '[data-pasta-acao="renomear"]');
  await expect(pastaOld(page)).toHaveAttribute('open', '');
  await page.locator('#pasta-nome').fill('Antigas');
  await page.locator('#btn-salvar-pasta').click();
  await expect(pastaOld(page).locator('.pasta-nome')).toHaveText('Antigas');
  await expect(pastaOld(page)).toHaveAttribute('open', '');

  await escolherNoMenu(page, mais, '[data-pasta-acao="excluir"]');
  await page.locator('#btn-confirmar-excluir-pasta').click();
  await expect(page.locator('details.pasta')).toHaveCount(0);
  await expect(page.locator('.char-card')).toHaveCount(4);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('card abre a ficha; ⋯ não abre; Enter repetido dá um popup só', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  /** Dois Enter seguidos no ⋯: o menu continua aberto, sem nenhuma ação acionada. */
  const doisEnter = async (botao, titulo, quantas) => {
    await botao.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.locator('#modal-titulo')).toHaveText(titulo);
    await expect(page.locator('#modal-corpo .menu-acao')).toHaveCount(quantas);
    for (const acao of await page.locator('#modal-corpo .menu-acao').all()) await expect(acao).toBeVisible();
    await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
    await expect(page).toHaveURL(/#personagens$/);
  };

  await doisEnter(page.locator('#btn-mais-lista'), 'Mais ações', 4);
  await fechar(page);

  await doisEnter(menuDaFicha(page, 'p-vorak'), 'Vorak', 5);
  // Passada a janela, Enter escolhe a ação focada.
  await page.waitForTimeout(700);
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-titulo')).toHaveText('Mover para pasta');
  await fechar(page);

  await menuDaFicha(page, 'p-vorak').dblclick();
  await expect(popup(page)).toBeVisible();
  await expect(page.locator('#modal-titulo')).toHaveText('Vorak');
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(page).toHaveURL(/#personagens$/);
  await passarToqueRepetido(page);
  await fechar(page);

  await cartao(page, 'p-vorak').locator('.char-nome').click();
  await expect(page).toHaveURL(/#ficha\/p-vorak$/);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('duplo clique em Duplicar cria uma cópia só e não abre ficha', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  await menuDaFicha(page, 'p-vorak').click();
  await page.locator('#modal-corpo [data-action="duplicar"]').dblclick();
  await expect(page.locator('.pasta-solta .char-card')).toHaveCount(4);
  await page.waitForTimeout(500);
  expect(await idsSalvos(page)).toHaveLength(5);
  await expect(page).toHaveURL(/#personagens$/);
  await expect(popup(page)).toBeHidden();
  expect(erros, erros.join('; ')).toEqual([]);
});

/** Congela o relógio do app; `window.__avancar(ms)` o adianta. */
const congelarRelogio = (page) => page.evaluate(() => {
  let agora = performance.now();
  performance.now = () => agora;
  window.__avancar = (ms) => { agora += ms; };
});

/** Centro do elemento, em coordenadas da janela. */
async function centro(locator) {
  const c = await caixa(locator);
  return { x: c.x + c.width / 2, y: c.y + c.height / 2 };
}

/** Segundo toque no mesmo ponto 450 ms depois: o navegador já o conta como toque simples. */
async function tocarDeNovo(page, ponto) {
  await page.waitForTimeout(450);
  await page.evaluate(() => window.__avancar(450));
  await page.touchscreen.tap(ponto.x, ponto.y);
}

test.describe('toque', () => {
  test.use({ hasTouch: true });

  test('segundo toque no ⋯ 450 ms depois não aciona nada; toque rápido em outra ação vale', async ({ context }) => {
    const { page, erros } = await abrirLista(context);
    await congelarRelogio(page);
    for (const { id, nome } of FICHAS.filter((f) => f.id !== 'p-velho')) {
      const ponto = await centro(menuDaFicha(page, id));
      await page.touchscreen.tap(ponto.x, ponto.y);
      await expect(popup(page)).toBeVisible();
      await tocarDeNovo(page, ponto);
      await expect(page.locator('#modal-titulo')).toHaveText(nome);
      await expect(popup(page)).toBeVisible();
      await expect(page.locator('#modal-corpo .menu-acao')).toHaveCount(5);
      await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
      expect(await idsSalvos(page)).toHaveLength(4);
      await page.evaluate(() => window.__avancar(600));
      await fechar(page);
      await page.evaluate(() => window.__avancar(600));
    }

    await menuDaFicha(page, 'p-vorak').tap();
    await page.locator('#modal-corpo [data-action="duplicar"]').tap();
    await expect.poll(() => idsSalvos(page)).toHaveLength(5);
    expect(erros, erros.join('; ')).toEqual([]);
  });

  test('segundo toque em Duplicar 450 ms depois não abre o card de baixo', async ({ context }) => {
    const { page, erros } = await abrirLista(context);
    for (let i = 0; i < 10; i++) await semearPersonagem(page, { nome: `Extra ${i}`, classe: 'Mago' }, `p-extra-${i}`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await assentar(page);
    await congelarRelogio(page);
    await menuDaFicha(page, 'p-vorak').tap();
    const duplicar = page.locator('#modal-corpo [data-action="duplicar"]');
    // O popup sobe animado: o ponto só é lido depois.
    await page.locator('#modal-container').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const ponto = await centro(duplicar);
    await page.touchscreen.tap(ponto.x, ponto.y);
    await expect(popup(page)).toBeHidden();
    const embaixo = () => page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.char-card'), ponto);
    expect(await embaixo(), 'há um card sob o ponto tocado').toBe(true);
    await tocarDeNovo(page, ponto);
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/#personagens$/);
    await expect(popup(page)).toBeHidden();
    expect(await idsSalvos(page)).toHaveLength(15);
    expect(erros, erros.join('; ')).toEqual([]);
  });
});

test('ficha ou pasta removida com o menu aberto: aviso, sem erro', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  await menuDaFicha(page, 'p-vorak').click();
  await page.evaluate(async () => {
    const lista = JSON.parse(localStorage.getItem('dnd_personagens')).filter((p) => p.id !== 'p-vorak');
    localStorage.setItem('dnd_personagens', JSON.stringify(lista));
    (await import(new URL('./js/conta.js', location.href).href)).redesenharTelaAtual();
  });
  await expect(cartao(page, 'p-vorak')).toHaveCount(0);
  await page.locator('#modal-corpo [data-action="duplicar"]').click();
  await expect(page.getByText('Essa ficha não existe mais.')).toBeVisible();
  expect(await idsSalvos(page)).toHaveLength(3);

  await page.locator('[data-pasta-menu]').click();
  await page.evaluate(() => {
    const reg = JSON.parse(localStorage.getItem('dnd_pastas'));
    reg.pastas = [];
    localStorage.setItem('dnd_pastas', JSON.stringify(reg));
  });
  await page.locator('#modal-corpo [data-pasta-acao="renomear"]').click();
  await expect(page.getByText('Essa pasta não existe mais.')).toBeVisible();
  await expect(popup(page)).toBeHidden();
  await expect(page.locator('details.pasta')).toHaveCount(0);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('nome longo, três classes, mesa e Compartilhada em 320 px: nada sai do card; sem rolagem lateral', async ({ context }) => {
  const { page, erros } = await abrirLista(context);
  await semearPersonagem(page, {
    nome: 'W'.repeat(60), especie: 'Humano', classe: 'Guerreiro', nivel: 12, campanha_id: 'mesa-1',
    classes: [
      { classe: 'Guerreiro', subclasse: 'Cavaleiro Místico', nivel: 5, ordem: 0 },
      { classe: 'Mago', subclasse: 'Necromante', nivel: 4, ordem: 1 },
      { classe: 'Bruxo', subclasse: '', nivel: 3, ordem: 2 },
    ],
  }, 'p-longo');
  await page.setViewportSize({ width: 320, height: 800 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  // A etiqueta depende de conta; aqui só o layout é medido, com a mesma marcação.
  await cartao(page, 'p-longo').locator('.char-info').evaluate((el) =>
    el.insertAdjacentHTML('beforeend', '<span class="badge badge-secondary char-compartilhada">Compartilhada</span>'));

  const card = await caixa(cartao(page, 'p-longo'));
  const mais = await caixa(menuDaFicha(page, 'p-longo'));
  const seletores = '.char-nome, .char-nivel, .char-detalhe, .char-mesa, .char-compartilhada, .char-avatar, [data-ficha-alca]';
  for (const el of await cartao(page, 'p-longo').locator(seletores).all()) {
    const c = await caixa(el);
    expect(c.x).toBeGreaterThanOrEqual(card.x);
    expect(c.x + c.width, 'não cobre o ⋯').toBeLessThanOrEqual(mais.x);
  }
  expect(mais.x + mais.width).toBeLessThanOrEqual(card.x + card.width);
  expect(await cartao(page, 'p-longo').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);

  // A mesa é texto azul, sem fundo de etiqueta.
  const estilo = await cartao(page, 'p-longo').locator('.char-mesa').evaluate((el) => {
    const sonda = el.appendChild(document.createElement('i'));
    sonda.style.color = 'var(--accent)';
    const azul = getComputedStyle(sonda).color;
    sonda.remove();
    return { fundo: getComputedStyle(el).backgroundColor, cor: getComputedStyle(el).color, azul };
  });
  expect(estilo.fundo).toBe('rgba(0, 0, 0, 0)');
  expect(estilo.cor).toBe(estilo.azul);

  // Menu aberto: o título quebra e o "×" continua na tela.
  await menuDaFicha(page, 'p-longo').click();
  const xis = await caixa(page.locator('#modal-header .modal-fechar'));
  expect(xis.x + xis.width, '"×" dentro da tela').toBeLessThanOrEqual(320);
  expect(xis.width, '"×" sem encolher').toBe(32);
  expect(await page.locator('#modal-container').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await fechar(page);

  for (const width of [320, 360, 390, 768, 1100, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, `rolagem lateral em ${width}`).toBeLessThanOrEqual(0);
  }
  expect(erros, erros.join('; ')).toEqual([]);
});

test('sem fichas: Importar e Abrir com código na tela; inicial, Mesas e estado vazio mantêm Sair', async ({ context }) => {
  await instalarFirebaseFalso(context);
  const { page, erros } = await abrirSite(context);
  await expect(page.locator('#btn-logout')).toBeVisible();

  await page.goto(`${NOVO}#campanhas`, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(page.locator('#btn-logout')).toBeVisible();

  await page.goto(`${NOVO}#personagens`, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  await expect(page.locator('#app-content #btn-importar')).toBeVisible();
  await expect(page.locator('#app-content #btn-abrir-codigo')).toBeVisible();
  await expect(page.locator('#app-content #btn-logout')).toBeVisible();
  await expect(page.locator('#btn-mais-lista')).toHaveCount(0);
  expect(erros, erros.join('; ')).toEqual([]);
});
