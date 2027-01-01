// Mesa na nuvem (campanha.js): convite, ficha ao vivo, saída, exclusão da mesa e vínculo local.
import { test, expect } from '@playwright/test';
import { semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS, clicarBotaoFicha, passoAtual } from './helpers-regras.mjs';
import { SITE, abrirComo, chamarAuth } from './campanha-helpers.mjs';
import { PASSOS } from './criador-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const SEMENTE = {
  nome: 'Teste de Mesa', classe: 'Guerreiro', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Percepção'],
  pv_max: 35, pv_atual: 35, pv_temporario: 0,
};
// Criar Personagem só conclui sem pendência em nenhum passo: a criação é preenchida pela tela.
const CRIACAO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const DESCARTADAS = /feitas neste aparelho em .* foram descartadas/;
const SAIU = /saiu da mesa/;

/** Preenche a criação até Detalhes. Não usa preencherAte: com a escuta da mesa a rede nunca fica ociosa. */
async function preencherCriacao(page) {
  for (const passo of [0, 1, 2, 3, 4, 6]) {
    await expect.poll(() => passoAtual(page)).toBe(passo);
    await PASSOS[passo](page, CRIACAO);
    if (passo < 6) await page.locator('#btn-next').click();
  }
}

/** Chama uma função de um módulo do app dentro da página. */
function chamar(page, modulo, funcao, ...args) {
  return page.evaluate(async ([m, f, parametros]) => {
    const mod = await import(new URL(`./js/${m}.js`, location.href).href);
    return mod[f](...parametros);
  }, [modulo, funcao, args]);
}

/** Atalho para as funções de campanha.js. */
const campanha = (page, funcao, ...args) => chamar(page, 'campanha', funcao, ...args);

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    await auth.iniciarAuth();
    return auth.getUsuario().uid;
  });
}

/** Ficha guardada no aparelho (ou na chave dada), ou null. */
function fichaLocal(page, id, chave = 'dnd_personagens') {
  return page.evaluate(([alvo, nome]) => JSON.parse(localStorage.getItem(nome) || '[]')
    .find((p) => p.id === alvo) ?? null, [id, chave]);
}

/** Lê um documento direto no emulador, ignorando as regras; null se não existe. */
async function lerDoc(caminho) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, { headers: { Authorization: 'Bearer owner' } });
  return resposta.status === 404 ? null : (await resposta.json()).fields;
}

/** Ids dos documentos de uma coleção, ignorando as regras. */
async function listar(caminho) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, { headers: { Authorization: 'Bearer owner' } });
  return ((await resposta.json()).documents || []).map((d) => d.name.split('/').pop());
}

/** Grava direto no emulador, ignorando as regras. */
async function gravarDoc(caminho, fields, mascara = []) {
  const consulta = mascara.map((c) => `updateMask.fieldPaths=${c}`).join('&');
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}?${consulta}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }),
  });
  expect(resposta.ok).toBe(true);
}

/** Se a conta da página consegue ler a ficha de outro usuário agora. */
function podeLer(page, dono, pid) {
  return page.evaluate(async ([uid, id]) => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    const fs = await auth.getFirestoreModules();
    try {
      await fs.getDocFromServer(fs.doc(auth.getDb(), `users/${uid}/personagens`, id));
      return true;
    } catch (err) {
      return err.code !== 'permission-denied';
    }
  }, [dono, pid]);
}

/** Liga a escuta do mestre; o último estado fica em `window.__fichas`. */
function escutar(page, cid) {
  return page.evaluate(async (id) => {
    const mod = await import(new URL('./js/campanha.js', location.href).href);
    window.__fichas = null;
    window.__perfis = null;
    mod.escutarFichas(id, (lista) => { window.__fichas = lista; }, (err) => { window.__falha = String(err); });
    mod.escutarPerfis(id, (lista) => { window.__perfis = lista; }, (err) => { window.__falha = String(err); });
  }, cid);
}

