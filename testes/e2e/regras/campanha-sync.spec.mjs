// Sincronização que o mestre lê ao vivo: fila com envio lento e ficha de mesa aberta pelo link.
import { test, expect } from '@playwright/test';
import { assentar, semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS, clicarBotaoFicha } from './helpers-regras.mjs';
import { SITE, abrirComo, chamarAuth } from './campanha-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const SEMENTE = {
  nome: 'Teste de Mesa', classe: 'Guerreiro', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Percepção'],
  pv_max: 35, pv_atual: 35, pv_temporario: 0,
};

/** Lê a ficha direto no emulador (token de dono), sem acionar o app; null se não existe. */
async function lerNaNuvem(uid, id) {
  const resposta = await fetch(`${DOCUMENTOS}/users/${uid}/personagens/${id}`, {
    headers: { Authorization: 'Bearer owner' },
  });
  if (resposta.status === 404) return null;
  const { fields } = await resposta.json();
  return {
    pv_atual: Number(fields.pv_atual?.integerValue),
    removido: fields.removido?.booleanValue === true,
    campanha_id: fields.campanha_id?.stringValue ?? null,
  };
}

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    await auth.iniciarAuth();
    return auth.getUsuario().uid;
  });
}

/** Diz se o app inicializou o Firebase nesta página. */
function firebaseIniciado(page) {
  return page.evaluate(async () => (await import(new URL('./js/auth.js', location.href).href)).firebaseDisponivel());
}

/** Entradas que restam na fila de sync do aparelho. */
function fila(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('dnd_sync_queue') || '[]'));
}

/** Aplica dano pelo modal de PV da ficha. */
async function aplicarDano(page, valor) {
  await clicarBotaoFicha(page, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  await page.locator('#input-dano-manual').fill(String(valor));
  await page.locator('#input-dano-manual').dispatchEvent('change');
  await expect(page.locator('#input-dano-val')).toHaveValue(String(valor));
  await page.locator('#btn-aplicar-dano').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

/** Segura as gravações (commit) até `liberar()`; `chegou` resolve quando a primeira sai do app. */
async function segurarEnvios(context) {
  let liberar;
  let avisar;
  const porta = new Promise((r) => { liberar = r; });
  const chegou = new Promise((r) => { avisar = r; });
  await context.route(/\/documents:commit/, async (rota) => {
    avisar();
    await porta;
    await rota.continue();
  });
  return { chegou, liberar };
}

/** Grava direto no emulador a mesa `mesa-1` com o vínculo ativo: sem ela a ficha é desvinculada. */
async function semearMesa(uid, id) {
  const t = (v) => ({ stringValue: v });
  const documentos = {
    'campanhas/mesa-1': { mestre_uid: t('mestre-semente'), excluindo: { booleanValue: false } },
    [`campanhas/mesa-1/membros/${uid}`]: { uid: t(uid) },
    [`campanhas/mesa-1/vinculos/${id}`]: { dono_uid: t(uid), mestre_uid: t('mestre-semente'), ativo: { booleanValue: true } },
  };
  for (const [caminho, fields] of Object.entries(documentos)) {
    const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }),
    });
    expect(resposta.ok).toBe(true);
  }
}

/** Conta nova no emulador com a ficha já na nuvem e aberta. */
async function comFichaNaNuvem(browser, email, id) {
  const page = await abrirComo(browser, email);
  const uid = await uidDe(page);
  await semearMesa(uid, id);
  await semearPersonagem(page, { ...SEMENTE, campanha_id: 'mesa-1' }, id);
  await expect.poll(async () => (await lerNaNuvem(uid, id))?.pv_atual).toBe(35);
  // Espera o envio da abertura; assentar() demora com o canal do Firestore aberto.
  const daAbertura = page.waitForResponse(/\/documents:commit/);
  await page.goto(`${SITE}#ficha/${id}`);
  await daAbertura;
  await expect.poll(() => fila(page)).toEqual([]);
  return { page, uid };
}

/**
 * Abre a ficha numa página nova com o SDK retido (o login só responde após `liberar()`).
 * Não usa assentar(): com o SDK retido a rede não fica ociosa.
 */
