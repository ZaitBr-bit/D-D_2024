// Compartilhamento de ficha (compartilhar.js): documento público, atualização, encerramento e registro local.
import { test, expect } from '@playwright/test';
import { semearPersonagem } from '../helpers.mjs';
import { ATRIBUTOS_REGRAS, clicarBotaoFicha, escolherNoMenu } from './helpers-regras.mjs';
import { SITE, abrirComo, abrirSemConta, chamarAuth, prepararContexto } from './campanha-helpers.mjs';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-dnd/databases/(default)/documents';
const SEMENTE = {
  nome: 'Teste de Partilha', classe: 'Guerreiro', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS,
  pericias_proficientes: ['Atletismo', 'Percepção'],
  pv_max: 35, pv_atual: 35, pv_temporario: 0,
};
/** Commit das transações; o corpo cita o caminho dos documentos gravados. */
const COMMITS = /documents:commit/;
/** Leitura feita dentro das transações. */
const LEITURAS = /documents:batchGet/;
const SEM_FICHA = 'Nenhuma ficha com esse código.';

/** Chama uma função de um módulo do app dentro da página. */
function chamar(page, modulo, funcao, ...args) {
  return page.evaluate(async ([m, f, parametros]) => {
    const mod = await import(new URL(`./js/${m}.js`, location.href).href);
    return mod[f](...parametros);
  }, [modulo, funcao, args]);
}

/** Atalho para as funções de compartilhar.js. */
const compartilhar = (page, funcao, ...args) => chamar(page, 'compartilhar', funcao, ...args);

/** Uid da conta logada na página. */
function uidDe(page) {
  return page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    await auth.iniciarAuth();
    return auth.getUsuario().uid;
  });
}

/** Valor JSON guardado no localStorage da página. */
const local = (page, chave) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) || 'null'), chave);

/** Edita a ficha local e salva, como a tela da ficha faz. */
function editar(page, pid, campos) {
  return page.evaluate(async ([id, novos]) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    store.salvarPersonagem(Object.assign(store.getPersonagem(id), novos));
  }, [pid, campos]);
}

/** Lê um documento direto no emulador, ignorando as regras; null se não existe. */
async function lerDoc(caminho) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, { headers: { Authorization: 'Bearer owner' } });
  return resposta.status === 404 ? null : (await resposta.json()).fields;
}

