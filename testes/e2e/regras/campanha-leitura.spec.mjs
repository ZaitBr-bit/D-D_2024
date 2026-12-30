// Ficha inteira do jogador aberta pelo mestre (#mesaficha/{cid}/{pid}), somente leitura.
import { test, expect } from '@playwright/test';
import { semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS } from './helpers-regras.mjs';
import { SITE, abrirComo } from './campanha-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const INTRUSO = 'intruso.teste';
const NOTAS = '<img src=x onerror="window.top.__xss=1">';
const MAGO = {
  nome: 'Elora', classe: 'Mago', nivel: 3, atributos: ATRIBUTOS_REGRAS, pv_max: 20, pv_atual: 12,
  imagem: `https://${INTRUSO}/foto.png`,
  magias_preparadas: [
    { nome: 'Mísseis Mágicos', circulo: 1 },
    // Campo que a folha impressa interpola sem escape.
    { nome: 'Intrusa', circulo: `<img src="https://${INTRUSO}/a.png" onerror="window.top.__xss=2">` },
  ],
  inventario: [{ nome: 'Corda de Cânhamo', tipo: 'item', quantidade: 1 }],
  notas: NOTAS,
};

/** Chama uma função de um módulo do site dentro da página. */
function chamar(page, modulo, funcao, ...args) {
  return page.evaluate(async ([m, f, a]) => (await import(new URL(m, location.href).href))[f](...a),
    [modulo, funcao, args]);
}

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => (await import(new URL('./js/auth.js', location.href).href)).getUsuario().uid);
}

/** Altera a ficha local do jogador pelo store, como a tela da ficha faz. */
function alterarFicha(page, pid, campos) {
  return page.evaluate(async ([id, novos]) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    store.salvarPersonagem(Object.assign(store.getPersonagem(id), novos));
  }, [pid, campos]);
}

/** Monta mesa com a ficha `pid` do jogador; devolve as páginas, o cid e os erros de página. */
async function montarMesa(browser, sufixo, pid) {
  const mestre = await abrirComo(browser, `ler-mestre-${sufixo}@teste.dev`);
  const jogador = await abrirComo(browser, `ler-jogador-${sufixo}@teste.dev`);
  const erros = [];
  for (const p of [mestre, jogador]) p.on('pageerror', (e) => erros.push(e.message));
  const externas = [];
  await mestre.context().route((url) => url.hostname === INTRUSO, (rota) => {
    externas.push(rota.request().url());
    return rota.abort();
  });
  mestre.on('request', (r) => { if (new URL(r.url()).hostname === INTRUSO) externas.push(r.url()); });

  const { cid, codigo } = await chamar(mestre, './js/campanha.js', 'criarCampanha', `Mesa ${sufixo}`)
    .then(async (r) => {
      const dados = await chamar(mestre, './js/campanha.js', 'carregarCampanha', r.cid);
      return { cid: r.cid, codigo: dados.campanha.codigo };
    });
  expect((await chamar(jogador, './js/campanha.js', 'entrarNaCampanha', codigo)).ok).toBe(true);
  await semearPersonagem(jogador, MAGO, pid);
  const ficha = await jogador.evaluate(async (id) =>
    (await import(new URL('./js/store.js', location.href).href)).getPersonagem(id), pid);
  expect((await chamar(jogador, './js/campanha.js', 'vincularPersonagem', cid, ficha)).ok).toBe(true);
  return { mestre, jogador, cid, erros, externas };
}

/** Abre a mesa do mestre e toca em "Ver ficha" no cartão. */
async function verFicha(mestre, cid, pid) {
  await mestre.goto(`${SITE}#campanha/${cid}`);
  await mestre.locator(`.mesa-ficha[data-pid="${pid}"] [data-ficha-mesa-acao="ver"]`).click();
  await expect(mestre).toHaveURL(new RegExp(`#mesaficha/${cid}/${pid}$`));
}

