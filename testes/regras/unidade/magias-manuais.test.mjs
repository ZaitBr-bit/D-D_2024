// Oraculos de site/js/regras-magias-manuais.js e da isencao da origem 'adicionada_manual'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp, personagemMulticlasse, subirAteNivel } from './harness.mjs';

test('circuloMaximoDasReservas pega o maior circulo; sem reserva e 0', async () => {
  const { magiasManuais } = await modulosApp();
  assert.equal(magiasManuais.circuloMaximoDasReservas([{ circulo: 1 }, { circulo: 3 }, { circulo: 2 }]), 3);
  assert.equal(magiasManuais.circuloMaximoDasReservas([]), 0);
  assert.equal(magiasManuais.circuloMaximoDasReservas(undefined), 0);
});

test('Bruxo 5 tem teto de circulo vindo do pacto', async () => {
  const { magiasManuais, db } = await modulosApp();
  const { montarReservasDeEspacos } = await import('../../../site/js/sheet/reservas-espacos.js');
  const p = await personagemMulticlasse([{ classe: 'Bruxo', nivel: 5 }]);
  const mapa = new Map([['Bruxo', await db.getClasse('Bruxo')]]);
  assert.equal(magiasManuais.circuloMaximoDasReservas(montarReservasDeEspacos(p, mapa)), 3);
});

test('magiasAdicionaveis respeita o teto e sempre traz truques', async () => {
  const { magiasManuais, db } = await modulosApp();
  const indice = (await db.getIndiceMagias()).magias;
  const ate2 = magiasManuais.magiasAdicionaveis(indice, 2);
  assert.ok(ate2.length > 0 && ate2.every(m => m.circulo <= 2));
  assert.ok(ate2.some(m => m.circulo === 0));
  assert.ok(magiasManuais.magiasAdicionaveis(indice, 0).every(m => m.circulo === 0));
});

test('montarEntradaMagiaManual apara o motivo e omite chave vazia', async () => {
  const { magiasManuais } = await modulosApp();
  assert.deepEqual(
    magiasManuais.montarEntradaMagiaManual({ nome: 'Bênção', circulo: 1, observacao: '  presente do templo  ', classe: '' }),
    { nome: 'Bênção', circulo: 1, origem: 'adicionada_manual', adicao_manual: true, observacao: 'presente do templo' });
});

test('nomesDeMagiasDoPersonagem junta preparadas e truques; destino segue o circulo', async () => {
  const { magiasManuais } = await modulosApp();
  const nomes = magiasManuais.nomesDeMagiasDoPersonagem({
    magias_preparadas: [{ nome: 'Bênção' }], magias_conhecidas: [{ nome: 'Luz' }] });
  assert.ok(nomes.has('Bênção') && nomes.has('Luz'));
  assert.equal(magiasManuais.listaDestinoMagiaManual(0), 'magias_conhecidas');
  assert.equal(magiasManuais.listaDestinoMagiaManual(3), 'magias_preparadas');
});

test('origem adicionada_manual nao conta em limite nem entra em troca', async () => {
  const { regrasOrigensMagia: o } = await modulosApp();
  const m = { origem: 'adicionada_manual' };
  assert.equal(o.magiaContaNoLimite(m), false);
  assert.equal(o.truqueContaNoLimite(m), false);
  assert.equal(o.truqueEhTrocavel(m), false);
});

test('subida de nivel preserva a magia e o truque adicionados', async () => {
  const p = await personagemMulticlasse([{ classe: 'Clérigo', nivel: 3 }]);
  p.magias_preparadas = [{ nome: 'Mísseis Mágicos', circulo: 1, origem: 'adicionada_manual', observacao: 'x' }];
  p.magias_conhecidas = [{ nome: 'Raio de Fogo', circulo: 0, origem: 'adicionada_manual' }];
  await subirAteNivel(p, 'Clérigo', 5);
  const magia = p.magias_preparadas.find(m => m.nome === 'Mísseis Mágicos');
  assert.equal(magia?.origem, 'adicionada_manual');
  assert.equal(magia?.observacao, 'x');
  assert.equal(p.magias_conhecidas.find(m => m.nome === 'Raio de Fogo')?.origem, 'adicionada_manual');
});

// Entrada manual cuja origem foi assumida por uma concessão.
const manualAssumida = (nome, origem) => ({ nome, circulo: 1, origem, adicao_manual: true, observacao: 'mesa' });

test('higienização de "sempre" devolve a magia à adição manual, sem vaga fantasma', async () => {
  const { sheetEstado, sheetMigracoes } = await modulosApp();
  const p = await personagemMulticlasse([{ classe: 'Clérigo', nivel: 3 }]);
  p.magias_preparadas = [manualAssumida('Mísseis Mágicos', 'sempre')];
  sheetEstado.definirChar(p);
  sheetEstado.definirMagiasSempre([]);
  sheetMigracoes.migrarMagiasSemprePreparadas();
  assert.equal(p.magias_preparadas[0]?.origem, 'adicionada_manual');
  assert.equal(p.magias_preparadas[0]?.observacao, 'mesa');

  sheetEstado.definirMagiasSempre([{ nome: 'Mísseis Mágicos', circulo: 1 }]);
  sheetMigracoes.migrarMagiasSemprePreparadas();
  assert.equal(p.magias_preparadas[0].origem, 'sempre');
  assert.ok(!p._slots_magia_livre);
});

test('remover o talento Iniciado em Magia devolve a magia à adição manual', async () => {
  const { talentosFicha } = await modulosApp();
  const p = await personagemMulticlasse([{ classe: 'Clérigo', nivel: 3 }]);
  p.talentos = ['Iniciado em Magia (Mago)'];
  p.iniciado_em_magia_instancias = [{ lista: 'Mago', truques: [], magia: 'Mísseis Mágicos' }];
  p.magias_preparadas = [manualAssumida('Mísseis Mágicos', 'iniciado_em_magia')];
  talentosFicha.removerTalentoDaFicha(p, 0);
  assert.equal(p.magias_preparadas[0]?.origem, 'adicionada_manual');
});

test('troca de terreno do Druida da Terra preserva a magia adicionada manualmente', async () => {
  const { levelup, db } = await modulosApp();
  const p = await personagemMulticlasse([{ classe: 'Druida', nivel: 5, subclasse: 'Círculo da Terra' }]);
  p.escolhas_classe = { circulo_terra_terreno: 'Árido' };
  const doArido = await levelup.obterTodasMagiasSemprePreparadas('Druida', 'Círculo da Terra', 5, 'Árido');
  // Exclusiva do Árido: a comum aos dois terrenos nunca é revogada.
  const magia = doArido.find(m => m.nome === 'Mãos Flamejantes');
  p.magias_preparadas = [{ ...manualAssumida(magia.nome, 'adicionada_manual'), classe: 'Druida' }];
  await levelup.trocarTerrenoCirculoTerra(p, 'Polar');
  await levelup.trocarTerrenoCirculoTerra(p, 'Árido');
  await levelup.trocarTerrenoCirculoTerra(p, 'Polar');
  const entrada = p.magias_preparadas.find(m => m.nome === magia.nome);
  assert.equal(entrada?.origem, 'adicionada_manual');
  assert.equal(entrada?.observacao, 'mesa');
});
