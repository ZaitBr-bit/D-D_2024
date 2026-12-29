// Histórico da mesa: autor das entradas, fila offline, quem lê e exclusão da mesa.
import { test, expect } from '@playwright/test';
import { semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS, clicarBotaoFicha } from './helpers-regras.mjs';
import { SITE, abrirComo } from './campanha-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const SEMENTE = {
  nome: 'Teste de Histórico', classe: 'Guerreiro', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Percepção'], pv_max: 35, pv_atual: 35, pv_temporario: 0,
};
const CARTAO = 'details[data-details-id="historico-mesa"]';
const SAIRAM = 'details[data-details-id="mesa-sairam"]';

/** Chama uma função de um módulo do app dentro da página. */
function chamar(page, modulo, funcao, ...args) {
  return page.evaluate(async ([m, f, parametros]) => {
    const mod = await import(new URL(`./js/${m}.js`, location.href).href);
    return mod[f](...parametros);
  }, [modulo, funcao, args]);
}

/** Atalho para as funções de campanha.js. */
const campanha = (page, funcao, ...args) => chamar(page, 'campanha', funcao, ...args);

/** Ficha guardada no aparelho, ou null. */
function fichaLocal(page, id) {
  return page.evaluate((alvo) => JSON.parse(localStorage.getItem('dnd_personagens') || '[]')
    .find((p) => p.id === alvo) ?? null, id);
}

/** Salva pelo app a ficha local com os campos dados, como uma edição do jogador. */
function editar(page, id, campos) {
  return page.evaluate(async ([alvo, novos]) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    store.salvarPersonagem({ ...store.getPersonagem(alvo), ...novos });
  }, [id, campos]);
}

/** Documentos de uma coleção no emulador, ignorando as regras. */
async function documentos(caminho) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}?pageSize=300`, { headers: { Authorization: 'Bearer owner' } });
  return (await resposta.json()).documents || [];
}

/** Mudanças gravadas no histórico da ficha, uma string `autor: campo antes>depois` por item. */
async function gravadas(cid, pid) {
  return (await documentos(`campanhas/${cid}/vinculos/${pid}/historico`)).flatMap((d) => d.fields.mudancas.arrayValue.values
    .map((v) => v.mapValue.fields)
    .map((m) => `${d.fields.papel.stringValue}: ${m.campo.stringValue} ${m.antes.stringValue}>${m.depois.stringValue}`)).sort();
}

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    await auth.iniciarAuth();
    return auth.getUsuario().uid;
  });
}

/** Fila de histórico ainda não enviada. */
const fila = (page) => page.evaluate(() => localStorage.getItem('campanha_fila_historico') || '[]');

/** Mestre com mesa nova e um jogador com a ficha já nela. */
async function montarMesa(browser, prefixo, campos = {}) {
  const mestre = await abrirComo(browser, `${prefixo}-mestre@teste.dev`);
  const jogador = await abrirComo(browser, `${prefixo}-jogador@teste.dev`);
  const criada = await campanha(mestre, 'criarCampanha', `Mesa ${prefixo}`);
  expect(criada).toMatchObject({ ok: true });
  expect(await campanha(jogador, 'entrarNaCampanha', criada.codigo)).toMatchObject({ ok: true });
  const id = `hist-${prefixo}`;
  await semearPersonagem(jogador, { ...SEMENTE, ...campos }, id);
  expect(await campanha(jogador, 'vincularPersonagem', criada.cid, await fichaLocal(jogador, id))).toEqual({ ok: true });
  return { mestre, jogador, cid: criada.cid, codigo: criada.codigo, id };
}

/** Abre a ficha e espera os controles. */
async function abrirFicha(page, id) {
  await page.goto(`${SITE}#ficha/${id}`);
  await expect(page.locator('#hp-minus')).toBeAttached();
}