/** Grava direto no emulador, ignorando as regras. */
async function gravarDoc(caminho, fields) {
  const resposta = await fetch(`${DOCUMENTOS}/${caminho}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }),
  });
  expect(resposta.ok).toBe(true);
}

/** PV da cópia publicada, ou null se ela não existe. */
async function pvPublicado(codigo) {
  const doc = await lerDoc(`compartilhados/${codigo}`);
  return doc ? Number(doc.ficha.mapValue.fields.pv_atual.integerValue) : null;
}

/** Conta nova com uma ficha já compartilhada. */
async function montar(browser, prefixo, extras = {}) {
  const page = await abrirComo(browser, `comp-${prefixo}@teste.dev`);
  const pid = `comp-${prefixo}`;
  await semearPersonagem(page, { ...SEMENTE, ...extras }, pid);
  await expect.poll(() => chamar(page, 'sync', 'envioPendente', pid)).toBe(false);
  const criado = await compartilhar(page, 'compartilharFicha', pid);
  expect(criado).toEqual({ ok: true, codigo: expect.stringMatching(/^[A-HJKMNP-Z2-9]{12}$/) });
  return { page, pid, codigo: criado.codigo };
}

/** Fecha os contextos das páginas dadas. */
async function fechar(...paginas) {
  for (const page of paginas) await page.context().close();
}

/**
 * Atrasa a resposta da primeira leitura transacional da cópia (versão antiga) até `liberar()`.
 * Atrasar o commit pararia as demais operações do SDK na mesma aba.
 */
async function atrasarAtualizacao(page) {
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  let vistas = 0;
  let soltas = 0;
  await page.route(LEITURAS, async (rota) => {
    if (!(rota.request().postData() || '').includes('/compartilhados/')) return rota.fallback();
    vistas += 1;
    if (vistas > 1) return rota.fallback();
    const resposta = await rota.fetch();
    await porta;
    await rota.fulfill({ response: resposta });
    soltas += 1;
  });
  return { liberar, vistas: () => vistas, soltas: () => soltas };
}

test('compartilhar publica a ficha sem anotações nem mesa, e repetir devolve o mesmo código', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'cria', {
    notas: 'segredo', campanha_id: 'mesa-x', campanha_dono: 'outro', mesas_anteriores: ['mesa-y'],
  });
  const doc = await lerDoc(`compartilhados/${codigo}`);
  expect(doc.tipo.stringValue).toBe('ficha');
  expect(doc.ficha_id.stringValue).toBe(pid);
  expect(doc.dono_uid.stringValue).toBe(await uidDe(page));
  const campos = Object.keys(doc.ficha.mapValue.fields);
  for (const fora of ['notas', 'campanha_id', 'campanha_dono', 'mesas_anteriores']) expect(campos).not.toContain(fora);

  expect(await compartilhar(page, 'compartilharFicha', pid)).toEqual({ ok: true, codigo });
  expect(await compartilhar(page, 'codigoDaFicha', pid)).toBe(codigo);
  expect(await compartilhar(page, 'lerCompartilhada', codigo)).toMatchObject({ ok: true, ehMinha: true });
  await fechar(page);
});

test('quem não tem conta lê a ficha e não ganha cópia no aparelho', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'le');
  const leitor = await abrirSemConta(browser);
  const lida = await compartilhar(leitor, 'lerCompartilhada', codigo);
  expect(lida).toMatchObject({ ok: true, ehMinha: false, ficha: { id: pid, nome: SEMENTE.nome } });
  expect(await local(leitor, 'dnd_personagens')).toBeNull();
  for (const invalido of ['ABCDABCDABCD', 'xyz']) {
    expect(await compartilhar(leitor, 'lerCompartilhada', invalido)).toMatchObject({ ok: false, erro: SEM_FICHA });
  }
  expect(await compartilhar(leitor, 'compartilharFicha', pid)).toMatchObject({ ok: false, codigo: 'sem-conta' });
  await fechar(page, leitor);
});

test('editar a original atualiza o documento', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'edita');
  const leitor = await abrirSemConta(browser);
  expect((await compartilhar(leitor, 'lerCompartilhada', codigo)).ficha.pv_atual).toBe(35);
  await editar(page, pid, { pv_atual: 21 });
  await expect.poll(() => pvPublicado(codigo)).toBe(21);
  expect((await compartilhar(leitor, 'lerCompartilhada', codigo)).ficha.pv_atual).toBe(21);
  await fechar(page, leitor);
});

test('duas edições seguidas com a primeira atualização atrasada: fica a segunda', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'ordem');
  const lenta = await atrasarAtualizacao(page);
  await editar(page, pid, { pv_atual: 20 });
  await expect.poll(lenta.vistas).toBe(1);
  await editar(page, pid, { pv_atual: 10 });
  await expect.poll(() => pvPublicado(codigo)).toBe(10);
  lenta.liberar();
  await expect.poll(lenta.soltas).toBe(1);
  await page.waitForTimeout(1500);
  expect(await pvPublicado(codigo)).toBe(10);
  await fechar(page);
});

test('encerrar com atualização em voo: o link continua encerrado', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'encerra');
  const lenta = await atrasarAtualizacao(page);
  await editar(page, pid, { pv_atual: 20 });
  await expect.poll(lenta.vistas).toBe(1);
  expect(await compartilhar(page, 'encerrarCompartilhamento', pid)).toEqual({ ok: true });
  lenta.liberar();
  await expect.poll(lenta.soltas).toBe(1);
  await editar(page, pid, { pv_atual: 10 });
  await expect.poll(() => chamar(page, 'sync', 'envioPendente', pid)).toBe(false);
  await page.waitForTimeout(1500);
  expect(await lerDoc(`compartilhados/${codigo}`)).toBeNull();
  expect((await local(page, 'dnd_compartilhadas')).fichas).toEqual({});
  await fechar(page);
});

test('segundo aparelho recupera o código e a edição dele atualiza o documento', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'aparelho');
  const outro = await abrirComo(browser, 'comp-aparelho@teste.dev');
  // O login já refaz o registro; apagado depois, a chamada direta o recupera.
  await expect.poll(() => compartilhar(outro, 'codigoDaFicha', pid)).toBe(codigo);
  await outro.evaluate(() => localStorage.removeItem('dnd_compartilhadas'));
  expect(await compartilhar(outro, 'codigoDaFicha', pid)).toBe('');
  expect(await compartilhar(outro, 'conferirCompartilhamentos')).toBe(true);
  expect(await compartilhar(outro, 'codigoDaFicha', pid)).toBe(codigo);
  await expect.poll(async () => {
    await chamar(outro, 'conta', 'sincronizarConta');
    return chamar(outro, 'store', 'getPersonagem', pid);
  }).not.toBeNull();
  await editar(outro, pid, { pv_atual: 17 });
  await expect.poll(() => pvPublicado(codigo)).toBe(17);
  await fechar(page, outro);
});

test('falha ao atualizar a cópia não trava a ficha, e a volta da rede republica', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'falha');
  const uid = await uidDe(page);
  let barradas = 0;
  /** Aborta os commits que gravam a cópia compartilhada e conta quantos barrou. */
  const barrar = async (rota) => {
    if (!(rota.request().postData() || '').includes('/compartilhados/')) return rota.fallback();
    barradas += 1;
    return rota.abort();
  };
  await page.route(COMMITS, barrar);
  await editar(page, pid, { pv_atual: 12 });
  await expect.poll(async () => (await lerDoc(`users/${uid}/personagens/${pid}`))?.pv_atual.integerValue).toBe('12');
  await expect.poll(() => barradas).toBeGreaterThan(0);
  expect(await chamar(page, 'sync', 'getSyncStatus')).toBe('ok');
  expect(await pvPublicado(codigo)).toBe(35);

  await page.unroute(COMMITS, barrar);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => pvPublicado(codigo)).toBe(12);
  expect(await chamar(page, 'sync', 'getSyncStatus')).toBe('ok');
  await fechar(page);
});

test('excluir a ficha sem rede apaga o compartilhado ao reconectar', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'exclui');
  const uid = await uidDe(page);
  await page.context().setOffline(true);
  await chamar(page, 'store', 'removerPersonagem', pid);
  expect(await lerDoc(`compartilhados/${codigo}`)).not.toBeNull();
  await page.context().setOffline(false);
  await expect.poll(() => lerDoc(`compartilhados/${codigo}`)).toBeNull();
  await expect.poll(() => local(page, 'dnd_sync_queue')).toEqual([]);
  expect((await lerDoc(`users/${uid}/personagens/${pid}`)).removido.booleanValue).toBe(true);
  expect(await compartilhar(page, 'codigoDaFicha', pid)).toBe('');
  await fechar(page);
});

test('recusa ao apagar o compartilhado não prende a exclusão na fila', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'recusa');
  const alheio = 'ALHE2345ALHE';
  await gravarDoc(`compartilhados/${alheio}`, {
    tipo: { stringValue: 'ficha' }, dono_uid: { stringValue: 'outra-conta' }, ficha_id: { stringValue: pid },
  });
  const uid = await uidDe(page);
  await page.evaluate((registro) => localStorage.setItem('dnd_compartilhadas', JSON.stringify(registro)),
    { uid, fichas: { [pid]: [alheio] } });
  const avisos = [];
  page.on('console', (m) => { if (m.type() === 'warning') avisos.push(m.text()); });
  await chamar(page, 'store', 'removerPersonagem', pid);
  await expect.poll(() => local(page, 'dnd_sync_queue')).toEqual([]);
  // O próprio, fora do registro, sai pela consulta; o alheio fica.
  await expect.poll(() => lerDoc(`compartilhados/${codigo}`)).toBeNull();
  expect(await lerDoc(`compartilhados/${alheio}`)).not.toBeNull();
  expect(avisos.join('\n')).toContain('compartilhamento');
  await fechar(page);
});

test('outra conta no mesmo aparelho não enxerga o código', async ({ browser }) => {
  const { page, pid } = await montar(browser, 'troca');
  await chamarAuth(page, 'logout');
  expect(await compartilhar(page, 'codigoDaFicha', pid)).toBe('');
  await chamarAuth(page, 'entrarNoEmulador', 'comp-troca-outra@teste.dev');
  expect(await compartilhar(page, 'codigoDaFicha', pid)).toBe('');
  await fechar(page);
});

// --- Tela #compartilhada/{codigo} ---

const MULTICLASSE = {
  classe: 'Mago', nivel: 8, pv_max: 47, pv_atual: 31,
  classes: [{ classe: 'Mago', subclasse: '', nivel: 5, ordem: 0 }, { classe: 'Bruxo', subclasse: '', nivel: 3, ordem: 1 }],
};
const NOTA_SECRETA = 'anotacao-que-nao-sai';

/** Abre o link da ficha compartilhada num contexto sem conta. */
const abrirLink = (browser, codigo) => abrirSemConta(browser, `#compartilhada/${codigo}`);

/** Fichas gravadas no aparelho. */
const fichasLocais = async (page) => (await local(page, 'dnd_personagens')) ?? [];

/** Clica em "Salvar uma cópia" e devolve o id da ficha aberta em seguida. */
async function salvarCopia(page) {
  await page.locator('#btn-salvar-copia').click();
  await expect(page).toHaveURL(/#ficha\//);
  return page.url().split('#ficha/')[1];
}

/** Converte um valor JS para o formato tipado da API REST do Firestore. */
function valorFirestore(v) {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(valorFirestore) } };
  if (v && typeof v === 'object') {
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, valorFirestore(x)])) } };
  }
  if (typeof v === 'number') return { integerValue: String(v) };
  return { stringValue: v };
}

