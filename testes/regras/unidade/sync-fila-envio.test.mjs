// ============================================================
// Fila de sincronização: o que entra na fila DURANTE um envio não pode
// sair dela quando esse envio termina. Usa sync.js e store.js reais; só
// auth.js (nuvem simulada com atraso) e compartilhar.js são trocados.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const ATRASO_MS = 60;
const ID = 'ficha-teste';

const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => { memoria.set(k, String(v)); },
  removeItem: (k) => { memoria.delete(k); },
};
Object.defineProperty(globalThis, 'navigator', {
  value: { onLine: true, userAgent: 'teste' }, configurable: true,
});

globalThis.window = { addEventListener() {}, dispatchEvent() {} };

const nuvem = { doc: null, envios: [], falhar: 0 };
globalThis.__nuvemTeste = nuvem;

const AUTH_SIMULADO = `
const nuvem = globalThis.__nuvemTeste;
const esperar = () => new Promise((r) => setTimeout(r, ${ATRASO_MS}));
export const getUsuario = () => ({ uid: 'u1' });
export async function salvarPersonagemCloud(p, marca) {
  nuvem.envios.push(p.pv_atual);
  nuvem.marcas?.push(marca?.base ?? null);
  await esperar();
  if (nuvem.conflito) return { conflito: true, remoto: nuvem.conflito };
  if (nuvem.maisNova) return { gravado: false, remoto: nuvem.maisNova };
  if (nuvem.falhar > 0) { nuvem.falhar--; throw new Error('falha simulada'); }
  nuvem.doc = p;
  return { gravado: true, remoto: null };
}
export async function removerPersonagemCloud(id) {
  nuvem.envios.push('remover');
  await esperar();
  const agora = new Date().toISOString();
  nuvem.doc = { id, removido: true, removido_em: agora, atualizado_em: agora };
}
`;

const COMPARTILHAR_SIMULADO = `
const nuvem = globalThis.__nuvemTeste;
export async function conferirCompartilhamentos() { return false; }
export async function aoGravarNaNuvem() {}
export async function aoExcluirNaNuvem() {
  if (nuvem.falharCompartilhada > 0) { nuvem.falharCompartilhada--; throw new Error('falha simulada'); }
}
`;

registerHooks({
  load(url, contexto, proximo) {
    const simulado = url.endsWith('/site/js/auth.js') ? AUTH_SIMULADO
      : url.endsWith('/site/js/compartilhar.js') ? COMPARTILHAR_SIMULADO : null;
    return simulado ? { format: 'module', source: simulado, shortCircuit: true } : proximo(url, contexto);
  },
});

const store = await import('../../../site/js/store.js');
const sync = await import('../../../site/js/sync.js');
const { reconciliar } = await import('../../../site/js/sync-merge.js');

/** Espera em milissegundos. */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Entradas que restam na fila de sync. */
const fila = () => JSON.parse(memoria.get('dnd_sync_queue') || '[]');

/** Zera aparelho e nuvem e salva uma ficha com 30 PV, deixando o envio em andamento. */
async function comEnvioEmAndamento({ falhar = 0 } = {}) {
  memoria.clear();
  Object.assign(nuvem, { doc: null, envios: [], falhar });
  const ficha = store.criarPersonagemVazio();
  Object.assign(ficha, { id: ID, nome: 'Teste', pv_atual: 30 });
  store.salvarPersonagem(ficha);
  await esperar(ATRASO_MS / 4);
  assert.deepEqual(nuvem.envios, [30], 'o primeiro envio precisa estar em andamento');
  assert.equal(nuvem.doc, null, 'o primeiro envio não pode ter terminado');
  return ficha;
}

test('alteração salva durante o envio chega à nuvem', async () => {
  const ficha = await comEnvioEmAndamento();
  const statusVistos = [];
  const cancelar = sync.onSyncStatusChange((s) => statusVistos.push(s));
  ficha.pv_atual = 22;
  store.salvarPersonagem(ficha);
  await esperar(ATRASO_MS * 5);
  cancelar();

  assert.equal(nuvem.doc.pv_atual, 22);
  assert.deepEqual(nuvem.envios, [30, 22]);
  assert.equal(fila().length, 0);
  assert.equal(sync.getSyncStatus(), 'ok');
  assert.ok(!statusVistos.includes('erro'), 'fila com item novo não é falha');
});

