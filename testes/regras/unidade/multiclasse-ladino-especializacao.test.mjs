// Issue #162: entrar em Ladino por multiclasse concede Especialização (nível 1)
// e Gíria do Ladrão (Classes.md, nível 1 de Ladino).
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp, personagemMulticlasse } from './harness.mjs';

// Guerreiro 1 com Atletismo e Percepção, sem Especialização e só com Comum.
async function guerreiro(campos = {}) {
  const p = await personagemMulticlasse([{ classe: 'Guerreiro', nivel: 1 }]);
  p.pericias_proficientes = ['Atletismo', 'Percepção'];
  p.pericias_expertise = [];
  p.idiomas = ['Comum'];
  return Object.assign(p, campos);
}

const ENTRADA = {
  classe: 'Ladino', ignorar_xp: true,
  pericia_classe_nova: 'Furtividade',
  ladino_especializacao_inicial: ['Furtividade', 'Percepção'],
  idioma_classe_nova: 'Élfico',
};

test('entrar em Ladino grava Especialização, registro, Gíria dos Ladrões e o idioma', async () => {
  const { levelup } = await modulosApp();
  const p = await guerreiro();
  const r = await levelup.subirDeNivel(p, ENTRADA);
  assert.equal(r.sucesso, true, r.mensagem || r.erro);
  assert.deepEqual(p.pericias_expertise, ['Furtividade', 'Percepção']);
  assert.deepEqual(p.escolhas_classe.especialista_ladino, ['Furtividade', 'Percepção']);
  assert.ok(p.idiomas.includes('Gíria dos Ladrões'));
  assert.ok(p.idiomas.includes('Élfico'));
  assert.equal(p.escolhas_classe.especialista, undefined, 'a chave do Guardião não é reaproveitada');
});

const RECUSAS = {
  'sem as Especializações': { ladino_especializacao_inicial: undefined },
  'com uma só': { ladino_especializacao_inicial: ['Furtividade'] },
  'com três': { ladino_especializacao_inicial: ['Furtividade', 'Percepção', 'Atletismo'] },
  'repetida': { ladino_especializacao_inicial: ['Furtividade', 'Furtividade'] },
  'sem proficiência': { ladino_especializacao_inicial: ['Furtividade', 'Arcanismo'] },
  'sem idioma': { idioma_classe_nova: undefined },
  'com idioma já conhecido': { idioma_classe_nova: 'Comum' },
  'com idioma fora da lista': { idioma_classe_nova: 'Klingon' },
};

for (const [nome, troca] of Object.entries(RECUSAS)) {
  test(`entrada em Ladino ${nome} é recusada sem tocar na ficha`, async () => {
    const { levelup } = await modulosApp();
    const p = await guerreiro();
    const antes = structuredClone(p);
    const r = await levelup.subirDeNivel(p, { ...ENTRADA, ...troca });
    assert.equal(r.sucesso, false);
    assert.equal(r.tipo_pendencia, 'proficiencias_classe_nova');
    assert.ok(r.mensagem);
    assert.deepEqual(p, antes);
  });
}

test('com uma só perícia elegível, basta uma Especialização', async () => {
  const { levelup } = await modulosApp();
  const p = await guerreiro({ pericias_expertise: ['Atletismo', 'Percepção'] });
  const r = await levelup.subirDeNivel(p, { ...ENTRADA, ladino_especializacao_inicial: ['Furtividade'] });
  assert.equal(r.sucesso, true, r.mensagem || r.erro);
  assert.deepEqual(p.escolhas_classe.especialista_ladino, ['Furtividade']);
  assert.deepEqual(p.pericias_expertise, ['Atletismo', 'Percepção', 'Furtividade']);
});

test('sem perícia elegível, a lista vazia é aceita', async () => {
  const { especializacaoLadino } = await modulosApp();
  const p = await guerreiro({ pericias_expertise: ['Atletismo', 'Percepção'] });
  assert.equal(especializacaoLadino.erroEntradaLadino(p,
    { pericia: '', especializacoes: [], idioma: 'Élfico' }), null);
});

