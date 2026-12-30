// ============================================================
// Forma Selvagem: fim automático com 0 PV ou condição que incapacita, com o
// aviso que permite cancelar e continuar em forma.
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirFicha, assentar, clicarSeletorFicha, marcarCondicao, personagemSalvo } from './helpers-regras.mjs';

const ATRIBUTOS = { forca: 8, destreza: 8, constituicao: 14, inteligencia: 10, sabedoria: 16, carisma: 12 };

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** Estado salvo do Druida em forma de Lobo, com um uso gasto. */
const emLobo = (equipamento = 'usado', extra = {}) => ({ druida: {
  forma_selvagem_ativa: true, forma_selvagem_usos_gastos: 1,
  forma_selvagem_atual: { forma: 'Lobo', horas: 1, pv_temporarios: 3, equipamento, ...extra },
} });

/** Druida 3 Humano em forma de Lobo, com 5 PV e sem PV temporários. */
const druida = (campos = {}) => ({
  classe: 'Druida', nivel: 3, especie: 'Humano', xp: 900, atributos: ATRIBUTOS,
  pericias_proficientes: ['Natureza'], pv_max: 24, pv_atual: 5, pv_temporario: 0, recursos: emLobo(),
  ...campos,
});

// Localizadores do aviso, do card da forma e da CA.
const aviso = (page) => page.locator('#familiar-popup-sobreposicao');
const card = (page) => page.locator('#card-forma-selvagem');
const continuar = (page) => page.locator('#btn-escolher-familiar-popup');
const fechar = (page) => page.locator('#btn-fechar-familiar-popup');
const ca = (page) => page.locator('#card-combate .combate-numeros .stat-box')
  .filter({ has: page.locator('.stat-label', { hasText: /^CA$/ }) }).locator('.stat-value');

/** Abre a ficha e espera a página assentar. */
async function ficha(context, campos, id) {
  const lado = await abrirFicha(context, campos, id);
  await assentar(lado.page).catch(() => {});
  return lado;
}

/** Aplica dano ou cura pelos botões de PV. */
async function mudarPv(page, botao, entrada, confirmar, valor) {
  await clicarSeletorFicha(page, botao, { esperar: confirmar });
  await page.locator(`#${entrada}-manual`).fill(String(valor));
  await page.locator(`#${entrada}-manual`).dispatchEvent('change');
  await page.locator(confirmar).click();
  await assentar(page).catch(() => {});
}
// Atalhos de dano e cura.
const dano = (page, valor) => mudarPv(page, '#hp-minus', 'input-dano', '#btn-aplicar-dano', valor);
const cura = (page, valor) => mudarPv(page, '#hp-plus', 'input-cura', '#btn-aplicar-cura', valor);

/** Forma salva na ficha, ou null. */
const formaSalva = async (page) => (await personagemSalvo(page)).recursos?.druida?.forma_selvagem_atual || null;

/** Falha se houve erro de console ou de página. */
function semErros(erros) {
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
}

test('cair a 0 PV encerra; cancelar devolve a forma e o aviso só reabre depois de nova queda', async ({ context }) => {
  const { page, erros } = await ficha(context, druida(), 'forma-fim-dano');
  await expect(card(page)).toBeVisible();
  const caEmForma = await ca(page).innerText();

  await dano(page, 5);
  await expect(card(page)).toHaveCount(0);
  await expect(aviso(page)).toContainText('0 PV');
  await expect(ca(page), 'CA do druida: 10 + Destreza').toHaveText('9');
  expect(caEmForma).not.toBe('9');
  expect(await formaSalva(page)).toBeNull();
  // Os dois botões cabem em 390 px.
  for (const botao of [fechar(page), continuar(page)]) {
    const caixa = await botao.boundingBox();
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(390);
  }

  await expect(continuar(page)).toHaveText('Cancelar e continuar em forma');
  await continuar(page).click();
  await assentar(page).catch(() => {});
  await expect(aviso(page)).toHaveCount(0);
  await expect(card(page)).toContainText('Lobo');
  let p = await personagemSalvo(page);
  expect(p.recursos.druida.forma_selvagem_atual).toMatchObject({ forma: 'Lobo', equipamento: 'usado', mantida: true });
  expect(p.recursos.druida.forma_selvagem_ativa).toBe(true);
  expect(p.recursos.druida.forma_selvagem_usos_gastos).toBe(1);
  expect(p.pv_temporario).toBe(0);
  expect(p.pv_atual).toBe(0);

  // Redesenhar com a forma mantida não reabre o aviso.
  await page.evaluate(() => {
    const sel = document.querySelector('[data-ordem-pericias]');
    sel.value = [...sel.options].find((o) => o.value !== sel.value).value;
    sel.dispatchEvent(new Event('change'));
  });
  await assentar(page).catch(() => {});
  await expect(card(page)).toBeVisible();
  await expect(aviso(page)).toHaveCount(0);

  await cura(page, 3);
  expect('mantida' in await formaSalva(page), 'curado, a marca sai').toBe(false);
  await dano(page, 3);
  await expect(aviso(page)).toContainText('0 PV');
  await expect(card(page)).toHaveCount(0);
  semErros(erros);
});

