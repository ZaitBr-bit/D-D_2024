// Mesa na nuvem (campanha.js): troca do código de convite, retirada de jogador e escutas.
import { test, expect } from '@playwright/test';
import { semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS } from './helpers-regras.mjs';
import { SITE, abrirComo } from './campanha-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const SEMENTE = {
  nome: 'Teste de Jogador', classe: 'Guerreiro', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Percepção'],
  pv_max: 35, pv_atual: 35, pv_temporario: 0,
};
/** Canal pelo qual o SDK envia gravações e lotes (o commit em lote não usa `:commit`). */
const GRAVACOES = /Firestore\/Write\/channel/;
const SEM_MESA = 'Nenhuma mesa com esse código.';

/** Chama uma função de campanha.js dentro da página. */
function campanha(page, funcao, ...args) {
  return page.evaluate(async ([f, parametros]) => {
    const mod = await import(new URL('./js/campanha.js', location.href).href);
    return mod[f](...parametros);
  }, [funcao, args]);
}

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    await auth.iniciarAuth();
    return auth.getUsuario().uid;
  });
}

/** Ficha guardada no aparelho, ou null. */
function fichaLocal(page, id) {
  return page.evaluate((alvo) => JSON.parse(localStorage.getItem('dnd_personagens') || '[]')
    .find((p) => p.id === alvo) ?? null, id);
}

/** Lê um documento direto no emulador, ignorando as regras; null se não existe. */
async function lerDoc(caminho) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, { headers: { Authorization: 'Bearer owner' } });
  return resposta.status === 404 ? null : (await resposta.json()).fields;
}

/** Documentos de uma coleção (campos), ignorando as regras. */
async function listar(caminho) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, { headers: { Authorization: 'Bearer owner' } });
  return ((await resposta.json()).documents || []).map((d) => d.fields);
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

/** Código vigente da mesa. */
const codigoDe = async (cid) => (await lerDoc(`campanhas/${cid}`)).codigo.stringValue;

/** Estado do vínculo na mesa. */
const vinculoAtivo = async (cid, pid) => (await lerDoc(`campanhas/${cid}/vinculos/${pid}`)).ativo.booleanValue;

/** Mestre com mesa nova e os jogadores A e B, cada um com uma ficha nela. */
async function montarMesa(browser, prefixo) {
  const mestre = await abrirComo(browser, `${prefixo}-mestre@teste.dev`);
  const criada = await campanha(mestre, 'criarCampanha', `Mesa ${prefixo}`);
  expect(criada).toMatchObject({ ok: true });
  const jogadores = [];
  for (const letra of ['a', 'b']) {
    const page = await abrirComo(browser, `${prefixo}-${letra}@teste.dev`);
    expect(await campanha(page, 'entrarNaCampanha', criada.codigo)).toMatchObject({ ok: true });
    const pid = `${prefixo}-ficha-${letra}`;
    await semearPersonagem(page, SEMENTE, pid);
    expect(await campanha(page, 'vincularPersonagem', criada.cid, await fichaLocal(page, pid))).toEqual({ ok: true });
    jogadores.push({ page, pid, uid: await uidDe(page) });
  }
  return { mestre, cid: criada.cid, codigo: criada.codigo, a: jogadores[0], b: jogadores[1] };
}

/** Fecha os contextos das páginas dadas. */
async function fechar(...paginas) {
  for (const page of paginas) await page.context().close();
}

/**
 * Intercepta as gravações da página que citam `trecho` (ex.: `/convites/` só existe no lote final).
 * `tratar(rota)` decide o destino; `vistas()` conta as interceptadas.
 */
async function interceptar(page, trecho, tratar) {
  let total = 0;
  const rotear = async (rota) => {
    if (!decodeURIComponent(rota.request().postData() || '').includes(trecho)) return rota.fallback();
    total += 1;
    return tratar(rota);
  };
  await page.route(GRAVACOES, rotear);
  return { vistas: () => total, soltar: () => page.unroute(GRAVACOES, rotear) };
}

/** Segura as gravações que citam `trecho` até `liberar()`. */
async function segurar(page, trecho) {
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  const rota = await interceptar(page, trecho, async (r) => { await porta; await r.continue(); });
  return { ...rota, liberar };
}

test('trocar o código: o antigo deixa de valer e quem já estava continua', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-codigo');
  const troca = await campanha(mestre, 'trocarCodigo', cid);
  expect(troca).toEqual({ ok: true, codigo: expect.stringMatching(/^[A-HJKMNP-Z2-9]{6}$/) });
  expect(troca.codigo).not.toBe(codigo);
  expect(await codigoDe(cid)).toBe(troca.codigo);
  expect(await lerDoc(`convites/${codigo}`)).toBeNull();
  expect((await lerDoc(`convites/${troca.codigo}`)).campanha_id.stringValue).toBe(cid);

  const outro = await abrirComo(browser, 'jog-codigo-outro@teste.dev');
  expect(await campanha(outro, 'entrarNaCampanha', codigo)).toMatchObject({ ok: false, erro: SEM_MESA });
  expect(await campanha(outro, 'entrarNaCampanha', troca.codigo)).toMatchObject({ ok: true, cid });
  for (const jogador of [a, b]) expect(await lerDoc(`campanhas/${cid}/membros/${jogador.uid}`)).not.toBeNull();

  expect(await campanha(a.page, 'trocarCodigo', cid)).toMatchObject({ ok: false, erro: 'Só o mestre faz isso.' });
  expect(await codigoDe(cid)).toBe(troca.codigo);
  await fechar(mestre, a.page, b.page, outro);
});

