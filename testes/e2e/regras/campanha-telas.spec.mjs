// Telas da mesa: #campanhas, #campanha/{cid} e #entrar/{codigo}, clicando em cada botão.
import { test, expect } from '@playwright/test';
import { semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS } from './helpers-regras.mjs';
import { SITE, abrirComo, chamarAuth, prepararContexto } from './campanha-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const XSS = '<img src=x onerror="window.__xss=1">';
const AVISO = /mestre verá a ficha inteira, inclusive as anotações/;
const MAGO = {
  nome: 'Elora', classe: 'Mago', nivel: 3, atributos: ATRIBUTOS_REGRAS, pv_max: 20, pv_atual: 12,
  pv_temporario: 4, condicoes: ['Caído', 'Exaustão'], exaustao: 2,
  efeitos_magicos: [{ nome: 'Teia', tipo: 'concentracao_generica', concentracao: true }],
  anotacoes: 'segredo do mago',
};

/** Ids dos vínculos da mesa, ignorando as regras. */
async function vinculos(cid) {
  const resposta = await fetch(`${DOCUMENTOS}/campanhas/${cid}/vinculos`, { headers: { Authorization: 'Bearer owner' } });
  return ((await resposta.json()).documents || []).filter((d) => d.fields.ativo.booleanValue)
    .map((d) => d.name.split('/').pop());
}

/** Grava campos direto no emulador, ignorando as regras. */
async function gravarDoc(caminho, fields) {
  const mascara = Object.keys(fields).map((c) => `updateMask.fieldPaths=${c}`).join('&');
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}?${mascara}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }),
  });
  expect(resposta.ok).toBe(true);
}

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => (await import(new URL('./js/auth.js', location.href).href)).getUsuario().uid);
}

/** Troca a área de transferência por uma lista lida em `window.__copiado`. */
function vigiarCopia(page) {
  return page.evaluate(() => {
    navigator.clipboard.writeText = async (t) => { window.__copiado = t; };
  });
}

/** Confere que a página não rola na horizontal. */
async function semEstouro(page) {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);
}