/** Semeia um documento compartilhado com a ficha dada, sem passar pelas regras. */
async function semearCompartilhada(codigo, ficha) {
  const documento = {
    tipo: 'ficha', versao: 1, dono_uid: 'outra-conta', ficha_id: ficha.id, ficha,
    atualizado_em: new Date().toISOString(),
  };
  await gravarDoc(`compartilhados/${codigo}`, valorFirestore(documento).mapValue.fields);
}

test('tela: quem não tem conta vê nome, classes e PV, sem as anotações, a 390 px', async ({ browser }) => {
  const { page, codigo } = await montar(browser, 'tela-ve', { ...MULTICLASSE, notas: NOTA_SECRETA });
  const leitor = await abrirLink(browser, codigo);
  const conteudo = leitor.locator('#app-content');
  await expect(conteudo).toContainText(SEMENTE.nome);
  await expect(conteudo).toContainText('Mago 5 / Bruxo 3');
  await expect(conteudo).toContainText('Ficha compartilhada, só para leitura.');
  const folha = leitor.frameLocator('iframe.ficha-leitura').locator('body');
  await expect(folha).toContainText(/PV Atual\s*31\s*PV Max\s*47/);
  await expect(folha).not.toContainText(NOTA_SECRETA);
  await expect(leitor.locator('body')).not.toContainText(NOTA_SECRETA);
  await expect(leitor.locator('#btn-abrir-minha')).toHaveCount(0);
  await expect(leitor.locator('#header-titulo')).toContainText('Ficha compartilhada');
  expect(await leitor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await fichasLocais(leitor)).toEqual([]);
  await fechar(page, leitor);
});