test('retirar jogador: saem a inscrição e as fichas dele, e o código muda', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-retira');
  expect(await podeLer(mestre, a.uid, a.pid)).toBe(true);

  const resposta = await campanha(mestre, 'retirarJogador', cid, a.uid);
  expect(resposta).toEqual({ ok: true, codigo: await codigoDe(cid) });
  expect(resposta.codigo).not.toBe(codigo);
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).toBeNull();
  expect(await vinculoAtivo(cid, a.pid)).toBe(false);
  const historico = (await listar(`campanhas/${cid}/vinculos/${a.pid}/historico`)).map((e) => [
    e.papel.stringValue, e.mudancas.arrayValue.values[0].mapValue.fields.depois.stringValue,
  ]);
  expect(historico).toContainEqual(['mestre', 'saiu da mesa']);
  expect(await lerDoc(`campanhas/${cid}/perfis/${a.pid}`)).toBeNull();
  expect(await podeLer(mestre, a.uid, a.pid)).toBe(false);
  expect(await lerDoc(`users/${a.uid}/personagens/${a.pid}`)).not.toBeNull();

  expect(await lerDoc(`campanhas/${cid}/membros/${b.uid}`)).not.toBeNull();
  expect(await vinculoAtivo(cid, b.pid)).toBe(true);
  expect(await lerDoc(`campanhas/${cid}/perfis/${b.pid}`)).not.toBeNull();

  expect(await campanha(a.page, 'entrarNaCampanha', codigo)).toMatchObject({ ok: false, erro: SEM_MESA });
  expect(await campanha(a.page, 'entrarNaCampanha', resposta.codigo)).toMatchObject({ ok: true, cid });
  expect(await campanha(a.page, 'vincularPersonagem', cid, await fichaLocal(a.page, a.pid))).toEqual({ ok: true });
  expect(await vinculoAtivo(cid, a.pid)).toBe(true);
  await fechar(mestre, a.page, b.page);
});

test('ficha recolocada durante a retirada não fica ativa na mesa', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-recoloca');
  const perfil = await lerDoc(`campanhas/${cid}/perfis/${a.pid}`);
  const lote = await segurar(mestre, '/convites/');
  const retirada = campanha(mestre, 'retirarJogador', cid, a.uid);
  await expect.poll(lote.vistas).toBeGreaterThan(0);
  // As fichas já saíram e a inscrição ainda existe: A recoloca a ficha agora.
  expect(await vinculoAtivo(cid, a.pid)).toBe(false);
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).not.toBeNull();
  await gravarDoc(`campanhas/${cid}/vinculos/${a.pid}`, { ativo: { booleanValue: true } }, ['ativo']);
  await gravarDoc(`campanhas/${cid}/perfis/${a.pid}`, perfil);
  lote.liberar();

  expect(await retirada).toMatchObject({ ok: true });
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).toBeNull();
  expect(await vinculoAtivo(cid, a.pid)).toBe(false);
  expect(await lerDoc(`campanhas/${cid}/perfis/${a.pid}`)).toBeNull();
  expect(await vinculoAtivo(cid, b.pid)).toBe(true);
  await fechar(mestre, a.page, b.page);
});

test('retirada interrompida: o jogador continua na lista e repetir conclui', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-interrompe');
  const lote = await interceptar(mestre, '/convites/', (rota) => rota.abort());
  const falha = await campanha(mestre, 'retirarJogador', cid, a.uid);
  expect(falha).toMatchObject({ ok: false, codigo: 'pendente' });
  expect(lote.vistas()).toBeGreaterThan(0);
  expect(await vinculoAtivo(cid, a.pid)).toBe(false);
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).not.toBeNull();
  expect(await codigoDe(cid)).toBe(codigo);
  expect(await lerDoc(`convites/${codigo}`)).not.toBeNull();

  // Recarregar descarta o lote que o SDK guardava em memória, como fechar o app.
  await mestre.reload();
  await lote.soltar();
  const concluida = await campanha(mestre, 'retirarJogador', cid, a.uid);
  expect(concluida).toEqual({ ok: true, codigo: await codigoDe(cid) });
  expect(concluida.codigo).not.toBe(codigo);
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).toBeNull();
  expect(await lerDoc(`convites/${codigo}`)).toBeNull();

  expect(await campanha(mestre, 'retirarJogador', cid, a.uid)).toEqual({ ok: true, codigo: concluida.codigo });
  expect(await codigoDe(cid)).toBe(concluida.codigo);
  await fechar(mestre, a.page, b.page);
});

/** Segura o lote final e anota os códigos de convite citados em cada lote enviado. */
async function segurarLoteFinal(page) {
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  const codigos = new Set();
  const rota = await interceptar(page, '/convites/', async (r) => {
    const corpo = decodeURIComponent(r.request().postData());
    for (const [, codigo] of corpo.matchAll(/documents\/convites\/([A-HJKMNP-Z2-9]{6})/g)) codigos.add(codigo);
    await porta;
    await r.continue();
  });
  return { ...rota, liberar, codigos: () => [...codigos].sort() };
}

for (const acao of ['trocarCodigo', 'retirarJogador']) {
  test(`${acao} com o lote sem resposta: repetir não dá sucesso nem troca o código outra vez`, async ({ browser }) => {
    const { mestre, cid, codigo, a, b } = await montarMesa(browser, `jog-voo-${acao.toLowerCase()}`);
    const args = acao === 'trocarCodigo' ? [cid] : [cid, a.uid];
    const lote = await segurarLoteFinal(mestre);
    const pendente = { ok: false, codigo: 'pendente', erro: expect.stringContaining('quando a rede voltar') };

    expect(await campanha(mestre, acao, ...args)).toEqual(pendente);
    expect(await campanha(mestre, acao, ...args)).toEqual(pendente);
    expect(lote.vistas()).toBe(1);
    expect(await codigoDe(cid)).toBe(codigo);

    lote.liberar();
    await expect.poll(() => codigoDe(cid)).not.toBe(codigo);
    const novo = await codigoDe(cid);
    // Até aqui saiu um só lote de troca: o convite antigo e o novo.
    expect(lote.codigos()).toEqual([codigo, novo].sort());
    let resposta;
    await expect.poll(async () => { resposta = await campanha(mestre, acao, ...args); return resposta.codigo; })
      .not.toBe('pendente');
    expect(resposta).toEqual({ ok: true, codigo: await codigoDe(cid) });
    if (acao === 'retirarJogador') {
      // Quem já saiu não provoca outra troca.
      expect(resposta.codigo).toBe(novo);
      expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).toBeNull();
    } else {
      // Confirmada a anterior, o pedido é de outro código.
      expect(resposta.codigo).not.toBe(novo);
    }
    await fechar(mestre, a.page, b.page);
  });
}

const PENDENTE = { ok: false, codigo: 'pendente' };

