// ============================================================
// Issue #94, Fase 3 -- Petrificado dá Resistência a todo dano e Imunidade
// a Envenenado (glossário de condições, condicoes.js). Mesmo padrão de
// "resistência temporária por flag ativa" que a Fúria (Bárbaro) já usava
// em renderSecaoDefesas -- ver resistenciasFuriaAtivas no próprio arquivo.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp, personagemMulticlasse } from './harness.mjs';

await modulosApp();
const sheetCondicoes = await import('../../../site/js/sheet/condicoes.js');
const GUERREIRO_1 = [{ classe: 'Guerreiro', nivel: 1 }];

async function defesasComCondicoes(condicoes) {
  const { sheetEstado } = await modulosApp();
  const p = await personagemMulticlasse(GUERREIRO_1);
  p.condicoes = condicoes;
  sheetEstado.definirChar(p);
  return sheetCondicoes.renderSecaoDefesas();
}

test('Petrificado dá Resistência aos 13 tipos de dano', async () => {
  const html = await defesasComCondicoes(['Petrificado']);
  for (const tipo of ['Ácido', 'Contundente', 'Cortante', 'Elétrico', 'Energético',
    'Gélido', 'Ígneo', 'Necrótico', 'Perfurante', 'Psíquico', 'Radiante', 'Trovejante', 'Venenoso']) {
    assert.ok(html.includes(tipo), `Petrificado tem de dar resistência a "${tipo}"`);
  }
  assert.ok(html.includes('(Petrificado)'), 'a origem da resistência temporária tem de aparecer marcada');
});

test('Petrificado dá Imunidade a Envenenado', async () => {
  const html = await defesasComCondicoes(['Petrificado']);
  assert.match(html, /Envenenado \(Petrificado\)/);
});

test('Contraste: sem Petrificado, nenhuma resistência/imunidade temporária aparece', async () => {
  const html = await defesasComCondicoes([]);
  assert.ok(html === '');
});

test('Contraste: Paralisado (não dá defesa nenhuma) não aciona a resistência de Petrificado', async () => {
  const html = await defesasComCondicoes(['Paralisado']);
  assert.ok(html === '',
    'Paralisado não é Petrificado -- não pode dar resistência a dano nenhuma');
});

test('efeito mágico com nome, condição e tipo de dano hostis não injeta HTML nas defesas', async () => {
  const { sheetEstado } = await modulosApp();
  const p = await personagemMulticlasse(GUERREIRO_1);
  p.efeitos_magicos = [
    { tipo: 'imunidade_condicao', condicao: 'Enfeitiçado', nome: '<img src=x onerror=alert(1)> (Magia)' },
    { tipo: 'imunidade_condicao', condicao: '<b id="hostil1">', nome: 'Calma' },
    { tipo: 'resistencia', tipos_dano: ['<i id="hostil2">'], nome: 'Proteção' },
  ];
  sheetEstado.definirChar(p);
  const html = sheetCondicoes.renderSecaoDefesas();
  assert.ok(!html.includes('<img src=x'), 'o nome do efeito não pode virar tag');
  assert.ok(!html.includes('<b id="hostil1">') && !html.includes('<i id="hostil2">'), 'condição e tipo de dano são escapados');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'o texto aparece escapado');
});

/** Define um personagem do roteiro, ajustado, como o da ficha. */
async function usar(roteiro, ajustar) {
  const { sheetEstado } = await modulosApp();
  const p = await personagemMulticlasse(roteiro);
  ajustar?.(p);
  sheetEstado.definirChar(p);
}

test('condicoesVazias: Guerreiro 1 limpo', async () => {
  await usar(GUERREIRO_1);
  assert.equal(sheetCondicoes.condicoesVazias(), true);
});

for (const [caso, roteiro, ajustar] of [
  ['condição', GUERREIRO_1, (p) => { p.condicoes = ['Envenenado']; }],
  ['Concentração sem condição', GUERREIRO_1, (p) => { p.efeitos_magicos = [{ nome: 'Voo', tipo: 'resistencia', concentracao: true }]; }],
  ['efeito buff_d20', GUERREIRO_1, (p) => { p.efeitos_magicos = [{ nome: 'Bênção', tipo: 'buff_d20' }]; }],
  ['imunidade em imunidades_condicao', GUERREIRO_1, (p) => { p.imunidades_condicao = ['Amedrontado']; }],
  ['Aura de Coragem', [{ classe: 'Paladino', nivel: 10 }]],
  ['Fúria Irracional ativa', [{ classe: 'Bárbaro', nivel: 6, subclasse: 'Trilha do Berserker' }], (p) => { p.recursos = { ...p.recursos, furia_ativa: true }; }],
]) {
  test(`condicoesVazias: falso com ${caso}`, async () => {
    await usar(roteiro, ajustar);
    assert.equal(sheetCondicoes.condicoesVazias(), false);
  });
}

test('Defesas: botão sem defesa; com Petrificado, só o card', async () => {
  await usar(GUERREIRO_1);
  const vazio = sheetCondicoes.renderBotoesEstados();
  assert.ok(vazio.includes('id="btn-gerenciar-defesas">Defesas: nenhuma<'));
  await usar(GUERREIRO_1, (p) => { p.condicoes = ['Petrificado']; });
  assert.equal(sheetCondicoes.renderBotoesEstados(), '');
  assert.ok(sheetCondicoes.renderSecaoDefesas().includes('id="btn-gerenciar-defesas"'));
});

for (const [caso, roteiro, ajustar] of [
  ['só Concentração', GUERREIRO_1, (p) => { p.efeitos_magicos = [{ nome: 'Voo', tipo: 'resistencia', concentracao: true }]; }],
  ['Fúria Irracional ativa', [{ classe: 'Bárbaro', nivel: 6, subclasse: 'Trilha do Berserker' }], (p) => { p.recursos = { ...p.recursos, furia_ativa: true }; }],
  ['Aura de Coragem', [{ classe: 'Paladino', nivel: 10 }]],
]) {
  test(`card Condições com ${caso} mantém o texto "Nenhuma condição ativa"`, async () => {
    await usar(roteiro, ajustar);
    assert.ok(sheetCondicoes.renderSecaoCondicoes().includes('Nenhuma condição ativa'));
  });
}