/** Aplica dano pelo modal de PV da ficha. */
async function aplicarDano(page, valor) {
  await clicarBotaoFicha(page, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  await page.locator('#input-dano-manual').fill(String(valor));
  await page.locator('#input-dano-manual').dispatchEvent('change');
  await page.locator('#btn-aplicar-dano').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

/** Fecha os contextos das páginas dadas. */
async function fechar(...paginas) {
  for (const page of paginas) await page.context().close();
}

test('alteração do jogador e remoção pelo mestre aparecem com o autor certo, para os dois', async ({ browser }) => {
  const { mestre, jogador, cid, codigo, id } = await montarMesa(browser, 'autor');
  const outro = await abrirComo(browser, 'autor-outro@teste.dev');
  expect(await campanha(outro, 'entrarNaCampanha', codigo)).toMatchObject({ ok: true });

  await abrirFicha(jogador, id);
  const cartao = jogador.locator(CARTAO);
  await expect(cartao).not.toHaveAttribute('open', '');
  await aplicarDano(jogador, 5);
  await cartao.locator('summary').click();
  await expect(cartao).toContainText('PV 35 → 30');
  await expect(cartao).toContainText('Jogador (jogador)');
  await expect(cartao).toContainText('Ficha entrou na mesa');
  // O estado aberto sobrevive ao redesenho da ficha.
  await aplicarDano(jogador, 1);
  await expect(cartao).toHaveAttribute('open', '');

  await mestre.goto(`${SITE}#campanha/${cid}`);
  const ficha = mestre.locator(`.mesa-ficha[data-pid="${id}"]`);
  await ficha.locator('[data-ficha-mesa-acao="historico"]').click();
  await expect(mestre.locator('#modal-corpo')).toContainText('PV 35 → 30');
  await expect(mestre.locator('#modal-corpo')).toContainText('Jogador (jogador)');
  await mestre.locator('#modal-overlay [data-fechar-historico]').click();

  await ficha.locator('[data-ficha-mesa-acao="remover"]').click();
  await mestre.locator('#btn-confirmar-remover').click();
  await expect(ficha).toHaveCount(0);

  const sairam = mestre.locator(SAIRAM);
  await expect(sairam).not.toHaveAttribute('open', '');
  await sairam.locator('summary').click();
  await sairam.locator(`[data-mesa-acao="historico-saida"][data-pid="${id}"]`).click();
  await expect(mestre.locator('#modal-corpo')).toContainText('Ficha saiu da mesa');
  await expect(mestre.locator('#modal-corpo')).toContainText('Mestre (mestre)');

  // Depois da saída o dono ainda vê, inclusive quem a tirou.
  await jogador.goto(`${SITE}#home`);
  await campanha(jogador, 'desvincularSeEncerrada', await fichaLocal(jogador, id));
  await abrirFicha(jogador, id);
  await expect.poll(async () => (await fichaLocal(jogador, id)).campanha_id).toBeUndefined();
  if (!await cartao.getAttribute('open').then((v) => v !== null)) await cartao.locator('summary').click();
  await expect(cartao).toContainText('Mestre (mestre)');
  await expect(cartao).toContainText('PV 35 → 30');

  // O autor gravado é a conta de quem fez a ação.
  const autores = (await documentos(`campanhas/${cid}/vinculos/${id}/historico`))
    .map((d) => `${d.fields.papel.stringValue} ${d.fields.autor_uid.stringValue}`);
  expect([...new Set(autores)].sort()).toEqual([`jogador ${await uidDe(jogador)}`, `mestre ${await uidDe(mestre)}`]);

  const resposta = await campanha(outro, 'listarHistorico', cid, id);
  expect(resposta.ok).toBe(false);
  expect(await campanha(outro, 'listarFichasQueSairam', cid)).toMatchObject({ ok: false });
  await fechar(mestre, jogador, outro);
});

test('alterações offline sobem ao reconectar, uma vez só', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'fila');
  await abrirFicha(jogador, id);
  await jogador.context().setOffline(true);
  await aplicarDano(jogador, 5);
  await jogador.waitForTimeout(3200);
  await aplicarDano(jogador, 2);
  const pendentes = await fila(jogador);
  expect(JSON.parse(pendentes)).toHaveLength(2);

  await jogador.context().setOffline(false);
  await expect.poll(() => fila(jogador), { timeout: 30_000 }).toBe('[]');
  const esperado = ['jogador: Ficha >entrou na mesa', 'jogador: PV 30>28', 'jogador: PV 35>30'];
  await expect.poll(() => gravadas(cid, id)).toEqual(esperado);

  // Reenvio de entrada já gravada (resposta perdida): sai da fila sem duplicar.
  await jogador.evaluate((antigas) => localStorage.setItem('campanha_fila_historico', antigas), pendentes);
  await campanha(jogador, 'processarFilaHistorico', { tudo: true });
  expect(await fila(jogador)).toBe('[]');
  expect(await gravadas(cid, id)).toEqual(esperado);

  // Sair da página envia sem esperar a janela de junção.
  await editar(jogador, id, { pv_atual: 27 });
  await expect.poll(() => jogador.evaluate(() => localStorage.getItem('dnd_sync_queue')), { intervals: [100] }).toBe('[]');
  await jogador.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect.poll(() => fila(jogador), { timeout: 2000 }).toBe('[]');
  expect(await gravadas(cid, id)).toContain('jogador: PV 28>27');
  await fechar(mestre, jogador);
});