test('com todos os idiomas conhecidos, o idioma não é exigido', async () => {
  const { levelup, dadosClasses } = await modulosApp();
  const todos = [...dadosClasses.IDIOMAS_COMUNS, ...dadosClasses.IDIOMAS_RAROS];
  const p = await guerreiro({ idiomas: todos });
  const r = await levelup.subirDeNivel(p, { ...ENTRADA, idioma_classe_nova: undefined });
  assert.equal(r.sucesso, true, r.mensagem || r.erro);
  assert.deepEqual(p.idiomas, todos, 'nada se repete');
});

test('periciasParaEspecializacao não repete nem lista quem já tem', async () => {
  const { especializacaoLadino } = await modulosApp();
  const p = await guerreiro({ pericias_expertise: ['Atletismo'] });
  assert.deepEqual(especializacaoLadino.periciasParaEspecializacao(p, 'Percepção'), ['Percepção']);
  assert.deepEqual(especializacaoLadino.periciasParaEspecializacao(p, 'Furtividade'), ['Percepção', 'Furtividade']);
});

test('Ladino 1 → 2 e 2 → 3 não pedem as escolhas de entrada', async () => {
  const { levelup } = await modulosApp();
  const p = await personagemMulticlasse([{ classe: 'Guerreiro', nivel: 1 }, { classe: 'Ladino', nivel: 1 }]);
  const r2 = await levelup.subirDeNivel(p, { classe: 'Ladino', ignorar_xp: true });
  assert.equal(r2.sucesso, true, r2.mensagem || r2.erro);
  const r3 = await levelup.subirDeNivel(p, { classe: 'Ladino', ignorar_xp: true, subclasse: 'Assassino' });
  assert.equal(r3.sucesso, true, r3.mensagem || r3.erro);
});

test('Ladino 5 → 6 em multiclasse segue concedendo 2 sem pendência', async () => {
  const { levelup } = await modulosApp();
  const p = await personagemMulticlasse([{ classe: 'Guerreiro', nivel: 1 }, { classe: 'Ladino', nivel: 5 }]);
  p.pericias_proficientes = ['Atletismo', 'Percepção'];
  const r = await levelup.subirDeNivel(p, { classe: 'Ladino', ignorar_xp: true });
  assert.equal(r.sucesso, true, r.mensagem || r.erro);
  assert.equal(r.expertise_ladino_aplicada.length, 2);
});

test('Bardo e Guardião como classe nova não pedem Especialização nem idioma', async () => {
  const { levelup } = await modulosApp();
  for (const [classe, extra] of [['Bardo', { instrumento_classe_nova: 'Alaúde' }], ['Guardião', {}]]) {
    const p = await guerreiro();
    const r = await levelup.subirDeNivel(p, {
      classe, ignorar_xp: true, pericia_classe_nova: 'Furtividade', ...extra,
      ladino_especializacao_inicial: ['Furtividade'], idioma_classe_nova: 'Élfico',
    });
    assert.equal(r.sucesso, true, `${classe}: ${r.mensagem || r.erro}`);
    assert.equal(p.escolhas_classe?.especialista_ladino, undefined, classe);
    assert.ok(!p.idiomas.includes('Élfico'), classe);
  }
});

test('faltaEspecializacaoLadino: só em Ladino de multiclasse sem registro', async () => {
  const { especializacaoLadino } = await modulosApp();
  // Monta a ficha do roteiro e devolve se a Especialização está pendente.
  const falta = (roteiro, campos = {}) => personagemMulticlasse(roteiro).then((p) => {
    p.pericias_proficientes = ['Atletismo', 'Percepção'];
    return especializacaoLadino.faltaEspecializacaoLadino(Object.assign(p, campos));
  });
  // Roteiro Guerreiro 1 seguido de Ladino n.
  const multi = (n) => [{ classe: 'Guerreiro', nivel: 1 }, { classe: 'Ladino', nivel: n }];
  assert.equal(await falta(multi(1)), true);
  assert.equal(await falta(multi(6)), true);
  assert.equal(await falta(multi(1), { escolhas_classe: { especialista_ladino: [] } }), false);
  assert.equal(await falta([{ classe: 'Ladino', nivel: 1 }, { classe: 'Guerreiro', nivel: 1 }]), false);
  assert.equal(await falta([{ classe: 'Guerreiro', nivel: 2 }]), false);
});