test('tela: ficha em Forma Selvagem aparece com os números da Fera', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'tela-forma', {
    classe: 'Druida', nivel: 6, especie: 'Anão', resistencias: ['Venenoso'],
    atributos: { ...ATRIBUTOS_REGRAS, forca: 8, destreza: 14 },
    recursos: { druida: { forma_selvagem_ativa: true, forma_selvagem_atual: { forma: 'Urso Pardo', horas: 3, pv_temporarios: 6 } } },
  });
  await page.goto(`${SITE}#ficha/${pid}`);
  const caixa = (rotulo) => page.locator('#card-combate .combate-numeros .stat-box')
    .filter({ has: page.locator('.stat-label', { hasText: new RegExp(`^${rotulo}$`) }) }).locator('.stat-value');
  await expect(caixa('CA')).toBeVisible();
  const ca = (await caixa('CA').innerText()).trim();
  const iniciativa = (await caixa('Iniciativa').innerText()).trim();
  const deslocamento = Number.parseFloat(await caixa('Deslocamento').innerText());
  const leitor = await abrirLink(browser, codigo);
  const folha = leitor.frameLocator('iframe.ficha-leitura').locator('body');
  const stat = (rotulo) => folha.locator('.print-stat-box')
    .filter({ has: leitor.frameLocator('iframe.ficha-leitura').locator('.print-stat-label', { hasText: new RegExp(`^${rotulo}$`) }) })
    .locator('.print-stat-value');
  await expect(stat('CA')).toHaveText(`${ca} Fera`);
  await expect(stat('Iniciativa')).toHaveText(`${iniciativa} Fera`);
  await expect(stat('Deslocamento')).toHaveText(new RegExp(`^${deslocamento} m.*Escalada.*Fera$`));
  const forca = folha.locator('.print-attr-box', { hasText: 'Força' });
  await expect(forca.locator('.print-attr-val')).toHaveText(/^17/);
  await expect(forca.locator('.selo-fera')).toHaveText('Fera');
  await expect(folha.locator('.print-defenses', { hasText: 'Venenoso' })).toHaveCount(0);
  await expect(folha).toContainText('Sem efeito em Forma Selvagem');
  await expect(folha).not.toContainText('Fera não encontrada');
  await fechar(page, leitor);
});

test('tela: salvar uma cópia cria ficha independente, e salvar de novo cria outra', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'tela-copia');
  const leitor = await abrirLink(browser, codigo);
  const primeira = await salvarCopia(leitor);
  expect(primeira).not.toBe(pid);
  await expect(leitor.locator('#toast-container')).toContainText('Cópia salva em Personagens.');
  await editar(leitor, primeira, { pv_atual: 3 });
  expect(await pvPublicado(codigo)).toBe(35);
  await leitor.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, codigo);
  const segunda = await salvarCopia(leitor);
  expect(segunda).not.toBe(primeira);
  expect((await fichasLocais(leitor)).map((f) => f.id).sort()).toEqual([primeira, segunda].sort());
  await fechar(page, leitor);
});

test('tela: quem tem conta salva a cópia na própria conta', async ({ browser }) => {
  const { page, codigo } = await montar(browser, 'tela-conta');
  const outra = await abrirComo(browser, 'comp-tela-conta-leitor@teste.dev');
  await outra.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, codigo);
  const id = await salvarCopia(outra);
  const uid = await uidDe(outra);
  await expect.poll(async () => (await lerDoc(`users/${uid}/personagens/${id}`)) !== null).toBe(true);
  await fechar(page, outra);
});

test('tela: o dono vê "Abrir minha ficha", que abre a original', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'tela-dono');
  await page.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, codigo);
  await expect(page.locator('#btn-abrir-minha')).toBeVisible();
  await expect(page.locator('#btn-salvar-copia')).toHaveCount(0);
  await page.locator('#btn-abrir-minha').click();
  await expect(page).toHaveURL(new RegExp(`#ficha/${pid}$`));
  await expect(page.locator('#hp-minus')).toBeAttached();
  await fechar(page);
});

test('tela: código encerrado ou malformado avisa que não há ficha', async ({ browser }) => {
  const { page, pid, codigo } = await montar(browser, 'tela-fim');
  expect(await compartilhar(page, 'encerrarCompartilhamento', pid)).toEqual({ ok: true });
  const leitor = await abrirLink(browser, codigo);
  for (const valor of [codigo, 'xyz']) {
    await leitor.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, valor);
    await expect(leitor.locator('#app-content')).toContainText(SEM_FICHA);
    await expect(leitor.locator('#btn-tentar-novamente')).toHaveCount(0);
    await expect(leitor.locator('#btn-salvar-copia')).toHaveCount(0);
  }
  await fechar(page, leitor);
});