/** Cria a mesa pela tela e devolve {cid, codigo}. */
async function criarPelaTela(page, nome) {
  await page.locator('#btn-area-mesas').click();
  await page.locator('#btn-criar-mesa').click();
  await page.locator('#campo-nome-mesa').fill(nome);
  await page.locator('#btn-confirmar-criar-mesa').click();
  await expect(page).toHaveURL(/#campanha\/[A-Za-z0-9]+$/);
  const codigo = (await page.locator('.mesa-codigo').innerText()).trim();
  return { cid: page.url().split('#campanha/')[1], codigo };
}

/** Entra na mesa digitando o código. */
async function entrarPorCodigo(page, codigo) {
  await page.locator('#btn-area-mesas').click();
  await page.locator('#btn-entrar-codigo').click();
  await page.locator('#campo-codigo-mesa').fill(codigo.toLowerCase());
  await page.locator('#btn-confirmar-codigo').click();
  await expect(page).toHaveURL(/#campanha\/[A-Za-z0-9]+$/);
}

/** Escolhe a ficha no popup e confirma, conferindo o aviso. */
async function colocarPelaTela(page, pid) {
  await page.locator('[data-mesa-acao="colocar"]').click();
  await expect(page.locator('#modal-corpo')).toContainText(AVISO);
  await page.locator(`[data-mesa-acao="escolher"][data-pid="${pid}"]`).click();
  await expect(page.locator('.sub-modal-overlay')).toContainText(AVISO);
  await page.locator('#btn-confirmar-colocar').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

/** Fecha os contextos das páginas dadas. */
async function fechar(...paginas) {
  for (const page of paginas) await page.context().close();
}

test('convite, entrada por código e por link, fichas na mesa, saída e exclusão', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'tela-mestre@teste.dev');
  const jogador = await abrirComo(browser, 'tela-jogador@teste.dev');
  const erros = [];
  for (const p of [mestre, jogador]) p.on('pageerror', (e) => erros.push(e.message));

  const { cid, codigo } = await criarPelaTela(mestre, 'Mina Perdida');
  await expect(mestre.locator('#app-content')).toContainText('Mina Perdida');
  await vigiarCopia(mestre);
  await mestre.locator('[data-mesa-acao="copiar-codigo"]').click();
  await expect.poll(() => mestre.evaluate(() => window.__copiado)).toBe(codigo);
  await mestre.locator('[data-mesa-acao="copiar-link"]').click();
  await expect.poll(() => mestre.evaluate(() => window.__copiado)).toBe(`${SITE}#entrar/${codigo}`);

  await entrarPorCodigo(jogador, codigo);
  await expect(jogador.locator('.mesa-codigo')).toHaveCount(0);
  await semearPersonagem(jogador, MAGO, 'tela-mago');
  await semearPersonagem(jogador, { ...MAGO, nome: XSS }, 'tela-xss');
  await colocarPelaTela(jogador, 'tela-mago');
  await colocarPelaTela(jogador, 'tela-xss');

  const cartao = mestre.locator('.mesa-ficha[data-pid="tela-mago"]');
  await expect(cartao).toContainText('Elora');
  await expect(cartao).toContainText('Mago 3');
  await expect(cartao).toContainText('PV 12 / 20 (+4 temp.)');
  await expect(cartao).toContainText('CA 12');
  await expect(cartao).toContainText('1º 4/4');
  await expect(cartao).toContainText('2º 2/2');
  await expect(cartao).toContainText('Concentração: Teia');
  await expect(cartao).toContainText('Caído');
  await expect(cartao).toContainText('Exaustão 2');
  await expect(cartao).toContainText(/Última alteração: \d{2}\/\d{2}/);
  await expect(cartao).not.toContainText('Sem confirmação');
  await expect(mestre.locator('.mesa-ficha[data-pid="tela-xss"]')).toContainText(XSS);

  // Segundo jogador: link sem login pede a conta e retoma a entrada.
  const contexto = await browser.newContext();
  await prepararContexto(contexto);
  const outro = await contexto.newPage();
  outro.on('pageerror', (e) => erros.push(e.message));
  await outro.goto(`${SITE}#entrar/${codigo}`);
  await expect(outro.locator('#btn-login-google')).toBeVisible();
  await expect(outro.locator('#app-content')).toContainText('Entre com sua conta para entrar na mesa');
  await chamarAuth(outro, 'entrarNoEmulador', 'tela-outro@teste.dev');
  await expect(outro).toHaveURL(new RegExp(`#campanha/${cid}$`));

  // Dos outros, o jogador vê só nome, classe e imagem.
  const alheio = outro.locator('.mesa-perfil[data-pid="tela-mago"]');
  await expect(alheio).toContainText('Elora');
  await expect(alheio).toContainText('Mago 3');
  // O avatar de Mesas não acompanha o da lista de personagens (44 px).
  await expect(alheio.locator('.char-avatar')).toHaveCSS('width', '48px');
  await expect(alheio.locator('.char-avatar')).toHaveCSS('height', '48px');
  await expect(outro.locator('#app-content')).not.toContainText(/PV|CA \d|Caído|Teia|segredo/);
  await expect(outro.locator('.mesa-perfil[data-pid="tela-xss"]')).toContainText(XSS);
  await expect(outro.locator('[data-ficha-mesa-acao]')).toHaveCount(0);
  await expect(outro.locator('[data-mesa-acao="excluir"]')).toHaveCount(0);
  await expect(outro.locator('#mesa-fichas-titulo')).toHaveText('Fichas na mesa (2)');
  await expect(outro.locator('.mesa-secao [data-mesa-acao="colocar"], .mesa-secao [data-mesa-acao="criar"]')).toHaveCount(2);
  await semEstouro(mestre);
  await semEstouro(outro);
  for (const p of [mestre, jogador, outro]) expect(await p.evaluate(() => window.__xss)).toBeUndefined();

  // Criar ficha pela mesa: avisa antes de abrir o criador.
  await outro.locator('[data-mesa-acao="criar"]').click();
  await expect(outro.locator('#modal-corpo')).toContainText(AVISO);
  await outro.locator('#btn-confirmar-criar-ficha').click();
  await expect(outro).toHaveURL(new RegExp(`#criar/${cid}$`));

  // A lista de mesas mostra a mesa e o cartão abre a tela dela.
  await jogador.locator('#btn-voltar').click();
  await expect(jogador).toHaveURL(/#campanhas$/);
  await jogador.locator('[data-mesa-acao="abrir"]', { hasText: 'Mina Perdida' }).click();
  await expect(jogador).toHaveURL(new RegExp(`#campanha/${cid}$`));

  await jogador.locator('.mesa-perfil[data-pid="tela-mago"] [data-ficha-mesa-acao="retirar"]').click();
  await jogador.locator('#btn-confirmar-retirar').click();
  await expect(cartao).toHaveCount(0);
  await expect(jogador.locator('.mesa-perfil[data-pid="tela-mago"]')).toHaveCount(0);

  await mestre.locator('.mesa-ficha[data-pid="tela-xss"] [data-ficha-mesa-acao="remover"]').click();
  await mestre.locator('#btn-confirmar-remover').click();
  await expect(mestre.locator('.mesa-ficha')).toHaveCount(0);
  await expect.poll(() => vinculos(cid)).toEqual([]);

  // Removida pelo mestre: o jogador a recoloca sem precisar abrir a ficha.
  await expect(jogador.locator('.mesa-perfil[data-pid="tela-xss"]')).toHaveCount(0);
  await colocarPelaTela(jogador, 'tela-xss');
  await expect.poll(() => vinculos(cid)).toEqual(['tela-xss']);
  await mestre.locator('.mesa-ficha[data-pid="tela-xss"] [data-ficha-mesa-acao="remover"]').click();
  await mestre.locator('#btn-confirmar-remover').click();
  await expect.poll(() => vinculos(cid)).toEqual([]);

  await mestre.locator('[data-mesa-acao="excluir"]').click();
  await expect(mestre.locator('#modal-corpo')).toContainText(/histórico .* perdido/);
  await mestre.locator('#btn-confirmar-excluir-mesa').click();
  await expect(mestre).toHaveURL(/#campanhas$/);
  await expect(mestre.locator('#btn-criar-mesa')).toBeVisible();
  await expect(mestre.locator('[data-mesa-acao="abrir"]')).toHaveCount(0);

  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador, outro);
});

test('a lista de personagens mostra a mesa de cada ficha e solta a que o mestre removeu', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'selo-mestre@teste.dev');
  const jogador = await abrirComo(browser, 'selo-jogador@teste.dev');
  const { codigo } = await criarPelaTela(mestre, `Mina ${XSS}`);
  await entrarPorCodigo(jogador, codigo);
  await semearPersonagem(jogador, MAGO, 'selo-em-mesa');
  await semearPersonagem(jogador, { ...MAGO, nome: 'Borin' }, 'selo-livre');
  await colocarPelaTela(jogador, 'selo-em-mesa');

  /** Vai a Personagens pela rota. */
  const irParaLista = () => jogador.evaluate(() => { location.hash = '#personagens'; });
  const selo = jogador.locator('.char-card[data-id="selo-em-mesa"] .char-mesa');
  await irParaLista();
  await expect(selo).toContainText(`Mina ${XSS}`);
  await expect(jogador.locator('.char-card[data-id="selo-livre"]')).toBeVisible();
  await expect(jogador.locator('.char-card[data-id="selo-livre"] .char-mesa')).toHaveCount(0);
  await semEstouro(jogador);

  // Aparelho sem o nome guardado: vem da nuvem.
  await jogador.evaluate(() => localStorage.removeItem('dnd_mesas_nomes'));
  await jogador.reload();
  await expect(selo).toContainText(`Mina ${XSS}`);
  expect(await jogador.evaluate(() => window.__xss)).toBeUndefined();

  await jogador.evaluate(() => { location.hash = '#home'; });
  await mestre.locator('.mesa-ficha[data-pid="selo-em-mesa"] [data-ficha-mesa-acao="remover"]').click();
  await mestre.locator('#btn-confirmar-remover').click();
  await expect(mestre.locator('.mesa-ficha')).toHaveCount(0);
  await irParaLista();
  await expect(jogador.locator('.char-card[data-id="selo-em-mesa"]')).toBeVisible();
  await expect(selo).toHaveCount(0);
  await fechar(mestre, jogador);
});