/** Resumo do que o mestre recebeu: `{pid: pv}`, `{pid: 'erro'}` ou `{pid: null}` enquanto carrega. */
function recebido(page) {
  return page.evaluate(() => window.__fichas && Object.fromEntries(window.__fichas.map(
    (f) => [f.pid, f.erro ? 'erro' : f.ficha?.pv_atual ?? null])));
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

/** Abre a ficha e espera os controles. */
async function abrirFicha(page, id) {
  await page.goto(`${SITE}#ficha/${id}`);
  await expect(page.locator('#hp-minus')).toBeAttached();
}

/** Mestre com mesa nova e jogador já inscrito nela, sem ficha. */
async function montarMesa(browser, prefixo) {
  const mestre = await abrirComo(browser, `${prefixo}-mestre@teste.dev`);
  const jogador = await abrirComo(browser, `${prefixo}-jogador@teste.dev`);
  const criada = await campanha(mestre, 'criarCampanha', `Mesa ${prefixo}`);
  expect(criada).toMatchObject({ ok: true });
  expect(await campanha(jogador, 'entrarNaCampanha', criada.codigo.toLowerCase())).toMatchObject({ ok: true, cid: criada.cid });
  return { mestre, jogador, cid: criada.cid, codigo: criada.codigo, uid: await uidDe(jogador) };
}

/** Semeia a ficha no jogador e a coloca na mesa. */
async function vincular(page, cid, id, campos = {}) {
  await semearPersonagem(page, { ...SEMENTE, ...campos }, id);
  const ficha = await fichaLocal(page, id);
  expect(await campanha(page, 'vincularPersonagem', cid, ficha)).toEqual({ ok: true });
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

/** Anota em uma lista as requisições da página que citam mesa ou convite. */
function vigiarMesa(page) {
  const vistas = [];
  page.on('request', (r) => {
    if (r.url().endsWith('.js')) return;
    if (/campanhas|convites/.test(decodeURIComponent(`${r.url()} ${r.postData() || ''}`))) vistas.push(r.url());
  });
  return vistas;
}

/** Fecha os contextos das páginas dadas. */
async function fechar(...paginas) {
  for (const page of paginas) await page.context().close();
}

test('convite, ficha na mesa e alteração logo depois de vincular chegam ao mestre', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'vivo');
  const id = 'mesa-vivo';
  await semearPersonagem(jogador, SEMENTE, id);
  await jogador.evaluate(() => localStorage.setItem('dnd_personagens_backup', localStorage.getItem('dnd_personagens')));
  await escutar(mestre, cid);
  await expect.poll(() => recebido(mestre)).toEqual({});

  await vigiarDescartes(jogador);
  expect(await campanha(jogador, 'vincularPersonagem', cid, await fichaLocal(jogador, id))).toEqual({ ok: true });
  expect((await fichaLocal(jogador, id, 'dnd_personagens_backup')).campanha_id).toBe(cid);
  const vistas = vigiarMesa(jogador);
  await abrirFicha(jogador, id);
  await aplicarDano(jogador, 5);

  await expect.poll(() => vistas.length).toBeGreaterThan(0);
  await expect.poll(() => recebido(mestre)).toEqual({ [id]: 30 });
  expect(await descartes(jogador)).toBe(0);
  await expect.poll(() => mestre.evaluate(() => window.__perfis?.map((p) => [p.pid, p.nome, p.classe, p.dono_uid])))
    .toEqual([[id, SEMENTE.nome, 'Guerreiro 3', uid]]);
  // A ficha do jogador nunca vai para o aparelho do mestre.
  expect(await fichaLocal(mestre, id)).toBeNull();

  const mesa = await campanha(jogador, 'carregarCampanha', cid);
  expect(mesa).toMatchObject({ ok: true, papel: 'jogador' });
  expect(mesa.membros.map((m) => m.papel).sort()).toEqual(['jogador', 'mestre']);
  expect((await campanha(jogador, 'listarMinhasCampanhas')).campanhas).toMatchObject([{ id: cid, papel: 'jogador' }]);

  // Nome novo: o perfil público acompanha ao sair da ficha.
  await jogador.evaluate(async (alvo) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    store.salvarPersonagem({ ...store.getPersonagem(alvo), nome: 'Renomeada' });
  }, id);
  await jogador.evaluate(() => { location.hash = 'home'; });
  await expect.poll(() => mestre.evaluate(() => window.__perfis?.[0]?.nome)).toBe('Renomeada');
  await fechar(mestre, jogador);
});

