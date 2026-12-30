// ============================================================
// Números da ficha em Forma Selvagem: CA, perícias, salvaguardas,
// equipamento e lembretes de ataque, com classe única e multiclasse.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAIZ, modulosApp } from './harness.mjs';

const { utils } = await modulosApp();
const importar = (arq) => import(pathToFileURL(resolve(RAIZ, 'site/js', arq)).href);
const N = await importar('regras-numeros-forma.js');
const F = await importar('regras-forma-selvagem.js');
const { lerBlocoFera } = await importar('regras-bloco-fera.js');
const { atributoEfetivo } = await importar('regras-atributos.js');
const { sanearFicha } = await importar('regras-sanear-ficha.js');

const criaturas = JSON.parse(readFileSync(resolve(RAIZ, 'dados/apendices/criaturas.json'), 'utf-8')).criaturas;
const fera = (nome) => criaturas.find((c) => c.nome === nome);
const LOBO = fera('Lobo');
const URSO = fera('Urso Pardo');
const BLOCO_LOBO = lerBlocoFera(LOBO);
const BLOCO_URSO = lerBlocoFera(URSO);
const LUA = 'Círculo da Lua';
const TERRA = 'Círculo da Terra';
const SALVAGUARDAS = {
  Druida: ['Inteligência', 'Sabedoria'], Guerreiro: ['Força', 'Constituição'],
  Bárbaro: ['Força', 'Constituição'], Monge: ['Força', 'Destreza'],
};

/** Personagem montado de pares [classe, nível, subclasse], com os espelhos da ficha. */
function personagem(classes, { sab = 10, ...extra } = {}) {
  return {
    classes: classes.map(([classe, nivel, subclasse = ''], ordem) => ({ classe, nivel, subclasse, ordem })),
    classe: classes[0][0], subclasse: classes[0][2] || '',
    nivel: classes.reduce((s, c) => s + c[1], 0),
    atributos: { forca: 8, destreza: 10, constituicao: 10, inteligencia: 12, sabedoria: sab, carisma: 9 },
    salvaguardas_proficientes: SALVAGUARDAS[classes[0][0]],
    pericias_proficientes: [], inventario: [], efeitos_magicos: [], ...extra,
  };
}

/** Coloca o personagem na forma com a escolha de equipamento. */
function emForma(p, criatura, equipamento) {
  F.assumirForma(p, criatura, { nivel: 2, equipamento });
  return p;
}

/** Item equipado do inventário. */
const item = (nome, tipo, dados = {}) => ({ nome, tipo, equipado: true, sintonizado: true, quantidade: 1, dados });
const ANEL = item('Anel de Proteção', 'magico', { requer_sintonizacao: true, efeitos: [{ alvo: 'ca', valor: 1 }, { alvo: 'salvaguarda', valor: 1 }] });
const COTA = item('Cota de Malha', 'armadura', { categoria: 'Pesada', ca: '16' });
const ESCUDO = item('Escudo', 'armadura', { categoria: 'Escudo', ca: '+2' });
const MANOPLAS = item('Manoplas de Poder do Ogro', 'magico', { requer_sintonizacao: true, efeitos: [{ alvo: 'atributo', atributo: 'forca', minimo: 19 }] });

test('Druida 6 da Lua em Urso Pardo: CA, Percepção e salvaguarda de Constituição', () => {
  const p = personagem([['Druida', 6, LUA]], { sab: 18, pericias_proficientes: ['Percepção'] });
  assert.equal(N.caEmForma(p, URSO), 17);
  assert.deepEqual(N.periciaEmForma(p, BLOCO_URSO, 'Percepção'), { bonus: 7, proficiente: true, doBloco: false });
  assert.deepEqual(N.salvaguardaEmForma(p, BLOCO_URSO, 'constituicao'), { bonus: 6, proficiente: false, doBloco: false });
});

test('Druida da Terra em Lobo: CA do bloco e Furtividade pela proficiência da Fera', () => {
  const p = personagem([['Druida', 6, TERRA]], { sab: 18 });
  assert.equal(N.caEmForma(p, LOBO), 12);
  assert.deepEqual(N.periciaEmForma(p, BLOCO_LOBO, 'Furtividade'), { bonus: 5, proficiente: true, doBloco: false });
  const tres = personagem([['Druida', 3]], { sab: 18 });
  assert.equal(N.periciaEmForma(tres, BLOCO_LOBO, 'Furtividade').bonus, 4);
});

test('o número do bloco vale quando é maior', () => {
  const p = personagem([['Druida', 2]], { sab: 8 });
  assert.deepEqual(N.periciaEmForma(p, BLOCO_LOBO, 'Percepção'), { bonus: 5, proficiente: true, doBloco: true });
});