test('salvamento sem login espera na fila e sobe com o dono do vínculo; outra conta não envia', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'semlogin');
  await chamar(jogador, 'auth', 'logout');
  await editar(jogador, id, { pv_atual: 20 });
  expect(JSON.parse(await fila(jogador))).toHaveLength(1);

  await chamar(jogador, 'auth', 'entrarNoEmulador', 'semlogin-intruso@teste.dev');
  await campanha(jogador, 'processarFilaHistorico', { tudo: true });
  expect(JSON.parse(await fila(jogador))).toHaveLength(1);
  await editar(jogador, id, { pv_atual: 1 });
  expect(JSON.parse(await fila(jogador))).toHaveLength(1);

  await chamar(jogador, 'auth', 'logout');
  await chamar(jogador, 'auth', 'entrarNoEmulador', 'semlogin-jogador@teste.dev');
  await expect.poll(() => fila(jogador), { timeout: 30_000 }).toBe('[]');
  expect(await gravadas(cid, id)).toContain('jogador: PV 35>20');
  await fechar(mestre, jogador);
});

test('cópia adotada da nuvem, importação e migração de abertura não geram entrada', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'quieta');
  // Ficha sem os campos que as migrações de abertura preenchem.
  await abrirFicha(jogador, id);
  await jogador.evaluate(async (alvo) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    const ficha = store.getPersonagem(alvo);
    store.salvarPersonagem({ ...ficha, pv_atual: 3 }, { preservarCarimbo: true });
    store.substituirPersonagemLocal({ ...ficha, pv_atual: 4 }, alvo);
    store.importarPersonagensDetalhado(JSON.stringify([{ ...ficha, id: `${alvo}-copia`, pv_atual: 5 }]));
  }, id);
  await abrirFicha(jogador, id);
  await jogador.waitForTimeout(3500);
  expect(await fila(jogador)).toBe('[]');
  expect(await gravadas(cid, id)).toEqual(['jogador: Ficha >entrou na mesa']);
  await fechar(mestre, jogador);
});

test('saída pelo dono gera entrada e excluir a mesa apaga o histórico', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'fim');
  expect(await campanha(jogador, 'retirarPersonagem', cid, id)).toEqual({ ok: true });
  expect(await gravadas(cid, id)).toEqual(['jogador: Ficha >entrou na mesa', 'jogador: Ficha >saiu da mesa']);
  expect(await campanha(mestre, 'listarFichasQueSairam', cid)).toMatchObject({ ok: true, fichas: [{ pid: id }] });

  expect(await campanha(mestre, 'excluirCampanha', cid)).toEqual({ ok: true });
  expect(await documentos(`campanhas/${cid}/vinculos/${id}/historico`)).toEqual([]);
  await abrirFicha(jogador, id);
  await jogador.locator(`${CARTAO} summary`).click();
  await expect(jogador.locator(CARTAO)).toContainText('não está disponível');
  await fechar(mestre, jogador);
});