test('tela: sem rede mostra a falta de conexão, e "Tentar de novo" abre a ficha', async ({ browser }) => {
  const { page, codigo } = await montar(browser, 'tela-rede');
  const leitor = await abrirSemConta(browser);
  await expect(leitor.locator('#app-content')).not.toBeEmpty();
  await leitor.context().setOffline(true);
  await leitor.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, codigo);
  await expect(leitor.locator('#app-content')).toContainText('Sem conexão com a nuvem. Tente de novo.');
  await leitor.context().setOffline(false);
  await leitor.locator('#btn-tentar-novamente').click();
  await expect(leitor.locator('#btn-salvar-copia')).toBeVisible();
  await expect(leitor.locator('#app-content')).toContainText(SEMENTE.nome);
  await fechar(page, leitor);
});

test('tela: ficha adulterada não executa nada, e sem atributos vira mensagem', async ({ browser }) => {
  const xss = '<img src=x onerror="window.__x=1">';
  const base = {
    id: 'adulterada', nome: xss, classe: xss, nivel: 3, atributos: ATRIBUTOS_REGRAS,
    inventario: [{ nome: xss, tipo: 'item', quantidade: 1 }],
  };
  await semearCompartilhada('XSSXSSXSSXSS', base);
  const { atributos, ...semAtributos } = base;
  await semearCompartilhada('SEMATRSEMATR', { ...semAtributos, nome: 'Sem atributos', classe: 'Mago' });

  const leitor = await abrirLink(browser, 'XSSXSSXSSXSS');
  const erros = [];
  leitor.on('pageerror', (e) => erros.push(e.message));
  /** Nada da ficha virou elemento ou rodou. */
  const conferirInerte = async () => {
    expect(await leitor.evaluate(() => window.__x)).toBeUndefined();
    await expect(leitor.locator('img[src="x"]')).toHaveCount(0);
  };
  await expect(leitor.locator('#app-content h2')).toContainText(xss);
  await expect(leitor.locator('iframe.ficha-leitura, #app-content [role="alert"]')).toBeVisible();
  await expect(leitor.frameLocator('iframe.ficha-leitura').locator('img[src="x"]')).toHaveCount(0);
  await conferirInerte();
  await salvarCopia(leitor);
  await conferirInerte();
  await leitor.evaluate(() => { location.hash = '#personagens'; });
  await expect(leitor.locator('#app-content')).toContainText(xss);
  await conferirInerte();

  await leitor.evaluate(() => { location.hash = '#compartilhada/SEMATRSEMATR'; });
  await expect(leitor.locator('#app-content')).toContainText('A ficha tem dados inesperados.');
  await expect(leitor.locator('#btn-salvar-copia')).toHaveCount(0);
  expect(erros).toEqual([]);
  await fechar(leitor);
});

test('tela: sair do link para uma ficha própria volta a salvar', async ({ browser }) => {
  const { page, codigo } = await montar(browser, 'tela-sai');
  const leitor = await abrirSemConta(browser);
  await semearPersonagem(leitor, SEMENTE, 'propria');
  // Saída antes da resposta: a ficha que chega depois não é desenhada.
  await leitor.evaluate((c) => {
    location.hash = `#compartilhada/${c}`;
    setTimeout(() => { location.hash = '#personagens'; });
  }, codigo);
  await expect(leitor).toHaveURL(/#personagens$/);
  await compartilhar(leitor, 'lerCompartilhada', codigo);
  await expect(leitor.locator('#app-content')).toContainText(SEMENTE.nome);
  await expect(leitor.locator('#btn-salvar-copia')).toHaveCount(0);
  await leitor.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, codigo);
  await expect(leitor.locator('iframe.ficha-leitura')).toBeVisible();
  await leitor.evaluate(() => { location.hash = '#ficha/propria'; });
  await expect(leitor.locator('#hp-minus')).toBeAttached();
  await clicarBotaoFicha(leitor, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  await leitor.locator('#input-dano-manual').fill('5');
  await leitor.locator('#input-dano-manual').dispatchEvent('change');
  await leitor.locator('#btn-aplicar-dano').click();
  await expect(leitor.locator('#modal-overlay')).toBeHidden();
  await leitor.reload();
  await expect(leitor.locator('#hp-minus')).toBeAttached();
  expect((await fichasLocais(leitor)).find((f) => f.id === 'propria').pv_atual).toBe(30);
  await fechar(page, leitor);
});

const INESPERADA = 'A ficha tem dados inesperados.';

/** Confere a mensagem de ficha inválida, sem a ação de salvar nem o carregamento preso. */
async function conferirRecusada(page) {
  await expect(page.locator('#app-content [role="alert"]')).toHaveText(INESPERADA);
  await expect(page.locator('#btn-salvar-copia')).toHaveCount(0);
  await expect(page.locator('#app-content')).not.toContainText('Carregando');
}

test('tela: objeto ou lista no lugar de texto recusa a ficha', async ({ browser }) => {
  const objeto = { toString: 'x', valueOf: 'x' };
  const base = { id: 'tipo-errado', nome: 'Tipo errado', classe: 'Mago', nivel: 3, atributos: ATRIBUTOS_REGRAS };
  const casos = {
    ESPECEERRADA: { ...base, especie: objeto },
    SUBCASSERRAA: { ...base, classes: [{ classe: 'Mago', subclasse: objeto, nivel: 3, ordem: 0 }] },
    CASSEERRADAA: { ...base, classe: objeto },
  };
  for (const [codigo, ficha] of Object.entries(casos)) await semearCompartilhada(codigo, ficha);
  const leitor = await abrirSemConta(browser);
  const erros = [];
  leitor.on('pageerror', (e) => erros.push(e.message));
  for (const codigo of Object.keys(casos)) {
    await leitor.evaluate(() => { location.hash = '#personagens'; });
    await expect(leitor.locator('#btn-importar')).toBeVisible();
    await leitor.evaluate((c) => { location.hash = `#compartilhada/${c}`; }, codigo);
    await conferirRecusada(leitor);
  }
  expect(erros).toEqual([]);
  await fechar(leitor);
});

/** Abre o link sem conta com uma função de um módulo trocada por outra que lança. */
async function abrirComDefeito(browser, codigo, modulo, assinatura) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await prepararContexto(context);
  await context.route(`**/js/${modulo}.js`, async (rota) => {
    const resposta = await rota.fetch();
    const corpo = await resposta.text();
    expect(corpo).toContain(assinatura);
    await rota.fulfill({ response: resposta, body: corpo.replace(assinatura, `${assinatura} throw new Error('defeito');`) });
  });
  const page = await context.newPage();
  await page.goto(`${SITE}#compartilhada/${codigo}`);
  return page;
}

