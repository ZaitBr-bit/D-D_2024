// ============================================================
// Issue #164: Arma de Fogo Arcana do Artilheiro -- quem pode, o que pode ser a arma
// e quais magias recebem o 1d8.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAGIAS_ARTIFICE_COM_DANO, armaArcana, encerrarArmaArcana, magiaRecebeArmaArcana,
  podeSerArmaArcana, temArmaArcana, vincularArmaArcana,
} from '../../../site/js/regras-arma-arcana.js';

/** Item mágico do inventário, como o catálogo grava. */
const item = (nome, extra = {}) => ({ nome, tipo: 'magico', quantidade: 1, equipado: true, dados: { tipo_item: 'Item Mágico' }, ...extra });
/** Artífice de classe única na subclasse e nível dados. */
const artifice = (nivel = 5, subclasse = 'Artilheiro', inventario = []) => ({ classes: [{ classe: 'Artífice', subclasse, nivel, ordem: 0 }], inventario });
/** Artífice 5 / Mago 5. */
const multi = (inventario = []) => ({
  classes: [{ classe: 'Artífice', subclasse: 'Artilheiro', nivel: 5, ordem: 0 }, { classe: 'Mago', subclasse: '', nivel: 5, ordem: 1 }],
  inventario,
});
/** Personagem já com a Varinha vinculada. */
const comArma = (p) => { const v = item('Varinha'); p.inventario = [v]; vincularArmaArcana(p, v); return p; };

test('só o Artilheiro de nível 5 ou mais tem a característica', () => {
  assert.equal(temArmaArcana(artifice(5)), true);
  assert.equal(temArmaArcana(artifice(4)), false);
  assert.equal(temArmaArcana(artifice(5, 'Armeiro')), false);
  assert.equal(temArmaArcana(multi()), true);
});

test('aceita Bastão, Cajado, Varinha, Cetro e arma Marcial à Distância', () => {
  for (const nome of ['Varinha das Teias', 'Cajado da Cura', 'Bastão do Alerta', 'Cetro', 'Cajado de madeira (também um Bastão)']) {
    assert.equal(podeSerArmaArcana(item(nome)), true, nome);
  }
  assert.equal(podeSerArmaArcana({ nome: 'Arco Longo', tipo: 'arma', dados: { categoria: 'Armas Marciais à Distância' } }), true);
  assert.equal(podeSerArmaArcana({ nome: 'Cajado', tipo: 'arma', dados: { categoria: 'Armas Simples Corpo a Corpo' } }), true);
  assert.equal(podeSerArmaArcana({ nome: 'Arco Curto', tipo: 'arma', dados: { categoria: 'Armas Simples à Distância' } }), false);
  assert.equal(podeSerArmaArcana({ nome: 'Espada Longa', tipo: 'arma', dados: { categoria: 'Armas Marciais Corpo a Corpo' } }), false);
  assert.equal(podeSerArmaArcana(item('Orbe')), false);
  assert.equal(podeSerArmaArcana(item('Varinhas e Outras Histórias')), false);
  assert.equal(podeSerArmaArcana(null), false);
});

test('só um item fica marcado, e encerrar tira a marca', () => {
  const a = item('Varinha');
  const b = { nome: 'Cetro', tipo: 'equipamento', equipado: true };
  const p = artifice(5, 'Artilheiro', [a, b]);
  assert.equal(vincularArmaArcana(p, a), true);
  assert.equal(vincularArmaArcana(p, b), true);
  assert.equal(a.dados.arma_arcana, undefined);
  assert.equal(armaArcana(p), b);
  encerrarArmaArcana(p);
  assert.equal(armaArcana(p), null);
  assert.equal(vincularArmaArcana(p, item('Orbe')), false);
});

test('magia de Artífice com dano recebe o dado; as demais não', () => {
  const p = comArma(artifice());
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo', classe: 'Artífice' }), true);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo' }), true, 'ficha de classe única sem classe gravada');
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Luz', classe: 'Artífice' }), false);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Resistência', classe: 'Artífice' }), false);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo', origem: 'especie' }), false);
  assert.equal(magiaRecebeArmaArcana(p, null), false);
});

test('multiclasse: magia de Mago não recebe; a concedida do Artilheiro sem classe recebe', () => {
  const p = comArma(multi());
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo', classe: 'Mago' }), false);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo', classe: 'Artífice' }), true);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo' }), false);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio Ardente', origem: 'sempre' }), true);
});

test('sem arma, desequipada ou abaixo do nível 5 nada recebe', () => {
  const magia = { nome: 'Raio de Fogo', classe: 'Artífice' };
  assert.equal(magiaRecebeArmaArcana(artifice(), magia), false);
  const p = comArma(artifice());
  p.inventario[0].equipado = false;
  assert.equal(magiaRecebeArmaArcana(p, magia), false);
  p.inventario[0].equipado = true;
  p.classes[0].nivel = 4;
  assert.equal(magiaRecebeArmaArcana(p, magia), false);
});

test('toda magia da lista é de Artífice ou do Artilheiro', () => {
  const classe = JSON.parse(readFileSync(new URL('../../../dados/tasha/artifice/classe.json', import.meta.url), 'utf8'));
  const tabela = classe.subclasses.find(s => s.nome === 'Artilheiro').caracteristicas.find(c => c.nome === 'Magias de Artilheiro').descricao;
  const daClasse = new Set(Object.values(classe.lista_magias).flat().map(m => m.nome));
  assert.equal(MAGIAS_ARTIFICE_COM_DANO.size, 24);
  for (const nome of MAGIAS_ARTIFICE_COM_DANO) assert.ok(daClasse.has(nome) || tabela.includes(nome), nome);
});

test('magia de talento não recebe, seja qual for a origem gravada', () => {
  const p = comArma(artifice());
  for (const origem of ['iniciado_em_magia', 'tocado_por_fadas', 'tocado_pelas_sombras', 'conjurador_ritualista', 'telecinetico', 'adicionada_manual']) {
    assert.equal(magiaRecebeArmaArcana(p, { nome: 'Onda Trovejante', origem }), false, origem);
  }
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo', origem: 'manual' }), true);
});

test('sempre preparada do Artilheiro recebe mesmo com a classe do Mago na entrada', () => {
  const p = comArma(multi());
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Bola de Fogo', classe: 'Mago', origem: 'sempre' }), true);
  assert.equal(magiaRecebeArmaArcana(p, { nome: 'Raio de Fogo', classe: 'Mago', origem: 'sempre' }), false, 'fora da tabela do Artilheiro');
});

test('item personalizado: categoria de arma ou a palavra em qualquer posição', () => {
  assert.equal(podeSerArmaArcana({ nome: 'Besta do Vovô', tipo: 'customizado', dados: { categoria: 'Armas Marciais à Distância' } }), true);
  assert.equal(podeSerArmaArcana({ nome: 'Velho Cajado', tipo: 'customizado', dados: {} }), true);
  assert.equal(podeSerArmaArcana({ nome: 'Encajado', tipo: 'customizado', dados: {} }), false);
  assert.equal(podeSerArmaArcana(item('Velho Cajado')), false, 'item do catálogo: só pelo começo do nome');
});