test('código errado e entrar duas vezes', async ({ browser }) => {
  const { mestre, jogador, cid, codigo } = await montarMesa(browser, 'codigo');
  expect(await campanha(jogador, 'entrarNaCampanha', 'xx')).toMatchObject({ ok: false });
  expect(await campanha(jogador, 'entrarNaCampanha', 'ZZZZZZ')).toMatchObject({ ok: false });
  expect(await campanha(jogador, 'entrarNaCampanha', codigo)).toMatchObject({ ok: true, cid });
  expect(await campanha(mestre, 'entrarNaCampanha', codigo)).toMatchObject({ ok: true, papel: 'mestre' });
  await fechar(mestre, jogador);
});

test('mestre remove a ficha com o jogador offline: o acesso cai na hora e ela se desvincula na volta', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'remove');
  const id = 'mesa-remove';
  await vincular(jogador, cid, id);
  await abrirFicha(jogador, id);
  await escutar(mestre, cid);
  await expect.poll(() => recebido(mestre)).toEqual({ [id]: 35 });

  await jogador.context().setOffline(true);
  await aplicarDano(jogador, 5);
  expect(await campanha(mestre, 'retirarPersonagem', cid, id)).toEqual({ ok: true });
  await expect.poll(() => recebido(mestre)).toEqual({});
  expect(await podeLer(mestre, uid, id)).toBe(false);
  expect((await fichaLocal(jogador, id)).campanha_id).toBe(cid);

  await vigiarDescartes(jogador);
  await jogador.context().setOffline(false);
  await expect(jogador.getByText(SAIU)).toBeVisible();
  const ficha = await fichaLocal(jogador, id);
  expect(ficha.campanha_id).toBeUndefined();
  expect(ficha.mesas_anteriores).toEqual([cid]);
  expect(ficha.pv_atual).toBe(30);
  expect(await descartes(jogador)).toBe(0);
  await expect.poll(async () => (await lerDoc(`users/${uid}/personagens/${id}`)).campanha_id).toBeUndefined();

  // A tela aberta não regrava o vínculo antigo.
  await aplicarDano(jogador, 1);
  expect((await fichaLocal(jogador, id)).campanha_id).toBeUndefined();
  await fechar(mestre, jogador);
});

test('mesa excluída: some da lista do jogador e a ficha se desvincula ao abrir', async ({ browser }) => {
  const { mestre, jogador, cid, codigo } = await montarMesa(browser, 'exclui');
  const id = 'mesa-exclui';
  await vincular(jogador, cid, id);
  await gravarDoc(`campanhas/${cid}/vinculos/${id}/historico/h1`, {
    autor_uid: { stringValue: 'x' }, em: { stringValue: new Date().toISOString() },
  });

  // Exclusão interrompida: marcada e com o convite já apagado.
  await gravarDoc(`campanhas/${cid}`, { excluindo: { booleanValue: true } }, ['excluindo']);
  expect((await campanha(mestre, 'listarMinhasCampanhas')).campanhas).toMatchObject([{ id: cid, excluindo: true }]);
  expect((await campanha(jogador, 'listarMinhasCampanhas')).campanhas).toEqual([]);
  expect(await campanha(mestre, 'excluirCampanha', cid)).toEqual({ ok: true });

  expect(await lerDoc(`campanhas/${cid}`)).toBeNull();
  expect(await lerDoc(`convites/${codigo}`)).toBeNull();
  for (const colecao of ['membros', 'perfis', 'vinculos', `vinculos/${id}/historico`]) {
    expect(await listar(`campanhas/${cid}/${colecao}`)).toEqual([]);
  }
  expect((await campanha(mestre, 'listarMinhasCampanhas')).campanhas).toEqual([]);
  expect((await campanha(jogador, 'listarMinhasCampanhas')).campanhas).toEqual([]);

  await abrirFicha(jogador, id);
  await expect(jogador.getByText(SAIU)).toBeVisible();
  await expect.poll(async () => (await fichaLocal(jogador, id)).campanha_id).toBeUndefined();
  expect((await fichaLocal(jogador, id)).mesas_anteriores).toEqual([cid]);
  await fechar(mestre, jogador);
});