test('carregar mais traz as entradas anteriores; texto de outra pessoa é escapado', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'mais');
  // 104 entradas antigas, direto no emulador; a mais velha com formato hostil.
  await Promise.all(Array.from({ length: 104 }, (_, i) => {
    const em = new Date(Date.UTC(2020, 0, 1, 0, i)).toISOString();
    const fields = {
      autor_uid: { stringValue: 'x' }, autor_nome: { stringValue: '<img src=x onerror="window.__xss=1">' },
      papel: { stringValue: 'jogador' }, em: { stringValue: em },
      mudancas: i === 0 ? { stringValue: 'torto' } : { arrayValue: { values: [{ mapValue: { fields: {
        campo: { stringValue: `<b>antiga ${i}</b>` }, antes: { stringValue: '' }, depois: { stringValue: 'x' },
      } } }] } },
    };
    return fetch(`${DOCUMENTOS}/campanhas/${cid}/vinculos/${id}/historico/h${i}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }),
    });
  }));

  await abrirFicha(jogador, id);
  const cartao = jogador.locator(CARTAO);
  await cartao.locator('summary').click();
  await expect(cartao.locator('.historico-entrada')).toHaveCount(100);
  await cartao.locator('[data-historico-acao="mais"]').click();
  await expect(cartao.locator('.historico-entrada')).toHaveCount(105);
  await expect(cartao.locator('[data-historico-acao="mais"]')).toHaveCount(0);
  await expect(cartao).toContainText('<b>antiga 1</b>');
  expect(await cartao.locator('img, b').count()).toBe(0);
  expect(await jogador.evaluate(() => window.__xss)).toBeUndefined();
  expect(await jogador.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await mestre.goto(`${SITE}#campanha/${cid}`);
  await mestre.locator(`.mesa-ficha[data-pid="${id}"] [data-ficha-mesa-acao="historico"]`).click();
  await expect(mestre.locator('#modal-corpo .historico-entrada')).toHaveCount(100);
  await mestre.locator('#modal-corpo [data-historico-acao="mais"]').click();
  await expect(mestre.locator('#modal-corpo .historico-entrada')).toHaveCount(105);
  await fechar(mestre, jogador);
});

test('ficha removida: o que o jogador edita depois não chega ao antigo mestre', async ({ browser }) => {
  for (const offline of [false, true]) {
    const prefixo = offline ? 'tarde-off' : 'tarde';
    const { mestre, jogador, cid, id } = await montarMesa(browser, prefixo);
    await abrirFicha(jogador, id);
    if (offline) {
      await jogador.context().setOffline(true);
      await aplicarDano(jogador, 3);
    }
    expect(await campanha(mestre, 'retirarPersonagem', cid, id)).toEqual({ ok: true });
    const antes = await gravadas(cid, id);
    if (offline) await jogador.context().setOffline(false);
    else await aplicarDano(jogador, 3);

    // A recusa descarta a fila na hora e a ficha se desvincula sozinha.
    await expect.poll(() => fila(jogador), { timeout: 30_000 }).toBe('[]');
    await expect.poll(async () => (await fichaLocal(jogador, id)).campanha_id, { timeout: 30_000 }).toBeUndefined();
    expect(await gravadas(cid, id)).toEqual(antes);
    const lido = await campanha(mestre, 'listarHistorico', cid, id);
    expect(lido.entradas.flatMap((e) => e.mudancas.map((m) => m.campo))).toEqual(['Ficha', 'Ficha']);
    await fechar(mestre, jogador);
  }
});

test('entrada que a nuvem não aceita sai da fila sem segurar as outras', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'invalida');
  await editar(jogador, id, { pv_atual: 30 });
  await jogador.evaluate(() => {
    const boas = JSON.parse(localStorage.getItem('campanha_fila_historico'));
    // Lista dentro de lista é recusada pelo Firestore como argumento inválido.
    const ruim = { ...boas[0], id: 'entrada-invalida', mudancas: [[1]] };
    localStorage.setItem('campanha_fila_historico', JSON.stringify([ruim, ...boas]));
  });
  await campanha(jogador, 'processarFilaHistorico', { tudo: true });
  await expect.poll(() => fila(jogador)).toBe('[]');
  expect(await gravadas(cid, id)).toContain('jogador: PV 35>30');
  await fechar(mestre, jogador);
});

test('falha na página seguinte mantém as entradas e permite tentar de novo', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'pagina');
  await Promise.all(Array.from({ length: 100 }, (_, i) => fetch(`${DOCUMENTOS}/campanhas/${cid}/vinculos/${id}/historico/h${i}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { em: { stringValue: new Date(Date.UTC(2020, 0, 1, 0, i)).toISOString() } } }),
  })));
  await abrirFicha(jogador, id);
  await mestre.goto(`${SITE}#campanha/${cid}`);
  for (const [page, raiz] of [[jogador, jogador.locator(CARTAO)], [mestre, mestre.locator('#modal-corpo')]]) {
    if (page === jogador) await raiz.locator('summary').click();
    else await page.locator(`.mesa-ficha[data-pid="${id}"] [data-ficha-mesa-acao="historico"]`).click();
    await expect(raiz.locator('.historico-entrada')).toHaveCount(100);
    await page.context().setOffline(true);
    await raiz.locator('[data-historico-acao="mais"]').click();
    await expect(raiz).toContainText('Sem conexão');
    await expect(raiz.locator('.historico-entrada')).toHaveCount(100);
    await page.context().setOffline(false);
    await raiz.locator('[data-historico-acao="mais"]').click();
    await expect(raiz.locator('.historico-entrada')).toHaveCount(101);
    await expect(raiz).not.toContainText('Sem conexão');
  }
  await fechar(mestre, jogador);
});

test('edição offline descartada por conflito não vira entrada no histórico', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'conflito');
  await expect.poll(() => jogador.evaluate(() => localStorage.getItem('dnd_sync_queue'))).toBe('[]');
  // Segundo aparelho da mesma conta, com a cópia atual da ficha.
  const outro = await abrirComo(browser, 'conflito-jogador@teste.dev');
  const copia = await fichaLocal(jogador, id);
  await outro.evaluate((ficha) => localStorage.setItem('dnd_personagens', JSON.stringify([ficha])), copia);
  await abrirFicha(jogador, id);

  await jogador.context().setOffline(true);
  await aplicarDano(jogador, 5);
  // A janela de junção fecha antes da volta da rede.
  await jogador.waitForTimeout(3200);
  await editar(outro, id, { pv_atual: 20 });
  await expect.poll(() => gravadas(cid, id)).toContain('jogador: PV 35>20');

  await jogador.context().setOffline(false);
  await expect.poll(async () => (await fichaLocal(jogador, id)).pv_atual, { timeout: 30_000 }).toBe(20);
  await expect.poll(() => fila(jogador), { timeout: 30_000 }).toBe('[]');
  // Tempo para um envio atrasado aparecer na nuvem.
  await jogador.waitForTimeout(3500);
  expect(await gravadas(cid, id)).toEqual(['jogador: Ficha >entrou na mesa', 'jogador: PV 35>20']);
  await fechar(mestre, jogador, outro);
});