for (const [parte, modulo, assinatura] of [
  ['o cabeçalho', 'regras-compartilhar', 'export function fichaPublica(p) {'],
  ['a folha de leitura', 'sheet/impressao', 'export async function gerarHtmlImpressao({ paraLeitura = false } = {}) {'],
]) {
  test(`tela: falha ao montar ${parte} vira mensagem, sem salvar cópia`, async ({ browser }) => {
    const codigo = modulo === 'sheet/impressao' ? 'DEFEFQHAAAAA' : 'DEFECABECAAA';
    await semearCompartilhada(codigo, { id: 'defeito', nome: 'Defeito', classe: 'Mago', nivel: 3, atributos: ATRIBUTOS_REGRAS });
    const leitor = await abrirComDefeito(browser, codigo, modulo, assinatura);
    await conferirRecusada(leitor);
    await expect(leitor.locator('#header-titulo')).toContainText('Ficha compartilhada');
    await fechar(leitor);
  });
}

test('tela: nome longo desce o botão para a linha de baixo a 390 px', async ({ browser }) => {
  await semearCompartilhada('NQMENQNGQAAA', {
    id: 'longo', nome: 'Aldebarã Corvonegro das Terras Altas', classe: 'Mago', nivel: 3, atributos: ATRIBUTOS_REGRAS,
  });
  const leitor = await abrirLink(browser, 'NQMENQNGQAAA');
  const nome = await leitor.locator('.compartilhada-nome').boundingBox();
  const botao = await leitor.locator('#btn-salvar-copia').boundingBox();
  expect(botao.y).toBeGreaterThanOrEqual(nome.y + nome.height);
  expect(await leitor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await fechar(leitor);
});

// --- Lista de personagens: popup de compartilhar e "Abrir com código" ---

const FORMATO_EXIBIDO = /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/;

/** Libera a área de transferência sem perder o acesso aos emuladores. */
const liberarCopia = (page) => page.context().grantPermissions(['clipboard-read', 'clipboard-write', 'local-network-access']);

/** Texto da área de transferência. */
const copiado = (page) => page.evaluate(() => navigator.clipboard.readText());

/** Botão do popup de compartilhar pela ação. */
const acaoPopup = (page, acao) => page.locator(`#modal-corpo [data-compartilhar-acao="${acao}"]`);

/** Cartão da ficha na lista. */
const cartao = (page, pid) => page.locator(`.char-card[data-id="${pid}"]`);

/** Vai para a lista de personagens. */
async function irParaLista(page) {
  await page.evaluate(() => { location.hash = '#personagens'; });
  // Lista vazia mostra os botões na tela; com fichas eles ficam no ⋯.
  await expect(page.locator('#app-content :is(#btn-importar, #btn-mais-lista)').first()).toBeVisible();
}

/** Abre o popup de compartilhar pelo botão do cartão. */
async function abrirPopupCompartilhar(page, pid) {
  await escolherNoMenu(page, cartao(page, pid).locator('[data-ficha-menu]'), '[data-ficha-acao="compartilhar"]');
  await expect(page.locator('#modal-overlay')).toBeVisible();
}

/** Fecha o popup pelo "×" do cabeçalho. */
async function fecharPopup(page) {
  await page.locator('#modal-header .modal-fechar').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

/** Conta nova, uma ficha enviada e a lista aberta. */
async function montarLista(browser, prefixo, extras = {}) {
  const page = await abrirComo(browser, `comp-${prefixo}@teste.dev`);
  const pid = `comp-${prefixo}`;
  await semearPersonagem(page, { ...SEMENTE, ...extras }, pid);
  await expect.poll(() => chamar(page, 'sync', 'envioPendente', pid)).toBe(false);
  await irParaLista(page);
  return { page, pid };
}

/** Cria o link pelo popup e devolve o código canônico. */
async function criarLink(page, pid) {
  await abrirPopupCompartilhar(page, pid);
  await acaoPopup(page, 'criar').click();
  const exibido = page.locator('#modal-corpo .mesa-codigo');
  await expect(exibido).toHaveText(FORMATO_EXIBIDO);
  return (await exibido.textContent()).replaceAll('-', '');
}

/** Digita a entrada em "Abrir com código" e confirma pelo botão ou por Enter. */
async function abrirPorCodigo(page, entrada, { enter = false } = {}) {
  const mais = page.locator('#btn-mais-lista');
  if (await mais.count()) await escolherNoMenu(page, mais, '#btn-abrir-codigo');
  else await page.locator('#app-content #btn-abrir-codigo').click();
  const campo = page.locator('#campo-codigo-ficha');
  await campo.fill(entrada);
  if (enter) await campo.press('Enter');
  else await page.locator('#btn-confirmar-codigo').click();
}

test('lista: criar o link marca o cartão, e o link copiado abre a ficha sem conta', async ({ browser }) => {
  const { page, pid } = await montarLista(browser, 'lista-cria');
  await liberarCopia(page);
  await expect(cartao(page, pid).locator('.char-compartilhada')).toHaveCount(0);
  await abrirPopupCompartilhar(page, pid);
  await expect(page.locator('#modal-titulo')).toHaveText(`Compartilhar ${SEMENTE.nome}`);
  await expect(page.locator('#modal-corpo')).toContainText('Quem tiver o link vê a ficha e pode salvar uma cópia. Suas anotações não vão junto.');
  await fecharPopup(page);

  const codigo = await criarLink(page, pid);
  await expect(page.locator('#modal-corpo')).toContainText('A pessoa vê sempre a versão atual.');
  await expect(cartao(page, pid).locator('.char-compartilhada')).toHaveText('Compartilhada');
  await acaoPopup(page, 'copiar-link').click();
  await expect(page.locator('#toast-container')).toContainText('Link copiado.');
  const link = await copiado(page);
  expect(link).toBe(`${SITE}#compartilhada/${codigo}`);
  const leitor = await abrirSemConta(browser, new URL(link).hash);
  await expect(leitor.locator('#app-content')).toContainText(SEMENTE.nome);
  await expect(leitor.locator('#btn-salvar-copia')).toBeVisible();

  // Sem área de transferência, o texto fica no popup para copiar à mão.
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('negado')); });
  await acaoPopup(page, 'copiar-link').click();
  await expect(page.locator('#modal-corpo .mesa-convite-texto')).toHaveText(link);
  await page.reload();
  await expect(cartao(page, pid).locator('.char-compartilhada')).toBeVisible();
  await fechar(page, leitor);
});

