// Histórico de níveis: foto da subida, restauração e comparação para o aviso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { personagemMulticlasse, subirAteNivel, modulosApp } from './harness.mjs';
import { nivelNa, nivelTotal, subclasseDe, temClasse } from '../../../site/js/regras-multiclasse.js';

// utils.js usa `window` ao ser carregado: o módulo entra depois dos stubs do harness.
await modulosApp();
const {
  CAMPOS_QUE_FICAM, criarFoto, registrarSubida, niveisAcima, restaurarNivel, compararNiveis, removerItensDoNivel,
} = await import('../../../site/js/regras-historico-niveis.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const niveisDe = (p) => (p.historico_niveis || []).map((f) => f.nivel);

/** Sobe um nível por vez, guardando a foto como a tela faz. */
async function subirComHistorico(p, classe, alvo) {
  await modulosApp();
  while (nivelTotal(p) < alvo) {
    const antes = nivelTotal(p);
    const foto = criarFoto(p);
    await subirAteNivel(p, classe, antes + 1);
    p.historico_niveis = registrarSubida(p.historico_niveis, antes, foto);
  }
  return p;
}

/** Compara os campos da foto com os da ficha. */
function conferirFoto(ficha, foto) {
  for (const [chave, valor] of Object.entries(foto.dados)) {
    if (chave === 'edicoes') continue;
    assert.deepEqual(ficha[chave], valor, chave);
  }
}

test('foto traz nível e classes, sem os campos que ficam, e não muda com a ficha', async () => {
  const p = await personagemMulticlasse([{ classe: 'Mago', nivel: 5 }]);
  p.notas = 'x';
  const foto = criarFoto(p, '2026-01-01T00:00:00.000Z');
  assert.equal(foto.nivel, 5);
  assert.equal(foto.em, '2026-01-01T00:00:00.000Z');
  assert.deepEqual(foto.classes, [{ classe: 'Mago', subclasse: '', nivel: 5 }]);
  for (const campo of CAMPOS_QUE_FICAM) assert.equal(campo in foto.dados, false, campo);
  p.atributos.forca = 3;
  assert.equal(foto.dados.atributos.forca, 15);
});

test('ficha antiga sem classes[] gera foto e volta', () => {
  const p = { classe: 'Mago', nivel: 5, pv_max: 20, pv_atual: 20, atributos: {} };
  const foto = criarFoto(p);
  assert.equal(foto.nivel, 5);
  const atual = { ...clone(p), nivel: 6, historico_niveis: [foto] };
  assert.equal(nivelTotal(restaurarNivel(atual, 5)), 5);
});

test('registrar a subida troca a foto do nível e apaga as de cima', () => {
  const f = (nivel, marca = '') => ({ nivel, marca, dados: {} });
  const hist = [f(3), f(5), f(7), f(8)];
  const nova = registrarSubida(hist, 5, f(5, 'nova'));
  assert.deepEqual(nova.map((x) => x.nivel), [3, 5]);
  assert.equal(nova[1].marca, 'nova');
  assert.equal(hist.length, 4);
  assert.deepEqual(registrarSubida(hist, 5, null).map((x) => x.nivel), [3]);
  assert.deepEqual(registrarSubida(undefined, 1, f(1)).map((x) => x.nivel), [1]);
  assert.deepEqual(niveisAcima({ classes: [{ classe: 'Mago', nivel: 6 }], historico_niveis: [f(5), f(7), f(8)] }), [7, 8]);
});

test('voltar restaura a foto, mantém o que fica e permite retornar', async () => {
  const p = await personagemMulticlasse([{ classe: 'Mago', nivel: 5 }]);
  await subirComHistorico(p, 'Mago', 8);
  p.talentos.push('Alerta');
  p.grimorio.push({ nome: 'Bola de Fogo', circulo: 3 });
  p.inventario.push({ nome: 'Corda', quantidade: 1 });
  p.moedas.po = 100;
  p.xp = 999;
  p.notas = 'nota';
  p.condicoes = ['Caído'];
  p.campo_novo_de_classe = { usos: 1 };
  const original = clone(p);

  const volta = restaurarNivel(p, 5);
  assert.deepEqual(p, original, 'a ficha de entrada não pode mudar');
  conferirFoto(volta, p.historico_niveis[0]);
  assert.equal('campo_novo_de_classe' in volta, false);
  for (const campo of CAMPOS_QUE_FICAM) {
    if (campo === 'pv_atual' || campo === 'historico_niveis') continue;
    assert.deepEqual(volta[campo], p[campo], campo);
  }
  assert.deepEqual(niveisDe(volta), [5, 6, 7, 8]);

  const retorno = restaurarNivel(volta, 8);
  conferirFoto(retorno, volta.historico_niveis.at(-1));
  assert.ok(retorno.talentos.includes('Alerta'));
});

test('PV atual é limitado ao máximo restaurado', () => {
  const base = (pvAtual, extra = {}) => ({
    classes: [{ classe: 'Mago', nivel: 8 }], pv_max: 50, pv_atual: pvAtual,
    historico_niveis: [{ nivel: 5, dados: { classes: [{ classe: 'Mago', nivel: 5 }], pv_max: 32, atributos: {}, ...extra } }],
  });
  assert.equal(restaurarNivel(base(50), 5).pv_atual, 32);
  assert.equal(restaurarNivel(base(50, { pv_max_override: 40 }), 5).pv_atual, 40);
  assert.equal(restaurarNivel(base(0), 5).pv_atual, 0);
});

test('edições manuais seguem o campo: nome fica, atributo volta', () => {
  const p = {
    classes: [{ classe: 'Mago', nivel: 6 }], nome: 'Novo',
    edicoes: { versao: 1, campos: { nome: { original: 'A' }, 'atributos.forca': { original: 1 } } },
    historico_niveis: [{ nivel: 5, dados: {
      classes: [{ classe: 'Mago', nivel: 5 }], atributos: {},
      edicoes: { versao: 1, campos: { nome: { original: 'Z' }, 'atributos.forca': { original: 2 } } },
    } }],
  };
  const { campos } = restaurarNivel(p, 5).edicoes;
  assert.equal(campos.nome.original, 'A');
  assert.equal(campos['atributos.forca'].original, 2);
});

test('multiclasse: volta na ordem em que os níveis foram ganhos', async () => {
  const p = await personagemMulticlasse([{ classe: 'Mago', nivel: 1 }]);
  await subirComHistorico(p, 'Mago', 5);
  await subirComHistorico(p, 'Ladino', 8);

  const volta = restaurarNivel(p, 6);
  assert.equal(nivelNa(volta, 'Mago'), 5);
  assert.equal(nivelNa(volta, 'Ladino'), 1);
  await subirComHistorico(volta, 'Mago', 7);
  assert.equal(nivelNa(volta, 'Mago'), 6);
  assert.equal(nivelNa(volta, 'Ladino'), 1);
  assert.deepEqual(niveisDe(volta), [1, 2, 3, 4, 5, 6]);

  assert.equal(temClasse(restaurarNivel(p, 5), 'Ladino'), false);
  assert.equal(subclasseDe(restaurarNivel(p, 2), 'Mago'), '');
});

test('nível sem foto, foto sem dados e nível atual não voltam', () => {
  const p = { classes: [{ classe: 'Mago', nivel: 6 }], historico_niveis: [{ nivel: 4 }, { nivel: 6, dados: {} }] };
  assert.equal(restaurarNivel(p, 3), null);
  assert.equal(restaurarNivel(p, 4), null);
  assert.equal(restaurarNivel(p, 6), null);
});

test('comparação lista o que muda, sai, volta e os itens', () => {
  const antes = {
    classes: [{ classe: 'Mago', nivel: 8 }], pv_max: 50, atributos: { inteligencia: 20 },
    grimorio: [{ nome: 'Bola de Fogo' }], talentos: ['Alerta', 'Alerta'],
    magias_preparadas: [{ nome: 'Sono' }], inventario: [{ nome: 'Anel' }],
  };
  const depois = {
    classes: [{ classe: 'Mago', nivel: 5 }], pv_max: 32, atributos: { inteligencia: 18 },
    grimorio: [], talentos: ['Alerta'], magias_preparadas: [{ nome: 'Escudo' }], inventario: [],
  };
  const r = compararNiveis(antes, depois);
  assert.deepEqual(r.muda, [
    { rotulo: 'Classes', de: 'Mago 8', para: 'Mago 5' },
    { rotulo: 'PV máximo', de: 50, para: 32 },
    { rotulo: 'Inteligência', de: 20, para: 18 },
  ]);
  assert.deepEqual(r.sai, [
    { grupo: 'Talentos', nomes: ['Alerta'] },
    { grupo: 'Magias preparadas', nomes: ['Sono'] },
    { grupo: 'Grimório', nomes: ['Bola de Fogo'] },
  ]);
  assert.deepEqual(r.volta, [{ grupo: 'Magias preparadas', nomes: ['Escudo'] }]);
  assert.deepEqual(r.itens, ['Anel']);
});

/** Item replicado de teste, ligado ao plano `id`. */
const replicado = (nome, id, criado_em = 1) => ({ nome, origem: { tipo: 'replicado', conhecido_id: id, criado_em } });
const artifice = (planos, inventario) => ({
  classes: [{ classe: 'Artífice', nivel: 6 }], recursos: { artifice: { planos: planos.map((id) => ({ id, item_id: id })) } }, inventario,
});
const semArtifice = { acervo: [], maxItens: 0, armeiro: false };

test('itens: replicado de plano que saiu é removido e o item comum fica', () => {
  const p = artifice(['a'], [replicado('A', 'a'), replicado('B', 'b'), { nome: 'Corda' }]);
  assert.deepEqual(removerItensDoNivel(p, { acervo: [], maxItens: 2, armeiro: false }), ['B']);
  assert.deepEqual(p.inventario.map((i) => i.nome), ['A', 'Corda']);
});

test('itens: sem Artífice depois da volta, saem os replicados sem criar o recurso', () => {
  const p = { classes: [{ classe: 'Mago', nivel: 3 }], inventario: [replicado('A', 'a')] };
  assert.deepEqual(removerItensDoNivel(p, semArtifice), ['A']);
  assert.equal(p.recursos?.artifice, undefined);
  const q = { classes: [{ classe: 'Mago', nivel: 3 }], inventario: [{ nome: 'Corda' }] };
  assert.deepEqual(removerItensDoNivel(q, semArtifice), []);
  assert.equal(q.recursos, undefined);
});

test('itens: acima do limite sai o mais antigo, com a regra do Armeiro', () => {
  const tres = () => [replicado('Novo', 'a', 3), replicado('Velho', 'b', 1), replicado('Meio', 'c', 2)];
  assert.deepEqual(removerItensDoNivel(artifice(['a', 'b', 'c'], tres()), { acervo: [], maxItens: 2, armeiro: false }), ['Velho']);
  assert.deepEqual(removerItensDoNivel(artifice(['a', 'b', 'c'], tres()), { acervo: [], maxItens: 3, armeiro: true }), ['Velho']);
});

test('itens: arma do pacto conjurada sai sem o pacto; arma comum só perde o vínculo', () => {
  const conjurada = { nome: 'Lâmina', origem: { tipo: 'pacto_lamina' }, dados: { arma_pacto: true } };
  const p = { classes: [{ classe: 'Mago', nivel: 1 }], inventario: [conjurada] };
  assert.deepEqual(removerItensDoNivel(p, semArtifice), ['Lâmina']);
  assert.equal(p.inventario.length, 0);
  const q = { classes: [{ classe: 'Mago', nivel: 1 }], inventario: [{ nome: 'Adaga', dados: { arma_pacto: true } }] };
  assert.deepEqual(removerItensDoNivel(q, semArtifice), []);
  assert.equal('arma_pacto' in q.inventario[0].dados, false);
  const comPacto = {
    classes: [{ classe: 'Bruxo', nivel: 1 }], recursos: { bruxo: { invocacoes: ['Pacto da Lâmina'] } },
    inventario: [{ nome: 'Lâmina', origem: { tipo: 'pacto_lamina' }, dados: { arma_pacto: true } }],
  };
  assert.deepEqual(removerItensDoNivel(comPacto, semArtifice), []);
  assert.equal(comPacto.inventario[0].dados.arma_pacto, true);
});

test('aumento permanente de item: a marca acompanha os atributos nos dois sentidos', () => {
  const manual = () => ({ nome: 'Manual', dados: { aumento_permanente: { atributo: 'inteligencia', valor: 2 } } });
  const p = { classes: [{ classe: 'Mago', nivel: 4, ordem: 0 }], atributos: { inteligencia: 15 }, inventario: [manual()] };
  const foto4 = criarFoto(p);
  p.classes[0].nivel = 5;
  p.atributos.inteligencia = 17;
  p.inventario[0].aumento_aplicado = true;
  p.historico_niveis = [foto4];

  const volta = restaurarNivel(p, 4);
  assert.equal(volta.atributos.inteligencia, 15);
  assert.equal('aumento_aplicado' in volta.inventario[0], false, 'o item pode ser aplicado de novo');
  assert.deepEqual(compararNiveis(p, volta).reaplicar, ['Manual']);

  const retorno = restaurarNivel(volta, 5);
  assert.equal(retorno.atributos.inteligencia, 17);
  assert.equal(retorno.inventario[0].aumento_aplicado, true, 'o aumento já está nos atributos');
});

test('foto sem classe, nível ou atributos não volta', () => {
  const base = (dados) => ({ classes: [{ classe: 'Mago', nivel: 6 }], historico_niveis: [{ nivel: 3, dados }] });
  assert.equal(restaurarNivel(base({}), 3), null);
  assert.equal(restaurarNivel(base({ classes: [{ classe: 'Mago', nivel: 3 }] }), 3), null);
  assert.equal(restaurarNivel(base({ classes: [{ classe: 'Mago', nivel: 2 }], atributos: {} }), 3), null);
});

test('PV leva em conta o Amuleto da Saúde equipado depois da foto', () => {
  const amuleto = {
    nome: 'Amuleto da Saúde', tipo: 'magico', equipado: true, sintonizado: true,
    dados: { requer_sintonizacao: true, efeitos: [{ alvo: 'atributo', atributo: 'constituicao', minimo: 19 }] },
  };
  const p = {
    classes: [{ classe: 'Mago', nivel: 5 }], nivel: 5, atributos: { constituicao: 10 }, pv_max: 42, pv_atual: 34,
    bonus_pv_itens_con_aplicado: 20, inventario: [amuleto],
    historico_niveis: [{ nivel: 4, dados: { classes: [{ classe: 'Mago', nivel: 4 }], nivel: 4, atributos: { constituicao: 10 }, pv_max: 18 } }],
  };
  const volta = restaurarNivel(p, 4);
  assert.equal(volta.pv_max, 34);
  assert.equal(volta.pv_atual, 34);
});