/** Chama a função até ela deixar de responder 'pendente' e devolve a resposta. */
async function quandoConfirmar(page, funcao, ...args) {
  let resposta;
  await expect.poll(async () => { resposta = await campanha(page, funcao, ...args); return resposta.codigo; })
    .not.toBe('pendente');
  return resposta;
}

test('corte de ficha sem resposta: nenhuma ação envia o lote do código', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-corte');
  const troca = await segurarLoteFinal(mestre);
  troca.liberar();
  const corte = await segurar(mestre, '/vinculos/');

  expect(await campanha(mestre, 'retirarJogador', cid, a.uid)).toMatchObject(PENDENTE);
  expect(await campanha(mestre, 'trocarCodigo', cid)).toMatchObject(PENDENTE);
  expect(await campanha(mestre, 'retirarJogador', cid, a.uid)).toMatchObject(PENDENTE);

  corte.liberar();
  await expect.poll(() => vinculoAtivo(cid, a.pid)).toBe(false);
  // Um lote de código enfileirado atrás do corte chegaria logo depois dele.
  await mestre.waitForTimeout(1500);
  expect(troca.codigos()).toEqual([]);
  expect(await codigoDe(cid)).toBe(codigo);
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).not.toBeNull();

  const concluida = await quandoConfirmar(mestre, 'retirarJogador', cid, a.uid);
  expect(concluida).toEqual({ ok: true, codigo: await codigoDe(cid) });
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).toBeNull();
  await fechar(mestre, a.page, b.page);
});

test('segundo corte sem resposta: a retirada conclui e a ação seguinte espera', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-segundo');
  const lote = await segurar(mestre, '/convites/');
  const retirada = campanha(mestre, 'retirarJogador', cid, a.uid);
  await expect.poll(lote.vistas).toBeGreaterThan(0);
  await gravarDoc(`campanhas/${cid}/vinculos/${a.pid}`, { ativo: { booleanValue: true } }, ['ativo']);
  const corte = await segurar(mestre, '/vinculos/');
  lote.liberar();
  const concluida = await retirada;
  expect(concluida).toMatchObject({ ok: true });

  expect(await campanha(mestre, 'trocarCodigo', cid)).toMatchObject(PENDENTE);
  corte.liberar();
  await expect.poll(() => vinculoAtivo(cid, a.pid)).toBe(false);
  await mestre.waitForTimeout(1500);
  expect(await codigoDe(cid)).toBe(concluida.codigo);
  expect(await quandoConfirmar(mestre, 'trocarCodigo', cid)).toMatchObject({ ok: true });
  await fechar(mestre, a.page, b.page);
});

test('duas trocas simultâneas trocam o código uma vez só', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-duplo');
  const lote = await segurarLoteFinal(mestre);
  lote.liberar();
  const respostas = await mestre.evaluate(async (id) => {
    const mod = await import(new URL('./js/campanha.js', location.href).href);
    return Promise.all([mod.trocarCodigo(id), mod.trocarCodigo(id)]);
  }, cid);
  const vigente = await codigoDe(cid);
  expect(respostas.filter((r) => r.ok)).toEqual([{ ok: true, codigo: vigente }]);
  expect(respostas.filter((r) => !r.ok)).toMatchObject([PENDENTE]);
  expect(lote.codigos()).toHaveLength(2);
  await fechar(mestre, a.page, b.page);
});

test('retirada já feita em outro aparelho: a repetição não troca o código de novo', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-doisaparelhos');
  const outro = await abrirComo(browser, 'jog-doisaparelhos-mestre@teste.dev');
  const lote = await segurar(mestre, '/convites/');
  const atrasada = campanha(mestre, 'retirarJogador', cid, a.uid);
  await expect.poll(lote.vistas).toBeGreaterThan(0);
  const feita = await campanha(outro, 'retirarJogador', cid, a.uid);
  expect(feita).toMatchObject({ ok: true });
  lote.liberar();

  expect(await atrasada).toEqual({ ok: true, codigo: feita.codigo });
  expect(await codigoDe(cid)).toBe(feita.codigo);
  await fechar(mestre, a.page, b.page, outro);
});

test('a lista de jogadores só perde o retirado quando o servidor confirma', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-lista');
  await mestre.evaluate(async (id) => {
    const mod = await import(new URL('./js/campanha.js', location.href).href);
    window.__listas = [];
    mod.escutarJogadores(id, (lista) => { window.__listas.push(lista.map((j) => j.uid).sort()); });
  }, cid);
  const atual = () => mestre.evaluate(() => window.__listas.at(-1));
  const ambos = [a.uid, b.uid].sort();
  await expect.poll(atual).toEqual(ambos);

  const lote = await segurar(mestre, '/convites/');
  const retirada = campanha(mestre, 'retirarJogador', cid, a.uid);
  await expect.poll(lote.vistas).toBeGreaterThan(0);
  await mestre.waitForTimeout(1500);
  expect(await atual()).toEqual(ambos);
  lote.liberar();
  expect(await retirada).toMatchObject({ ok: true });
  await expect.poll(atual).toEqual([b.uid]);
  await fechar(mestre, a.page, b.page);
});

test('código trocado em outro aparelho durante a exclusão não deixa convite órfão', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-orfao');
  const outro = await abrirComo(browser, 'jog-orfao-mestre@teste.dev');
  const marca = await segurar(mestre, 'excluindo');
  const exclusao = campanha(mestre, 'excluirCampanha', cid);
  await expect.poll(marca.vistas).toBeGreaterThan(0);
  const troca = await campanha(outro, 'trocarCodigo', cid);
  expect(troca).toMatchObject({ ok: true });
  marca.liberar();

  expect(await exclusao).toEqual({ ok: true });
  expect(await lerDoc(`campanhas/${cid}`)).toBeNull();
  expect(await lerDoc(`convites/${codigo}`)).toBeNull();
  expect(await lerDoc(`convites/${troca.codigo}`)).toBeNull();
  await fechar(mestre, a.page, b.page, outro);
});