test('ficha inválida só no cartão dela, aviso sem rede e escutas encerradas na saída', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'tela2-mestre@teste.dev');
  const jogador = await abrirComo(browser, 'tela2-jogador@teste.dev');
  const { cid, codigo } = await criarPelaTela(mestre, 'Mesa Dois');
  await entrarPorCodigo(jogador, codigo);
  await semearPersonagem(jogador, MAGO, 'tela2-boa');
  await semearPersonagem(jogador, { ...MAGO, nome: 'Borin' }, 'tela2-ruim');
  await colocarPelaTela(jogador, 'tela2-boa');
  await colocarPelaTela(jogador, 'tela2-ruim');
  await expect(mestre.locator('.mesa-ficha')).toHaveCount(2);

  const uid = await uidDe(jogador);
  await gravarDoc(`users/${uid}/personagens/tela2-ruim`, { atributos: { stringValue: '<img>' } });
  const ruim = mestre.locator('.mesa-ficha[data-pid="tela2-ruim"]');
  await expect(ruim).toContainText('A ficha tem dados inesperados.');
  await expect(ruim).toContainText('Borin');
  await expect(mestre.locator('.mesa-ficha[data-pid="tela2-boa"]')).toContainText('PV 12 / 20');

  await mestre.context().setOffline(true);
  await expect(mestre.locator('.mesa-ficha[data-pid="tela2-boa"]')).toContainText('Sem confirmação do servidor');
  await mestre.context().setOffline(false);
  await expect(mestre.locator('.mesa-ficha[data-pid="tela2-boa"]')).not.toContainText('Sem confirmação');

  /** Quantas escutas a tela de mesas mantém abertas. */
  const escutas = () => mestre.evaluate(async () =>
    (await import(new URL('./js/pages/campanhas.js', location.href).href)).escutasAtivas());
  expect(await escutas()).toBeGreaterThan(0);
  await mestre.locator('#btn-voltar').click();
  await expect(mestre.locator('#btn-criar-mesa')).toBeVisible();
  expect(await escutas()).toBe(0);
  await mestre.locator('#btn-voltar').click();
  await expect(mestre.locator('#btn-area-mesas')).toBeVisible();
  expect(cid).toBeTruthy();
  await fechar(mestre, jogador);
});

test('link com código inexistente mostra o erro e leva às mesas', async ({ browser }) => {
  const page = await abrirComo(browser, 'tela3@teste.dev');
  await page.goto(`${SITE}#entrar/ZZZZZZ`);
  await expect(page.locator('#app-content')).toContainText('Nenhuma mesa com esse código.');
  await semEstouro(page);
  await page.locator('#btn-ver-mesas').click();
  await expect(page).toHaveURL(/#campanhas$/);
  await expect(page.locator('#app-content')).toContainText('Nenhuma mesa ainda');
  await fechar(page);
});

/** Retém as requisições ao Firestore cujo caminho contém o trecho; devolve a função que libera. */
async function segurar(page, trecho) {
  let abrir;
  const porta = new Promise((resolver) => { abrir = resolver; });
  const alvo = (url) => url.port === '8080' && url.pathname.includes(trecho);
  const rota = async (r) => { await porta; await r.fallback().catch(() => {}); };
  await page.context().route(alvo, rota);
  return async () => { abrir(); await page.context().unroute(alvo, rota); };
}

/** Quantas mesas a conta da página tem. */
function totalDeMesas(page) {
  return page.evaluate(async () => {
    const mod = await import(new URL('./js/campanha.js', location.href).href);
    return (await mod.listarMinhasCampanhas()).campanhas?.length;
  });
}

test('link de convite aberto do zero, já logado, entra sem acusar recusa', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'frio-mestre@teste.dev');
  const jogador = await abrirComo(browser, 'frio-jogador@teste.dev');
  const { cid, codigo } = await criarPelaTela(mestre, 'Mesa Fria');

  const direta = await jogador.context().newPage();
  await direta.goto(`${SITE}#entrar/${codigo}`);
  await expect(direta).toHaveURL(new RegExp(`#campanha/${cid}$`));
  await expect(direta.locator('#app-content')).toContainText('Mesa Fria');
  await expect(direta.locator('#app-content')).not.toContainText('recusou');
  await fechar(mestre, jogador);
});

