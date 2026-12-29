// Regras puras de campanha: convite, papel, resumo da ficha e perfil público.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gerarCodigoConvite, normalizarCodigo, codigoValido, linkDeConvite, papelNaCampanha,
  resumoDoPersonagem, ordenarParaMestre, perfilPublico, semVinculoDeMesa,
} from '../../../site/js/regras-campanha.js';

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// Ficha multiclasse mínima usada nos testes de resumo e perfil.
const multiclasse = () => ({
  id: 'p1', nome: 'Ana', classe: 'Mago', nivel: 8,
  classes: [{ classe: 'Mago', nivel: 5, ordem: 0 }, { classe: 'Paladino', nivel: 3, ordem: 1 }],
  atributos: { forca: 10, destreza: 14, constituicao: 10, inteligencia: 16, sabedoria: 10, carisma: 10 },
  inventario: [], pv_atual: 22, pv_max: 40, condicoes: ['Caído'],
});

test('código gerado tem 6 caracteres do alfabeto, com a fonte injetada ou a padrão', () => {
  assert.equal(gerarCodigoConvite(() => 0), 'AAAAAA');
  assert.equal(gerarCodigoConvite(() => 0.999999), '999999');
  for (let i = 0; i < 50; i++) {
    const c = gerarCodigoConvite();
    assert.equal(c.length, 6);
    assert.ok([...c].every((ch) => ALFABETO.includes(ch)), c);
  }
});

test('código padrão usa crypto.getRandomValues', (t) => {
  const espia = t.mock.method(globalThis.crypto, 'getRandomValues');
  gerarCodigoConvite();
  assert.ok(espia.mock.callCount() > 0);
});

test('normaliza maiúsculas, espaços e hífen', () => {
  assert.equal(normalizarCodigo('abc-d 23'), 'ABCD23');
  assert.equal(normalizarCodigo(undefined), '');
});

test('código com 0, O, 1, I ou L, ou de outro tamanho, é inválido', () => {
  assert.equal(codigoValido('abc-d 23'), true);
  for (const ch of '0O1IL') assert.equal(codigoValido(`ABCD2${ch}`), false, ch);
  assert.equal(codigoValido('ABCD2'), false);
  assert.equal(codigoValido('ABCD234'), false);
  assert.equal(codigoValido(null), false);
});

test('link de convite usa a rota #entrar com o código canônico', () => {
  assert.equal(linkDeConvite('https://x.app/', 'abc-d23'), 'https://x.app/#entrar/ABCD23');
});

test('papel vem de mestre_uid, não da inscrição', () => {
  const campanha = { mestre_uid: 'm' };
  const membros = [{ uid: 'j', papel: 'mestre' }, null];
  assert.equal(papelNaCampanha(campanha, membros, 'm'), 'mestre');
  assert.equal(papelNaCampanha(campanha, membros, 'j'), 'jogador');
  assert.equal(papelNaCampanha(campanha, membros, 'x'), null);
  assert.equal(papelNaCampanha(campanha, 'lixo', 'j'), null);
  assert.equal(papelNaCampanha(null, membros, 'j'), null);
  assert.equal(papelNaCampanha({}, [], undefined), null);
});

test('resumo de multiclasse mostra cada classe e o nível total', () => {
  const r = resumoDoPersonagem(multiclasse());
  assert.equal(r.classe, 'Mago 5 / Paladino 3');
  assert.equal(r.nivel, 8);
  assert.equal(r.nome, 'Ana');
  assert.equal(r.pvAtual, 22);
  assert.deepEqual(r.condicoes, ['Caído']);
});

test('resumo de ficha legada usa classe e nível escalares', () => {
  const r = resumoDoPersonagem({ classe: 'Ladino', nivel: 4 });
  assert.equal(r.classe, 'Ladino 4');
  assert.equal(r.nivel, 4);
});

test('PV máximo usa pv_max_override antes de pv_max', () => {
  assert.equal(resumoDoPersonagem({ pv_max: 24, pv_max_override: 32 }).pvMax, 32);
  assert.equal(resumoDoPersonagem({ pv_max: 24 }).pvMax, 24);
});

test('resumo não altera a ficha', () => {
  const p = multiclasse();
  resumoDoPersonagem(p);
  assert.deepEqual(p, multiclasse());
});

// Formatos que uma ficha de outra pessoa pode trazer.
const hostil = { toString: 1, valueOf: 1 };
const FICHAS_INVALIDAS = [
  null, undefined, 7, 'x', [],
  { classes: [null, 3, 'x'] },
  { classes: 'Mago', classe: {}, nivel: hostil },
  { classes: [{ classe: hostil, nivel: hostil, subclasse: hostil }] },
  { id: hostil, nome: hostil, dono_uid: hostil, pv_atual: hostil, pv_max: hostil, condicoes: [hostil, null] },
  { atributos: 'x', inventario: 'x', talentos: 5, imagem: hostil },
  { inventario: [null], atributos: { destreza: hostil } },
];

test('ficha com formato inesperado não lança', () => {
  for (const [i, p] of FICHAS_INVALIDAS.entries()) {
    assert.doesNotThrow(() => {
      const r = resumoDoPersonagem(p);
      assert.ok([r.nivel, r.pvAtual, r.pvMax].every(Number.isFinite), `ficha ${i}`);
      assert.ok([r.id, r.nome, r.dono_uid, r.classe, ...r.condicoes].every((v) => typeof v === 'string'), `ficha ${i}`);
      perfilPublico(p);
      semVinculoDeMesa(p);
      ordenarParaMestre([r, p]);
    }, `ficha ${i}`);
  }
});

test('mestre vê primeiro a menor fração de PV, depois por nome, sem mutar a lista', () => {
  const lista = [
    { nome: 'Caio', pvAtual: 10, pvMax: 10 },
    { nome: 'Bia', pvAtual: 2, pvMax: 20 },
    null,
    { nome: 'Ana', pvAtual: 0, pvMax: 0 },
  ];
  const copia = [...lista];
  assert.deepEqual(ordenarParaMestre(lista).map((r) => r.nome), ['Bia', 'Ana', 'Caio']);
  assert.deepEqual(lista, copia);
  assert.deepEqual(ordenarParaMestre(undefined), []);
});

test('perfil público tem só nome, classe e imagem', () => {
  const p = { ...multiclasse(), imagem: 'data:image/png;base64,AAAA' };
  assert.deepEqual(perfilPublico(p), {
    nome: 'Ana', classe: 'Mago 5 / Paladino 3', imagem: 'data:image/png;base64,AAAA',
  });
});

test('perfil público descarta imagem que não é data:image/', () => {
  for (const imagem of ['https://x/y.png', 'javascript:alert(1)', 'data:text/html,x', hostil, undefined]) {
    assert.equal(perfilPublico({ imagem }).imagem, '');
  }
});

test('semVinculoDeMesa devolve cópia sem os campos da mesa', () => {
  const p = { id: 'p1', campanha_id: 'c1', mesas_anteriores: ['c0'], nome: 'Ana' };
  assert.deepEqual(semVinculoDeMesa(p), { id: 'p1', nome: 'Ana' });
  assert.equal(p.campanha_id, 'c1');
  assert.deepEqual(p.mesas_anteriores, ['c0']);
});