async function abrirPeloLinkSemLogin(context, id) {
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  await context.route('https://www.gstatic.com/firebasejs/**', async (rota) => {
    await porta;
    await rota.continue();
  });
  const direta = await context.newPage();
  await direta.goto(`${SITE}#ficha/${id}`, { waitUntil: 'domcontentloaded' });
  return { direta, liberar };
}

/** Grava direto no emulador, como outro aparelho faria; `mascara` preserva os demais campos. */
async function gravarNaNuvem(uid, id, fields, mascara = []) {
  const consulta = mascara.map((c) => `updateMask.fieldPaths=${c}`).join('&');
  const resposta = await fetch(`${DOCUMENTOS}/users/${uid}/personagens/${id}?${consulta}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields }),
  });
  expect(resposta.ok).toBe(true);
}

/** Versão mais nova na nuvem, com o PV dado. */
function editarEmOutroAparelho(uid, id, pv) {
  return gravarNaNuvem(uid, id, {
    pv_atual: { integerValue: String(pv) },
    atualizado_em: { stringValue: new Date().toISOString() },
  }, ['pv_atual', 'atualizado_em']);
}

/** Lápide na nuvem, como a exclusão em outro aparelho. */
function excluirEmOutroAparelho(uid, id) {
  const agora = { stringValue: new Date().toISOString() };
  return gravarNaNuvem(uid, id, {
    id: { stringValue: id }, removido: { booleanValue: true }, removido_em: agora, atualizado_em: agora,
  });
}

/** Ficha guardada no aparelho, ou null. */
function fichaLocal(page, id) {
  return page.evaluate((alvo) => JSON.parse(localStorage.getItem('dnd_personagens') || '[]')
    .find((p) => p.id === alvo) ?? null, id);
}

/** Conta com a ficha na nuvem em 35 PV e nenhuma página aberta. */
async function comContaFechada(browser, email, id) {
  const { page, uid } = await comFichaNaNuvem(browser, email, id);
  const context = page.context();
  await page.close();
  return { context, uid };
}

/** Passa a anotar os descartes por conflito; o aviso na tela some e não serve de prova. */
function vigiarDescartes(page) {
  return page.evaluate(() => {
    window.__descartes = 0;
    window.addEventListener('personagem-atualizado-da-nuvem', (ev) => { if (ev.detail?.conflito) window.__descartes++; });
  });
}

/** Quantos descartes aconteceram desde `vigiarDescartes`. */
const descartes = (page) => page.evaluate(() => window.__descartes);

const DESCARTADAS = /feitas neste aparelho em .* foram descartadas/;
const ATUALIZADA = /versão mais nova na nuvem e foi atualizada/;

/**
 * Conta com a ficha em 35 PV, versão mais nova (10 PV) gravada por outro aparelho e dano de 5
 * aplicado aqui antes de o login responder.
 */
async function edicaoVelhaSemLogin(browser, email, id) {
  const { context, uid } = await comContaFechada(browser, email, id);
  await editarEmOutroAparelho(uid, id, 10);
  const { direta, liberar } = await abrirPeloLinkSemLogin(context, id);
  await aplicarDano(direta, 5);
  return { context, uid, direta, liberar };
}

/** Confere que a nuvem (10 PV) venceu, o jogador foi avisado e o aparelho a adotou. */
async function conferirNuvemMantida(page, uid, id) {
  await expect(page.getByText(DESCARTADAS)).toBeVisible();
  await expect.poll(() => fila(page)).toEqual([]);
  expect((await lerNaNuvem(uid, id)).pv_atual).toBe(10);
  await expect.poll(async () => (await fichaLocal(page, id))?.pv_atual).toBe(10);
}

test('nuvem mais nova e edição antes do login: a nuvem é mantida e o jogador é avisado', async ({ browser }) => {
  const id = 'sync-velha-editada';
  const { context, uid, direta, liberar } = await edicaoVelhaSemLogin(browser, 'velha@teste.dev', id);
  liberar();
  await conferirNuvemMantida(direta, uid, id);

  // A tela reaberta parte da versão da nuvem.
  await aplicarDano(direta, 1);
  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(9);
  await context.close();
});

test('nuvem mais nova, edição e F5 antes do login: a nuvem é mantida', async ({ browser }) => {
  const id = 'sync-f5';
  const { context, uid, direta, liberar } = await edicaoVelhaSemLogin(browser, 'f5@teste.dev', id);
  await direta.reload({ waitUntil: 'domcontentloaded' });
  await expect(direta.locator('#hp-minus')).toBeAttached();
  liberar();
  await conferirNuvemMantida(direta, uid, id);
  await context.close();
});

test('nuvem mais nova e edição, depois a home sincroniza: a nuvem é mantida', async ({ browser }) => {
  const id = 'sync-home';
  const { context, uid, direta, liberar } = await edicaoVelhaSemLogin(browser, 'home@teste.dev', id);
  // Recarrega já na home: só a sincronização dela envia a cópia.
  await direta.evaluate(() => { location.hash = 'home'; });
  await direta.reload({ waitUntil: 'domcontentloaded' });
  liberar();
  await direta.locator('#btn-sync-cloud').click();
  await conferirNuvemMantida(direta, uid, id);
  await context.close();
});

test('nuvem mais nova sem edição: é mantida e a ficha reabre', async ({ browser }) => {
  const id = 'sync-velha-intacta';
  const { context, uid } = await comContaFechada(browser, 'intacta@teste.dev', id);
  await editarEmOutroAparelho(uid, id, 10);
  const { direta, liberar } = await abrirPeloLinkSemLogin(context, id);
  await expect(direta.locator('#hp-minus')).toBeAttached();
  await vigiarDescartes(direta);
  liberar();

  await expect(direta.getByText(ATUALIZADA)).toBeVisible();
  expect(await descartes(direta)).toBe(0);
  await aplicarDano(direta, 1);
  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(9);
  await context.close();
});

test('lápide mais nova: a edição antes do login não ressuscita o personagem', async ({ browser }) => {
  const id = 'sync-lapide';
  const { context, uid } = await comContaFechada(browser, 'lapide@teste.dev', id);
  await excluirEmOutroAparelho(uid, id);
  const { direta, liberar } = await abrirPeloLinkSemLogin(context, id);
  await aplicarDano(direta, 5);
  liberar();

  await expect(direta.getByText(DESCARTADAS)).toBeVisible();
  await expect(direta.getByText('Personagem não encontrado')).toBeVisible();
  await expect.poll(() => fila(direta)).toEqual([]);
  expect((await lerNaNuvem(uid, id)).removido).toBe(true);
  expect(await fichaLocal(direta, id)).toBeNull();
  await context.close();
});

test('sair da ficha antes do login com a nuvem igual: a edição sobe', async ({ browser }) => {
  const id = 'sync-saiu';
  const { page, uid } = await comFichaNaNuvem(browser, 'saiu@teste.dev', id);
  await semearPersonagem(page, SEMENTE, 'sync-outra');
  await expect.poll(() => fila(page)).toEqual([]);
  const context = page.context();
  await page.close();

  const { direta, liberar } = await abrirPeloLinkSemLogin(context, id);
  await aplicarDano(direta, 5);
  // Ficha sem mesa: nenhuma sincronização da conta roda nela.
  await direta.evaluate(() => { location.hash = 'ficha/sync-outra'; });
  await expect(direta.getByRole('heading', { level: 1 })).toContainText(SEMENTE.nome);
  await vigiarDescartes(direta);
  liberar();

  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(30);
  await expect.poll(() => fila(direta)).toEqual([]);
  expect(await descartes(direta)).toBe(0);
  await context.close();
});

test('edições feitas offline sobem quando a rede volta', async ({ browser }) => {
  const id = 'sync-offline';
  const { page, uid } = await comFichaNaNuvem(browser, 'semrede@teste.dev', id);
  await vigiarDescartes(page);
  await page.context().setOffline(true);
  await aplicarDano(page, 5);
  await aplicarDano(page, 8);
  expect((await lerNaNuvem(uid, id)).pv_atual).toBe(35);
  await page.context().setOffline(false);

  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual, { timeout: 30_000 }).toBe(22);
  await expect.poll(() => fila(page)).toEqual([]);
  expect(await descartes(page)).toBe(0);
  await page.context().close();
});

test('resposta de gravação perdida não vira conflito', async ({ browser }) => {
  const id = 'sync-resposta';
  const { page, uid } = await comFichaNaNuvem(browser, 'resposta@teste.dev', id);
  // O emulador grava, mas o app não recebe a confirmação.
  await vigiarDescartes(page);
  const COMMIT = /\/documents:commit/;
  await page.context().route(COMMIT, async (rota) => {
    await rota.fetch();
    await rota.abort();
  });
  await aplicarDano(page, 5);
  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(30);
  await aplicarDano(page, 8);
  await page.context().unroute(COMMIT);

  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual, { timeout: 45_000 }).toBe(22);
  await expect.poll(() => fila(page), { timeout: 30_000 }).toEqual([]);
  expect(await descartes(page)).toBe(0);
  await page.context().close();
});

/** Sai da conta pela home e recarrega, para não sobrar nova tentativa agendada. */
async function sairDaConta(page) {
  await page.evaluate(() => { location.hash = 'home'; });
  await page.locator('#btn-logout').click();
  await expect(page.locator('#btn-login-google')).toBeVisible();
  await page.reload();
  await expect(page.locator('#btn-login-google')).toBeVisible();
}

/** Entra de novo na mesma conta e sincroniza pela home. */
async function entrarESincronizar(page, email) {
  await chamarAuth(page, 'entrarNoEmulador', email);
  // O clique é ignorado enquanto a sincronização automática do login está em curso.
  await expect(async () => {
    await page.locator('#btn-sync-cloud').click();
    await expect(page.getByText('Sincronizado com sucesso!')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect.poll(() => fila(page)).toEqual([]);
}

for (const caso of [
  { nome: 'versão mais nova', id: 'sync-sair-conflito', naNuvem: (uid, id) => editarEmOutroAparelho(uid, id, 10), esperado: { pv_atual: 10, removido: false } },
  { nome: 'lápide', id: 'sync-sair-lapide', naNuvem: excluirEmOutroAparelho, esperado: { removido: true } },
]) {
  test(`logout depois de um conflito (${caso.nome}) não devolve a cópia descartada à nuvem`, async ({ browser }) => {
    const { id } = caso;
    const email = `${id}@teste.dev`;
    const { context, uid } = await comContaFechada(browser, email, id);
    await caso.naNuvem(uid, id);
    const { direta, liberar } = await abrirPeloLinkSemLogin(context, id);
    await aplicarDano(direta, 5);
    await direta.evaluate(() => { location.hash = 'home'; });
    await direta.reload({ waitUntil: 'domcontentloaded' });
    // Aparelho sem backup ainda: a primeira sincronização guarda a cópia editada.
    await direta.evaluate(() => localStorage.removeItem('dnd_personagens_backup'));
    liberar();
    await direta.locator('#btn-sync-cloud').click();
    await expect(direta.getByText(DESCARTADAS)).toBeVisible();
    await expect.poll(() => fila(direta)).toEqual([]);

    await sairDaConta(direta);
    await entrarESincronizar(direta, email);
    expect(await lerNaNuvem(uid, id)).toMatchObject(caso.esperado);
    await context.close();
  });
}

test('logout com edição pendente: editar a cópia restaurada não apaga o progresso da nuvem', async ({ browser }) => {
  const id = 'sync-sair-pendente';
  const email = `${id}@teste.dev`;
  const { page, uid } = await comFichaNaNuvem(browser, email, id);
  // Backup com a ficha de antes do progresso (35 PV).
  await page.evaluate(() => localStorage.setItem('dnd_personagens_backup', localStorage.getItem('dnd_personagens')));
  await aplicarDano(page, 5);
  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(30);
  await expect.poll(() => fila(page)).toEqual([]);

  const COMMIT = /\/documents:commit/;
  await page.context().route(COMMIT, (rota) => rota.abort());
  await aplicarDano(page, 8);
  await sairDaConta(page);
  await page.context().unroute(COMMIT);

  await page.evaluate((alvo) => { location.hash = `ficha/${alvo}`; }, id);
  await aplicarDano(page, 1);
  await page.evaluate(() => { location.hash = 'home'; });
  await entrarESincronizar(page, email);

  await expect(page.getByText(DESCARTADAS)).toBeVisible();
  expect((await lerNaNuvem(uid, id)).pv_atual).toBe(30);
  await expect.poll(async () => (await fichaLocal(page, id)).pv_atual).toBe(30);
  await page.context().close();
});

test('alteração feita durante um envio lento chega à nuvem',async ({ browser }) => {
  const id = 'sync-lento';
  const { page, uid } = await comFichaNaNuvem(browser, 'lento@teste.dev', id);
  const envio = await segurarEnvios(page.context());

  await aplicarDano(page, 5);
  await envio.chegou;
  await aplicarDano(page, 8);
  expect((await lerNaNuvem(uid, id)).pv_atual).toBe(35);
  envio.liberar();

  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(22);
  await expect.poll(() => fila(page)).toEqual([]);
  await expect(page.locator('#sync-status-indicator')).toHaveText('✓ Salvo');
  expect((await lerNaNuvem(uid, id)).campanha_id).toBe('mesa-1');
  await page.context().close();
});

test('excluir durante o envio deixa a lápide e o personagem não volta', async ({ browser }) => {
  const id = 'sync-excluido';
  const { page, uid } = await comFichaNaNuvem(browser, 'excluido@teste.dev', id);
  const envio = await segurarEnvios(page.context());

  await aplicarDano(page, 5);
  await envio.chegou;
  await clicarBotaoFicha(page, 'btn-excluir-char', { esperar: '#btn-confirmar-del' });
  await page.locator('#btn-confirmar-del').click();
  envio.liberar();

  await expect.poll(async () => (await lerNaNuvem(uid, id)).removido).toBe(true);
  await expect.poll(() => fila(page)).toEqual([]);

  // Home recarregada e sincronizada com a nuvem: a ficha continua excluída.
  await page.goto(`${SITE}#home`);
  await page.reload();
  await expect(page.locator('#btn-sync-cloud')).toBeVisible();
  await page.locator('#btn-sync-cloud').click();
  await expect(page.getByText('Sincronizado com sucesso!')).toBeVisible();
  const locais = await page.evaluate(() => JSON.parse(localStorage.getItem('dnd_personagens') || '[]'));
  expect(locais.map((p) => p.id)).not.toContain(id);
  expect((await lerNaNuvem(uid, id)).removido).toBe(true);
  await page.context().close();
});