test('lista: código copiado em minúsculas e link inteiro abrem a ficha em outra sessão', async ({ browser }) => {
  const { page, pid } = await montarLista(browser, 'lista-codigo');
  await liberarCopia(page);
  const codigo = await criarLink(page, pid);
  await acaoPopup(page, 'copiar-codigo').click();
  await expect(page.locator('#toast-container')).toContainText('Código copiado.');
  const texto = await copiado(page);
  expect(texto).toMatch(FORMATO_EXIBIDO);

  const leitor = await abrirSemConta(browser, '#personagens');
  const entradas = [{ valor: texto.toLowerCase(), enter: false }, { valor: `${SITE}#compartilhada/${codigo}`, enter: true }];
  for (const { valor, enter } of entradas) {
    await irParaLista(leitor);
    await abrirPorCodigo(leitor, valor, { enter });
    await expect(leitor).toHaveURL(new RegExp(`#compartilhada/${codigo}$`));
    await expect(leitor.locator('#modal-overlay')).toBeHidden();
    await expect(leitor.locator('#btn-salvar-copia')).toBeVisible();
  }
  await fechar(page, leitor);
});

test('lista: encerrar pede confirmação, e só confirmar desliga o link', async ({ browser }) => {
  const { page, pid } = await montarLista(browser, 'lista-encerra');
  const codigo = await criarLink(page, pid);
  await acaoPopup(page, 'encerrar').click();
  await expect(page.locator('#modal-corpo')).toContainText('O link para de funcionar. As cópias já salvas continuam com quem salvou.');
  await acaoPopup(page, 'cancelar-encerrar').click();
  await expect(page.locator('#modal-corpo .mesa-codigo')).toBeVisible();
  expect(await lerDoc(`compartilhados/${codigo}`)).not.toBeNull();

  await acaoPopup(page, 'encerrar').click();
  await acaoPopup(page, 'confirmar-encerrar').click();
  await expect(acaoPopup(page, 'criar')).toBeVisible();
  await expect(cartao(page, pid).locator('.char-compartilhada')).toHaveCount(0);
  const leitor = await abrirLink(browser, codigo);
  await expect(leitor.locator('#app-content')).toContainText(SEM_FICHA);
  await fechar(page, leitor);
});