test('Paralisado encerra; fechar o aviso confirma, também depois de recarregar', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_temporario: 4 }), 'forma-fim-condicao');
  const pvTemporario = async () => (await personagemSalvo(page)).pv_temporario;
  await marcarCondicao(page, 'Paralisado');
  await expect(aviso(page)).toContainText('Paralisado');
  await expect(card(page)).toHaveCount(0);
  expect(await pvTemporario(), 'o fim não mexe nos PV temporários').toBe(4);
  await continuar(page).click();
  await assentar(page).catch(() => {});
  await expect(card(page)).toContainText('Lobo');
  expect(await pvTemporario(), 'cancelar não mexe nos PV temporários').toBe(4);

  // Desmarcar tira a marca `mantida`; marcar de novo encerra outra vez.
  await marcarCondicao(page, 'Paralisado');
  await marcarCondicao(page, 'Paralisado');
  await expect(aviso(page)).toContainText('Paralisado');
  await fechar(page).click();
  await expect(aviso(page)).toHaveCount(0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page).catch(() => {});
  await page.waitForSelector('#card-combate', { state: 'attached' });
  await expect(card(page)).toHaveCount(0);
  await expect(aviso(page)).toHaveCount(0);
  expect((await personagemSalvo(page)).recursos.druida.forma_selvagem_ativa).toBe(false);
  semErros(erros);
});

test('Esc e toque fora fecham o aviso e confirmam o fim', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-esc');
  await expect(aviso(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(aviso(page)).toHaveCount(0);
  expect(await formaSalva(page)).toBeNull();

  const outro = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-fora');
  await expect(aviso(outro.page)).toBeVisible();
  await aviso(outro.page).click({ position: { x: 5, y: 5 } });
  await expect(aviso(outro.page)).toHaveCount(0);
  await expect(card(outro.page)).toHaveCount(0);
  semErros(erros.concat(outro.erros));
});

test('sair da ficha fecha o aviso', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-rota');
  await expect(aviso(page)).toBeVisible();
  await page.evaluate(() => { location.hash = '#'; });
  await expect(aviso(page)).toHaveCount(0);
  semErros(erros);
});

test('ficha aberta já com 0 PV em forma: encerra e avisa; o aviso fica acima de uma janela aberta', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-abrir');
  await expect(aviso(page)).toContainText('0 PV');
  await expect(card(page)).toHaveCount(0);
  await continuar(page).click();
  await assentar(page).catch(() => {});
  await expect(card(page)).toContainText('Lobo');

  // Sem a marca `mantida`, o redesenho encerra a forma com a janela de condições aberta.
  await page.locator('#btn-gerenciar-condicoes').click();
  await page.evaluate(async () => {
    const { char } = await import(new URL('./js/sheet/estado.js', location.href).href);
    const { renderFichaCompleta } = await import(new URL('./js/sheet/ficha.js', location.href).href);
    delete char.recursos.druida.forma_selvagem_atual.mantida;
    renderFichaCompleta();
  });
  await expect(page.locator('#modal-overlay')).toBeVisible();
  await expect(aviso(page)).toHaveCount(1);
  await continuar(page).click();
  await assentar(page).catch(() => {});
  await expect(card(page)).toContainText('Lobo');
  semErros(erros);
});

test('cancelar não faz nada se outra forma foi assumida com o aviso aberto', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-outra');
  await expect(aviso(page)).toBeVisible();
  await page.evaluate(async () => {
    const { char } = await import(new URL('./js/sheet/estado.js', location.href).href);
    char.recursos.druida.forma_selvagem_atual = { forma: 'Rato', horas: 1 };
  });
  await continuar(page).click();
  expect(await page.evaluate(async () => {
    const { char } = await import(new URL('./js/sheet/estado.js', location.href).href);
    return char.recursos.druida.forma_selvagem_atual;
  })).toEqual({ forma: 'Rato', horas: 1 });
  semErros(erros);
});

