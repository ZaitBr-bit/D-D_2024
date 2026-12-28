// ============================================================
// Fila de sincronização: o que entra na fila DURANTE um envio não pode
// sair dela quando esse envio termina. Usa sync.js e store.js reais; só
// auth.js é trocado por uma nuvem simulada com atraso.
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
export async function salvarPersonagemCloud(p) {
  nuvem.envios.push(p.pv_atual);
  await esperar();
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

registerHooks({
  load(url, contexto, proximo) {
    return url.endsWith('/site/js/auth.js')
      ? { format: 'module', source: AUTH_SIMULADO, shortCircuit: true }
      : proximo(url, contexto);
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
