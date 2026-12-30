// Ordem dos blocos do turno: classe principal, perfil da ficha e lista de blocos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classePrincipal, ordemDosBlocos, perfilDaFicha } from '../../../site/js/regras-ordem-ficha.js';

// Entrada de classes[] na ordem de aquisição dada.
const c = (classe, nivel, ordem = 0, subclasse = '') => ({ classe, nivel, ordem, subclasse });

// Personagem com as classes dadas.
const p = (...classes) => ({ classes });

// Druida em Forma Selvagem, com o Círculo dado e as demais classes.
const emForma = (circulo, ...outras) => ({
  ...p(c('Druida', 5, 0, circulo), ...outras),
  recursos: { druida: { forma_selvagem_atual: { forma: 'Lobo' } } },
});

const CASOS = [
  ['conjurador', 'Mago 5', p(c('Mago', 5))],
  ['conjurador', 'Bruxo 3', p(c('Bruxo', 3))],
  ['conjurador', 'Clérigo 5 / Mago 5', p(c('Clérigo', 5), c('Mago', 5, 1))],
  ['conjurador', 'Guerreiro 5 / Mago 5', p(c('Guerreiro', 5), c('Mago', 5, 1))],
  ['conjurador', 'Mago 5 / Guerreiro 5', p(c('Mago', 5), c('Guerreiro', 5, 1))],
  ['conjurador', 'Paladino 5 / Clérigo 5', p(c('Paladino', 5), c('Clérigo', 5, 1))],
  ['misto', 'Guerreiro 8 / Mago 1', p(c('Guerreiro', 8), c('Mago', 1, 1))],
  ['misto', 'Bárbaro 6 / Druida 2', p(c('Bárbaro', 6), c('Druida', 2, 1))],
  ['misto', 'Paladino 5', p(c('Paladino', 5))],
  ['misto', 'Guardião 5', p(c('Guardião', 5))],
  ['misto', 'Artífice 5', p(c('Artífice', 5))],
  ['misto', 'Guerreiro 5 Cavaleiro Místico', p(c('Guerreiro', 5, 0, 'Cavaleiro Místico'))],
  ['misto', 'Ladino 5 Trapaceiro Arcano', p(c('Ladino', 5, 0, 'Trapaceiro Arcano'))],
  ['marcial', 'Guerreiro 8 Campeão', p(c('Guerreiro', 8, 0, 'Campeão'))],
  ['marcial', 'Bárbaro 5 / Monge 5', p(c('Bárbaro', 5), c('Monge', 5, 1))],
  ['marcial', 'sem classe', {}],
  ['marcial', 'Druida 5 Terra em forma', emForma('Círculo da Terra')],
  ['marcial', 'Druida 5 Terra / Guerreiro 5 em forma', emForma('Círculo da Terra', c('Guerreiro', 5, 1))],
  ['conjurador', 'Druida 5 Lua em forma', emForma('Círculo da Lua')],
  ['conjurador', 'Druida 18 Terra em forma', {
    ...emForma('Círculo da Terra'), ...p(c('Druida', 18, 0, 'Círculo da Terra')),
  }],
  ['conjurador', 'ficha antiga sem classes[]', { classe: 'Mago', nivel: 5 }],
];

for (const [perfil, nome, personagem] of CASOS) {
  test(`perfil ${perfil}: ${nome}`, () => {
    assert.equal(perfilDaFicha(personagem), perfil);
  });
}

test('classe principal: maior nível, depois conjuração mais forte, depois a adquirida primeiro', () => {
  assert.equal(classePrincipal(p(c('Mago', 3), c('Guerreiro', 5, 1))).classe, 'Guerreiro');
  assert.equal(classePrincipal(p(c('Guerreiro', 5), c('Paladino', 5, 1))).classe, 'Paladino');
  assert.equal(classePrincipal(p(c('Paladino', 5), c('Mago', 5, 1))).classe, 'Mago');
  assert.equal(classePrincipal(p(c('Guerreiro', 5), c('Ladino', 5, 1, 'Trapaceiro Arcano'))).classe, 'Ladino');
  assert.equal(classePrincipal(p(c('Mago', 5, 1), c('Clérigo', 5, 0))).classe, 'Clérigo');
  assert.equal(classePrincipal({}), null);
});

test('ordem dos blocos de cada perfil', () => {
  assert.deepEqual(ordemDosBlocos('conjurador'), ['magias', 'emCampo', 'ataques', 'recursos']);
  assert.deepEqual(ordemDosBlocos('misto'), ['ataques', 'emCampo', 'magias', 'recursos']);
  assert.deepEqual(ordemDosBlocos('marcial'), ['ataques', 'emCampo', 'recursos', 'magias']);
});