test('ação lenta não age sobre a tela seguinte nem se repete', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'lenta-mestre@teste.dev');
  const jogador = await abrirComo(browser, 'lenta-jogador@teste.dev');
  await mestre.locator('#btn-area-mesas').click();
  await expect(mestre.locator('#app-content')).toContainText('Nenhuma mesa ainda');

  let liberar = await segurar(mestre, '/Write/');
  await mestre.locator('#btn-criar-mesa').click();
  await mestre.locator('#campo-nome-mesa').fill('Uma Só');
  await mestre.locator('#btn-confirmar-criar-mesa').click();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await mestre.locator('#btn-criar-mesa').click();
  await mestre.locator('#campo-nome-mesa').fill('Segunda');
  await mestre.locator('#btn-confirmar-criar-mesa').click();
  await expect(mestre.locator('#toast-container')).toContainText('ainda está em andamento');
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await mestre.locator('#btn-voltar').click();
  await mestre.locator('#btn-reportar-bug').click();
  await liberar();
  await expect(mestre.locator('#toast-container')).toContainText('Mesa criada.');
  await expect(mestre.locator('#modal-titulo')).toHaveText('Reportar Problema');
  await expect(mestre.locator('#modal-overlay')).toBeVisible();
  expect(mestre.url()).not.toContain('#campanha');
  expect(await totalDeMesas(mestre)).toBe(1);
  await mestre.locator('#modal-acoes .btn-secondary').click();

  // Excluir com o popup fechado no meio: a tela não fica com cara de ao vivo.
  await mestre.locator('#btn-area-mesas').click();
  await mestre.locator('[data-mesa-acao="abrir"]').click();
  await expect(mestre.locator('.mesa-codigo')).toBeVisible();
  const codigo = (await mestre.locator('.mesa-codigo').innerText()).trim();

  const soltarEntrada = await segurar(jogador, '/Write/');
  await jogador.locator('#btn-area-mesas').click();
  await jogador.locator('#btn-entrar-codigo').click();
  await jogador.locator('#campo-codigo-mesa').fill(codigo);
  await jogador.locator('#btn-confirmar-codigo').click();
  await jogador.evaluate(() => { location.hash = 'home'; });
  await expect(jogador.locator('#modal-overlay')).toBeHidden();
  await soltarEntrada();
  await expect.poll(() => totalDeMesas(jogador)).toBe(1);
  await expect(jogador.locator('#btn-area-mesas')).toBeVisible();
  expect(jogador.url()).not.toContain('#campanha');

  liberar = await segurar(mestre, '/Write/');
  await mestre.locator('[data-mesa-acao="excluir"]').click();
  await mestre.locator('#btn-confirmar-excluir-mesa').click();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await expect(mestre.locator('#app-content')).toContainText('Excluindo a mesa');
  await expect(mestre.locator('[data-mesa-acao]')).toHaveCount(0);
  await liberar();
  await expect(mestre).toHaveURL(/#campanhas$/);
  await expect(mestre.locator('#app-content')).toContainText('Nenhuma mesa ainda');
  await fechar(mestre, jogador);
});

test('sem resposta da nuvem, criar e entrar não contam como sucesso', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'pend-mestre@teste.dev');
  const jogador = await abrirComo(browser, 'pend-jogador@teste.dev');
  const { codigo } = await criarPelaTela(mestre, 'Primeira');
  await mestre.locator('#btn-voltar').click();
  await expect(mestre.locator('[data-mesa-acao="abrir"]')).toHaveCount(1);

  let liberar = await segurar(mestre, '/Write/');
  await mestre.locator('#btn-criar-mesa').click();
  await mestre.locator('#campo-nome-mesa').fill('Pendente');
  await mestre.locator('#btn-confirmar-criar-mesa').click();
  await expect(mestre.locator('#toast-container')).toContainText('Não crie de novo', { timeout: 20_000 });
  await expect(mestre.locator('#modal-overlay')).toBeHidden();
  await expect(mestre).toHaveURL(/#campanhas$/);
  await liberar();

  await jogador.locator('#btn-area-mesas').click();
  await expect(jogador.locator('#app-content')).toContainText('Nenhuma mesa ainda');
  liberar = await segurar(jogador, '/Write/');
  await jogador.locator('#btn-entrar-codigo').click();
  await jogador.locator('#campo-codigo-mesa').fill(codigo);
  await jogador.locator('#btn-confirmar-codigo').click();
  await expect(jogador.locator('#toast-container')).toContainText('digite o código de novo', { timeout: 20_000 });
  await expect(jogador).toHaveURL(/#campanhas$/);
  await liberar();
  await fechar(mestre, jogador);
});

