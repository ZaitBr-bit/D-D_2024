// ============================================================
// Issue #160: arma do Pacto da Lâmina (vínculo, conjuração, atributo e proficiência).
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';

await modulosApp();
const r = await import('../../../site/js/regras-pacto-lamina.js');
const { temProficienciaArma } = await import('../../../site/js/regras-equipamento.js');

const MACA = () => ({ nome: 'Maça', tipo: 'arma', quantidade: 1, equipado: true, dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d6 Contundente' } });
const ADAGA = () => ({ nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: false, dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante' } });
/** Arma mágica do acervo (marca `magico_id`), pronta para vincular. */
const espadaMagica = () => ({ nome: 'Espada Longa +1', tipo: 'arma', quantidade: 1, equipado: false, dados: { categoria: 'Armas Marciais Corpo a Corpo', dano: '1d8 Cortante', magico_id: 'arma-mais-1' } });
const ESPADA_LONGA = { nome: 'Espada Longa', categoria: 'Armas Marciais Corpo a Corpo', dano: '1d8 Cortante', propriedades: 'Versátil (1d10)', maestria: 'Drenar' };

test('vincular A e depois B: B fica marcada, A perde a marca e continua no inventário', () => {
  const a = espadaMagica(); const b = { ...espadaMagica(), nome: 'Adaga +1', dados: { ...ADAGA().dados, magico_id: 'arma-mais-1' } };
  const p = { inventario: [a, b] };
  r.vincularArmaPacto(p, a);
  assert.equal(r.armaDoPacto(p), a);
  r.vincularArmaPacto(p, b);
  assert.equal(r.armaDoPacto(p), b);
  assert.notEqual(a.dados.arma_pacto, true);
  assert.equal(p.inventario.length, 2);
});

test('conjurar Espada Longa e vincular A: a conjurada sai do inventário, a de posse do jogador fica', () => {
  const a = espadaMagica();
  const p = { inventario: [a] };
  const conjurada = r.conjurarArmaPacto(p, ESPADA_LONGA);
  assert.equal(conjurada.origem.tipo, 'pacto_lamina');
  assert.equal(conjurada.dados.arma_pacto, true);
  assert.equal(r.armaDoPacto(p), conjurada);
  assert.ok(p.inventario.includes(conjurada));
  r.vincularArmaPacto(p, a);
  assert.ok(!p.inventario.includes(conjurada), 'a arma conjurada some');
  assert.ok(p.inventario.includes(a), 'a arma do jogador permanece');
  assert.equal(r.armaDoPacto(p), a);
});

test('revincular a arma conjurada já vinculada não a remove do inventário', () => {
  const p = { inventario: [] };
  const c = r.conjurarArmaPacto(p, ESPADA_LONGA);
  r.vincularArmaPacto(p, c);
  assert.ok(p.inventario.includes(c));
  assert.equal(r.armaDoPacto(p), c);
});

test('conjurar duas vezes remove a conjurada anterior', () => {
  const p = { inventario: [] };
  const c1 = r.conjurarArmaPacto(p, ESPADA_LONGA);
  const c2 = r.conjurarArmaPacto(p, { ...ESPADA_LONGA, nome: 'Montante' });
  assert.ok(!p.inventario.includes(c1));
  assert.deepEqual(p.inventario, [c2]);
});

test('encerrarVinculoPacto: nenhuma marcada; a arma de posse do jogador fica, a conjurada sai', () => {
  const a = espadaMagica();
  const p = { inventario: [a] };
  r.vincularArmaPacto(p, a);
  r.encerrarVinculoPacto(p);
  assert.equal(r.armaDoPacto(p), null);
  assert.equal(p.inventario.length, 1);
  const c = r.conjurarArmaPacto(p, ESPADA_LONGA);
  r.encerrarVinculoPacto(p);
  assert.equal(r.armaDoPacto(p), null);
  assert.ok(!p.inventario.includes(c));
});

test('atributoArmaPacto: Carisma só quando o modificador é estritamente maior que o do padrão', () => {
  const base = { atributos: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, carisma: 16 }, inventario: [] };
  assert.equal(r.atributoArmaPacto(base, MACA(), 'forca'), 'carisma');
  const forte = { ...base, atributos: { ...base.atributos, forca: 18, carisma: 14 } };
  assert.equal(r.atributoArmaPacto(forte, MACA(), 'forca'), 'forca');
  const empate = { ...base, atributos: { ...base.atributos, forca: 14, carisma: 14 } };
  assert.equal(r.atributoArmaPacto(empate, MACA(), 'forca'), 'forca');
});

test('proficiência: arma do pacto vale mesmo sem nenhuma proficiência de classe; sem a marca, não', () => {
  const semProf = {};
  assert.equal(temProficienciaArma(semProf, { categoria: 'Armas Marciais Corpo a Corpo', arma_pacto: true }), true);
  assert.equal(temProficienciaArma(semProf, { categoria: 'Armas Marciais Corpo a Corpo' }), false);
});

test('TIPOS_DANO_PACTO', () => {
  assert.deepEqual(r.TIPOS_DANO_PACTO, ['Necrótico', 'Psíquico', 'Radiante']);
});

test('armaPactoAtiva exige o Pacto da Lâmina nas invocações; a marca no item é mantida', () => {
  const a = MACA();
  a.dados.arma_pacto = true;
  const sem = { inventario: [a], recursos: { bruxo: { invocacoes: [{ nome: 'Pacto do Tomo' }] } } };
  assert.equal(r.armaPactoAtiva(sem, a), false);
  assert.equal(a.dados.arma_pacto, true);
  const com = { inventario: [a], recursos: { bruxo: { invocacoes: [{ nome: 'Pacto da Lâmina' }] } } };
  assert.equal(r.armaPactoAtiva(com, a), true);
  assert.equal(r.armaPactoAtiva({}, a), false);
});

test('armaEhMagica: arma do acervo e customizada com bônus de ataque; arma comum e item sem arma não', () => {
  assert.equal(r.armaEhMagica(espadaMagica()), true);
  assert.equal(r.armaEhMagica({ nome: 'Lâmina X', tipo: 'customizado', dados: { categoria: 'Armas Marciais Corpo a Corpo', bonus_ataque: '1' } }), true);
  assert.equal(r.armaEhMagica(MACA()), false);
  assert.equal(r.armaEhMagica({ nome: 'Anel', tipo: 'magico', dados: { magico_id: 'anel-x' } }), false);
  assert.equal(r.armaEhMagica(null), false);
});

test('vincularArmaPacto recusa arma comum (devolve false e não marca) e aceita arma mágica e a conjurada', () => {
  const comum = MACA();
  const p = { inventario: [comum] };
  assert.equal(r.vincularArmaPacto(p, comum), false);
  assert.equal(r.armaDoPacto(p), null);
  assert.notEqual(comum.dados.arma_pacto, true);
  const magica = espadaMagica();
  p.inventario.push(magica);
  assert.equal(r.vincularArmaPacto(p, magica), true);
  assert.equal(r.armaDoPacto(p), magica);
  const c = r.conjurarArmaPacto(p, ESPADA_LONGA);
  assert.equal(r.vincularArmaPacto(p, c), true, 'a conjurada já vinculada segue válida');
  assert.equal(r.armaDoPacto(p), c);
});

test('danoComTipoPacto troca só o tipo após a primeira expressão de dados e preserva o resto', () => {
  assert.equal(r.danoComTipoPacto('1d8 Cortante', 'Necrótico'), '1d8 Necrótico');
  assert.equal(r.danoComTipoPacto('1d6 Cortante (versátil)', 'Radiante'), '1d6 Radiante (versátil)');
  assert.equal(r.danoComTipoPacto('1d8 Cortante mais 1d6 Ígneo', 'Psíquico'), '1d8 Psíquico mais 1d6 Ígneo');
  assert.equal(r.danoComTipoPacto('Cortante', 'Psíquico'), 'Cortante');
  assert.equal(r.danoComTipoPacto('1d8 Cortante', ''), '1d8 Cortante');
  assert.equal(r.danoComTipoPacto('1d8 Cortante', 'Ígneo'), '1d8 Cortante');
});

test('conjurarArmaPacto nasce desequipada quando as mãos não comportam; equipada quando comportam', () => {
  const livre = { inventario: [] };
  assert.equal(r.conjurarArmaPacto(livre, ESPADA_LONGA).equipado, true);
  const ocupadas = { inventario: [
    { nome: 'Maça', tipo: 'arma', quantidade: 1, equipado: true, dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d6 Contundente' } },
    { nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: true, dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante' } },
  ] };
  assert.equal(r.conjurarArmaPacto(ocupadas, ESPADA_LONGA).equipado, false);
});

test('encerrarVinculoPacto devolve true só quando uma arma conjurada foi removida', () => {
  const p = { inventario: [] };
  assert.equal(r.encerrarVinculoPacto(p), false);
  r.conjurarArmaPacto(p, ESPADA_LONGA);
  assert.equal(r.encerrarVinculoPacto(p), true);
  const m = espadaMagica();
  const q = { inventario: [m] };
  r.vincularArmaPacto(q, m);
  assert.equal(r.encerrarVinculoPacto(q), false);
});

test('ataque: dados.atributo explícito na arma do pacto prevalece sobre Carisma', async () => {
  const { sheetEstado } = await modulosApp();
  const { calcularAtaqueItem } = await import('../../../site/js/sheet/ataque-calculo.js');
  const item = { nome: 'Maça', tipo: 'arma', quantidade: 1, equipado: true, dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d6 Contundente', propriedades: '', arma_pacto: true } };
  const p = { classe: 'Bruxo', nivel: 3, atributos: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, carisma: 16 }, inventario: [item], recursos: { bruxo: { invocacoes: [{ nome: 'Pacto da Lâmina' }] } } };
  sheetEstado.definirChar(p);
  assert.equal(calcularAtaqueItem(item).atributo, 'carisma', 'controle: sem escolha, Carisma');
  item.dados.atributo = 'forca';
  assert.equal(calcularAtaqueItem(item).atributo, 'forca');
});
