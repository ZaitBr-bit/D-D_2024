// Issue #161: removerTalentoDaFicha tira o talento e, no Iniciado em Magia, a instância e as magias dela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';

await modulosApp();
const { removerTalentoDaFicha } = await import('../../../site/js/sheet/talentos.js');

test('remove o talento pelo índice e devolve o nome', () => {
  const p = { talentos: ['Alerta', 'Sortudo'] };
  assert.equal(removerTalentoDaFicha(p, 1), 'Sortudo');
  assert.deepEqual(p.talentos, ['Alerta']);
  assert.equal(removerTalentoDaFicha(p, 5), null);
});

test('Iniciado em Magia: sai a instância da mesma posição e só as magias dela', () => {
  const p = {
    talentos: ['Iniciado em Magia (Clérigo)', 'Alerta', 'Iniciado em Magia (Mago)'],
    iniciado_em_magia_instancias: [
      { lista: 'Clérigo', truques: ['Orientação'], magia: 'Bênção' },
      { lista: 'Mago', truques: ['Raio de Gelo'], magia: 'Escudo Arcano' },
    ],
    magias_conhecidas: [
      { nome: 'Orientação', circulo: 0, origem: 'iniciado_em_magia' },
      { nome: 'Raio de Gelo', circulo: 0, origem: 'iniciado_em_magia' },
      { nome: 'Raio de Gelo', circulo: 0 },
    ],
    magias_preparadas: [{ nome: 'Escudo Arcano', circulo: 1, origem: 'iniciado_em_magia' }],
  };
  assert.equal(removerTalentoDaFicha(p, 2), 'Iniciado em Magia (Mago)');
  assert.deepEqual(p.iniciado_em_magia_instancias.map(i => i.lista), ['Clérigo']);
  assert.deepEqual(p.magias_conhecidas.map(m => `${m.nome}:${m.origem || '-'}`),
    ['Orientação:iniciado_em_magia', 'Raio de Gelo:-']);
  assert.deepEqual(p.magias_preparadas, []);
});

test('ASI escolhido na subida de nível fica registrado e remover devolve o atributo', async () => {
  const { personagemMulticlasse, subirAteNivel } = await import('./harness.mjs');
  const { levelup } = await modulosApp();
  const p = await personagemMulticlasse([{ classe: 'Bárbaro', nivel: 1 }]);
  p.talentos = [];
  await subirAteNivel(p, 'Bárbaro', 3);
  const forcaAntes = p.atributos.forca;
  const r = await levelup.subirDeNivel(p, {
    ignorar_xp: true, classe: 'Bárbaro', talento: 'Aumento no Valor de Atributo',
    aumentos_atributo: { forca: 2 },
  });
  assert.ok(r.sucesso, `subida falhou: ${r.erro || r.tipo_pendencia}`);
  assert.equal(p.atributos.forca, forcaAntes + 2);
  assert.equal(p.talentos_concessoes?.[0]?.atributos?.forca, 2);
  removerTalentoDaFicha(p, p.talentos.indexOf('Aumento no Valor de Atributo'));
  assert.equal(p.atributos.forca, forcaAntes);
});