test('popup da mesa fecha na troca de rota e na saída da conta', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'popup-mestre@teste.dev');
  await criarPelaTela(mestre, 'Mesa Popup');
  await semearPersonagem(mestre, MAGO, 'popup-mago');

  await mestre.locator('[data-mesa-acao="colocar"]').click();
  await expect(mestre.locator('#modal-overlay')).toBeVisible();
  await mestre.evaluate(() => { location.hash = 'campanhas'; });
  await expect(mestre.locator('#modal-overlay')).toBeHidden();

  await mestre.locator('[data-mesa-acao="abrir"]').click();
  await mestre.locator('[data-mesa-acao="colocar"]').click();
  await mestre.locator('[data-mesa-acao="escolher"][data-pid="popup-mago"]').click();
  await expect(mestre.locator('.sub-modal-overlay')).toBeVisible();
  await mestre.evaluate(async () => (await import(new URL('./js/auth.js', location.href).href)).logout());
  await expect(mestre.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(mestre.locator('#modal-overlay')).toBeHidden();
  await fechar(mestre);
});

test('sair e voltar durante a exclusão não deixa a tela presa em "Excluindo"', async ({ browser }) => {
  const mestre = await abrirComo(browser, 'volta-mestre@teste.dev');
  const { cid } = await criarPelaTela(mestre, 'Mesa Que Sai');
  const liberar = await segurar(mestre, '/Write/');
  await mestre.locator('[data-mesa-acao="excluir"]').click();
  await mestre.locator('#btn-confirmar-excluir-mesa').click();
  await mestre.evaluate(() => { location.hash = 'campanhas'; });
  await expect(mestre.locator('#btn-criar-mesa')).toBeVisible();
  await mestre.evaluate((id) => { location.hash = `campanha/${id}`; }, cid);
  await expect(mestre.locator('#app-content')).toContainText('Excluindo a mesa');
  await liberar();
  await expect(mestre.locator('#app-content')).toContainText('Mesa não encontrada');
  await expect(mestre.locator('#app-content')).not.toContainText('Excluindo a mesa');
  await fechar(mestre);
});

/** Mesa nova com as fichas dadas ([id, campos]) de um jogador; devolve as páginas e o uid dele. */
async function mesaComFichas(browser, prefixo, fichas) {
  const mestre = await abrirComo(browser, `${prefixo}-mestre@teste.dev`);
  const jogador = await abrirComo(browser, `${prefixo}-jogador@teste.dev`);
  const erros = [];
  mestre.on('pageerror', (e) => erros.push(e.message));
  const { cid, codigo } = await criarPelaTela(mestre, prefixo);
  await entrarPorCodigo(jogador, codigo);
  for (const [id, campos] of fichas) {
    await semearPersonagem(jogador, campos, id);
    await colocarPelaTela(jogador, id);
  }
  await expect(mestre.locator('.mesa-ficha [data-ficha-mesa-acao="ver"]')).toHaveCount(fichas.length);
  return { mestre, jogador, erros, cid, uid: await uidDe(jogador) };
}

/** Cartão do mestre de uma ficha. */
const cartaoDe = (page, pid) => page.locator(`.mesa-ficha[data-pid="${pid}"]`);

/** Ficha sem concentração, condições nem espaços, com o PV cheio. */
const SIMPLES = { nome: 'Borin', classe: 'Guerreiro', nivel: 3, atributos: ATRIBUTOS_REGRAS, pv_max: 30, pv_atual: 30 };