test('personagem excluído durante o envio não volta ao reconciliar', async () => {
  await comEnvioEmAndamento();
  store.removerPersonagem(ID);
  await esperar(ATRASO_MS * 5);

  assert.equal(nuvem.doc.removido, true);
  assert.equal(fila().length, 0);
  const { lista } = reconciliar({
    locais: store.listarPersonagens(),
    nuvem: [nuvem.doc],
    idsPendentesRemocao: sync.obterIdsPendentesRemocao(),
  });
  assert.deepEqual(lista, []);
});

test('envio único sai da fila e não é repetido', async () => {
  await comEnvioEmAndamento();
  await esperar(ATRASO_MS * 4);

  assert.deepEqual(nuvem.envios, [30]);
  assert.equal(fila().length, 0);
  assert.equal(sync.getSyncStatus(), 'ok');
});

test('confirmação atrasada não avança a base da cópia restaurada no logout', async () => {
  memoria.clear();
  Object.assign(nuvem, { doc: null, envios: [], falhar: 0, marcas: [] });
  const antigo = '2026-01-01T10:00:00.000Z';
  const ficha = store.criarPersonagemVazio();
  Object.assign(ficha, { id: ID, nome: 'Teste', pv_atual: 30, campanha_id: 'mesa' });
  store.salvarPersonagem(ficha);
  await esperar(ATRASO_MS * 3);
  memoria.set('dnd_personagens_backup', JSON.stringify([{ ...ficha, pv_atual: 35, atualizado_em: antigo }]));
  ficha.pv_atual = 22;
  store.salvarPersonagem(ficha);
  await esperar(ATRASO_MS / 4);

  // Logout com o envio em andamento, seguido de edição na cópia restaurada.
  store.restaurarPersonagensLocais();
  const restaurada = store.getPersonagem(ID);
  restaurada.pv_atual = 34;
  store.salvarPersonagem(restaurada);
  await esperar(ATRASO_MS * 5);

  assert.deepEqual(nuvem.envios, [30, 22, 34]);
  assert.equal(nuvem.marcas.at(-1), antigo);
});

test('conflito de sincronização descarta só o histórico das edições que não subiram', async () => {
  memoria.clear();
  const remoto = { ...store.criarPersonagemVazio(), id: ID, nome: 'Da nuvem' };
  Object.assign(nuvem, { doc: null, envios: [], falhar: 0, marcas: undefined, conflito: remoto });
  const base = '2026-01-01T12:00:00.000Z';
  memoria.set('dnd_sync_base', JSON.stringify({ [ID]: { base, enviados: [] } }));
  memoria.set('campanha_fila_historico', JSON.stringify([
    { id: 'subiu', pid: ID, cid: 'm', versao: base },
    { id: 'descartada', pid: ID, cid: 'm', versao: '2026-01-01T12:00:01.000Z' },
    { id: 'sem-versao', pid: ID, cid: 'm' },
    { id: 'alheia', pid: 'outra', cid: 'm', versao: '2026-01-01T13:00:00.000Z' },
  ]));
  const ficha = store.criarPersonagemVazio();
  Object.assign(ficha, { id: ID, nome: 'Teste' });
  store.salvarPersonagem(ficha);
  await esperar(ATRASO_MS * 4);
  nuvem.conflito = null;

  assert.equal(store.getPersonagem(ID).nome, 'Da nuvem');
  assert.deepEqual(JSON.parse(memoria.get('campanha_fila_historico')).map((e) => e.id), ['subiu', 'alheia']);
});

/** Ficha de mesa guardada sem base, e o carimbo de uma versão mais nova vinda de outro aparelho. */
function fichaDeMesa() {
  memoria.clear();
  Object.assign(nuvem, { doc: null, envios: [], falhar: 0, marcas: undefined });
  const antes = '2026-01-01T10:00:00.000Z';
  const ficha = { ...store.criarPersonagemVazio(), id: ID, nome: 'Teste', pv_atual: 35, atualizado_em: antes,
    campanha_id: 'mesa', campanha_dono: 'u1' };
  memoria.set('dnd_personagens', JSON.stringify([ficha]));
  const remoto = { ...ficha, pv_atual: 20, atualizado_em: '2099-01-01T00:00:00.000Z' };
  return { ficha, remoto, antes };
}

/** Versões das entradas do histórico ainda na fila. */
const historico = () => JSON.parse(memoria.get('campanha_fila_historico') || '[]');