test('convite antigo aberto durante a troca: resposta é a de código inexistente', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-antigo');
  const outro = await abrirComo(browser, 'jog-antigo-outro@teste.dev');
  // O convite já foi lido quando a inscrição sai do app.
  const inscricao = await segurar(outro, '/membros/');
  const entrada = campanha(outro, 'entrarNaCampanha', codigo);
  await expect.poll(inscricao.vistas).toBeGreaterThan(0);
  expect(await campanha(mestre, 'trocarCodigo', cid)).toMatchObject({ ok: true });
  inscricao.liberar();

  expect(await entrada).toMatchObject({ ok: false, erro: SEM_MESA });
  expect(await lerDoc(`campanhas/${cid}/membros/${await uidDe(outro)}`)).toBeNull();
  await fechar(mestre, a.page, b.page, outro);
});

test('recusas: o mestre não sai e a mesa em exclusão não muda', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-recusa');
  expect(await campanha(mestre, 'retirarJogador', cid, await uidDe(mestre)))
    .toMatchObject({ ok: false, erro: 'O mestre não pode ser retirado da mesa.' });
  expect(await campanha(a.page, 'retirarJogador', cid, b.uid))
    .toMatchObject({ ok: false, erro: 'Só o mestre faz isso.' });

  await gravarDoc(`campanhas/${cid}`, { excluindo: { booleanValue: true } }, ['excluindo']);
  const emExclusao = { ok: false, erro: 'A mesa está sendo excluída.' };
  expect(await campanha(mestre, 'trocarCodigo', cid)).toMatchObject(emExclusao);
  expect(await campanha(mestre, 'retirarJogador', cid, a.uid)).toMatchObject(emExclusao);
  expect(await codigoDe(cid)).toBe(codigo);
  expect(await vinculoAtivo(cid, a.pid)).toBe(true);
  expect(await vinculoAtivo(cid, b.pid)).toBe(true);
  expect(await lerDoc(`campanhas/${cid}/membros/${a.uid}`)).not.toBeNull();
  await fechar(mestre, a.page, b.page);
});

test('escutas: a lista de jogadores atualiza e só o retirado é avisado', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-escuta');
  await gravarDoc(`campanhas/${cid}/membros/${a.uid}`, { nome: { stringValue: 'Zeca' } }, ['nome']);
  await gravarDoc(`campanhas/${cid}/membros/${b.uid}`, { nome: { stringValue: 'Álvaro' } }, ['nome']);
  await mestre.evaluate(async (id) => {
    const mod = await import(new URL('./js/campanha.js', location.href).href);
    window.__jogadores = null;
    mod.escutarJogadores(id, (lista) => { window.__jogadores = lista; }, (err) => { window.__falha = String(err); });
  }, cid);
  for (const { page } of [a, b]) {
    await page.evaluate(async (id) => {
      const mod = await import(new URL('./js/campanha.js', location.href).href);
      window.__saidas = 0;
      mod.escutarMinhaInscricao(id, () => { window.__saidas += 1; });
    }, cid);
  }
  const jogadores = () => mestre.evaluate(() => window.__jogadores);
  const saidas = (page) => page.evaluate(() => window.__saidas);
  await expect.poll(jogadores).toEqual([{ uid: b.uid, nome: 'Álvaro' }, { uid: a.uid, nome: 'Zeca' }]);
  // Dá tempo de a inscrição existente chegar às escutas antes da saída.
  await a.page.waitForTimeout(1500);
  expect(await saidas(a.page)).toBe(0);

  expect(await campanha(mestre, 'retirarJogador', cid, a.uid)).toMatchObject({ ok: true });
  await expect.poll(jogadores).toEqual([{ uid: b.uid, nome: 'Álvaro' }]);
  await expect.poll(() => saidas(a.page)).toBe(1);
  await a.page.waitForTimeout(1500);
  expect(await saidas(a.page)).toBe(1);
  expect(await saidas(b.page)).toBe(0);
  expect(await mestre.evaluate(() => window.__falha)).toBeUndefined();
  await fechar(mestre, a.page, b.page);
});

// --- Telas ---

const XSS = '<img src=x onerror="window.__xss=1">';

/** Vai à tela da mesa pela rota. */
async function abrirMesa(page, cid) {
  await page.evaluate((id) => { location.hash = `campanha/${id}`; }, cid);
}

/** Junta os erros de script das páginas; a lista deve terminar vazia. */
function vigiarErros(...paginas) {
  const erros = [];
  for (const page of paginas) page.on('pageerror', (e) => erros.push(e.message));
  return erros;
}

/** Troca a área de transferência por `window.__copiado`. */
function vigiarCopia(page) {
  return page.evaluate(() => {
    navigator.clipboard.writeText = async (t) => { window.__copiado = t; };
  });
}

/** Clica no botão de cópia e confere o texto copiado. */
async function copia(page, acao, esperado) {
  await page.evaluate(() => { window.__copiado = ''; });
  await page.locator(`[data-mesa-acao="${acao}"]`).click();
  await expect.poll(() => page.evaluate(() => window.__copiado)).toBe(esperado);
}

/** Confere que nem a página nem o popup aberto rolam na horizontal. */
async function semEstouro(page) {
  const sobras = await page.evaluate(() => [document.documentElement,
    ...document.querySelectorAll('.modal-container')]
    .filter((el) => el.clientWidth).map((el) => el.scrollWidth - el.clientWidth));
  for (const sobra of sobras) expect(sobra).toBeLessThanOrEqual(0);
}

/** Item da lista de jogadores de um uid. */
const item = (page, uid) => page.locator(`#mesa-jogadores button.mesa-jogador[data-uid="${uid}"]`);

/** Título da lista de jogadores. */
const titulo = (page) => page.locator('#mesa-jogadores h3');

/** Inscreve direto no emulador um jogador sem ficha, com o nome dado. */
function inscrever(cid, uid, nome) {
  return gravarDoc(`campanhas/${cid}/membros/${uid}`, {
    papel: { stringValue: 'jogador' }, nome: { stringValue: nome },
  });
}

/** Nomes das fichas de A e B no perfil público, para distingui-los. */
async function nomearFichas(cid, a, b) {
  for (const [jogador, nome] of [[a, 'Elora'], [b, 'Borin']]) {
    await gravarDoc(`campanhas/${cid}/perfis/${jogador.pid}`, { nome: { stringValue: nome } }, ['nome']);
  }
}

