// ============================================================
// Sincronização das pastas: pastas.js e store.js reais; só auth.js é
// trocado por uma nuvem simulada com atraso.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const ATRASO_MS = 20;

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

const nuvem = { usuario: null, doc: null, envios: [], erro: null };
globalThis.__nuvemPastas = nuvem;

const AUTH_SIMULADO = `
const nuvem = globalThis.__nuvemPastas;
const esperar = () => new Promise((r) => setTimeout(r, ${ATRASO_MS}));
export const getUsuario = () => nuvem.usuario;
export async function buscarPreferencia() {
  await esperar();
  if (nuvem.erro) throw new Error(nuvem.erro);
  return nuvem.doc && JSON.parse(JSON.stringify(nuvem.doc));
}
export async function salvarPreferencia(nome, dados, carimboLido) {
  await esperar();
  if (nuvem.erro) throw new Error(nuvem.erro);
  if (nuvem.travar) {
    nuvem.presos = (nuvem.presos || 0) + 1;
    return new Promise(() => {});
  }
  nuvem.antesDeGravar?.();
  nuvem.antesDeGravar = null;
  if ((nuvem.doc?.atualizado_em ?? '') !== carimboLido) return { gravado: false };
  nuvem.envios.push(dados.pastas.map((p) => p.nome));
  nuvem.doc = JSON.parse(JSON.stringify(dados));
  return { gravado: true };
}
`;

registerHooks({
  load(url, contexto, proximo) {
    return url.endsWith('/site/js/auth.js')
      ? { format: 'module', source: AUTH_SIMULADO, shortCircuit: true }
      : proximo(url, contexto);
  },
});

const pastas = await import('../../../site/js/pastas.js');
const { criarPasta, excluirPasta, renomearPasta } = await import('../../../site/js/regras-pastas.js');

const FICHAS = '[{"id":"p1","nome":"Lyra","atualizado_em":"2026-01-01T00:00:00.000Z"}]';
const FILA = '[{"id":"p1","acao":"salvar"}]';

/** Registro com uma pasta de cada nome e o carimbo dado. */
const registro = (nomes, atualizado_em) => ({
  versao: 1,
  pastas: nomes.map((nome) => ({ id: `id-${nome}`, nome })),
  fichas: {},
  ordem: { criterio: 'nome', invertida: false },
  atualizado_em,
});

/** Espera a condição, em vez de um tempo fixo, que falha com a máquina carregada. */
async function ate(condicao) {
  const limite = Date.now() + 10_000;
  while (!condicao()) {
    if (Date.now() > limite) throw new Error('condição não atendida em 10 s');
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** Nomes das pastas guardadas no aparelho. */
const noAparelho = () => pastas.lerPastas().pastas.map((p) => p.nome);

/** Acrescenta uma pasta pelo caminho real de alteração. */
const nova = (nome) => pastas.alterarPastas((r) => criarPasta(r, nome, `id-${nome}`).registro);

/** Zera aparelho e nuvem, deixando fichas e fila que a sincronização não pode mudar. */
async function preparar({ local = null, conta = null } = {}) {
  await pastas.sincronizarPastas();
  memoria.clear();
  memoria.set('dnd_personagens', FICHAS);
  memoria.set('dnd_sync_queue', FILA);
  if (local) memoria.set('dnd_pastas', JSON.stringify(local));
  Object.assign(nuvem, { usuario: { uid: 'u1' }, doc: conta, envios: [], erro: null, travar: false, antesDeGravar: null });
}

/** Confere que fichas e fila seguem como estavam. */
function fichasIntactas() {
  assert.equal(memoria.get('dnd_personagens'), FICHAS);
  assert.equal(memoria.get('dnd_sync_queue'), FILA);
}

test('primeiro login soma aparelho e conta; sair restaura o que havia antes', async () => {
  await preparar({
    local: registro(['Mesa A'], '2026-01-01T00:00:00.000Z'),
    conta: registro(['Mesa B'], '2026-02-01T00:00:00.000Z'),
  });

  assert.equal(await pastas.sincronizarPastas(), true);
  assert.deepEqual(noAparelho().sort(), ['Mesa A', 'Mesa B']);
  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome).sort(), ['Mesa A', 'Mesa B']);

  pastas.restaurarPastasLocais();
  assert.deepEqual(noAparelho(), ['Mesa A']);
  fichasIntactas();
});

test('depois do primeiro login, a mudança de um lado chega ao outro', async () => {
  await preparar({ conta: registro(['Antiga'], '2026-01-01T00:00:00.000Z') });
  await pastas.sincronizarPastas();

  nuvem.doc = registro(['Da conta'], '2999-01-01T00:00:00.000Z');
  assert.equal(await pastas.sincronizarPastas(), true);
  assert.deepEqual(noAparelho(), ['Da conta']);

  memoria.set('dnd_pastas', JSON.stringify(registro(['Do aparelho'], '3000-01-01T00:00:00.000Z')));
  assert.equal(await pastas.sincronizarPastas(), false);
  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['Do aparelho']);
  fichasIntactas();
});

test('alteração feita durante um envio também sobe', async () => {
  await preparar();
  await pastas.sincronizarPastas();

  nova('Primeira');
  await new Promise((r) => setTimeout(r, ATRASO_MS * 1.5));
  assert.deepEqual(nuvem.envios, [], 'o primeiro envio precisa estar em andamento');
  nova('Segunda');
  await pastas.sincronizarPastas();

  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['Primeira', 'Segunda']);
  fichasIntactas();
});

