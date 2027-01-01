// ============================================================
// Rascunho da criação de personagem (site/js/creator/rascunho.js):
// gravar, ler e apagar, com armazenamento normal, cheio e bloqueado.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { RAIZ } from './harness.mjs';

const {
  CHAVE_RASCUNHO, apagarRascunho, gravarRascunho, lerRascunho,
} = await import(pathToFileURL(join(RAIZ, 'site', 'js', 'creator', 'rascunho.js')).href);

/** localStorage em memória; `aceita` decide se o texto cabe. */
function armazenamento(aceita = () => true) {
  const dados = new Map();
  return {
    dados,
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, texto) => {
      if (!aceita(texto)) throw new DOMException('cheio', 'QuotaExceededError');
      dados.set(chave, texto);
    },
    removeItem: (chave) => { dados.delete(chave); },
  };
}

/** Armazenamento que já tem `texto` na chave do rascunho. */
function comTexto(texto) {
  const a = armazenamento();
  a.dados.set(CHAVE_RASCUNHO, texto);
  return a;
}

/** Criação em andamento, com foto. */
function criacao(imagem = 'data:image/jpeg;base64,AAAA') {
  return {
    estado: {
      personagem: { id: 'p1', nome: 'Elandra', classe: 'Mago', especie: 'Elfo', talentos: [], imagem },
      escolhas: { attrMode: 'standard', stdAssign: { forca: 8 }, pericias_classe_sel: ['Arcanismo'] },
    },
    passo: 3,
    visitados: [0, 1, 2, 3],
  };
}

test('a chave é a combinada', () => {
  assert.equal(CHAVE_RASCUNHO, 'dnd_rascunho_criacao');
});

test('ida e volta devolve o mesmo rascunho, e apagar o remove', () => {
  const a = armazenamento();
  assert.equal(gravarRascunho(criacao(), a), true);
  assert.deepEqual(lerRascunho(a), { versao: 1, ...criacao() });
  apagarRascunho(a);
  assert.equal(lerRascunho(a), null);
  assert.equal(a.dados.size, 0);
});

test('sem espaço para a foto, grava sem ela e não altera o personagem', () => {
  const a = armazenamento((texto) => texto.length <= 50_000);
  const original = criacao('x'.repeat(60_000));
  assert.equal(gravarRascunho(original, a), true);
  const lido = lerRascunho(a);
  assert.equal(lido.estado.personagem.imagem, '');
  assert.equal(lido.estado.personagem.nome, 'Elandra');
  assert.equal(original.estado.personagem.imagem.length, 60_000);
});

test('sem armazenamento: gravar devolve false, e ler e apagar não lançam', () => {
  assert.equal(gravarRascunho(criacao(), armazenamento(() => false)), false);
  const lanca = () => { throw new DOMException('bloqueado', 'SecurityError'); };
  const bloqueado = { getItem: lanca, setItem: lanca, removeItem: lanca };
  assert.equal(gravarRascunho(criacao(), bloqueado), false);
  assert.equal(lerRascunho(bloqueado), null);
  assert.doesNotThrow(() => apagarRascunho(bloqueado));
});

test('o armazenamento padrão é localStorage, e o acesso bloqueado a ele não lança', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    const a = armazenamento();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => a });
    assert.equal(gravarRascunho(criacao()), true);
    assert.equal(lerRascunho().passo, 3);
    apagarRascunho();
    assert.equal(a.dados.size, 0);

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true, get: () => { throw new DOMException('bloqueado', 'SecurityError'); },
    });
    assert.equal(gravarRascunho(criacao()), false);
    assert.equal(lerRascunho(), null);
    assert.doesNotThrow(() => apagarRascunho());
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('texto corrompido, outra versão ou rascunho sem classe é ignorado', () => {
  const sem = (mudar) => {
    const r = { versao: 1, ...criacao() };
    mudar(r);
    return JSON.stringify(r);
  };
  const ruins = ['{', 'null', '[]', '"x"', '7', '{"versao":2}', '{"versao":1}',
    sem((r) => { r.versao = 2; }),
    sem((r) => { r.estado = null; }),
    sem((r) => { r.estado.personagem = 'Mago'; }),
    sem((r) => { r.estado.personagem = [1]; }),
    sem((r) => { r.estado.personagem.classe = ''; }),
    sem((r) => { r.estado.personagem.classe = { a: 1 }; })];
  for (const texto of ruins) assert.equal(lerRascunho(comTexto(texto)), null, texto);
});

test('passo, visitados e escolhas de tipo errado são trocados por valores seguros', () => {
  const ler = (campos) => lerRascunho(comTexto(JSON.stringify({ versao: 1, ...criacao(), ...campos })));
  for (const passo of [-1, 7, 2.5, '3', null, undefined]) assert.equal(ler({ passo }).passo, 0, String(passo));
  assert.deepEqual(ler({ visitados: 'abc' }).visitados, []);
  assert.deepEqual(ler({ visitados: [0, 9, '1', null, 2] }).visitados, [0, 2]);

  const { personagem } = criacao().estado;
  assert.deepEqual(ler({ estado: { personagem, escolhas: 'x' } }).estado.escolhas, {});
  assert.deepEqual(ler({
    estado: {
      personagem,
      escolhas: {
        attrMode: 3, stdAssign: [], pbValues: null, pericias_classe_sel: 'Arcanismo', bonus111: [1, 'Força'],
        bonus2: 'Força', manualValores: { forca: 12 }, estranha: 1,
      },
    },
  }).estado.escolhas, { bonus111: ['Força'], bonus2: 'Força', manualValores: { forca: 12 } });
});

test('mapas de atributos aceitam só números finitos, e rolagens só listas de números', () => {
  const X = '<img src=x>';
  const { personagem } = criacao().estado;
  const texto = JSON.stringify({
    versao: 1,
    estado: {
      personagem,
      escolhas: {
        stdAssign: { forca: 0, destreza: X, carisma: null }, pbValues: { forca: 9, destreza: { a: 1 } },
        rolagemValores: { forca: 12, destreza: '12' }, rolagemAssign: { forca: [1] }, manualValores: { forca: X },
        rolagemDados: {
          forca: { total: 12, dados: [1, 4, 4, 4], descartado: 1 },
          destreza: X, constituicao: [X], inteligencia: { dados: X }, sabedoria: { dados: [1, X] }, carisma: null,
        },
      },
    },
    passo: 3,
    visitados: [],
  // Infinity não existe em JSON, mas 1e999 é lido como ele.
  }).replace('"pbValues":{', '"pbValues":{"sabedoria":1e999,');
  assert.deepEqual(lerRascunho(comTexto(texto)).estado.escolhas, {
    stdAssign: { forca: 0 }, pbValues: { forca: 9 }, rolagemValores: { forca: 12 }, rolagemAssign: {}, manualValores: {},
    rolagemDados: { forca: { total: 12, dados: [1, 4, 4, 4], descartado: 1 } },
  });
});