test('cancelar não grava a forma na versão que a sincronização pôs no lugar', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-nuvem');
  await expect(aviso(page)).toBeVisible();
  // Mesmo caminho da fila de sync: grava a versão da nuvem e avisa a ficha aberta.
  await page.evaluate(async () => {
    const store = await import(new URL('./js/store.js', location.href).href);
    const local = store.getPersonagem('forma-fim-nuvem');
    store.substituirPersonagemLocal({ ...local, pv_atual: 7, notas: 'da nuvem' }, local.id);
    window.dispatchEvent(new CustomEvent('personagem-atualizado-da-nuvem', { detail: { id: local.id } }));
  });
  await assentar(page).catch(() => {});
  await expect(aviso(page)).toBeVisible();
  await continuar(page).click();
  await expect(page.locator('#toast-container .toast').filter({ hasText: 'a forma não foi retomada' }))
    .toHaveText('A ficha foi atualizada: a forma não foi retomada.');
  await assentar(page).catch(() => {});
  expect(await formaSalva(page)).toBeNull();
  expect(await personagemSalvo(page)).toMatchObject({ pv_atual: 7, notas: 'da nuvem' });
  await expect(card(page)).toHaveCount(0);
  semErros(erros);
});

test('cancelar não faz nada se a ficha aberta já é outra', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ pv_atual: 0 }), 'forma-fim-outra-ficha');
  await expect(aviso(page)).toBeVisible();
  await page.evaluate(async () => {
    const estado = await import(new URL('./js/sheet/estado.js', location.href).href);
    window.__outra = { ...structuredClone(estado.char), id: 'outra-ficha' };
    estado.definirChar(window.__outra);
  });
  await continuar(page).click();
  await expect(aviso(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__outra.recursos.druida.forma_selvagem_atual || null)).toBeNull();
  expect(await formaSalva(page)).toBeNull();
  semErros(erros);
});

test('ficha em somente leitura não encerra a forma', async ({ context }) => {
  const { page, erros } = await ficha(context, druida(), 'forma-fim-leitura');
  const forma = await page.evaluate(async () => {
    const estado = await import(new URL('./js/sheet/estado.js', location.href).href);
    const tela = await import(new URL('./js/sheet/ficha.js', location.href).href);
    estado.definirSomenteLeitura(true);
    estado.char.pv_atual = 0;
    tela.renderFichaCompleta();
    return estado.char.recursos.druida.forma_selvagem_atual?.forma || null;
  });
  expect(forma).toBe('Lobo');
  await expect(card(page)).toContainText('Lobo');
  await expect(aviso(page)).toHaveCount(0);
  semErros(erros);
});

/** Bárbaro 1 / Druida 3 (segunda classe) em Lobo, com Cota de Malha e a Fúria ativa. */
const barbaro = (campos = {}) => druida({
  classe: 'Bárbaro', nivel: 4, schema_version: 2,
  classes: [{ classe: 'Bárbaro', subclasse: '', nivel: 1, ordem: 0 }, { classe: 'Druida', subclasse: '', nivel: 3, ordem: 1 }],
  inventario: [{ nome: 'Cota de Malha', tipo: 'armadura', quantidade: 1, equipado: true, dados: { ca: '16', categoria: 'Pesada' } }],
  recursos: { ...emLobo('fundido'), furia_ativa: true },
  ...campos,
});

test('Bárbaro 1 / Druida 3: o fim desliga a Fúria com armadura Pesada e cancelar a devolve', async ({ context }) => {
  const { page, erros } = await ficha(context, barbaro(), 'forma-fim-furia');
  await dano(page, 5);
  await expect(aviso(page)).toContainText('0 PV');
  expect((await personagemSalvo(page)).recursos.furia_ativa).toBe(false);
  await continuar(page).click();
  await assentar(page).catch(() => {});
  await expect(card(page)).toContainText('Lobo');
  expect((await personagemSalvo(page)).recursos.furia_ativa).toBe(true);
  semErros(erros);
});

test('Bárbaro 1 / Druida 3: trocar para "Continuar usando" vestindo armadura Pesada desliga a Fúria', async ({ context }) => {
  const recursos = { ...emLobo('fundido'), furia_ativa: true };
  recursos.druida.formas_conhecidas = ['Lobo', 'Rato', 'Aranha', 'Cavalo de Montaria'];
  const { page, erros } = await ficha(context, barbaro({ recursos }), 'forma-fim-furia-troca');
  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="ativar"]', { esperar: '#btn-confirmar-forma-selvagem' });
  await page.locator('[data-familiar-toggle="Rato"]').click();
  await page.locator('[data-forma-equipamento="usado"]').click();
  await page.locator('#btn-confirmar-forma-selvagem').click();
  await assentar(page).catch(() => {});
  await expect(card(page)).toContainText('Rato');
  expect((await personagemSalvo(page)).recursos.furia_ativa).toBe(false);
  semErros(erros);
});
