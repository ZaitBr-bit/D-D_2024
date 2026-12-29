// ============================================================
// compartilhar.js e sync.js reais sobre uma nuvem em memória: troca de conta
// na exclusão, carimbo igual, falha em um código e prazo da leitura.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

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
globalThis.CustomEvent ??= class {};

const nuvem = {};
globalThis.__nuvemTeste = nuvem;

const AUTH_SIMULADO = `
const nuvem = globalThis.__nuvemTeste;
export const getUsuario = () => (nuvem.uid ? { uid: nuvem.uid } : null);
export const iniciarAuth = () => nuvem.inicio;
export const getDb = () => ({});
export async function salvarPersonagemCloud() { return { gravado: true, remoto: null }; }
export async function removerPersonagemCloud() {
  if (!nuvem.uid) return;
  nuvem.lapides++;
  nuvem.aposLapide?.();
}
const recusar = () => { throw Object.assign(new Error('recusado'), { code: 'permission-denied' }); };
const ref = (_db, _colecao, id) => ({ id });
export async function getFirestoreModules() {
  return {
    doc: ref,
    collection: () => ({}),
    where: (campo, _op, valor) => ({ campo, valor }),
    query: (_colecao, ...filtros) => filtros,
    async getDocsFromServer(filtros) {
      if (nuvem.semRegras) recusar();
      nuvem.aoConsultar?.();
      const docs = [...nuvem.docs].filter(([, d]) => filtros.every((f) => d[f.campo] === f.valor));
      return { docs: docs.map(([id, d]) => ({ id, data: () => d })) };
    },
    async runTransaction(_db, fn) {
      /** Só o dono mexe no documento, como nas regras. */
      const conferir = (id) => {
        if (nuvem.falhar.has(id)) throw new Error('falha simulada');
        if (nuvem.semRegras || (nuvem.docs.has(id) && nuvem.docs.get(id).dono_uid !== nuvem.uid)) recusar();
      };
      return fn({
        async get(r) { conferir(r.id); const d = nuvem.docs.get(r.id); return { exists: () => !!d, data: () => d }; },
        set(r, d) { conferir(r.id); nuvem.docs.set(r.id, d); },
        delete(r) { conferir(r.id); nuvem.docs.delete(r.id); },
      });
    },
  };
}
`;

registerHooks({
  load(url, contexto, proximo) {
    return url.endsWith('/site/js/auth.js')
      ? { format: 'module', source: AUTH_SIMULADO, shortCircuit: true }
      : proximo(url, contexto);
  },
});

const compartilhar = await import('../../../site/js/compartilhar.js');
const sync = await import('../../../site/js/sync.js');

const ID = 'ficha-1';
const CARIMBO = '2026-12-01T10:00:00.000Z';
const FICHA = { id: ID, nome: 'Teste', nivel: 1, classe: 'Mago', atributos: {}, pv_atual: 30, atualizado_em: CARIMBO };

/** Espera em milissegundos. */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Entradas que restam na fila de sync. */
const fila = () => JSON.parse(memoria.get('dnd_sync_queue') || '[]');

/** Documento publicado pela conta u1. */
const publicado = (carimbo = CARIMBO, pv = 30) => ({
  tipo: 'ficha', versao: 1, dono_uid: 'u1', ficha_id: ID, ficha: { ...FICHA, pv_atual: pv }, atualizado_em: carimbo,
});

/** Zera aparelho e nuvem; `codigos` entram publicados e anotados no registro. */
function preparar(codigos = ['AAAA']) {
  memoria.clear();
  Object.assign(nuvem, {
    uid: 'u1', inicio: Promise.resolve(), docs: new Map(codigos.map((c) => [c, publicado()])),
    falhar: new Set(), semRegras: false, lapides: 0, aposLapide: null, aoConsultar: null,
  });
  memoria.set('dnd_compartilhadas', JSON.stringify({ uid: 'u1', fichas: { [ID]: codigos } }));
}

/** Põe a exclusão da ficha na fila e processa. */
async function excluirPelaFila() {
  sync.enfileirarRemocao(ID);
  await esperar(20);
}

for (const [caso, novaConta] of [['sair', null], ['trocar de conta', 'u2']]) {
  test(`${caso} entre a lápide e a limpeza mantém a exclusão na fila`, async () => {
    preparar();
    nuvem.aposLapide = () => { nuvem.uid = novaConta; };
    await excluirPelaFila();
    assert.equal(nuvem.lapides, 1);
    assert.equal(fila().length, 1, 'a entrada saiu da fila com o link ainda no ar');
    assert.ok(nuvem.docs.has('AAAA'));

    nuvem.uid = 'u1';
    nuvem.aposLapide = null;
    await sync.processarFilaSync();
    assert.deepEqual(fila(), []);
    assert.equal(nuvem.docs.size, 0);
  });
}

test('trocar de conta durante a limpeza mantém a exclusão na fila', async () => {
  preparar();
  nuvem.aoConsultar = () => { nuvem.uid = 'u2'; };
  await excluirPelaFila();
  assert.equal(fila().length, 1);
  assert.ok(nuvem.docs.has('AAAA'));
});

test('sem as regras novas, a exclusão sai da fila sem erro', async () => {
  preparar();
  nuvem.semRegras = true;
  await excluirPelaFila();
  assert.deepEqual(fila(), []);
  assert.equal(sync.getSyncStatus(), 'ok');
});

test('no envio, carimbo igual regrava e publicada mais nova fica', async () => {
  preparar();
  await compartilhar.aoGravarNaNuvem({ ...FICHA, pv_atual: 12 });
  assert.equal(nuvem.docs.get('AAAA').ficha.pv_atual, 12);
  nuvem.docs.set('AAAA', publicado('2026-12-02T10:00:00.000Z', 7));
  await compartilhar.aoGravarNaNuvem({ ...FICHA, pv_atual: 12 });
  assert.equal(nuvem.docs.get('AAAA').ficha.pv_atual, 7);
});

test('na conferência, carimbo igual não gasta gravação', async () => {
  preparar();
  memoria.set('dnd_personagens', JSON.stringify([{ ...FICHA, pv_atual: 12 }]));
  await compartilhar.conferirCompartilhamentos();
  assert.equal(nuvem.docs.get('AAAA').ficha.pv_atual, 30);
});

test('falha num código não impede os outros', async () => {
  preparar(['AAAA', 'BBBB']);
  nuvem.falhar.add('AAAA');
  await compartilhar.aoGravarNaNuvem({ ...FICHA, pv_atual: 12, atualizado_em: '2026-12-02T10:00:00.000Z' });
  assert.equal(nuvem.docs.get('BBBB').ficha.pv_atual, 12);
});

test('o prazo da leitura cobre o carregamento do Firebase', async (t) => {
  preparar();
  nuvem.inicio = new Promise(() => {});
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let resposta = null;
  compartilhar.lerCompartilhada('ABCDEFGHJKMN').then((r) => { resposta = r; });
  t.mock.timers.tick(10000);
  for (let i = 0; i < 20; i++) await Promise.resolve();
  assert.equal(resposta?.codigo, 'pendente');
});
