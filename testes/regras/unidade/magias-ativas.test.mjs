// Registro de magia ativa: toda magia de duração de 1 minuto ou mais fica em efeitos_magicos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  magiaPodeFicarAtiva, registrarMagiaAtiva, encerrarMagiaAtiva, magiaEstaAtiva, listaMagiasAtivas,
} from '../../../site/js/regras-magias-ativas.js';

test('duração de 1 minuto ou mais, ou até ser dissipada/ativada, pode ficar ativa', () => {
  for (const d of ['8 horas', 'Até ser dissipada', 'Até ser dissipada ou acionada', 'Concentração, até 1 minuto', '10 dias', '1 minuto']) {
    assert.equal(magiaPodeFicarAtiva(d), true, d);
  }
});

test('instantânea, rodadas, especial e vazio não ficam ativos', () => {
  for (const d of ['Instantânea', '1 rodada', 'Concentração, até 6 rodadas', 'Especial', '', undefined, null]) {
    assert.equal(magiaPodeFicarAtiva(d), false, String(d));
  }
});

test('registra a entrada magia_ativa com rótulo e sem Concentração', () => {
  const p = { efeitos_magicos: [] };
  const ok = registrarMagiaAtiva(p, { nome: 'Cão Fiel de Mordenkainen', circulo: 3, duracao: '8 horas' });
  assert.equal(ok, true);
  assert.deepEqual(p.efeitos_magicos, [{
    nome: 'Cão Fiel de Mordenkainen', tipo: 'magia_ativa', concentracao: false, circulo: 3,
    duracao: '8 horas', rotulo: 'Ativa: 8 horas',
  }]);
});

test('cria efeitos_magicos quando o personagem ainda não tem a lista', () => {
  const p = {};
  assert.equal(registrarMagiaAtiva(p, { nome: 'Alarme', circulo: 1, duracao: '8 horas' }), true);
  assert.equal(p.efeitos_magicos.length, 1);
});

test('duração instantânea não registra nada', () => {
  const p = { efeitos_magicos: [] };
  assert.equal(registrarMagiaAtiva(p, { nome: 'Bola de Fogo', circulo: 3, duracao: 'Instantânea' }), false);
  assert.equal(p.efeitos_magicos.length, 0);
});

test('registrar duas vezes não duplica: a segunda substitui a primeira', () => {
  const p = { efeitos_magicos: [] };
  registrarMagiaAtiva(p, { nome: 'Alarme', circulo: 1, duracao: '8 horas' });
  assert.equal(registrarMagiaAtiva(p, { nome: 'Alarme', circulo: 2, duracao: '8 horas' }), true);
  assert.equal(p.efeitos_magicos.length, 1);
  assert.equal(p.efeitos_magicos[0].circulo, 2);
});

test('magia que já tem entrada de Concentração ou da lista curada não ganha magia_ativa', () => {
  const p = { efeitos_magicos: [
    { nome: 'Bênção', tipo: 'concentracao_generica', concentracao: true, circulo: 1, rotulo: 'Concentrando em Bênção' },
    { nome: 'Escudo da Fé', tipo_efeito: 'bonus', valor: 2, concentracao: true, circulo: 1 },
    { nome: 'Passo Sem Rastro (Desv.)', tipo: 'desv_ataques_contra_mim', concentracao: false, circulo: 2 },
  ] };
  assert.equal(registrarMagiaAtiva(p, { nome: 'Bênção', circulo: 1, duracao: 'Concentração, até 1 minuto' }), false);
  assert.equal(registrarMagiaAtiva(p, { nome: 'Escudo da Fé', circulo: 1, duracao: 'Concentração, até 10 minutos' }), false);
  assert.equal(registrarMagiaAtiva(p, { nome: 'Passo Sem Rastro', circulo: 2, duracao: 'Concentração, até 1 hora' }), false);
  assert.equal(p.efeitos_magicos.length, 3);
});

test('encerrarMagiaAtiva remove só a entrada magia_ativa do nome', () => {
  const p = { efeitos_magicos: [
    { nome: 'Alarme', tipo: 'magia_ativa', concentracao: false, circulo: 1, duracao: '8 horas', rotulo: 'Ativa: 8 horas' },
    { nome: 'Bênção', tipo: 'concentracao_generica', concentracao: true, circulo: 1 },
  ] };
  assert.equal(encerrarMagiaAtiva(p, 'Bênção'), false);
  assert.equal(p.efeitos_magicos.length, 2);
  assert.equal(encerrarMagiaAtiva(p, 'Alarme'), true);
  assert.deepEqual(p.efeitos_magicos.map(e => e.nome), ['Bênção']);
});

test('magiaEstaAtiva acha por nome base, de qualquer tipo', () => {
  const p = { efeitos_magicos: [
    { nome: 'Alarme', tipo: 'magia_ativa', concentracao: false, circulo: 1 },
    { nome: 'Aura de Vida (PV Máx)', tipo: 'bonus_pv_max', concentracao: true, circulo: 4 },
  ] };
  assert.equal(magiaEstaAtiva(p, 'Alarme').tipo, 'magia_ativa');
  assert.equal(magiaEstaAtiva(p, 'Aura de Vida').tipo, 'bonus_pv_max');
  assert.equal(magiaEstaAtiva(p, 'Bênção'), null);
  assert.equal(magiaEstaAtiva({}, 'Alarme'), null);
});

test('nota de Metamagia e modificador manual não contam como magia ativa', () => {
  const p = { efeitos_magicos: [
    { nome: 'Bola de Fogo (Duplicada)', tipo: 'metamagia_info', temporario: true, circulo: 3 },
    { nome: 'Bola de Fogo', tipo: 'modificador_manual', manual: true, alvo: 'ca', valor: 1 },
    { nome: 'Alarme', manual: true, circulo: 1 },
  ] };
  assert.equal(magiaEstaAtiva(p, 'Bola de Fogo'), null);
  assert.equal(magiaEstaAtiva(p, 'Alarme'), null);
});

test('nota de Metamagia presente não impede registrar a magia como ativa', () => {
  const p = { efeitos_magicos: [{ nome: 'Visão no Escuro (Duplicada)', tipo: 'metamagia_info', temporario: true, circulo: 2 }] };
  assert.equal(registrarMagiaAtiva(p, { nome: 'Visão no Escuro', circulo: 2, duracao: '8 horas' }), true);
  assert.equal(magiaEstaAtiva(p, 'Visão no Escuro').tipo, 'magia_ativa');
});

test('listaMagiasAtivas junta os três tipos sem repetir o nome base', () => {
  const p = { efeitos_magicos: [
    { nome: 'Alarme', tipo: 'magia_ativa', concentracao: false, circulo: 1, duracao: '8 horas' },
    { nome: 'Bênção', tipo: 'concentracao_generica', concentracao: true, circulo: 1, rotulo: 'Concentrando em Bênção' },
    { nome: 'Aura de Vida', tipo: 'resistencia', tipos_dano: ['Necrótico'], concentracao: true, circulo: 4, rotulo: 'Resist.' },
    { nome: 'Aura de Vida (PV Máx)', tipo: 'bonus_pv_max', concentracao: true, circulo: 4 },
    { nome: 'Dano', tipo: 'modificador_manual', manual: true, alvo: 'ca', valor: 1 },
  ] };
  const lista = listaMagiasAtivas(p);
  assert.deepEqual(lista.map(m => m.nome), ['Alarme', 'Bênção', 'Aura de Vida']);
  assert.deepEqual(lista[0], { nome: 'Alarme', circulo: 1, duracao: '8 horas', concentracao: false });
  assert.equal(lista[1].concentracao, true);
});
