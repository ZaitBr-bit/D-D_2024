// Issue #161: registrar e desfazer o que um talento concedeu (atributo, proficiências, parâmetros).
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';

await modulosApp();
const { fotografarConcessoes, registrarConcessao, desfazerConcessao, temConcessao } = await import('../../../site/js/regras-talento-concessoes.js');
const { aplicarEfeitoTalento } = await import('../../../site/js/regras-cobertura.js');
const { aplicarDeltaSistema } = await import('../../../site/js/ficha-edicoes.js');

const base = () => ({
  atributos: { forca: 10, destreza: 10, constituicao: 14, inteligencia: 10, sabedoria: 10, carisma: 10 },
  salvaguardas_proficientes: ['Força'],
  pericias_proficientes: ['Atletismo'],
  talentos: [],
});

// Adiciona o talento à ficha e registra a concessão, como o fluxo real faz.
function reg(p, nome, antes) {
  p.talentos.push(nome);
  registrarConcessao(p, nome, antes);
}

test('Resiliente (Constituição): desfazer devolve atributo, salvaguarda e parâmetros', () => {
  const p = base();
  const antes = fotografarConcessoes(p);
  aplicarDeltaSistema(p, 'atributos.constituicao', 1, 20);
  const r = aplicarEfeitoTalento(p, 'Resiliente', { atributo: 'constituicao', talento_asi: 'constituicao' });
  assert.equal(r.sucesso, true, r.erro);
  reg(p,'Resiliente', antes);
  assert.equal(p.atributos.constituicao, 15);
  assert.ok(p.salvaguardas_proficientes.includes('Constituição'));
  const d = desfazerConcessao(p, 'Resiliente');
  assert.equal(d.sucesso, true);
  assert.equal(p.atributos.constituicao, 14);
  assert.deepEqual(p.salvaguardas_proficientes, ['Força']);
  assert.equal(p.talentos_parametros?.resiliente, undefined);
  assert.deepEqual(p.talentos_concessoes, []);
});

test('proficiência que já existia antes do talento não é removida', () => {
  const p = base();
  const antes = fotografarConcessoes(p);
  p.pericias_proficientes.push('Furtividade');
  reg(p,'Habilidoso', antes);
  assert.deepEqual(p.talentos_concessoes[0].adicionados, { pericias_proficientes: ['Furtividade'] });
  desfazerConcessao(p, 'Habilidoso');
  assert.deepEqual(p.pericias_proficientes, ['Atletismo']);
});

test('atributo limitado em 20 registra o delta real e desfazer volta ao original', () => {
  const p = base();
  p.atributos.forca = 19;
  const antes = fotografarConcessoes(p);
  aplicarDeltaSistema(p, 'atributos.forca', 2, 20);
  reg(p,'Aumento no Valor de Atributo', antes);
  assert.equal(p.atributos.forca, 20);
  assert.deepEqual(p.talentos_concessoes[0].atributos, { forca: 1 });
  desfazerConcessao(p, 'Aumento no Valor de Atributo');
  assert.equal(p.atributos.forca, 19);
});

test('dois registros do mesmo talento: desfazer tira o último', () => {
  const p = base();
  for (const per of ['Furtividade', 'Acrobacia']) {
    const antes = fotografarConcessoes(p);
    p.pericias_proficientes.push(per);
    reg(p,'Habilidoso', antes);
  }
  desfazerConcessao(p, 'Habilidoso');
  assert.deepEqual(p.pericias_proficientes, ['Atletismo', 'Furtividade']);
  assert.equal(p.talentos_concessoes.length, 1);
});

test('sem registro: sucesso falso e nada muda; registro vazio não é gravado', () => {
  const p = base();
  const copia = structuredClone(p);
  assert.equal(desfazerConcessao(p, 'Sortudo').sucesso, false);
  assert.deepEqual(p, copia);
  reg(p,'Sortudo', fotografarConcessoes(p));
  assert.equal(p.talentos_concessoes, undefined);
});

test('atributo acima de 20 (dádiva): desfazer volta ao valor anterior, sem o teto de 20', () => {
  const p = base();
  p.atributos.forca = 24;
  const antes = fotografarConcessoes(p);
  aplicarDeltaSistema(p, 'atributos.forca', 1, 30);
  reg(p,'Dádiva da Proeza em Combate', antes);
  assert.equal(p.atributos.forca, 25);
  desfazerConcessao(p, 'Dádiva da Proeza em Combate');
  assert.equal(p.atributos.forca, 24);
});

test('duas cópias, só uma com registro: nada é desfeito', () => {
  const p = base();
  p.talentos.push('Aumento no Valor de Atributo');
  const antes = fotografarConcessoes(p);
  aplicarDeltaSistema(p, 'atributos.forca', 2, 20);
  reg(p, 'Aumento no Valor de Atributo', antes);
  assert.equal(temConcessao(p, 'Aumento no Valor de Atributo'), false);
  const copia = structuredClone(p);
  assert.equal(desfazerConcessao(p, 'Aumento no Valor de Atributo').sucesso, false);
  assert.deepEqual(p, copia);
  assert.equal(p.atributos.forca, 12);
});

test('duas cópias, as duas com registro: desfaz uma por vez', () => {
  const p = base();
  for (let i = 0; i < 2; i++) {
    const antes = fotografarConcessoes(p);
    aplicarDeltaSistema(p, 'atributos.forca', 1, 20);
    reg(p, 'Aumento no Valor de Atributo', antes);
  }
  assert.equal(desfazerConcessao(p, 'Aumento no Valor de Atributo').sucesso, true);
  p.talentos.pop();
  assert.equal(p.atributos.forca, 11);
});

test('Constituição acima de 20: desfazer não corta PV de pontos que o talento nunca deu', async () => {
  const { comAjustePvPorCon } = await import('../../../site/js/levelup.js');
  const p = { ...base(), nivel: 5, pv_max: 60, pv_atual: 60 };
  p.atributos.constituicao = 23;
  const antes = fotografarConcessoes(p);
  comAjustePvPorCon(p, () => aplicarDeltaSistema(p, 'atributos.constituicao', 1, 30));
  reg(p,'Dádiva da Proeza em Combate', antes);
  assert.equal(p.pv_max, 65);
  comAjustePvPorCon(p, () => desfazerConcessao(p, 'Dádiva da Proeza em Combate'));
  assert.equal(p.atributos.constituicao, 23);
  assert.equal(p.pv_max, 60);
});