/** Nada da ficha alheia no armazenamento nem na nuvem do mestre. */
async function semRastro(mestre, pid) {
  const local = await mestre.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(local).not.toContain('Elora');
  expect(local).not.toContain(pid);
  const uid = await uidDe(mestre);
  const resposta = await fetch(`${DOCUMENTOS}/users/${uid}/personagens`, { headers: { Authorization: 'Bearer owner' } });
  const nomes = ((await resposta.json()).documents || []).map((d) => d.name.split('/').pop());
  expect(nomes).not.toContain(pid);
}

test('mestre lê a ficha formatada, ao vivo, sem gravar nem executar nada', async ({ browser }) => {
  const pid = 'ler-mago';
  const { mestre, jogador, cid, erros, externas } = await montarMesa(browser, 'a', pid);

  // A ficha própria do mestre é aberta antes, para o estado dela não sobreviver na leitura.
  await semearPersonagem(mestre, { nome: 'Própria', classe: 'Guerreiro', nivel: 1, atributos: ATRIBUTOS_REGRAS }, 'ler-propria');
  await mestre.goto(`${SITE}#ficha/ler-propria`);
  await expect(mestre.locator('#inspiracao-toggle')).toBeVisible();

  await verFicha(mestre, cid, pid);
  const moldura = mestre.locator('iframe.ficha-leitura');
  await expect(moldura).toHaveAttribute('sandbox', 'allow-same-origin');
  const ficha = mestre.frameLocator('iframe.ficha-leitura');
  await expect(ficha.locator('.print-char-name')).toHaveText('Elora');
  await expect(ficha.locator('.print-hp-row')).toContainText('12');
  await expect(ficha.locator('.print-spell-name').first()).toBeVisible();
  await expect(ficha.locator('body')).toContainText('Mísseis Mágicos');
  await expect(ficha.locator('body')).toContainText('Corda de Cânhamo');
  await expect(ficha.locator('body')).toContainText(NOTAS);
  // Formatação da folha impressa aplicada na tela.
  await expect(ficha.locator('.print-attr-grid')).toHaveCSS('display', 'grid');
  await expect(ficha.locator('.print-section-title').first()).toHaveCSS('text-transform', 'uppercase');
  await expect(ficha.locator('img, script, iframe, a[href]')).toHaveCount(0);

  // 390 px: nem a página nem a folha rolam na horizontal.
  const sobra = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;
  expect(await mestre.evaluate(sobra)).toBeLessThanOrEqual(0);
  expect(await ficha.locator('body').evaluate(sobra)).toBeLessThanOrEqual(0);

  await alterarFicha(jogador, pid, { pv_atual: 7 });
  await expect(ficha.locator('.print-hp-item').first()).toContainText('7');
  await semRastro(mestre, pid);

  // Sem rede a folha continua, com o aviso.
  await mestre.context().setOffline(true);
  await expect(mestre.locator('#mesa-ficha-aviso')).toContainText('Sem confirmação do servidor');
  await mestre.context().setOffline(false);
  await expect(mestre.locator('#mesa-ficha-aviso')).toBeEmpty();

  await mestre.locator('#btn-voltar').click();
  await expect(mestre).toHaveURL(new RegExp(`#campanha/${cid}$`));
  await semRastro(mestre, pid);

  // De volta à ficha própria, salvar volta a gravar.
  await mestre.goto(`${SITE}#ficha/ler-propria`);
  await mestre.locator('#inspiracao-toggle').click();
  await expect.poll(() => mestre.evaluate(async () => (await import(new URL('./js/store.js', location.href).href))
    .getPersonagem('ler-propria').inspiracao_heroica)).toBe(true);
  await semRastro(mestre, pid);

  expect(await mestre.evaluate(() => window.__xss)).toBeUndefined();
  expect(externas, externas.join('; ')).toEqual([]);
  expect(erros, erros.join('; ')).toEqual([]);
  await mestre.context().close();
  await jogador.context().close();
});