test('falha de rede não desvincula', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'rede');
  const id = 'mesa-rede';
  await vincular(jogador, cid, id);
  await jogador.context().setOffline(true);
  expect(await campanha(jogador, 'desvincularSeEncerrada', await fichaLocal(jogador, id))).toBe(false);
  expect((await fichaLocal(jogador, id)).campanha_id).toBe(cid);

  // Rede "ligada" para o navegador, mas sem resposta do Firestore.
  await jogador.context().setOffline(false);
  await jogador.context().route(/:8080\//, (rota) => rota.abort());
  await jogador.reload();
  expect(await campanha(jogador, 'desvincularSeEncerrada', await fichaLocal(jogador, id))).toBe(false);
  expect((await fichaLocal(jogador, id)).campanha_id).toBe(cid);
  await fechar(mestre, jogador);
});

test('excluir a ficha offline retira da mesa quando a rede volta', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'apagaoff');
  const id = 'mesa-apaga-offline';
  await vincular(jogador, cid, id);
  await abrirFicha(jogador, id);
  await jogador.context().setOffline(true);
  await clicarBotaoFicha(jogador, 'btn-excluir-char', { esperar: '#btn-confirmar-del' });
  await jogador.locator('#btn-confirmar-del').click();
  expect((await lerDoc(`campanhas/${cid}/vinculos/${id}`)).ativo.booleanValue).toBe(true);

  await jogador.context().setOffline(false);
  await expect.poll(async () => (await lerDoc(`campanhas/${cid}/vinculos/${id}`)).ativo.booleanValue).toBe(false);
  await expect.poll(() => jogador.evaluate(() => localStorage.getItem('dnd_campanha_saidas'))).toBe('[]');
  await fechar(mestre, jogador);
});

test('segunda conta com ficha de mesmo id recebe o aviso de duplicar', async ({ browser }) => {
  const { mestre, jogador, cid, codigo } = await montarMesa(browser, 'repetido');
  const id = 'mesa-repetida';
  await vincular(jogador, cid, id);
  const outro = await abrirComo(browser, 'repetido-outro@teste.dev');
  expect(await campanha(outro, 'entrarNaCampanha', codigo)).toMatchObject({ ok: true });
  await semearPersonagem(outro, SEMENTE, id);

  const resposta = await campanha(outro, 'vincularPersonagem', cid, await fichaLocal(outro, id));
  expect(resposta.ok).toBe(false);
  expect(resposta.erro).toMatch(/já está na mesa; duplique a ficha/i);
  expect((await fichaLocal(outro, id)).campanha_id).toBeUndefined();
  await fechar(mestre, jogador, outro);
});

test('vincular a outra mesa retira da anterior', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'troca');
  const id = 'mesa-troca';
  await vincular(jogador, cid, id);
  const segunda = await campanha(mestre, 'criarCampanha', 'Segunda');
  await campanha(jogador, 'entrarNaCampanha', segunda.codigo);
  expect(await campanha(jogador, 'vincularPersonagem', segunda.cid, await fichaLocal(jogador, id))).toEqual({ ok: true });

  const ficha = await fichaLocal(jogador, id);
  expect(ficha.campanha_id).toBe(segunda.cid);
  expect(ficha.mesas_anteriores).toEqual([cid]);
  expect((await lerDoc(`campanhas/${cid}/vinculos/${id}`)).ativo.booleanValue).toBe(false);
  expect(await lerDoc(`campanhas/${cid}/perfis/${id}`)).toBeNull();
  expect((await lerDoc(`campanhas/${segunda.cid}/vinculos/${id}`)).ativo.booleanValue).toBe(true);
  expect((await lerDoc(`users/${uid}/personagens/${id}`)).campanha_id.stringValue).toBe(segunda.cid);
  await fechar(mestre, jogador);
});

