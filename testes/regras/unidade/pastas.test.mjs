// ============================================================
// Pastas de fichas (issue #137): regra pura de criar, mover, ordenar,
// agrupar e juntar registros.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
// utils.js, alcançado pelos imports da regra, escreve em `window` ao carregar.
globalThis.window = globalThis;
const {
  registroVazio, normalizarRegistro, criarPasta, renomearPasta, excluirPasta,
  moverFicha, esquecerFicha, moverPastaPara, ordenarFichas, agrupar,
  somarRegistros, juntarRegistros,
} = await import('../../../site/js/regras-pastas.js');

/** Registro com as pastas pedidas, na ordem. */
function comPastas(...nomes) {
  return nomes.reduce((reg, nome) => criarPasta(reg, nome, `id-${nome}`).registro, registroVazio());
}

const nomesDe = (lista) => lista.map((x) => x.nome);

test('criar pasta valida o nome e não muta o registro recebido', () => {
  const base = comPastas('Mesa');
  const antes = JSON.stringify(base);
  assert.ok(criarPasta(base, '   ', 'x').erro);
  assert.ok(criarPasta(base, 'a'.repeat(41), 'x').erro);
  assert.ok(criarPasta(base, 'mésa', 'x').erro, 'repetido ignorando maiúsculas e acentos');
  const ok = criarPasta(base, `  ${'b'.repeat(40)}  `, 'x');
  assert.equal(ok.erro, null);
  assert.equal(ok.registro.pastas[1].nome, 'b'.repeat(40));
  assert.equal(JSON.stringify(base), antes);
});

test('renomear aceita mudar só a grafia da própria pasta e recusa o nome de outra', () => {
  const reg = comPastas('Mesa', 'Antigas');
  assert.equal(renomearPasta(reg, 'id-Mesa', 'MESA').erro, null);
  assert.ok(renomearPasta(reg, 'id-Mesa', 'antigas').erro);
  assert.ok(renomearPasta(reg, 'inexistente', 'Nova').erro);
});

test('excluir a pasta devolve as fichas para Sem pasta', () => {
  let reg = moverFicha(comPastas('Mesa'), 'f1', 'id-Mesa');
  reg = excluirPasta(reg, 'id-Mesa');
  const grupos = agrupar([{ id: 'f1', nome: 'A' }], reg);
  assert.deepEqual(grupos.pastas, []);
  assert.deepEqual(nomesDe(grupos.semPasta), ['A']);
  assert.deepEqual(reg.fichas, {});
});

test('mover, esquecer e reordenar pastas', () => {
  let reg = comPastas('A', 'B', 'C');
  reg = moverFicha(reg, 'f1', 'id-B');
  assert.equal(reg.fichas.f1, 'id-B');
  assert.equal(moverFicha(reg, 'f1', null).fichas.f1, undefined);
  assert.equal(moverFicha(reg, 'f1', 'inexistente').fichas.f1, undefined);
  assert.equal(esquecerFicha(reg, 'f1').fichas.f1, undefined);
  assert.deepEqual(nomesDe(moverPastaPara(reg, 'id-C', 'id-A').pastas), ['C', 'A', 'B']);
});

test('registro corrompido ou de formato desconhecido vira vazio', () => {
  for (const bruto of [null, undefined, 'x', 3, [], { pastas: 3 }, { versao: 9, pastas: [] }]) {
    assert.deepEqual(normalizarRegistro(bruto), registroVazio(), JSON.stringify(bruto));
  }
});

test('ficha em pasta inexistente aparece em Sem pasta; vínculo de ficha ausente é preservado', () => {
  const reg = normalizarRegistro({
    versao: 1,
    pastas: [{ id: 'p1', nome: 'Mesa' }, { id: 'p2' }, null],
    fichas: { f1: 'apagada', aindaNaoChegou: 'p1' },
  });
  assert.deepEqual(nomesDe(reg.pastas), ['Mesa']);
  const grupos = agrupar([{ id: 'f1', nome: 'A' }], reg);
  assert.deepEqual(nomesDe(grupos.semPasta), ['A']);
  const depois = agrupar([{ id: 'aindaNaoChegou', nome: 'B' }], reg);
  assert.deepEqual(nomesDe(depois.pastas[0].fichas), ['B']);
});