/** Abre o popup do jogador e a confirmação da retirada. */
async function pedirRetirada(page, uid) {
  await item(page, uid).click();
  await page.locator('#btn-retirar-jogador').click();
}

test('tela: trocar o código pelo card do convite e copiar o novo', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-tela-codigo');
  const erros = vigiarErros(mestre);
  await abrirMesa(mestre, cid);
  await vigiarCopia(mestre);
  const exibido = mestre.locator('.mesa-codigo');
  await expect(exibido).toHaveText(codigo);

  await mestre.locator('[data-mesa-acao="trocar-codigo"]').click();
  await expect(mestre.locator('#modal-corpo')).toContainText('Os convites já enviados param de valer');
  await semEstouro(mestre);
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await expect(mestre.locator('#modal-overlay')).toBeHidden();
  await expect(exibido).toHaveText(codigo);
  expect(await codigoDe(cid)).toBe(codigo);

  await mestre.locator('[data-mesa-acao="trocar-codigo"]').click();
  await mestre.locator('#btn-confirmar-trocar-codigo').click();
  await expect(exibido).not.toHaveText(codigo);
  await expect(mestre.locator('#modal-overlay')).toBeHidden();
  const novo = await codigoDe(cid);
  await expect(exibido).toHaveText(novo);
  await copia(mestre, 'copiar-codigo', novo);
  await copia(mestre, 'copiar-link', `${SITE}#entrar/${novo}`);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: troca sem resposta esconde o código e desabilita os botões', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-pendente');
  const erros = vigiarErros(mestre);
  await abrirMesa(mestre, cid);
  await expect(mestre.locator('.mesa-codigo')).toBeVisible();
  const lote = await segurar(mestre, '/convites/');
  await mestre.locator('[data-mesa-acao="trocar-codigo"]').click();
  await mestre.locator('#btn-confirmar-trocar-codigo').click();
  await expect(mestre.locator('.mesa-codigo'))
    .toHaveText('Troca em andamento. Reabra a mesa para ver o código.', { timeout: 20_000 });
  for (const acao of ['copiar-codigo', 'copiar-link', 'trocar-codigo']) {
    await expect(mestre.locator(`[data-mesa-acao="${acao}"]`)).toBeDisabled();
  }
  await expect(mestre.locator('#modal-overlay')).toBeHidden();
  await semEstouro(mestre);
  lote.liberar();
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: lista de jogadores no card do convite, com nomes de outras contas', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-lista');
  const erros = vigiarErros(mestre);
  await nomearFichas(cid, a, b);
  for (const j of [a, b]) {
    await gravarDoc(`campanhas/${cid}/membros/${j.uid}`, { nome: { stringValue: 'Ana Souza' } }, ['nome']);
  }
  await inscrever(cid, 'jog-tela-lista-c', XSS);
  await abrirMesa(mestre, cid);

  const lista = mestre.locator('#mesa-jogadores');
  await expect(mestre.locator('.mesa-convite #mesa-jogadores')).toBeVisible();
  await expect(titulo(mestre)).toHaveText('Jogadores (3)');
  await expect(lista.locator('button.mesa-jogador')).toHaveCount(3);
  await expect(item(mestre, a.uid)).toContainText('Ana Souza');
  await expect(item(mestre, a.uid)).toContainText('Elora');
  await expect(item(mestre, b.uid)).toContainText('Ana Souza');
  await expect(item(mestre, b.uid)).toContainText('Borin');
  await expect(item(mestre, 'jog-tela-lista-c')).toContainText(XSS);
  await expect(item(mestre, 'jog-tela-lista-c')).toContainText('Sem ficha');
  await expect(lista.locator('img')).toHaveCount(0);
  await expect(item(mestre, await uidDe(mestre))).toHaveCount(0);
  await semEstouro(mestre);

  await inscrever(cid, 'jog-tela-lista-d', '');
  await expect(titulo(mestre)).toHaveText('Jogadores (4)');
  await expect(item(mestre, 'jog-tela-lista-d').locator('.mesa-jogador-nome')).toHaveText('Jogador');
  // Nome longo sem espaços não estoura a tela nem o popup.
  await inscrever(cid, 'jog-tela-lista-e', 'N'.repeat(90));
  await expect(titulo(mestre)).toHaveText('Jogadores (5)');
  await semEstouro(mestre);
  await item(mestre, 'jog-tela-lista-e').click();
  await semEstouro(mestre);
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await item(mestre, 'jog-tela-lista-c').click();
  await expect(mestre.locator('#modal-titulo')).toHaveText(XSS);
  await semEstouro(mestre);
  await mestre.locator('#btn-retirar-jogador').click();
  await expect(mestre.locator('.sub-modal-overlay')).toContainText(XSS);
  await mestre.locator('.sub-modal-overlay .btn-secondary').click();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  expect(await mestre.evaluate(() => window.__xss)).toBeUndefined();

  // 390 px: a lista fica abaixo dos botões; 1000 px: à direita do código.
  const caixa = (seletor) => mestre.locator(seletor).boundingBox();
  const botoes = await caixa('[data-mesa-acao="trocar-codigo"]');
  expect((await caixa('#mesa-jogadores')).y).toBeGreaterThanOrEqual(botoes.y + botoes.height);
  await mestre.setViewportSize({ width: 1000, height: 800 });
  const [card, codigo, jogadores] = [await caixa('.mesa-convite'), await caixa('.mesa-codigo'),
    await caixa('#mesa-jogadores')];
  expect(jogadores.x).toBeGreaterThanOrEqual(codigo.x + codigo.width);
  expect(jogadores.y).toBeGreaterThanOrEqual(card.y);
  expect(jogadores.y).toBeLessThan(codigo.y + codigo.height);
  await semEstouro(mestre);

  expect((await campanha(mestre, 'criarCampanha', 'Vazia')).ok).toBe(true);
  const vazia = await campanha(mestre, 'criarCampanha', 'Vazia Dois');
  await abrirMesa(mestre, vazia.cid);
  await expect(titulo(mestre)).toHaveText('Jogadores (0)');
  await expect(mestre.locator('#mesa-jogadores')).toContainText('Ninguém entrou ainda.');
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: retirar o jogador pela lista e ver a tela dele avisar', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-retira');
  const erros = vigiarErros(mestre, a.page, b.page);
  await nomearFichas(cid, a, b);
  await gravarDoc(`campanhas/${cid}/membros/${a.uid}`, { nome: { stringValue: 'Ana Souza' } }, ['nome']);
  for (const p of [mestre, a.page, b.page]) await abrirMesa(p, cid);
  await expect(a.page.locator('.mesa-perfil')).toHaveCount(2);
  await expect(b.page.locator('.mesa-perfil')).toHaveCount(2);
  await a.page.locator('[data-mesa-acao="colocar"]').click();
  await expect(a.page.locator('#modal-overlay')).toBeVisible();
  await vigiarCopia(mestre);

  await expect(item(mestre, a.uid)).toContainText('Elora');
  await item(mestre, a.uid).click();
  await expect(mestre.locator('#modal-titulo')).toHaveText('Ana Souza');
  await expect(mestre.locator('#modal-corpo')).toContainText('Elora');
  await semEstouro(mestre);
  await mestre.locator('#btn-retirar-jogador').click();
  const confirma = mestre.locator('.sub-modal-overlay');
  await expect(confirma).toContainText('Ana Souza');
  await expect(confirma).toContainText('Elora');
  await expect(confirma).toContainText('O código de convite será trocado');
  await semEstouro(mestre);
  const antigo = await codigoDe(cid);
  await mestre.locator('#btn-confirmar-retirar-jogador').click();

  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toBeVisible();
  const novo = await codigoDe(cid);
  expect(novo).not.toBe(antigo);
  await expect(mestre.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(mestre.locator('#modal-corpo')).toContainText(novo);
  await expect(mestre.locator('.mesa-codigo')).toHaveText(novo);
  await semEstouro(mestre);
  await copia(mestre, 'copiar-codigo-novo', novo);
  await copia(mestre, 'copiar-link-novo', `${SITE}#entrar/${novo}`);
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await expect(titulo(mestre)).toHaveText('Jogadores (1)');
  await expect(item(mestre, a.uid)).toHaveCount(0);
  await expect(item(mestre, b.uid)).toContainText('Borin');
  await expect(mestre.locator(`.mesa-ficha[data-pid="${a.pid}"]`)).toHaveCount(0);
  await expect(mestre.locator(`.mesa-ficha[data-pid="${b.pid}"]`)).toBeVisible();

  await expect(a.page.locator('#app-content')).toContainText('Você não está mais nesta mesa');
  await expect(a.page.locator('#modal-overlay')).toBeHidden();
  await expect(a.page.locator('#app-content [data-mesa-acao], #app-content [data-ficha-mesa-acao]')).toHaveCount(0);
  await semEstouro(a.page);
  await a.page.locator('#btn-ver-mesas').click();
  await expect(a.page).toHaveURL(/#campanhas$/);
  await expect(a.page.locator('#app-content')).toContainText('Nenhuma mesa ainda');

  await expect(b.page.locator('.mesa-perfil')).toHaveCount(1);
  await expect(b.page.locator('#app-content')).not.toContainText('Você não está mais nesta mesa');
  await expect(b.page.locator('[data-mesa-acao="colocar"]')).toBeVisible();
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: jogador sem rede só é avisado ao reconectar; sem ficha é retirado', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-rede');
  const erros = vigiarErros(mestre, b.page);
  await inscrever(cid, 'jog-tela-rede-c', 'Sem Ficha');
  await abrirMesa(mestre, cid);
  await abrirMesa(b.page, cid);
  await expect(b.page.locator('.mesa-perfil')).toHaveCount(2);
  await b.page.waitForTimeout(1500);
  const aviso = b.page.locator('#app-content');

  await b.page.context().setOffline(true);
  await pedirRetirada(mestre, b.uid);
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toBeVisible();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await b.page.waitForTimeout(2000);
  await expect(aviso).not.toContainText('Você não está mais nesta mesa');
  await b.page.context().setOffline(false);
  await expect(aviso).toContainText('Você não está mais nesta mesa', { timeout: 30_000 });

  await expect(item(mestre, 'jog-tela-rede-c')).toContainText('Sem ficha');
  await pedirRetirada(mestre, 'jog-tela-rede-c');
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toBeVisible();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await expect(item(mestre, 'jog-tela-rede-c')).toHaveCount(0);
  expect(await lerDoc(`campanhas/${cid}/membros/jog-tela-rede-c`)).toBeNull();

  // Popup aberto enquanto o jogador sai por outro aparelho: Retirar conclui sem erro.
  await item(mestre, a.uid).click();
  expect(await campanha(mestre, 'retirarJogador', cid, a.uid)).toMatchObject({ ok: true });
  await expect(item(mestre, a.uid)).toHaveCount(0);
  const vigente = await codigoDe(cid);
  await mestre.locator('#btn-retirar-jogador').click();
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toBeVisible();
  await expect(mestre.locator('#modal-corpo')).toContainText(vigente);
  expect(await codigoDe(cid)).toBe(vigente);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: retirada que falha mantém o jogador na lista e repetir conclui', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-tela-falha');
  const erros = vigiarErros(mestre);
  await abrirMesa(mestre, cid);
  const lote = await interceptar(mestre, '/convites/', (rota) => rota.abort());
  await pedirRetirada(mestre, a.uid);
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await expect(mestre.locator('#toast-container')).toContainText('Sem resposta', { timeout: 20_000 });
  expect(lote.vistas()).toBeGreaterThan(0);
  await expect(item(mestre, a.uid)).toBeVisible();
  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toHaveCount(0);
  expect(await codigoDe(cid)).toBe(codigo);

  // Recarregar descarta o lote que o SDK guardava em memória.
  await mestre.reload();
  await lote.soltar();
  await abrirMesa(mestre, cid);
  await pedirRetirada(mestre, a.uid);
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toBeVisible();
  await expect(item(mestre, a.uid)).toHaveCount(0);
  expect(await codigoDe(cid)).not.toBe(codigo);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