for (const erro of ['permission-denied', 'sem rede']) {
  test(`${erro}: o registro do aparelho permanece e nada é lançado`, async () => {
    await preparar({ local: registro(['Mesa A'], '2026-01-01T00:00:00.000Z') });
    nuvem.erro = erro;

    nova('Offline');
    assert.equal(await pastas.sincronizarPastas(), false);
    assert.deepEqual(noAparelho(), ['Mesa A', 'Offline']);
    assert.equal(nuvem.doc, null);

    nuvem.erro = null;
    await pastas.sincronizarPastas();
    assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['Mesa A', 'Offline']);
    fichasIntactas();
  });
}

test('sem conta, altera só o aparelho', async () => {
  await preparar();
  nuvem.usuario = null;
  nova('Local');
  assert.equal(await pastas.sincronizarPastas(), false);
  assert.deepEqual(noAparelho(), ['Local']);
  assert.equal(nuvem.doc, null);
  fichasIntactas();
});

/** Entra com a conta atual, altera e sai, deixando o aparelho como antes do login. */
async function entrarAlterarSair(alterar) {
  await pastas.sincronizarPastas();
  if (alterar) { pastas.alterarPastas(alterar); await pastas.sincronizarPastas(); }
  pastas.restaurarPastasLocais();
}

for (const [caso, alterar, esperado] of [
  ['excluir', (r) => excluirPasta(r, 'id-Mesa A'), []],
  ['renomear', (r) => renomearPasta(r, 'id-Mesa A', 'Mesa B').registro, ['Mesa B']],
]) {
  test(`${caso}, sair e entrar de novo não traz a pasta antiga de volta`, async () => {
    await preparar({ local: registro(['Mesa A'], '2026-01-01T00:00:00.000Z') });
    await entrarAlterarSair(alterar);
    await pastas.sincronizarPastas();

    assert.deepEqual(noAparelho(), esperado);
    assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), esperado);
    fichasIntactas();
  });
}

test('registro de versão futura na nuvem não é sobrescrito', async () => {
  const futuro = { versao: 2, grupos: ['x'], atualizado_em: '2030-01-01T00:00:00.000Z' };
  await preparar({ local: registro(['Mesa A'], '2026-01-01T00:00:00.000Z'), conta: futuro });

  await pastas.sincronizarPastas();
  nova('Outra');
  await pastas.sincronizarPastas();

  assert.deepEqual(nuvem.doc, futuro);
  assert.deepEqual(noAparelho(), ['Mesa A', 'Outra']);
});

test('entrar sem nada a somar mantém o carimbo da conta', async () => {
  const conta = registro(['Da conta'], '2026-01-01T00:00:00.000Z');
  await preparar({ conta });
  await pastas.sincronizarPastas();

  assert.equal(pastas.lerPastas().atualizado_em, conta.atualizado_em);
  assert.deepEqual(nuvem.envios, []);
});

test('envio recusado porque a conta mudou no intervalo junta os dois', async () => {
  await preparar();
  await pastas.sincronizarPastas();
  nuvem.antesDeGravar = () => { nuvem.doc = registro(['De outro aparelho'], '2999-01-01T00:00:00.000Z'); };

  nova('Minha');
  await pastas.sincronizarPastas();

  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['De outro aparelho', 'Minha']);
  assert.deepEqual(noAparelho(), ['De outro aparelho', 'Minha']);
});

test('envio preso ao sair da conta não impede a sincronização seguinte', async () => {
  await preparar();
  await pastas.sincronizarPastas();
  nuvem.travar = true;
  nuvem.presos = 0;
  nova('Presa');
  await ate(() => nuvem.presos === 1);

  pastas.restaurarPastasLocais();
  nuvem.travar = false;
  nova('Depois');
  await ate(() => nuvem.doc?.pastas.some((p) => p.nome === 'Depois'));

  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['Depois']);
});

test('aparelho atrasado que só inverte a ordem não apaga a pasta criada em outro', async () => {
  await preparar({ conta: registro(['Antiga'], '2026-01-01T00:00:00.000Z') });
  await pastas.sincronizarPastas();
  // Outro aparelho, com o relógio adiantado, cria uma pasta.
  nuvem.doc = registro(['Antiga', 'Do celular'], '2999-01-01T00:00:00.000Z');

  pastas.alterarPastas((r) => ({ ...r, ordem: { ...r.ordem, invertida: true } }));
  await pastas.sincronizarPastas();

  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['Antiga', 'Do celular']);
  assert.equal(nuvem.doc.ordem.invertida, true);
  assert.deepEqual(noAparelho(), ['Antiga', 'Do celular']);
  fichasIntactas();
});

test('documento ilegível na conta não apaga as pastas do aparelho', async () => {
  await preparar({ conta: registro(['Antiga'], '2026-01-01T00:00:00.000Z') });
  await pastas.sincronizarPastas();
  nuvem.doc = { lixo: true };

  await pastas.sincronizarPastas();

  assert.deepEqual(noAparelho(), ['Antiga']);
  assert.deepEqual(nuvem.doc.pastas.map((p) => p.nome), ['Antiga']);
});