test('excluir a ficha no app a retira da mesa', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'apaga');
  const id = 'mesa-apaga';
  await vincular(jogador, cid, id);
  await abrirFicha(jogador, id);
  await clicarBotaoFicha(jogador, 'btn-excluir-char', { esperar: '#btn-confirmar-del' });
  await jogador.locator('#btn-confirmar-del').click();

  await expect.poll(async () => (await lerDoc(`campanhas/${cid}/vinculos/${id}`)).ativo.booleanValue).toBe(false);
  await expect.poll(() => lerDoc(`campanhas/${cid}/perfis/${id}`)).toBeNull();
  await expect.poll(() => jogador.evaluate(() => localStorage.getItem('dnd_campanha_saidas'))).toBe('[]');
  await fechar(mestre, jogador);
});

test('duplicar e importar não levam o vínculo', async ({ browser }) => {
  const page = await abrirComo(browser, 'copia@teste.dev');
  await semearPersonagem(page, { ...SEMENTE, campanha_id: 'mesa-x', mesas_anteriores: ['mesa-y'] }, 'mesa-original');
  const copia = await chamar(page, 'store', 'duplicarPersonagem', 'mesa-original');
  expect(copia.campanha_id).toBeUndefined();
  expect(copia.mesas_anteriores).toBeUndefined();

  const arquivo = JSON.stringify([{ ...await fichaLocal(page, 'mesa-original'), id: 'mesa-importada' }]);
  await chamar(page, 'store', 'importarPersonagensDetalhado', arquivo);
  const importada = await fichaLocal(page, 'mesa-importada');
  expect(importada.nome).toBe(SEMENTE.nome);
  expect(importada.campanha_id).toBeUndefined();
  expect(importada.mesas_anteriores).toBeUndefined();
  await fechar(page);
});

test('dado inesperado numa ficha vira erro só dela', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'hostil');
  await vincular(jogador, cid, 'mesa-boa');
  await vincular(jogador, cid, 'mesa-ruim');
  await escutar(mestre, cid);
  await expect.poll(() => recebido(mestre)).toEqual({ 'mesa-boa': 35, 'mesa-ruim': 35 });

  await gravarDoc(`users/${uid}/personagens/mesa-ruim`, { atributos: { stringValue: '<img>' } }, ['atributos']);
  await expect.poll(() => recebido(mestre)).toEqual({ 'mesa-boa': 35, 'mesa-ruim': 'erro' });
  // Número em formato errado chega saneado.
  await gravarDoc(`users/${uid}/personagens/mesa-boa`, { pv_atual: { stringValue: '<b>' } }, ['pv_atual']);
  await expect.poll(() => recebido(mestre)).toEqual({ 'mesa-boa': 0, 'mesa-ruim': 'erro' });
  await fechar(mestre, jogador);
});

test('criar uma ficha pela mesa já a coloca nela', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'criada');
  await jogador.goto(`${SITE}#criar/${cid}`);
  await expect(jogador.locator('#btn-next')).toBeVisible();
  await preencherCriacao(jogador);
  await jogador.locator('#btn-finalizar').click();

  await expect.poll(async () => (await listar(`campanhas/${cid}/vinculos`)).length).toBe(1);
  await expect(jogador.locator('#hp-minus')).toBeAttached();
  const [pid] = await listar(`campanhas/${cid}/vinculos`);
  expect((await fichaLocal(jogador, pid)).campanha_id).toBe(cid);
  await fechar(mestre, jogador);
});

test('sair do criador enquanto a ficha entra na mesa não leva de volta à ficha', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'saiu-criador');
  await jogador.goto(`${SITE}#criar/${cid}`);
  await expect(jogador.locator('#btn-next')).toBeVisible();
  await preencherCriacao(jogador);
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  await jogador.context().route(/\/documents:commit/, async (rota) => { await porta; await rota.fallback(); });
  await jogador.locator('#btn-finalizar').click();
  await jogador.evaluate(() => { location.hash = 'campanhas'; });
  await expect(jogador.locator('#btn-criar-mesa')).toBeVisible();
  liberar();
  await expect.poll(async () => (await listar(`campanhas/${cid}/vinculos`)).length).toBe(1);
  await jogador.waitForTimeout(1500);
  await expect(jogador).toHaveURL(/#campanhas$/);
  await fechar(mestre, jogador);
});