test('entrada espera a ficha subir, mas não fica presa se a confirmação nunca vier', async ({ browser }) => {
  const { mestre, jogador, cid, id } = await montarMesa(browser, 'presa');
  await expect.poll(() => jogador.evaluate(() => localStorage.getItem('dnd_sync_queue'))).toBe('[]');
  /** Põe na fila uma entrada criada há `idade` ms, com a ficha ainda sem confirmação. */
  const enfileirar = (idade) => jogador.evaluate(([pid, mesa, ms]) => {
    const dono = JSON.parse(localStorage.getItem('dnd_personagens')).find((p) => p.id === pid).campanha_dono;
    const agora = new Date().toISOString();
    localStorage.setItem('dnd_sync_base', JSON.stringify({ [pid]: { base: agora, enviados: [] } }));
    localStorage.setItem('campanha_fila_historico', JSON.stringify([{
      id: 'entrada-presa', cid: mesa, pid, dono, em: agora, versao: agora, criada: Date.now() - ms,
      mudancas: [{ campo: 'PV', antes: '35', depois: '34' }],
    }]));
  }, [id, cid, idade]);

  await enfileirar(5000);
  await campanha(jogador, 'processarFilaHistorico', { tudo: true });
  expect(JSON.parse(await fila(jogador))).toHaveLength(1);
  await enfileirar(25 * 3600 * 1000);
  await campanha(jogador, 'processarFilaHistorico');
  await expect.poll(() => fila(jogador)).toBe('[]');
  expect(await gravadas(cid, id)).toContain('jogador: PV 35>34');
  await fechar(mestre, jogador);
});

test('abrir a ficha ou a inicial com a nuvem mudada por fora descarta o histórico não enviado', async ({ browser }) => {
  for (const destino of ['ficha', 'home']) {
    const { mestre, jogador, cid, id } = await montarMesa(browser, `troca-${destino}`);
    await expect.poll(() => jogador.evaluate(() => localStorage.getItem('dnd_sync_queue'))).toBe('[]');
    const outro = await abrirComo(browser, `troca-${destino}-jogador@teste.dev`);
    const copia = await fichaLocal(jogador, id);
    await outro.evaluate((ficha) => localStorage.setItem('dnd_personagens', JSON.stringify([ficha])), copia);
    await abrirFicha(jogador, id);
    await jogador.goto(`${SITE}#rota-neutra`);

    await jogador.context().setOffline(true);
    await editar(jogador, id, { pv_atual: 30 });
    // Sem a fila de envio, só a troca pela nuvem pode perceber o conflito.
    await jogador.evaluate(() => localStorage.setItem('dnd_sync_queue', '[]'));
    await editar(outro, id, { pv_atual: 20 });
    await expect.poll(() => gravadas(cid, id)).toContain('jogador: PV 35>20');
    await jogador.context().setOffline(false);
    expect(JSON.parse(await fila(jogador))).toHaveLength(1);

    await jogador.goto(`${SITE}#${destino === 'ficha' ? `ficha/${id}` : 'home'}`);
    await expect.poll(async () => (await fichaLocal(jogador, id)).pv_atual).toBe(20);
    expect(await fila(jogador)).toBe('[]');
    await campanha(jogador, 'processarFilaHistorico', { tudo: true });
    expect(await gravadas(cid, id)).toEqual(['jogador: Ficha >entrou na mesa', 'jogador: PV 35>20']);
    await fechar(mestre, jogador, outro);
  }
});