test('envio iniciado antes da edição que volta com a nuvem mais nova é conflito e leva o histórico', async () => {
  const { ficha, remoto } = fichaDeMesa();
  nuvem.maisNova = remoto;
  // Envio da cópia sem edição (abertura da ficha), ainda em andamento quando o jogador edita.
  sync.enfileirarSync(ficha);
  await esperar(ATRASO_MS / 4);
  store.salvarPersonagem({ ...ficha, pv_atual: 30 });
  assert.equal(historico().length, 1);
  await esperar(ATRASO_MS * 5);
  nuvem.maisNova = null;

  assert.equal(store.getPersonagem(ID).pv_atual, 20);
  assert.deepEqual(historico(), []);
  assert.equal(fila().length, 0);
});

test('troca pela nuvem só é conflito com edição não confirmada e carimbo de outro aparelho', () => {
  const { remoto, antes } = fichaDeMesa();
  const entrada = { id: 'a', pid: ID, cid: 'mesa', versao: '2026-01-01T11:00:00.000Z' };
  memoria.set('campanha_fila_historico', JSON.stringify([entrada]));
  assert.equal(sync.resolverSeConflito(ID, remoto), false, 'sem base');
  memoria.set('dnd_sync_base', JSON.stringify({ [ID]: { base: antes, enviados: [remoto.atualizado_em] } }));
  assert.equal(sync.resolverSeConflito(ID, remoto), false, 'envio deste aparelho');
  assert.equal(historico().length, 1);

  memoria.set('dnd_sync_base', JSON.stringify({ [ID]: { base: antes, enviados: [] } }));
  assert.equal(sync.resolverSeConflito(ID, remoto), true);
  assert.equal(store.getPersonagem(ID).pv_atual, 20);
  assert.deepEqual(historico(), []);
});

// Último do arquivo: deixa agendada a nova tentativa de 5 s do sync.js.
test('envio que falha mantém a alteração na fila, sem reenvio imediato', async () => {
  const ficha = await comEnvioEmAndamento({ falhar: 1 });
  ficha.pv_atual = 22;
  store.salvarPersonagem(ficha);
  await esperar(ATRASO_MS * 4);

  assert.deepEqual(nuvem.envios, [30]);
  assert.equal(fila()[0].dados.pv_atual, 22);
  assert.equal(sync.getSyncStatus(), 'erro');
});

test('sem base, conferir conflito não lê a lista de fichas', () => {
  memoria.clear();
  const ler = globalThis.localStorage.getItem;
  const lidas = [];
  globalThis.localStorage.getItem = (k) => { lidas.push(k); return ler(k); };
  try {
    assert.equal(sync.resolverSeConflito(ID, { atualizado_em: new Date().toISOString() }), false);
  } finally {
    globalThis.localStorage.getItem = ler;
  }
  assert.equal(lidas.includes('dnd_personagens'), false);
});

test('nuvem adotada sem conflito descarta o histórico não enviado posterior à base', () => {
  memoria.clear();
  const h = (hora) => `2026-01-01T${hora}:00:00.000Z`;
  memoria.set('dnd_personagens', JSON.stringify([{ id: ID, atualizado_em: h('10') }]));
  memoria.set('dnd_sync_base', JSON.stringify({ [ID]: { base: h('12'), enviados: [] } }));
  memoria.set('campanha_fila_historico', JSON.stringify([
    { id: 'antes', pid: ID, versao: h('11') }, { id: 'depois', pid: ID, versao: h('13') },
  ]));
  assert.equal(sync.resolverSeConflito(ID, { atualizado_em: h('11') }), false);
  assert.deepEqual(JSON.parse(memoria.get('campanha_fila_historico')).map((e) => e.id), ['antes']);
});

test('falha ao gravar a fila não deixa o envio travado', async () => {
  memoria.clear();
  Object.assign(nuvem, { doc: null, envios: [], falhar: 1 });
  const entrada = { id: ID, dados: { id: ID, pv_atual: 7 }, tentativas: 0 };
  memoria.set('dnd_sync_queue', JSON.stringify([entrada]));
  const gravar = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = (k, v) => {
    if (k === 'dnd_sync_queue') throw new Error('sem espaço');
    gravar(k, v);
  };
  try {
    await assert.rejects(sync.processarFilaSync(), /sem espaço/);
  } finally {
    globalThis.localStorage.setItem = gravar;
  }
  await sync.processarFilaSync();
  assert.equal(nuvem.doc?.pv_atual, 7);
});

test('falha ao apagar o compartilhado mantém a exclusão na fila', async () => {
  await comEnvioEmAndamento();
  await esperar(ATRASO_MS * 3);
  nuvem.falharCompartilhada = 1;
  store.removerPersonagem(ID);
  await esperar(ATRASO_MS * 3);
  assert.equal(fila().filter((e) => e.acao === 'remover').length, 1);
  await sync.processarFilaSync();
  assert.deepEqual(fila(), []);
});