test('enquanto a ficha criada entra na mesa, a criação não recomeça por Anterior nem pela trilha', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'criada-uma-vez');
  await jogador.goto(`${SITE}#criar/${cid}`);
  await expect(jogador.locator('#btn-next')).toBeVisible();
  await preencherCriacao(jogador);
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  await jogador.context().route(/\/documents:commit/, async (rota) => { await porta; await rota.fallback(); });
  await jogador.locator('#btn-finalizar').click();
  await expect(jogador.locator('.toast.success')).toHaveCount(1);
  for (const seletor of ['#btn-finalizar', '#btn-prev', '.wizard-step.active', '.wizard-step[data-step="0"]']) {
    await expect(jogador.locator(seletor)).toBeDisabled();
  }
  await jogador.evaluate(() => {
    for (const el of document.querySelectorAll('#btn-prev, .wizard-step')) {
      el.disabled = false;
      el.click();
    }
  });
  expect(await passoAtual(jogador)).toBe(6);
  liberar();
  await expect(jogador.locator('#hp-minus')).toBeAttached();
  expect(await listar(`campanhas/${cid}/vinculos`)).toHaveLength(1);
  await fechar(mestre, jogador);
});

test('ficha sem mesa não gera requisição de campanha', async ({ browser }) => {
  const page = await abrirComo(browser, 'semmesa@teste.dev');
  const context = page.context();
  await semearPersonagem(page, SEMENTE, 'mesa-nenhuma');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dnd_sync_queue'))).toBe('[]');
  await page.close();

  const direta = await context.newPage();
  const vistas = vigiarMesa(direta);
  await abrirFicha(direta, 'mesa-nenhuma');
  await direta.waitForLoadState('networkidle');
  await aplicarDano(direta, 5);
  await context.setOffline(true);
  await context.setOffline(false);
  await direta.waitForLoadState('networkidle');
  expect(vistas).toEqual([]);
  await context.close();
});

/** Grava a lista de fichas no aparelho como está, sem carimbar nem enviar. */
function porNoAparelho(page, fichas) {
  return page.evaluate((lista) => localStorage.setItem('dnd_personagens', JSON.stringify(lista)), fichas);
}

/** Salva pelo app a ficha local com os campos dados, como uma edição do jogador. */
function editar(page, id, campos) {
  return page.evaluate(async ([alvo, novos]) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    store.salvarPersonagem({ ...store.getPersonagem(alvo), ...novos });
  }, [id, campos]);
}

/** Estado do vínculo na mesa, ignorando as regras. */
const vinculoAtivo = async (cid, pid) => (await lerDoc(`campanhas/${cid}/vinculos/${pid}`)).ativo.booleanValue;

test('cópia sem mesa de outro aparelho não apaga o vínculo da ficha na nuvem', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'velha');
  const id = 'mesa-copia-velha';
  await semearPersonagem(jogador, SEMENTE, id);
  const antes = await fichaLocal(jogador, id);
  const outro = await abrirComo(browser, 'velha-jogador@teste.dev');
  expect(await campanha(jogador, 'vincularPersonagem', cid, antes)).toEqual({ ok: true });

  await porNoAparelho(outro, [antes]);
  await editar(outro, id, { pv_atual: 20 });

  await expect(outro.getByText(DESCARTADAS)).toBeVisible();
  await expect.poll(async () => (await fichaLocal(outro, id)).campanha_id).toBe(cid);
  const nuvem = await lerDoc(`users/${uid}/personagens/${id}`);
  expect(nuvem.campanha_id.stringValue).toBe(cid);
  expect(Number(nuvem.pv_atual.integerValue)).toBe(35);
  await fechar(mestre, jogador, outro);
});