test('lista: sem conta o popup oferece entrar, sem criar link', async ({ browser }) => {
  const page = await abrirSemConta(browser);
  await semearPersonagem(page, SEMENTE, 'sem-conta');
  await irParaLista(page);
  await abrirPopupCompartilhar(page, 'sem-conta');
  await expect(page.locator('#modal-corpo')).toContainText('Entre com sua conta para compartilhar.');
  await expect(acaoPopup(page, 'criar')).toHaveCount(0);
  const janela = page.context().waitForEvent('page');
  await acaoPopup(page, 'entrar').click();
  await (await janela).close();
  await expect(page.locator('#modal-corpo [role="alert"]')).toContainText('Login cancelado.', { timeout: 30_000 });
  await expect(acaoPopup(page, 'entrar')).toBeEnabled();
  await fechar(page);
});

test('lista vazia: "Abrir com código" existe, e código inválido avisa sem fechar', async ({ browser }) => {
  const page = await abrirSemConta(browser, '#personagens');
  await expect(page.locator('#app-content')).toContainText('Nenhum personagem criado');
  await abrirPorCodigo(page, 'xyz');
  await expect(page.locator('#modal-corpo [role="alert"]')).toHaveText(SEM_FICHA);
  await expect(page.locator('#modal-overlay')).toBeVisible();
  await expect(page).toHaveURL(/#personagens$/);
  await fechar(page);
});

test('lista: falha de rede ao criar avisa no popup, e o botão volta a funcionar', async ({ browser }) => {
  const { page, pid } = await montarLista(browser, 'lista-rede');
  await abrirPopupCompartilhar(page, pid);
  await expect(acaoPopup(page, 'criar')).toBeVisible();
  await page.context().setOffline(true);
  await acaoPopup(page, 'criar').click();
  await expect(page.locator('#modal-corpo [role="alert"]')).toHaveText('Sem conexão com a nuvem. Tente de novo.');
  await expect(acaoPopup(page, 'criar')).toBeEnabled();
  await page.context().setOffline(false);
  await acaoPopup(page, 'criar').click();
  await expect(page.locator('#modal-corpo .mesa-codigo')).toHaveText(FORMATO_EXIBIDO);
  await fechar(page);
});

test('lista: resposta que chega com o popup fechado não o reabre', async ({ browser }) => {
  const { page, pid } = await montarLista(browser, 'lista-fechado');
  let liberar;
  const porta = new Promise((r) => { liberar = r; });
  await page.route(COMMITS, async (rota) => {
    if (!(rota.request().postData() || '').includes('/compartilhados/')) return rota.fallback();
    await porta;
    return rota.fallback();
  });
  await abrirPopupCompartilhar(page, pid);
  await acaoPopup(page, 'criar').click();
  await expect(acaoPopup(page, 'criar')).toBeDisabled();
  await fecharPopup(page);
  liberar();
  await expect(cartao(page, pid).locator('.char-compartilhada')).toBeVisible();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await fechar(page);
});

test('lista: a 390 px, com nome longo e pasta, os botões ficam dentro do cartão', async ({ browser }) => {
  const page = await abrirSemConta(browser);
  await semearPersonagem(page, { ...SEMENTE, nome: 'N'.repeat(60) }, 'longo');
  await irParaLista(page);
  await escolherNoMenu(page, page.locator('#btn-mais-lista'), '#btn-nova-pasta');
  await page.locator('#pasta-nome').fill('Campanha');
  await page.locator('#btn-salvar-pasta').click();
  const botoes = cartao(page, 'longo').locator('button');
  await expect(botoes).toHaveCount(1);
  const borda = await cartao(page, 'longo').boundingBox();
  for (const botao of await botoes.all()) {
    const caixa = await botao.boundingBox();
    expect(caixa.x).toBeGreaterThanOrEqual(borda.x);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(borda.x + borda.width);
  }
  // As cinco ações ficam no menu do ⋯, dentro da largura da tela.
  await botoes.click();
  const acoes = page.locator('#modal-corpo .menu-acao');
  await expect(acoes).toHaveCount(5);
  for (const acao of await acoes.all()) {
    const caixa = await acao.boundingBox();
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(390);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await fechar(page);
});

test('lista: copiar depois de o código sumir redesenha o popup em vez de copiar', async ({ browser }) => {
  const { page, pid } = await montarLista(browser, 'lista-sumiu');
  await liberarCopia(page);
  await criarLink(page, pid);
  await page.evaluate(() => navigator.clipboard.writeText('antes'));
  for (const acao of ['copiar-link', 'copiar-codigo']) {
    await page.evaluate(() => localStorage.removeItem('dnd_compartilhadas'));
    await acaoPopup(page, acao).click();
    await expect(acaoPopup(page, 'criar')).toBeVisible();
    expect(await copiado(page)).toBe('antes');
    await expect(page.locator('#toast-container')).not.toContainText('copiado.');
    // Criar de novo reaproveita o link e volta à tela com o código.
    await acaoPopup(page, 'criar').click();
    await expect(page.locator('#modal-corpo .mesa-codigo')).toHaveText(FORMATO_EXIBIDO);
  }
  await fechar(page);
});