test('ordenações e desempate por nome', () => {
  const fichas = [
    { id: '1', nome: 'Bruna', nivel: 3, classe: 'Mago', especie: 'Elfo', criado_em: '2026-01-02' },
    { id: '2', nome: 'Ana', nivel: 3, classe: 'Bardo', especie: 'Anão', criado_em: '2026-01-01' },
    { id: '3', nome: 'Caio', nivel: 8, classes: [{ classe: 'Mago', nivel: 5, ordem: 0 }, { classe: 'Paladino', nivel: 3, ordem: 1 }], especie: 'Humano', criado_em: '2026-01-03' },
  ];
  const por = (criterio, invertida = false) => nomesDe(ordenarFichas(fichas, { criterio, invertida }));
  assert.deepEqual(por('nome'), ['Ana', 'Bruna', 'Caio']);
  assert.deepEqual(por('nome', true), ['Caio', 'Bruna', 'Ana']);
  assert.deepEqual(por('criacao'), ['Caio', 'Bruna', 'Ana']);
  assert.deepEqual(por('nivel'), ['Caio', 'Ana', 'Bruna']);
  assert.deepEqual(por('nivel', true), ['Ana', 'Bruna', 'Caio']);
  assert.deepEqual(por('classe'), ['Ana', 'Bruna', 'Caio']);
  assert.deepEqual(por('especie'), ['Ana', 'Bruna', 'Caio']);
  assert.equal(nomesDe(fichas)[0], 'Bruna', 'não muta a lista recebida');
});

test('ficha sem nome, data, espécie ou classe não quebra a ordenação', () => {
  const fichas = [{ id: '1' }, { id: '2', nome: 'Z' }];
  for (const criterio of ['nome', 'criacao', 'nivel', 'classe', 'especie', 'desconhecido']) {
    assert.equal(ordenarFichas(fichas, { criterio }).length, 2, criterio);
  }
});

test('juntar registros une pastas de mesmo nome e a conta vence no conflito', () => {
  let local = comPastas('Mesa', 'Só local');
  local = moverFicha(moverFicha(local, 'f1', 'id-Mesa'), 'f2', 'id-Só local');
  let conta = criarPasta(registroVazio(), 'MESA', 'c1').registro;
  conta = criarPasta(conta, 'Só conta', 'c2').registro;
  conta = moverFicha(conta, 'f2', 'c2');
  conta.ordem = { criterio: 'nivel', invertida: true };

  const soma = somarRegistros(local, conta);
  assert.deepEqual(nomesDe(soma.pastas), ['MESA', 'Só conta', 'Só local']);
  assert.equal(soma.fichas.f1, 'c1', 'ficha da pasta local unida aponta para o id da conta');
  assert.equal(soma.fichas.f2, 'c2');
  assert.deepEqual(soma.ordem, { criterio: 'nivel', invertida: true });
});

/** Base com duas pastas e uma ficha na primeira. */
const comum = () => moverFicha(comPastas('A', 'B'), 'f1', 'id-A');

test('juntar aplica as mudanças dos dois lados', () => {
  const base = comum();
  const local = { ...base, ordem: { criterio: 'nome', invertida: true } };
  const conta = moverFicha(criarPasta(base, 'Do celular', 'c1').registro, 'f2', 'c1');

  const junto = juntarRegistros(base, local, conta);
  assert.deepEqual(nomesDe(junto.pastas), ['A', 'B', 'Do celular']);
  assert.deepEqual(junto.fichas, { f1: 'id-A', f2: 'c1' });
  assert.equal(junto.ordem.invertida, true);
});

test('juntar não ressuscita o que um dos lados excluiu ou tirou da pasta', () => {
  const base = comum();
  assert.deepEqual(nomesDe(juntarRegistros(base, excluirPasta(base, 'id-A'), base).pastas), ['B']);
  assert.deepEqual(nomesDe(juntarRegistros(base, base, excluirPasta(base, 'id-B')).pastas), ['A']);
  assert.deepEqual(juntarRegistros(base, moverFicha(base, 'f1', null), base).fichas, {});
  assert.deepEqual(juntarRegistros(base, base, moverFicha(base, 'f1', null)).fichas, {});
});

test('juntar: no mesmo item vence este aparelho; reordenação e nome repetido', () => {
  const base = comum();
  const local = renomearPasta(base, 'id-A', 'Daqui').registro;
  const conta = renomearPasta(base, 'id-A', 'De lá').registro;
  assert.equal(juntarRegistros(base, local, conta).pastas[0].nome, 'Daqui');
  assert.equal(juntarRegistros(base, base, conta).pastas[0].nome, 'De lá');

  const trocada = moverPastaPara(base, 'id-B', 'id-A');
  assert.deepEqual(nomesDe(juntarRegistros(base, trocada, base).pastas), ['B', 'A']);
  assert.deepEqual(nomesDe(juntarRegistros(base, base, trocada).pastas), ['B', 'A']);

  const aqui = moverFicha(criarPasta(base, 'Nova', 'n1').registro, 'f2', 'n1');
  const la = criarPasta(base, 'NOVA', 'n2').registro;
  const junto = juntarRegistros(base, aqui, la);
  assert.deepEqual(nomesDe(junto.pastas), ['A', 'B', 'NOVA']);
  assert.equal(junto.fichas.f2, 'n2');
});