test('outra conta no mesmo aparelho não solta a ficha do dono', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'conta');
  const id = 'mesa-outra-conta';
  await vincular(jogador, cid, id);
  expect((await fichaLocal(jogador, id)).campanha_dono).toBe(uid);

  await chamar(jogador, 'auth', 'logout');
  await chamarAuth(jogador, 'entrarNoEmulador', 'conta-intrusa@teste.dev');
  expect(await campanha(jogador, 'desvincularSeEncerrada', await fichaLocal(jogador, id))).toBe(false);
  expect((await fichaLocal(jogador, id)).campanha_id).toBe(cid);

  await chamar(jogador, 'auth', 'logout');
  await editar(jogador, id, { pv_atual: 20 });
  await chamarAuth(jogador, 'entrarNoEmulador', 'conta-jogador@teste.dev');
  await jogador.locator('#btn-sync-cloud').click();
  await expect.poll(async () => Number((await lerDoc(`users/${uid}/personagens/${id}`)).pv_atual.integerValue)).toBe(20);
  expect((await lerDoc(`users/${uid}/personagens/${id}`)).campanha_id.stringValue).toBe(cid);
  expect((await fichaLocal(jogador, id)).campanha_id).toBe(cid);
  expect(await vinculoAtivo(cid, id)).toBe(true);
  await fechar(mestre, jogador);
});

test('cópia que sobrou no aparelho do mestre não retira a ficha do jogador', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'sobra');
  const id = 'mesa-sobra';
  await vincular(jogador, cid, id);
  const doJogador = await fichaLocal(jogador, id);
  const semDono = { ...doJogador };
  delete semDono.campanha_dono;
  const saidas = () => mestre.evaluate(() => localStorage.getItem('dnd_campanha_saidas') || '[]');

  // Levar a sobra a outra mesa também não mexe no vínculo do jogador.
  const segunda = await campanha(mestre, 'criarCampanha', 'Do mestre');
  await porNoAparelho(mestre, [semDono]);
  expect(await campanha(mestre, 'vincularPersonagem', segunda.cid, semDono)).toEqual({ ok: true });
  expect(await vinculoAtivo(cid, id)).toBe(true);
  expect(await lerDoc(`campanhas/${cid}/perfis/${id}`)).not.toBeNull();

  for (const copia of [semDono, doJogador]) {
    await porNoAparelho(mestre, [copia]);
    await chamar(mestre, 'store', 'removerPersonagem', id);
    await campanha(mestre, 'processarSaidasPendentes');
    await expect.poll(saidas).toBe('[]');
    expect(await vinculoAtivo(cid, id)).toBe(true);
  }
  await fechar(mestre, jogador);
});

test('aparelho atrasado adota a nuvem antes de soltar a ficha, sem descartar nada', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'atraso');
  const id = 'mesa-atraso';
  await vincular(jogador, cid, id);
  const velha = await fichaLocal(jogador, id);
  const outro = await abrirComo(browser, 'atraso-jogador@teste.dev');
  await editar(jogador, id, { pv_atual: 12 });
  await expect.poll(async () => Number((await lerDoc(`users/${uid}/personagens/${id}`)).pv_atual.integerValue)).toBe(12);
  expect(await campanha(jogador, 'retirarPersonagem', cid, id)).toEqual({ ok: true });
  await expect.poll(async () => (await lerDoc(`users/${uid}/personagens/${id}`)).campanha_id).toBeUndefined();
  const carimbo = (await lerDoc(`users/${uid}/personagens/${id}`)).atualizado_em.stringValue;

  await porNoAparelho(outro, [velha]);
  await vigiarDescartes(outro);
  expect(await campanha(outro, 'desvincularSeEncerrada', velha)).toBe(true);
  await expect.poll(() => outro.evaluate(() => localStorage.getItem('dnd_sync_queue') || '[]')).toBe('[]');
  expect(await descartes(outro)).toBe(0);
  const local = await fichaLocal(outro, id);
  expect([local.campanha_id, local.pv_atual, local.atualizado_em]).toEqual([undefined, 12, carimbo]);
  expect((await lerDoc(`users/${uid}/personagens/${id}`)).atualizado_em.stringValue).toBe(carimbo);
  await fechar(mestre, jogador, outro);
});

