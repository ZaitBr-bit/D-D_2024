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
  pv_temporario: 4, condicoes: ['Caído'], exaustao: 2,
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
  await expect(cartao).toContainText('PV 12/20 (+4 temp.)');
  await expect(cartao).toContainText('CA 12');
  await expect(cartao).toContainText('1º: 4/4');
  await expect(cartao).toContainText('2º: 2/2');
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
  await expect(outro.locator('#app-content')).not.toContainText(/PV|CA \d|Caído|Teia|segredo/);
  await expect(outro.locator('.mesa-perfil[data-pid="tela-xss"]')).toContainText(XSS);
  await expect(outro.locator('[data-ficha-mesa-acao]')).toHaveCount(0);
  await expect(outro.locator('[data-mesa-acao="excluir"]')).toHaveCount(0);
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
  await expect(mestre.locator('.mesa-ficha[data-pid="tela2-boa"]')).toContainText('PV 12/20');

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