test('multiclasse: salvaguarda, Defesa sem Armadura e Círculo da Lua em segunda classe', () => {
  const guerreiro = personagem([['Guerreiro', 5], ['Druida', 2]]);
  assert.equal(N.salvaguardaEmForma(guerreiro, BLOCO_LOBO, 'forca').bonus, 5);
  assert.equal(N.caEmForma(personagem([['Bárbaro', 1], ['Druida', 2]]), LOBO), 13);
  assert.equal(N.caEmForma(personagem([['Monge', 2], ['Druida', 2]], { sab: 16 }), LOBO), 15);
  assert.equal(N.caEmForma(personagem([['Guerreiro', 5], ['Druida', 6, LUA]], { sab: 18 }), URSO), 17);
  assert.equal(N.caEmForma(personagem([['Druida', 6, LUA], ['Guerreiro', 5]], { sab: 18 }), URSO), 17);
});

test('Anel de Proteção só conta em uso', () => {
  const usado = emForma(personagem([['Druida', 2]], { inventario: [ANEL] }), LOBO, 'usado');
  const fundido = emForma(personagem([['Druida', 2]], { inventario: [ANEL] }), LOBO, 'fundido');
  assert.equal(N.caEmForma(usado, LOBO), 13);
  assert.equal(N.caEmForma(fundido, LOBO), 12);
  const des = (p) => N.salvaguardaEmForma(p, BLOCO_LOBO, 'destreza').bonus;
  assert.equal(des(usado), des(fundido) + 1);
});

test('armadura vestida conta em uso; escudo nunca', () => {
  const inventario = [COTA, ESCUDO];
  assert.equal(N.caEmForma(emForma(personagem([['Druida', 2]], { inventario }), LOBO, 'usado'), LOBO), 16);
  assert.equal(N.caEmForma(emForma(personagem([['Druida', 2]], { inventario }), LOBO, 'fundido'), LOBO), 12);
});

test('item que define atributo só vale em uso', () => {
  const forca = (equipamento) => {
    const p = emForma(personagem([['Druida', 2]], { inventario: [MANOPLAS] }), LOBO, equipamento);
    return atributoEfetivo(N.personagemEmJogo(p, BLOCO_LOBO), 'forca');
  };
  assert.equal(forca('usado'), 19);
  assert.equal(forca('fundido'), 14);
});

test('armas e itens de mão saem da cópia mesmo em uso', () => {
  const p = emForma(personagem([['Druida', 2]], {
    inventario: [ANEL, item('Cimitarra', 'arma'), ESCUDO, item('Varinha', 'magico', { linha_tipo: 'Varinha, Raro' })],
  }), LOBO, 'usado');
  assert.deepEqual(N.personagemEmJogo(p, BLOCO_LOBO).inventario.map((i) => i.nome), ['Anel de Proteção']);
});

test('efeitos mágicos: Escudo da Fé, Pele-Casca e Passo Sem Rastro', () => {
  const fe = [{ nome: 'Escudo da Fé', tipo_efeito: 'bonus', valor: 2 }];
  for (const equipamento of ['usado', 'fundido']) {
    const p = emForma(personagem([['Druida', 2]], { efeitos_magicos: fe }), LOBO, equipamento);
    assert.equal(N.caEmForma(p, LOBO), 14, equipamento);
  }
  const casca = personagem([['Druida', 2]], { efeitos_magicos: [{ nome: 'Pele-Casca', tipo_efeito: 'minimo', valor: 17 }] });
  assert.equal(N.caEmForma(casca, LOBO), 17);
  const passo = personagem([['Druida', 2]], {
    sab: 8,
    efeitos_magicos: ['Furtividade', 'Percepção'].map((pericia) => ({ tipo: 'bonus_pericia', pericia, bonus: 10 })),
  });
  assert.equal(N.periciaEmForma(passo, BLOCO_LOBO, 'Furtividade').bonus, 14);
  assert.equal(N.periciaEmForma(passo, BLOCO_LOBO, 'Percepção').bonus, 15, 'soma depois da comparação');
});

test('CA mínima de efeito é o último passo: não recebe bônus por cima', () => {
  const casca = { nome: 'Pele-Casca', tipo_efeito: 'minimo', valor: 17 };
  const fe = { nome: 'Escudo da Fé', tipo_efeito: 'bonus', valor: 2 };
  const manual = { tipo: 'modificador_manual', alvo: 'ca', valor: 1 };
  const ca = (efeitos_magicos, extra = {}) => N.caEmForma(
    emForma(personagem([['Druida', 2]], { efeitos_magicos, ...extra }), LOBO, 'usado'), LOBO);
  assert.equal(ca([casca, fe]), 17);
  assert.equal(ca([fe, casca]), 17);
  assert.equal(ca([casca, manual]), 17);
  assert.equal(ca([casca, fe], { inventario: [COTA] }), 18, 'os bônus superam o mínimo');
});

test('traço de espécie não vale em forma', () => {
  const p = personagem([['Druida', 2]], { especie: 'Warforged' });
  assert.equal(N.caEmForma(p, LOBO), 12);
});