test('cartões em grade: dois por linha em 820 px, um em 390 px, com os botões alinhados', async ({ browser }) => {
  const { mestre, jogador, erros } = await mesaComFichas(browser, 'grade',
    [['grade-mago', MAGO], ['grade-simples', { ...SIMPLES, nome: `Pip ${'P'.repeat(60)}` }]]);
  /** Caixas dos dois cartões e dos botões de histórico. */
  const medir = async () => Promise.all(['grade-mago', 'grade-simples'].map(async (pid) => ({
    cartao: await cartaoDe(mestre, pid).boundingBox(),
    botao: await cartaoDe(mestre, pid).locator('[data-ficha-mesa-acao="historico"]').boundingBox(),
  })));

  await mestre.setViewportSize({ width: 820, height: 900 });
  let [a, b] = await medir();
  expect(a.cartao.y).toBeCloseTo(b.cartao.y, 0);
  expect(a.cartao.x).not.toBeCloseTo(b.cartao.x, 0);
  expect(a.botao.y).toBeCloseTo(b.botao.y, 0);
  await semEstouro(mestre);

  await mestre.setViewportSize({ width: 390, height: 844 });
  [a, b] = await medir();
  expect(a.cartao.x).toBeCloseTo(b.cartao.x, 0);
  expect(a.cartao.y).not.toBeCloseTo(b.cartao.y, 0);
  await semEstouro(mestre);

  await mestre.setViewportSize({ width: 320, height: 700 });
  await semEstouro(mestre);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

test('cartão: título com a contagem, PV com barra, percepção passiva e só o que existe', async ({ browser }) => {
  const { mestre, jogador, erros, cid, uid } = await mesaComFichas(browser, 'cartao',
    [['cartao-mago', { ...MAGO, pericias_proficientes: ['Percepção'] }], ['cartao-simples', SIMPLES]]);
  await expect(mestre.locator('#mesa-fichas-titulo')).toHaveText('Fichas na mesa (2)');
  await expect(mestre.locator('.mesa-secao [data-mesa-acao="colocar"], .mesa-secao [data-mesa-acao="criar"]')).toHaveCount(2);

  const mago = cartaoDe(mestre, 'cartao-mago');
  await expect(mago).toContainText('PV 12 / 20 (+4 temp.)');
  await expect(mago.locator('.mesa-ca')).toHaveText('CA 12');
  await expect(mago.locator('.mesa-destaques > span'))
    .toHaveText(['Concentração: Teia', 'Caído', 'Exaustão 2']);
  await expect(mago.locator('.mesa-espacos')).toContainText('1º 4/4');

  const simples = cartaoDe(mestre, 'cartao-simples');
  await expect(simples.locator('.mesa-barra')).toHaveAttribute('aria-label', 'PV 30 de 30');
  await expect(simples).not.toContainText(/Concentração|Condições|Espaços/);
  await expect(simples.locator('.mesa-destaques, .mesa-espacos')).toHaveCount(0);
  await expect(simples).not.toContainText('temp.');

  const barra = mago.getByRole('img', { name: /^PV / });
  for (const [atual, maximo, classe, largura] of [
    [0, 20, 'baixo', 0], [5, 20, 'baixo', 25], [6, 20, 'meio', 30], [10, 20, 'meio', 50],
    [11, 20, '', 55], [20, 20, '', 100], [50, 20, '', 100], [-3, 20, 'baixo', 0], [0, 0, '', 0],
  ]) {
    await gravarDoc(`users/${uid}/personagens/cartao-mago`, {
      pv_atual: { integerValue: String(atual) }, pv_max: { integerValue: String(maximo) },
    });
    await expect(barra).toHaveAttribute('aria-label', `PV ${atual} de ${maximo}`);
    await expect(barra).toHaveAttribute('class', classe ? `mesa-barra ${classe}` : 'mesa-barra');
    await expect(barra.locator('i')).toHaveAttribute('style', `width: ${largura}%`);
    await expect(mago.locator('.mesa-pv')).toContainText(`${atual} / ${maximo}`);
    await expect(mago).not.toContainText(/NaN|Infinity/);
  }

  // A percepção passiva do cartão é a mesma que a ficha mostra.
  const percepcao = (await mago.locator('.mesa-percepcao b').innerText()).trim();
  await mago.locator('[data-ficha-mesa-acao="ver"]').click();
  await expect(mestre).toHaveURL(new RegExp(`#mesaficha/${cid}/cartao-mago$`));
  const sentido = mestre.frameLocator('iframe.ficha-leitura').locator('.print-sense-item', { hasText: 'Percepção' });
  await expect(sentido.locator('.print-sense-value')).toHaveText(percepcao);
  expect(percepcao).toBe('13');
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

test('botões que apagam ficam afastados, com área de toque e confirmação', async ({ browser }) => {
  const { mestre, jogador, erros } = await mesaComFichas(browser, 'perigo', [['perigo-mago', MAGO]]);
  const cartao = cartaoDe(mestre, 'perigo-mago');
  const historico = await cartao.locator('[data-ficha-mesa-acao="historico"]').boundingBox();
  const remover = cartao.locator('[data-ficha-mesa-acao="remover"]');
  await expect(remover).toHaveText('Remover');
  const caixaRemover = await remover.boundingBox();
  expect(caixaRemover.x).toBeGreaterThan(historico.x + historico.width + 16);
  expect(caixaRemover.height).toBeGreaterThanOrEqual(44);
  expect(caixaRemover.width).toBeGreaterThanOrEqual(44);
  await remover.click();
  await expect(mestre.locator('#btn-confirmar-remover')).toBeVisible();
  await mestre.locator('#modal-acoes .btn-secondary').click();

  const excluir = mestre.locator('[data-mesa-acao="excluir"]');
  const sairam = await mestre.locator('details[data-details-id="mesa-sairam"]').boundingBox();
  const caixaExcluir = await excluir.boundingBox();
  expect(caixaExcluir.y).toBeGreaterThanOrEqual(sairam.y + sairam.height);
  expect(caixaExcluir.height).toBeGreaterThanOrEqual(44);
  expect(caixaExcluir.width).toBeGreaterThanOrEqual(44);
  await excluir.click();
  await expect(mestre.locator('#btn-confirmar-excluir-mesa')).toBeVisible();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

test('valores impossíveis de calcular viram "—" só no cartão deles', async ({ browser }) => {
  const { mestre, jogador, erros, uid } = await mesaComFichas(browser, 'invalido',
    [['invalido-ruim', MAGO], ['invalido-bom', SIMPLES]]);
  // Sem Sabedoria nem Destreza e sem PV atual: passa na validação e não há o que calcular.
  const resposta = await fetch(`${DOCUMENTOS}/users/${uid}/personagens/invalido-ruim?updateMask.fieldPaths=atributos&updateMask.fieldPaths=pv_atual`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { atributos: { mapValue: { fields: {} } } } }),
  });
  expect(resposta.ok).toBe(true);

  const ruim = cartaoDe(mestre, 'invalido-ruim');
  await expect(ruim.locator('.mesa-percepcao b')).toHaveText('—');
  await expect(ruim.locator('.mesa-pv')).toContainText('— / 20');
  await expect(ruim.locator('.mesa-barra')).toHaveAttribute('aria-label', 'PV — de 20');
  await expect(ruim.locator('.mesa-barra')).toHaveAttribute('class', 'mesa-barra');
  await expect(ruim).not.toContainText(/NaN|undefined/);
  const bom = cartaoDe(mestre, 'invalido-bom');
  await expect(bom.locator('.mesa-percepcao b')).toHaveText('11');
  await expect(bom.locator('.mesa-pv')).toContainText('30 / 30');
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

/** Ficha e ação do botão com foco no cartão. */
const focoNoCartao = (page) => page.evaluate(() => ({
  pid: document.activeElement.closest('.mesa-ficha')?.dataset.pid,
  acao: document.activeElement.dataset.fichaMesaAcao,
}));

test('atualização ao vivo não recria o cartão igual nem tira o foco, e os botões usam o nome atual', async ({ browser }) => {
  const { mestre, jogador, erros, uid } = await mesaComFichas(browser, 'foco', [['foco-a', MAGO], ['foco-b', SIMPLES]]);
  const [a, b] = [cartaoDe(mestre, 'foco-a'), cartaoDe(mestre, 'foco-b')];
  const ordem = () => mestre.locator('.mesa-ficha').evaluateAll((els) => els.map((el) => el.dataset.pid));
  /** Marca o nó do cartão, para saber depois se é o mesmo. */
  const marcar = (cartao) => cartao.evaluate((el) => { el.marca = true; });
  const marcado = (cartao) => cartao.evaluate((el) => el.marca === true);
  /** Grava campos numa ficha do jogador. */
  const mudar = (pid, fields) => gravarDoc(`users/${uid}/personagens/${pid}`, fields);
  const pv = (valor) => ({ pv_atual: { integerValue: String(valor) } });
  expect(await ordem()).toEqual(['foco-a', 'foco-b']);

  // Outro cartão mudou: o focado continua sendo o mesmo nó, com o foco.
  await marcar(b);
  await b.locator('[data-ficha-mesa-acao="historico"]').focus();
  await mudar('foco-a', pv(11));
  await expect(a.locator('.mesa-pv')).toContainText('11 / 20');
  expect(await focoNoCartao(mestre)).toEqual({ pid: 'foco-b', acao: 'historico' });
  expect(await marcado(b)).toBe(true);

  // O próprio cartão mudou: o foco volta à mesma ação.
  await marcar(a);
  await a.locator('[data-ficha-mesa-acao="remover"]').focus();
  await mudar('foco-a', pv(10));
  await expect(a.locator('.mesa-pv')).toContainText('10 / 20');
  expect(await focoNoCartao(mestre)).toEqual({ pid: 'foco-a', acao: 'remover' });
  expect(await marcado(a)).toBe(false);

  // A ordem inverte: o cartão focado muda de lugar sem ser recriado.
  await b.locator('[data-ficha-mesa-acao="historico"]').focus();
  await mudar('foco-a', pv(20));
  await expect.poll(ordem).toEqual(['foco-b', 'foco-a']);
  expect(await focoNoCartao(mestre)).toEqual({ pid: 'foco-b', acao: 'historico' });
  expect(await marcado(b)).toBe(true);

  await mudar('foco-b', { nome: { stringValue: 'Borin Novo' } });
  await expect(b.locator('.char-nome')).toHaveText('Borin Novo');
  await b.locator('[data-ficha-mesa-acao="historico"]').click();
  await expect(mestre.locator('#modal-titulo')).toHaveText('Histórico: Borin Novo');
  await mestre.locator('[data-fechar-historico]').click();
  await b.locator('[data-ficha-mesa-acao="remover"]').click();
  await expect(mestre.locator('#modal-corpo')).toContainText('Borin Novo');
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await b.locator('[data-ficha-mesa-acao="ver"]').click();
  await expect(mestre).toHaveURL(/#mesaficha\/[^/]+\/foco-b$/);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

/** Ficha de druida (classe e nível por classe) na forma dada. */
function emForma(nome, forma, classes, extra = {}) {
  return {
    nome, classe: classes[0][0], subclasse: classes[0][2] || '', nivel: classes.reduce((s, c) => s + c[1], 0),
    classes: classes.map(([classe, nivel, subclasse = ''], ordem) => ({ classe, nivel, subclasse, ordem })),
    schema_versao: 2, atributos: { ...ATRIBUTOS_REGRAS, forca: 8, destreza: 10, sabedoria: 10 },
    pericias_proficientes: ['Percepção'], pv_max: 40, pv_atual: 40,
    ...extra,
    recursos: { ...extra.recursos, druida: { forma_selvagem_ativa: true,
      forma_selvagem_atual: { forma, horas: 3, pv_temporarios: 18 } } },
  };
}

/** Bárbaro 3/Druida 3 em Fúria na forma: a Percepção passiva usa Força (Conhecimento Primordial). */
const FURIOSO = emForma('Grok', 'Urso Pardo', [['Bárbaro', 3], ['Druida', 3]], { recursos: { furia_ativa: true } });
const URSINA = emForma('Brisa', 'Urso Pardo', [['Druida', 6, 'Círculo da Lua']]);
const FERAS = '**/dados/apendices/criaturas.json*';

/** Retém ou derruba a carga das Feras no contexto; devolve os pedidos vistos e o `liberar`. */
async function interceptarFeras(page, falhar = false) {
  const pedidos = [];
  let abrir;
  const porta = new Promise((resolver) => { abrir = resolver; });
  await page.context().route(FERAS, async (rota) => {
    pedidos.push(rota.request().url());
    if (falhar) return rota.abort();
    await porta;
    return rota.fallback().catch(() => {});
  });
  return { pedidos, liberar: abrir };
}

/** CA e Percepção do cartão do mestre. */
const numerosDoCartao = async (cartao) => ({
  ca: (await cartao.locator('.mesa-ca b').innerText()).trim(),
  percepcao: (await cartao.locator('.mesa-percepcao b').innerText()).trim(),
});

test('cartão em forma: CA e Percepção iguais às do quadro Agora, com o destaque antes das condições', async ({ browser }) => {
  const { mestre, jogador, erros, cid } = await mesaComFichas(browser, 'forma',
    [['forma-ursina', { ...URSINA, condicoes: ['Caído'] }], ['forma-furioso', FURIOSO]]);
  const vistos = {};
  for (const pid of ['forma-ursina', 'forma-furioso']) {
    const cartao = cartaoDe(mestre, pid);
    await expect(cartao.locator('.mesa-ca b')).toHaveText(/^\d+$/);
    await expect(cartao.locator('.mesa-destaques > span').first()).toHaveText('Forma Selvagem: Urso Pardo');
    vistos[pid] = await numerosDoCartao(cartao);
  }
  await expect(cartaoDe(mestre, 'forma-ursina').locator('.mesa-destaques > span'))
    .toHaveText(['Forma Selvagem: Urso Pardo', 'Caído']);
  // Fúria: Força +3 e proficiência +3 sobre 10.
  expect(vistos['forma-furioso'].percepcao).toBe('16');

  for (const [pid, numeros] of Object.entries(vistos)) {
    await cartaoDe(mestre, pid).locator('[data-ficha-mesa-acao="ver"]').click();
    await expect(mestre).toHaveURL(new RegExp(`#mesaficha/${cid}/${pid}$`));
    const quadro = mestre.frameLocator('iframe.ficha-leitura').locator('.quadro-agora .agora-numeros .agora-item strong');
    await expect(quadro.nth(0)).toHaveText(numeros.ca);
    await expect(quadro.nth(3)).toHaveText(numeros.percepcao);
    await mestre.locator('#btn-voltar').click();
    await expect(mestre).toHaveURL(new RegExp(`#campanha/${cid}$`));
  }
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

test('carga das Feras: "—" enquanto espera, números ao chegar, sem perder o foco', async ({ browser }) => {
  const { mestre, jogador, erros, uid } = await mesaComFichas(browser, 'espera', [['espera-simples', SIMPLES]]);
  const feras = await interceptarFeras(mestre);
  const cartao = cartaoDe(mestre, 'espera-simples');
  // Sem ninguém em forma não há pedido.
  await mestre.reload();
  await expect(cartao.locator('.mesa-ca b')).toHaveText(/^\d+$/);
  expect(feras.pedidos).toEqual([]);

  await semearPersonagem(jogador, URSINA, 'espera-ursina');
  await colocarPelaTela(jogador, 'espera-ursina');
  const ursina = cartaoDe(mestre, 'espera-ursina');
  await expect(ursina.locator('.mesa-destaques')).toContainText('Forma Selvagem: Urso Pardo');
  await expect(ursina.locator('.mesa-ca b')).toHaveText('—');
  await expect(ursina.locator('.mesa-percepcao b')).toHaveText('—');
  await expect(ursina).not.toContainText('indisponíveis');
  await ursina.locator('[data-ficha-mesa-acao="ver"]').focus();
  feras.liberar();
  await expect(ursina.locator('.mesa-ca b')).toHaveText(/^\d+$/);
  await expect(ursina.locator('.mesa-percepcao b')).toHaveText(/^\d+$/);
  expect(await focoNoCartao(mestre)).toEqual({ pid: 'espera-ursina', acao: 'ver' });

  // Atualização seguinte não repete o pedido; nome de forma com HTML aparece como texto.
  await gravarDoc(`users/${uid}/personagens/espera-ursina`, {
    recursos: { mapValue: { fields: { druida: { mapValue: { fields: { forma_selvagem_atual: { mapValue: {
      fields: { forma: { stringValue: XSS } } } } } } } } } },
  });
  await expect(ursina.locator('.mesa-destaques')).toContainText(`Forma Selvagem: ${XSS} · números da Fera indisponíveis`);
  await expect(ursina.locator('.mesa-destaques img')).toHaveCount(0);
  expect(await mestre.evaluate(() => window.__xss)).toBeUndefined();
  expect(feras.pedidos.length).toBe(1);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});

test('carga das Feras com erro: quem está em forma fica com os números do druida e o aviso', async ({ browser }) => {
  const { mestre, jogador, erros } = await mesaComFichas(browser, 'falha',
    [['falha-a', URSINA], ['falha-b', FURIOSO], ['falha-fora', MAGO]]);
  const fora = cartaoDe(mestre, 'falha-fora');
  await expect(cartaoDe(mestre, 'falha-a').locator('.mesa-ca b')).toHaveText(/^\d+$/);
  const antes = await numerosDoCartao(fora);
  await interceptarFeras(mestre, true);
  await mestre.reload();
  // Sem a Fera valem os números do druida; o Bárbaro soma Constituição (Defesa sem Armadura).
  for (const [pid, ca] of [['falha-a', '10'], ['falha-b', '12']]) {
    const cartao = cartaoDe(mestre, pid);
    await expect(cartao.locator('.mesa-destaques'))
      .toContainText('Forma Selvagem: Urso Pardo · números da Fera indisponíveis');
    await expect(cartao.locator('.mesa-ca b')).toHaveText(ca);
  }
  await expect(cartaoDe(mestre, 'falha-a').locator('.mesa-percepcao b')).toHaveText('13');
  await expect(fora).not.toContainText(/Forma Selvagem|indisponíveis/);
  expect(await numerosDoCartao(fora)).toEqual(antes);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, jogador);
});