test('ficha de mesa aberta pelo link envia as alterações, inclusive as feitas antes do login', async ({ browser }) => {
  const id = 'sync-link';
  const { page, uid } = await comFichaNaNuvem(browser, 'link@teste.dev', id);
  const context = page.context();
  await page.close();

  // SDK retido: a primeira alteração acontece antes de o login responder.
  const { direta, liberar } = await abrirPeloLinkSemLogin(context, id);
  await aplicarDano(direta, 5);
  expect(await firebaseIniciado(direta)).toBe(false);
  liberar();
  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(30);
  expect(await firebaseIniciado(direta)).toBe(true);

  await aplicarDano(direta, 8);
  await expect.poll(async () => (await lerNaNuvem(uid, id)).pv_atual).toBe(22);
  await expect(direta.locator('#sync-status-indicator')).toHaveText('✓ Salvo');
  await context.close();
});

// O index.html pré-carrega o SDK para todos: o que se confere é a inicialização.
test('ficha sem mesa aberta pelo link não inicia o Firebase', async ({ browser }) => {
  const page = await abrirComo(browser, 'solo@teste.dev');
  const context = page.context();
  await semearPersonagem(page, SEMENTE, 'sync-solo');
  await expect.poll(() => fila(page)).toEqual([]);
  await page.close();

  const direta = await context.newPage();
  const emulador = [];
  direta.on('request', (r) => { if (/:(9099|8080)\//.test(r.url())) emulador.push(r.url()); });
  await direta.goto(`${SITE}#ficha/sync-solo`);
  await assentar(direta);
  await aplicarDano(direta, 5);
  await direta.waitForLoadState('networkidle');
  expect(await firebaseIniciado(direta)).toBe(false);
  expect(emulador).toEqual([]);
  await context.close();
});