test('gravação sem resposta devolve aviso em vez de travar', async ({ browser }) => {
  const page = await abrirComo(browser, 'lenta@teste.dev');
  await campanha(page, 'listarMinhasCampanhas');
  // A gravação em lote nunca recebe resposta.
  await page.context().route(/Firestore\/Write\//, () => {});
  const resposta = await campanha(page, 'criarCampanha', 'Sem resposta');
  expect(resposta).toMatchObject({ ok: false, codigo: 'pendente' });
  expect(resposta.erro).toMatch(/concluíd[ao] quando a rede voltar/);
  await fechar(page);
});

test('dono fora da mesa e sem perfil publicado consegue retirar a ficha', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'fora');
  const id = 'mesa-fora';
  await vincular(jogador, cid, id);
  for (const caminho of [`campanhas/${cid}/membros/${uid}`, `campanhas/${cid}/perfis/${id}`]) {
    await fetch(`${DOCUMENTOS}/${caminho}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  }
  expect(await campanha(jogador, 'retirarPersonagem', cid, id)).toEqual({ ok: true });
  expect(await vinculoAtivo(cid, id)).toBe(false);
  expect((await fichaLocal(jogador, id)).campanha_id).toBeUndefined();
  await fechar(mestre, jogador);
});

test('mestre sem rede recebe as fichas marcadas como vindas do cache', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'cache');
  const id = 'mesa-cache';
  await vincular(jogador, cid, id);
  await escutar(mestre, cid);
  const doCache = () => mestre.evaluate(() => window.__fichas?.[0]?.doCache);
  await expect.poll(() => recebido(mestre)).toEqual({ [id]: 35 });
  await expect.poll(doCache).toBe(false);
  await mestre.context().setOffline(true);
  await expect.poll(doCache, { timeout: 30_000 }).toBe(true);
  await mestre.context().setOffline(false);
  await expect.poll(doCache, { timeout: 30_000 }).toBe(false);
  await fechar(mestre, jogador);
});

test('importar um arquivo sobre a ficha em mesa não mexe nela nem no vínculo', async ({ browser }) => {
  const { mestre, jogador, cid, uid } = await montarMesa(browser, 'importa');
  const id = 'mesa-importa';
  await vincular(jogador, cid, id);
  const antes = await fichaLocal(jogador, id);

  const arquivo = JSON.stringify([{ ...SEMENTE, id, nome: 'Do arquivo', pv_atual: 1 }]);
  const resultado = await chamar(jogador, 'store', 'importarPersonagensDetalhado', arquivo);
  // Id já presente no aparelho: a importação não substitui a ficha.
  expect(resultado).toMatchObject({ importados: [], jaExistentes: ['Do arquivo'] });
  expect(await fichaLocal(jogador, id)).toEqual(antes);
  expect((await lerDoc(`users/${uid}/personagens/${id}`)).campanha_id.stringValue).toBe(cid);
  expect(await vinculoAtivo(cid, id)).toBe(true);
  await fechar(mestre, jogador);
});

test('ficha excluída em outro aparelho: a conferência avisa e a lista é redesenhada', async ({ browser }) => {
  const { mestre, jogador, cid } = await montarMesa(browser, 'lapide');
  const id = 'mesa-lapide';
  await vincular(jogador, cid, id);
  const velha = await fichaLocal(jogador, id);
  const outro = await abrirComo(browser, 'lapide-jogador@teste.dev');
  await porNoAparelho(outro, [velha]);
  await outro.evaluate(() => { location.hash = 'personagens'; });
  const cartao = outro.locator(`.char-card[data-id="${id}"]`);
  await expect(cartao).toBeVisible();
  // Espera a sincronização da lista terminar antes de excluir no outro aparelho.
  await outro.waitForTimeout(2000);

  await abrirFicha(jogador, id);
  await clicarBotaoFicha(jogador, 'btn-excluir-char', { esperar: '#btn-confirmar-del' });
  await jogador.locator('#btn-confirmar-del').click();
  await expect.poll(async () => (await lerDoc(`users/${velha.campanha_dono}/personagens/${id}`)).removido?.booleanValue).toBe(true);
  await expect.poll(() => vinculoAtivo(cid, id)).toBe(false);

  expect(await campanha(outro, 'desvincularSeEncerrada', velha)).toBe(false);
  await expect(outro.getByText('Este personagem foi excluído em outro aparelho.')).toBeVisible();
  await expect(cartao).toHaveCount(0);
  expect(await fichaLocal(outro, id)).toBeNull();
  await fechar(mestre, jogador, outro);
});