const PENDENTE_NA_TELA = 'Troca em andamento. Reabra a mesa para ver o código.';
const NEUTRO = 'As fichas dele na mesa também saem.';

/** Confere o card do convite no estado pendente. */
async function cardPendente(page) {
  await expect(page.locator('.mesa-codigo')).toHaveText(PENDENTE_NA_TELA, { timeout: 20_000 });
  for (const acao of ['copiar-codigo', 'copiar-link', 'trocar-codigo']) {
    await expect(page.locator(`[data-mesa-acao="${acao}"]`)).toBeDisabled();
  }
}

/** Confere o card do convite com o código dado e os botões ativos. */
async function cardComCodigo(page, codigo) {
  await expect(page.locator('.mesa-codigo')).toHaveText(codigo);
  await expect(page.locator('.mesa-codigo')).not.toHaveClass(/pendente/);
  for (const acao of ['copiar-codigo', 'copiar-link', 'trocar-codigo']) {
    await expect(page.locator(`[data-mesa-acao="${acao}"]`)).toBeEnabled();
  }
}

test('tela: depois de pendente, a repetição que dá certo restaura o card', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-tela-restaura');
  const erros = vigiarErros(mestre);
  await abrirMesa(mestre, cid);
  await vigiarCopia(mestre);
  await expect(item(mestre, a.uid)).toBeVisible();
  const lote = await segurar(mestre, '/convites/');
  await pedirRetirada(mestre, a.uid);
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await cardPendente(mestre);

  // O popup é reaberto com o jogador ainda na lista e confirmado depois do servidor.
  await item(mestre, a.uid).click();
  lote.liberar();
  await expect(item(mestre, a.uid)).toHaveCount(0);
  await mestre.locator('#btn-retirar-jogador').click();
  await mestre.locator('#btn-confirmar-retirar-jogador').click();
  await expect(mestre.locator('[data-mesa-acao="copiar-codigo-novo"]')).toBeVisible();
  await mestre.locator('#modal-acoes .btn-secondary').click();
  const novo = await codigoDe(cid);
  expect(novo).not.toBe(codigo);
  await cardComCodigo(mestre, novo);
  await copia(mestre, 'copiar-codigo', novo);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: mesa reaberta com o lote sem confirmação continua pendente', async ({ browser }) => {
  const { mestre, cid, codigo, a, b } = await montarMesa(browser, 'jog-tela-reabre');
  const erros = vigiarErros(mestre);
  await abrirMesa(mestre, cid);
  await expect(mestre.locator('.mesa-codigo')).toHaveText(codigo);
  const lote = await segurar(mestre, '/convites/');
  await mestre.locator('[data-mesa-acao="trocar-codigo"]').click();
  await mestre.locator('#btn-confirmar-trocar-codigo').click();
  await cardPendente(mestre);

  /** Sai da mesa e volta a ela. */
  const reabrir = async () => {
    await mestre.evaluate(() => { location.hash = 'campanhas'; });
    await expect(mestre.locator('#btn-criar-mesa')).toBeVisible();
    await abrirMesa(mestre, cid);
    await expect(mestre.locator('.mesa-codigo')).toBeVisible();
  };
  await reabrir();
  await cardPendente(mestre);

  lote.liberar();
  await expect.poll(() => codigoDe(cid)).not.toBe(codigo);
  const novo = await codigoDe(cid);
  await expect(async () => {
    await reabrir();
    await expect(mestre.locator('.mesa-codigo')).toHaveText(novo, { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await cardComCodigo(mestre, novo);
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

// O spec serve um campanha.js com a escuta de perfis muda ou com falha.
for (const [caso, corpoDaEscuta, naLista] of [
  ['sem resposta', 'return () => {};', 'Carregando fichas…'],
  ['com falha', "setTimeout(() => aoFalhar?.('falha'), 0); return () => {};", 'fichas não carregadas'],
]) {
  test(`tela: perfis ${caso} não fazem o popup negar as fichas`, async ({ browser }) => {
    const { mestre, cid, a, b } = await montarMesa(browser, `jog-tela-perfis-${caso.slice(0, 3)}`);
    const erros = vigiarErros(mestre);
    const assinatura = 'export function escutarPerfis(cid, aoMudar, aoFalhar) {';
    let trocado = false;
    await mestre.route((url) => url.pathname.endsWith('/js/campanha.js'), async (rota) => {
      const resposta = await rota.fetch();
      const fonte = await resposta.text();
      trocado = fonte.includes(assinatura);
      await rota.fulfill({ response: resposta, body: fonte.replace(assinatura, `${assinatura}\n  ${corpoDaEscuta}`) });
    });
    await mestre.reload();
    await abrirMesa(mestre, cid);
    await expect(item(mestre, a.uid)).toContainText(naLista);
    expect(trocado).toBe(true);

    await item(mestre, a.uid).click();
    await expect(mestre.locator('#modal-corpo')).toContainText(NEUTRO);
    await expect(mestre.locator('#modal-corpo')).not.toContainText('Ainda sem ficha');
    await mestre.locator('#btn-retirar-jogador').click();
    const confirma = mestre.locator('.sub-modal-overlay');
    await expect(confirma).toContainText(NEUTRO);
    await expect(confirma).not.toContainText('Nenhuma ficha');
    expect(erros, erros.join('; ')).toEqual([]);
    await fechar(mestre, a.page, b.page);
  });
}

test('tela: a confirmação usa as fichas do momento em que abre', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-atuais');
  await abrirMesa(mestre, cid);
  await expect(item(mestre, a.uid)).toContainText('Teste de Jogador');
  await item(mestre, a.uid).click();
  await gravarDoc(`campanhas/${cid}/perfis/${a.pid}`, { nome: { stringValue: 'Nome Novo' } }, ['nome']);
  await expect(item(mestre, a.uid)).toContainText('Nome Novo');
  await mestre.locator('#btn-retirar-jogador').click();
  await expect(mestre.locator('.sub-modal-overlay')).toContainText('Nome Novo');
  await fechar(mestre, a.page, b.page);
});

test('tela: jogadores em linhas, com rolagem e nome longo cortado', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-linhas');
  const erros = vigiarErros(mestre);
  const longo = `Maria ${'N'.repeat(84)}`;
  await gravarDoc(`campanhas/${cid}/membros/${a.uid}`, { nome: { stringValue: 'Ana Souza' } }, ['nome']);
  await gravarDoc(`campanhas/${cid}/membros/${b.uid}`, { nome: { stringValue: longo } }, ['nome']);
  for (const n of [1, 2, 3, 4, 5]) await inscrever(cid, `jog-tela-linhas-${n}`, `Nilo ${n}`);
  await inscrever(cid, 'jog-tela-linhas-z', 'Zeca Último');
  await abrirMesa(mestre, cid);
  await expect(titulo(mestre)).toHaveText('Jogadores (8)');
  await expect(item(mestre, a.uid)).toContainText('Teste de Jogador');
  await expect(item(mestre, 'jog-tela-linhas-1').locator('.mesa-jogador-fichas')).toHaveText('Sem ficha');

  const lista = mestre.locator('#mesa-jogadores .mesa-jogadores-lista');
  for (const largura of [320, 390, 820]) {
    await mestre.setViewportSize({ width: largura, height: 844 });
    const linhas = await lista.locator('button.mesa-jogador').evaluateAll((botoes) => botoes.map((el) => {
      const r = el.getBoundingClientRect();
      const [n, f] = [...el.children].map((filho) => filho.getBoundingClientRect());
      return { x: r.x, largura: r.width, altura: r.height, nomeAntes: n.right <= f.left + 1, mesmaLinha: Math.abs((n.y + n.height / 2) - (f.y + f.height / 2)) < 6 };
    }));
    expect(linhas).toHaveLength(8);
    for (const linha of linhas) {
      expect(linha.altura).toBeGreaterThanOrEqual(44);
      // Mesma altura com nome longo ou curto, uma embaixo da outra.
      expect(Math.abs(linha.altura - linhas[0].altura)).toBeLessThanOrEqual(1);
      expect(linha.x).toBeCloseTo(linhas[0].x, 0);
      expect(linha.largura).toBeCloseTo(linhas[0].largura, 0);
      expect(linha.nomeAntes).toBe(true);
      expect(linha.mesmaLinha).toBe(true);
    }
    await semEstouro(mestre);
  }
  const corte = await item(mestre, b.uid).locator('.mesa-jogador-nome')
    .evaluate((el) => ({ cortado: el.scrollWidth > el.clientWidth, estilo: getComputedStyle(el).textOverflow }));
  expect(corte).toEqual({ cortado: true, estilo: 'ellipsis' });
  const rolagem = await lista.evaluate((el) => ({ visivel: el.clientHeight, total: el.scrollHeight }));
  expect(rolagem.visivel).toBeLessThanOrEqual(200);
  expect(rolagem.total).toBeGreaterThan(rolagem.visivel);

  // Teclado: o foco da linha tem contorno.
  await mestre.locator('[data-mesa-acao="trocar-codigo"]').focus();
  await mestre.keyboard.press('Tab');
  const focado = await mestre.evaluate(() => ({ jogador: document.activeElement.classList.contains('mesa-jogador'),
    contorno: getComputedStyle(document.activeElement).outlineStyle }));
  expect(focado).toEqual({ jogador: true, contorno: 'solid' });

  await item(mestre, b.uid).click();
  await expect(mestre.locator('#modal-titulo')).toHaveText(longo);
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await item(mestre, 'jog-tela-linhas-z').click();
  await expect(mestre.locator('#modal-titulo')).toHaveText('Zeca Último');
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});

test('tela: atualização ao vivo mantém o foco e a rolagem da lista de jogadores', async ({ browser }) => {
  const { mestre, cid, a, b } = await montarMesa(browser, 'jog-tela-foco');
  const erros = vigiarErros(mestre);
  await gravarDoc(`campanhas/${cid}/membros/${a.uid}`, { nome: { stringValue: 'Ana' } }, ['nome']);
  for (const n of [1, 2, 3, 4, 5]) await inscrever(cid, `jog-tela-foco-${n}`, `Nilo ${n}`);
  await inscrever(cid, 'jog-tela-foco-z', 'Zeca');
  await abrirMesa(mestre, cid);
  await expect(titulo(mestre)).toHaveText('Jogadores (8)');
  await expect(item(mestre, a.uid)).toContainText('Teste de Jogador');

  const lista = mestre.locator('#mesa-jogadores .mesa-jogadores-lista');
  const rolagem = () => lista.evaluate((el) => el.scrollTop);
  const focado = () => mestre.evaluate(() => document.activeElement.dataset.uid);
  /** Muda o nome da ficha de A no perfil público. */
  const renomearFicha = (nome) => gravarDoc(`campanhas/${cid}/perfis/${a.pid}`, { nome: { stringValue: nome } }, ['nome']);
  const ultimo = item(mestre, 'jog-tela-foco-z');

  // Outra linha mudou: a focada continua sendo o mesmo nó, com o foco, e a lista não volta ao topo.
  await ultimo.focus();
  await ultimo.evaluate((el) => { el.marca = true; });
  const antes = await rolagem();
  expect(antes).toBeGreaterThan(0);
  await renomearFicha('Elora');
  await expect(item(mestre, a.uid)).toContainText('Elora');
  expect(await focado()).toBe('jog-tela-foco-z');
  expect(await ultimo.evaluate((el) => el.marca)).toBe(true);
  expect(await rolagem()).toBe(antes);

  // A própria linha mudou: o foco volta para ela.
  await item(mestre, a.uid).focus();
  const noTopo = await rolagem();
  await renomearFicha('Borin');
  await expect(item(mestre, a.uid)).toContainText('Borin');
  expect(await focado()).toBe(a.uid);
  expect(await rolagem()).toBe(noTopo);

  await item(mestre, a.uid).click();
  await expect(mestre.locator('#modal-corpo')).toContainText('Borin');
  await mestre.locator('#modal-acoes .btn-secondary').click();
  await gravarDoc(`campanhas/${cid}/membros/${b.uid}`, { nome: { stringValue: 'Bia Nova' } }, ['nome']);
  await expect(item(mestre, b.uid)).toContainText('Bia Nova');
  await item(mestre, b.uid).click();
  await expect(mestre.locator('#modal-titulo')).toHaveText('Bia Nova');
  expect(erros, erros.join('; ')).toEqual([]);
  await fechar(mestre, a.page, b.page);
});