test('ficha retirada com a tela aberta some com aviso; quem não é mestre não vê', async ({ browser }) => {
  const pid = 'ler-sai';
  const { mestre, jogador, cid, erros } = await montarMesa(browser, 'b', pid);
  await verFicha(mestre, cid, pid);
  const nome = mestre.frameLocator('iframe.ficha-leitura').locator('.print-char-name');
  await expect(nome).toHaveText('Elora');

  await jogador.goto(`${SITE}#mesaficha/${cid}/${pid}`);
  await expect(jogador.locator('#mesa-ficha-aviso')).toContainText('recusou o acesso');
  await expect(jogador.locator('iframe')).toHaveCount(0);

  expect((await chamar(jogador, './js/campanha.js', 'retirarPersonagem', cid, pid)).ok).toBe(true);
  await expect(mestre.locator('#mesa-ficha-aviso')).toContainText('não está disponível');
  await expect(mestre.locator('iframe')).toHaveCount(0);
  await expect(mestre.locator('#app-content')).not.toContainText('Elora');
  await expect(mestre.locator('#header-titulo')).not.toContainText('Elora');
  await semRastro(mestre, pid);

  expect(erros, erros.join('; ')).toEqual([]);
  await mestre.context().close();
  await jogador.context().close();
});

test('abrir a ficha sem alcançar a nuvem avisa falta de conexão, não saída da mesa', async ({ browser }) => {
  const pid = 'ler-offline';
  const { mestre, cid } = await montarMesa(browser, 'off', pid);
  const context = mestre.context();
  await mestre.close();
  // O navegador se diz online, mas o Firestore não responde.
  await context.route((url) => url.port === '8080', (rota) => rota.abort());
  const direta = await context.newPage();
  await direta.goto(`${SITE}#mesaficha/${cid}/${pid}`);
  await expect(direta.locator('#mesa-ficha-aviso')).toContainText('Sem conexão', { timeout: 40_000 });
  await expect(direta.locator('#mesa-ficha-aviso')).not.toContainText('saiu da mesa');
  await context.close();
});

/** Forma Selvagem salva: a forma dada, ou fora da forma com `null`. */
const druidaEm = (forma) => ({ druida: {
  forma_selvagem_ativa: !!forma,
  forma_selvagem_atual: forma ? { forma, horas: 3, pv_temporarios: 18 } : null,
} });

test('quadro Agora acompanha a forma ao vivo sem perder a rolagem', async ({ browser }) => {
  const pid = 'ler-forma';
  const { mestre, jogador, cid, erros } = await montarMesa(browser, 'f', pid);
  await alterarFicha(jogador, pid, {
    nome: 'Brisa', classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 6, imagem: '', magias_preparadas: [],
    classes: [{ classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 6, ordem: 0 }], schema_versao: 2,
  });
  await verFicha(mestre, cid, pid);
  const ficha = mestre.frameLocator('iframe.ficha-leitura');
  const quadro = ficha.locator('.quadro-agora');
  await expect(quadro.locator('.agora-usos')).toContainText('Forma Selvagem');
  await expect(quadro.locator('.agora-forma')).toHaveCount(0);

  const rolagem = () => ficha.locator('body').evaluate((el) => el.ownerDocument.scrollingElement.scrollTop);
  await ficha.locator('body').evaluate((el) => { el.ownerDocument.scrollingElement.scrollTop = 300; });
  expect(await rolagem()).toBe(300);

  for (const forma of ['Urso Pardo', 'Lobo', null]) {
    await alterarFicha(jogador, pid, { recursos: druidaEm(forma) });
    if (forma) {
      await expect(quadro.locator('.agora-forma')).toContainText(`Forma Selvagem: ${forma}`);
      await expect(quadro.locator('.agora-ataques')).toContainText('Mordida');
      await expect(quadro.locator('.agora-numeros')).toContainText('Fera');
    } else {
      await expect(quadro.locator('.agora-forma')).toHaveCount(0);
      await expect(quadro.locator('.agora-numeros')).not.toContainText('Fera');
    }
    expect(await rolagem()).toBe(300);
  }

  expect(erros, erros.join('; ')).toEqual([]);
  await mestre.context().close();
  await jogador.context().close();
});