test('a cópia não altera o personagem e mantém os atributos mentais', () => {
  const p = emForma(personagem([['Druida', 6, LUA]], {
    sab: 18, especie: 'Elfo', inventario: [ANEL, ESCUDO], tracos_escolhidos: ['x'], ca_alternativa_escolhida: 'Druida',
    pericias_proficientes: ['Natureza'],
  }), LOBO, 'usado');
  const antes = structuredClone(p);
  const copia = N.personagemEmJogo(p, BLOCO_LOBO);
  N.caEmForma(p, LOBO);
  N.salvaguardaEmForma(p, BLOCO_LOBO, 'constituicao');
  assert.deepEqual(p, antes);
  assert.deepEqual(copia.atributos, { forca: 14, destreza: 15, constituicao: 12, inteligencia: 12, sabedoria: 18, carisma: 9 });
  assert.deepEqual(copia.pericias_proficientes, ['Natureza', 'Furtividade', 'Percepção']);
  assert.equal(copia.especie, '');
});

test('equipamento: ausente vale fundido e sanearFicha corrige valor desconhecido', () => {
  const forma = (equipamento) => personagem([['Druida', 2]], {
    recursos: { druida: { forma_selvagem_atual: { forma: 'Lobo', horas: 1, pv_temporarios: 2, equipamento } } },
  });
  const antiga = forma(undefined);
  delete antiga.recursos.druida.forma_selvagem_atual.equipamento;
  assert.equal(N.equipamentoDaForma(antiga), 'fundido');
  sanearFicha(antiga);
  assert.ok(!('equipamento' in antiga.recursos.druida.forma_selvagem_atual));
  for (const [gravado, esperado] of [['outro', 'fundido'], ['usado', 'usado'], ['fundido', 'fundido']]) {
    const p = forma(gravado);
    sanearFicha(p);
    assert.equal(p.recursos.druida.forma_selvagem_atual.equipamento, esperado, gravado);
  }
  assert.equal(N.equipamentoDaForma(emForma(personagem([['Druida', 2]]), LOBO, 'usado')), 'usado');
  assert.equal(N.equipamentoDaForma(emForma(personagem([['Druida', 2]]), LOBO)), 'fundido');
});

test('calcCA: o piso entra antes do escudo e dos bônus; sem piso nada muda', () => {
  const p = personagem([['Druida', 2]], { inventario: [ESCUDO, ANEL] });
  assert.equal(utils.calcCA(p), 13);
  assert.equal(utils.calcCA(p, null, { caBaseMinima: 14 }), 17);
  assert.equal(utils.calcCA(p, null, { caBaseMinima: 5 }), 13);
});

test('passivaEmForma é 10 + a perícia em forma, com classe única e com Fúria em multiclasse', () => {
  const druida = personagem([['Druida', 6, LUA]], { sab: 18, pericias_proficientes: ['Percepção'] });
  assert.equal(N.passivaEmForma(druida, BLOCO_URSO, 'Percepção'), 10 + N.periciaEmForma(druida, BLOCO_URSO, 'Percepção').bonus);
  assert.equal(N.passivaEmForma(druida, BLOCO_URSO, 'Percepção'), 17);

  const misto = personagem([['Bárbaro', 3], ['Druida', 3]], { pericias_proficientes: ['Percepção'] });
  const opcoes = { emFuria: true, forcaPrimordialAtiva: true };
  for (const escolha of [{}, opcoes]) {
    assert.equal(N.passivaEmForma(misto, BLOCO_URSO, 'Percepção', escolha),
      10 + N.periciaEmForma(misto, BLOCO_URSO, 'Percepção', escolha).bonus);
  }
  assert.equal(N.passivaEmForma(misto, BLOCO_URSO, 'Percepção'), 13);
  assert.equal(N.passivaEmForma(misto, BLOCO_URSO, 'Percepção', opcoes), 16);
});

test('lembretes de ataque por nível de Druida', () => {
  const de = (classes) => N.lembretesDeAtaque(personagem(classes)).join('\n');
  assert.deepEqual(N.lembretesDeAtaque(personagem([['Druida', 6, TERRA]])), []);
  assert.match(de([['Druida', 7, TERRA]]), /1d8.*se você escolheu Ataque Primal/);
  assert.match(de([['Druida', 15, TERRA]]), /2d8.*se você escolheu Ataque Primal/);
  assert.doesNotMatch(de([['Druida', 15, TERRA]]), /1d8/);
  assert.match(de([['Druida', 6, LUA]]), /Radiante/);
  assert.doesNotMatch(de([['Druida', 6, LUA]]), /2d10/);
  assert.match(de([['Druida', 14, LUA]]), /2d10/);
  assert.doesNotMatch(de([['Guerreiro', 9], ['Druida', 6, LUA]]), /Ataque Primal/);
});
