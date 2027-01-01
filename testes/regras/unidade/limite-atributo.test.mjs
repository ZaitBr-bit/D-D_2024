// ============================================================
// Limite padrão de atributo (30), opção que o ignora (até 999) e o PV gravado.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { RAIZ, modulosApp, personagemMulticlasse } from './harness.mjs';

const { utils, levelup, sheetEstado, regrasCasa } = await modulosApp();
const importarDoApp = (arquivo) => import(pathToFileURL(resolve(RAIZ, 'site/js', arquivo)).href);
const regras = await importarDoApp('regras-atributos.js');
const { sanearFicha } = await importarDoApp('regras-sanear-ficha.js');
const { criarFoto, restaurarNivel } = await importarDoApp('regras-historico-niveis.js');
const inventario = await importarDoApp('sheet/inventario.js');
const edicoes = await importarDoApp('ficha-edicoes.js');

const CHAVES = regras.CHAVES_ATRIBUTO;

/** Item ativo que fixa o atributo no mínimo informado. */
const item = (atributo, minimo) => ({ nome: 'Relíquia de Teste', tipo: 'magico', equipado: true, sintonizado: true,
  dados: { requer_sintonizacao: true, efeitos: [{ alvo: 'atributo', atributo, minimo }] } });

/** Guerreiro 5 com Constituição 14 (mod +2), PV cheio. */
async function guerreiro5() {
  const p = await personagemMulticlasse([{ classe: 'Guerreiro', nivel: 5 }]);
  p.atributos.constituicao = 14;
  p.inventario = [];
  levelup.sincronizarBonusPvNivel(p);
  p.pv_atual = p.pv_max;
  return p;
}

/** Muda a Constituição-base pelo caminho dos ajustes do sistema e sincroniza. */
function mudarCon(p, valor) {
  levelup.comAjustePvPorCon(p, () => { p.atributos.constituicao = valor; });
  levelup.sincronizarBonusPvNivel(p);
}

/** Guerreiro 5 com CON 45, PV cheio, e o PV máximo `m` que tinha com CON 14. */
async function con45() {
  const p = await guerreiro5();
  const m = p.pv_max;
  mudarCon(p, 45);
  return { p, m };
}

/** Marca ou desmarca a opção. */
const ignorar = (p, ligado) => regrasCasa.definirIgnorarLimite(p, ligado);

/** Sobe o Guerreiro 5 ao 6, com o aumento de atributo em Força e Destreza. */
async function subirAo6(p) {
  const r = await levelup.subirDeNivel(p, {
    ignorar_xp: true, classe: 'Guerreiro',
    talento: 'Aumento no Valor de Atributo', aumentos_atributo: { forca: 1, destreza: 1 },
  });
  assert.equal(r.sucesso, true, JSON.stringify(r));
}

test('Força 45 sem a opção vale 30 e o valor real fica guardado', async () => {
  const p = await guerreiro5();
  p.atributos.forca = 45;
  assert.equal(regras.atributoEfetivo(p, 'forca'), 30);
  assert.equal(p.atributos.forca, 45);
  assert.deepEqual(regras.atributoAcimaDoLimite(p, 'forca'), { real: 45, emJogo: 30, limitado: true });
});

test('Força 45 com a opção vale 45; 1200 vale 999', async () => {
  const p = await guerreiro5();
  p.config = { ignora_limite_atributo: true };
  p.atributos.forca = 45;
  assert.equal(regras.atributoEfetivo(p, 'forca'), 45);
  assert.deepEqual(regras.atributoAcimaDoLimite(p, 'forca'), { real: 45, emJogo: 45, limitado: false });
  p.atributos.forca = 1200;
  assert.equal(regras.atributoEfetivo(p, 'forca'), 999);
});

test('30 não é acima do limite; atributo ausente continua ausente', async () => {
  const p = await guerreiro5();
  p.atributos.forca = 30;
  assert.equal(regras.atributoAcimaDoLimite(p, 'forca'), null);
  delete p.atributos.forca;
  assert.equal(regras.atributoEfetivo(p, 'forca'), undefined);
  assert.equal(regras.atributoAcimaDoLimite(p, 'forca'), null);
});

test('item com mínimo 40 é limitado depois de aplicado', async () => {
  const p = await guerreiro5();
  p.atributos.forca = 10;
  p.inventario = [item('forca', 40)];
  assert.equal(regras.atributoEfetivo(p, 'forca'), 30);
  assert.equal(regras.atributoDefinidoPorItem(p, 'forca').valor, 30);
  assert.deepEqual(regras.atributoAcimaDoLimite(p, 'forca'), { real: 40, emJogo: 30, limitado: true });
  p.config = { ignora_limite_atributo: true };
  assert.equal(regras.atributoEfetivo(p, 'forca'), 40);
});

test('CON 14 → 45 sem a opção: PV máximo M + 40, estável em novas sincronizações', async () => {
  const { p, m } = await con45();
  assert.equal(p.pv_max, m + 40);
  for (let i = 0; i < 3; i++) levelup.sincronizarBonusPvNivel(p);
  assert.equal(p.pv_max, m + 40);
  assert.equal('pv_con_sem_limite' in p, false, 'sem a opção não nasce campo novo');
});

test('ligar e desligar com PV cheio', async () => {
  const { p, m } = await con45();
  p.pv_atual = p.pv_max;
  ignorar(p, true);
  assert.equal(p.pv_max, m + 75);
  assert.equal(p.pv_atual, p.pv_max);
  levelup.sincronizarBonusPvNivel(p);
  assert.equal(p.pv_max, m + 75);
  ignorar(p, false);
  assert.equal(p.pv_max, m + 40);
  assert.equal(p.pv_atual, p.pv_max);
});

test('ligar com PV atual 20 ou 0 não muda o PV atual', async () => {
  for (const atual of [20, 0]) {
    const { p } = await con45();
    p.pv_atual = atual;
    ignorar(p, true);
    assert.equal(p.pv_atual, atual);
    ignorar(p, false);
    assert.equal(p.pv_atual, atual);
  }
});

test('CON 14 → 999 → 14, sem e com a opção: PV máximo volta a M', async () => {
  for (const ligado of [false, true]) {
    const p = await guerreiro5();
    const m = p.pv_max;
    if (ligado) ignorar(p, true);
    mudarCon(p, 999);
    assert.equal(p.pv_max, m + (ligado ? 492 : 8) * 5);
    mudarCon(p, 14);
    assert.equal(p.pv_max, m);
  }
});

test('pvMaximoComLimite calcula sem alterar o personagem', async () => {
  const { p, m } = await con45();
  const antes = structuredClone(p);
  assert.equal(regrasCasa.pvMaximoComLimite(p, false), m + 40);
  assert.equal(regrasCasa.pvMaximoComLimite(p, true), m + 75);
  assert.deepEqual(p, antes);
});

test('subida do 5 ao 6 com CON 45: a opção muda o ganho em 7', async () => {
  const ganhos = [];
  for (const ligado of [false, true]) {
    const { p } = await con45();
    if (ligado) ignorar(p, true);
    const antes = p.pv_max;
    await subirAo6(p);
    ganhos.push(p.pv_max - antes);
  }
  assert.equal(ganhos[1] - ganhos[0], 7);
});

test('ligar com CON 14 não muda o PV', async () => {
  const p = await guerreiro5();
  const { pv_max, pv_atual } = p;
  ignorar(p, true);
  assert.equal(p.pv_max, pv_max);
  assert.equal(p.pv_atual, pv_atual);
});

test('voltar de nível mantém a opção e recalcula o PV da foto', async () => {
  const { p } = await con45();
  const foto = criarFoto(p);
  await subirAo6(p);
  p.historico_niveis = [foto];
  ignorar(p, true);
  const volta = restaurarNivel(p, 5);
  assert.equal(volta.config.ignora_limite_atributo, true);
  assert.equal(volta.atributos.constituicao, 45);
  assert.equal(volta.pv_max, foto.dados.pv_max + 7 * 5);

  // Foto tirada com a opção, restaurada com ela desmarcada.
  const marcada = criarFoto(volta);
  const ficha = structuredClone(volta);
  await subirAo6(ficha);
  ficha.historico_niveis = [marcada];
  ignorar(ficha, false);
  assert.equal(restaurarNivel(ficha, 5).pv_max, foto.dados.pv_max);
});

test('saneamento mantém Força 999, a opção e o marcador de PV', async () => {
  const { p } = await con45();
  p.atributos.forca = 999;
  ignorar(p, true);
  const { ficha } = sanearFicha(structuredClone(p));
  assert.equal(ficha.atributos.forca, 999);
  assert.equal(ficha.config.ignora_limite_atributo, true);
  assert.equal(ficha.pv_con_sem_limite, true);
});

test('marcar e desmarcar 3 vezes: sempre M + 40 e PV cheio', async () => {
  const { p, m } = await con45();
  p.pv_atual = p.pv_max;
  for (let i = 0; i < 3; i++) {
    ignorar(p, true);
    ignorar(p, false);
    assert.equal(p.pv_max, m + 40);
    assert.equal(p.pv_atual, m + 40);
  }
});

test('seis atributos em 45: depois de desmarcar, os números voltam aos de antes', async () => {
  const p = await personagemMulticlasse([{ classe: 'Mago', nivel: 5 }]);
  for (const k of CHAVES) p.atributos[k] = 45;
  p.salvaguardas_proficientes = ['Inteligência', 'Sabedoria'];
  p.inventario = [{ nome: 'Machado de Batalha', tipo: 'arma', equipado: true, quantidade: 1,
    dados: { nome: 'Machado de Batalha', categoria: 'Armas Marciais Corpo a Corpo', dano: '1d8 Cortante', propriedades: 'Versátil (1d10)' } }];
  const numeros = () => {
    sheetEstado.definirChar(p);
    return {
      ca: utils.calcCA(p), cd: utils.calcCDMagia(p),
      ataque: Number(inventario.renderSecaoInventario().match(/Atq \+(\d+)/)[1]),
      pericia: utils.calcBonusPericia(p, 'Atletismo'),
      salvaguardas: CHAVES.map((k) => utils.calcSalvaguarda(p, k)),
    };
  };
  const antes = numeros();
  ignorar(p, true);
  const marcada = numeros();
  for (const chave of ['ca', 'cd', 'ataque', 'pericia']) assert.equal(marcada[chave] - antes[chave], 7, chave);
  ignorar(p, false);
  assert.deepEqual(numeros(), antes);
  for (const k of CHAVES) {
    assert.equal(regras.atributoEfetivo(p, k), 30, k);
    assert.equal(p.atributos[k], 45, k);
  }
});

test('PV atual acima do máximo limitado, sem estar cheio, é limitado ao desmarcar', async () => {
  const { p, m } = await con45();
  ignorar(p, true);
  p.pv_atual = m + 60;
  ignorar(p, false);
  assert.equal(p.pv_atual, m + 40);
});

test('subir de nível com a opção marcada e desmarcar: igual a quem nunca marcou', async () => {
  const { p: nunca } = await con45();
  await subirAo6(nunca);
  const { p } = await con45();
  ignorar(p, true);
  await subirAo6(p);
  ignorar(p, false);
  assert.equal(p.pv_max, nunca.pv_max);
});

test('mudar a Constituição com a opção marcada e desmarcar', async () => {
  const { p, m } = await con45();
  ignorar(p, true);
  mudarCon(p, 60);
  ignorar(p, false);
  assert.equal(p.pv_max, m + 40);
  ignorar(p, true);
  assert.equal(p.pv_max, m + 115);
  mudarCon(p, 14);
  ignorar(p, false);
  assert.equal(p.pv_max, m);
});

test('item com mínimo 40 em Constituição: desmarcado vale M + 40, sem o item volta a M', async () => {
  const p = await guerreiro5();
  const m = p.pv_max;
  p.inventario = [item('constituicao', 40)];
  levelup.sincronizarBonusPvNivel(p);
  ignorar(p, true);
  assert.equal(p.pv_max, m + 65);
  ignorar(p, false);
  assert.equal(p.pv_max, m + 40);
  p.inventario[0].equipado = false;
  levelup.sincronizarBonusPvNivel(p);
  assert.equal(p.pv_max, m);
});

test('ficha com PV corrompido e a opção marcada não soma a diferença depois do recálculo', async () => {
  const { p } = await con45();
  p.config = { ignora_limite_atributo: true };
  p.pv_max = 0;
  levelup.sincronizarBonusPvNivel(p);
  assert.equal(p.pv_max, 0);
  p.pv_max = utils.calcPVMulticlasse(p, levelup.modConBase(p));
  const recalculado = p.pv_max;
  levelup.sincronizarBonusPvNivel(p);
  assert.equal(p.pv_max, recalculado);
});

/** Compara com o gêmeo que nunca marcou e confere o PV atual entre 0 e o teto. */
function conferirGemeo(p, gemeo) {
  assert.equal(p.pv_max, gemeo.pv_max, 'pv_max');
  assert.equal(p.pv_max_override, gemeo.pv_max_override, 'pv_max_override');
  const teto = p.pv_max_override || p.pv_max;
  assert.ok(p.pv_atual >= 0 && p.pv_atual <= teto, `pv_atual ${p.pv_atual} fora de 0..${teto}`);
}

/** Define o PV máximo temporário com o PV atual nele. */
function temporario(p, valor) {
  p.pv_max_override = valor;
  p.pv_atual = valor;
}

test('temporário 20 e 35 definidos com a opção marcada não mudam ao desmarcar e remarcar', async () => {
  for (const valor of [20, 35]) {
    const { p } = await con45();
    const gemeo = structuredClone(p);
    ignorar(p, true);
    temporario(p, valor);
    temporario(gemeo, valor);
    ignorar(p, false);
    conferirGemeo(p, gemeo);
    assert.equal(p.pv_atual, valor);
    ignorar(p, true);
    assert.equal(p.pv_max_override, valor);
    assert.equal(p.pv_atual, valor);
  }
});

test('temporário máximo+10 com CON mudando ou subindo de nível com a opção marcada', async () => {
  const cenarios = {
    'CON 14 → 45': { montar: guerreiro5, mudar: (p) => mudarCon(p, 45) },
    'CON 45 → 14': { montar: async () => (await con45()).p, mudar: (p) => mudarCon(p, 14) },
    'nível 5 → 6': { montar: async () => (await con45()).p, mudar: subirAo6 },
  };
  for (const [nome, { montar, mudar }] of Object.entries(cenarios)) {
    const p = await montar();
    temporario(p, p.pv_max + 10);
    const gemeo = structuredClone(p);
    ignorar(p, true);
    assert.equal(p.pv_max_override, gemeo.pv_max_override, nome);
    await mudar(p);
    await mudar(gemeo);
    ignorar(p, false);
    conferirGemeo(p, gemeo);
  }
});

test('temporário 30 com item de CON mínimo 40 sobrevive a marcar e desmarcar', async () => {
  const p = await guerreiro5();
  p.inventario = [item('constituicao', 40)];
  levelup.sincronizarBonusPvNivel(p);
  temporario(p, 30);
  const gemeo = structuredClone(p);
  ignorar(p, true);
  assert.equal(p.pv_max_override, 30);
  assert.equal(p.pv_atual, 30);
  ignorar(p, false);
  conferirGemeo(p, gemeo);
  assert.equal(p.pv_atual, 30);
});

test('temporário abaixo do máximo, sem item, sobrevive a marcar e desmarcar', async () => {
  const { p, m } = await con45();
  temporario(p, m);
  const gemeo = structuredClone(p);
  ignorar(p, true);
  assert.equal(p.pv_max_override, m);
  ignorar(p, false);
  conferirGemeo(p, gemeo);
  assert.equal(p.pv_atual, m);
});

test('voltar de nível com temporário na foto mantém o valor', async () => {
  const { p } = await con45();
  temporario(p, p.pv_max + 10);
  const foto = criarFoto(p);
  await subirAo6(p);
  p.historico_niveis = [foto];
  const gemeo = restaurarNivel(p, 5);
  ignorar(p, true);
  const volta = restaurarNivel(p, 5);
  assert.equal(volta.pv_max_override, gemeo.pv_max_override);
  assert.equal(volta.pv_max, gemeo.pv_max + 35);
  ignorar(volta, false);
  conferirGemeo(volta, gemeo);
});

/** Mesmos passos do salvamento pelo método da criação em sheet/edicao.js. */
function redistribuirCon(p, valor) {
  edicoes.consolidarEdicoesAtributos(p);
  regrasCasa.ajustarPvDaRedistribuicao(p, () => {
    edicoes.aplicarEdicao(p, 'atributos', { ...p.atributos, constituicao: valor });
    edicoes.consolidarEdicoesAtributos(p);
  });
}

/** Mesmos passos do botão de restaurar a distribuição em sheet/edicao.js. */
function reverterAtributos(p) {
  regrasCasa.ajustarPvDaRedistribuicao(p, () => {
    edicoes.consolidarEdicoesAtributos(p);
    return edicoes.reverterEdicao(p, 'atributos');
  }, edicoes.deltaManualAtributos(p).constituicao || 0);
}

/** Guerreiro 5 com a Constituição levada de 14 a 45 pela edição manual. */
async function manual45() {
  const p = await guerreiro5();
  const m = p.pv_max;
  const antes = levelup.modConBase(p);
  edicoes.aplicarEdicao(p, 'atributos', { ...p.atributos, constituicao: 45 });
  edicoes.registrarAjusteManualAtributos(p, { constituicao: 31 });
  levelup.aplicarPvRetroativoPorCon(p, antes, levelup.modConBase(p));
  return { p, m };
}

test('manual 14 → 45, redistribuição para 43 e reversão: PV máximo volta a M', async () => {
  for (const ligado of [false, true]) {
    const { p, m } = await manual45();
    if (ligado) ignorar(p, true);
    redistribuirCon(p, 43);
    assert.equal(p.pv_max, m + (ligado ? 70 : 40));
    reverterAtributos(p);
    assert.equal(p.atributos.constituicao, 14);
    assert.equal(p.pv_max, m);
    if (ligado) ignorar(p, false);
    assert.equal(p.pv_max, m);
  }
});

test('redistribuição 45 → 43 com a opção marcada e desmarcar: igual a quem nunca marcou', async () => {
  const { p, m } = await con45();
  const gemeo = structuredClone(p);
  redistribuirCon(gemeo, 43);
  ignorar(p, true);
  redistribuirCon(p, 43);
  ignorar(p, false);
  assert.equal(p.pv_max, m + 40);
  conferirGemeo(p, gemeo);
});

test('redistribuição sem Constituição acima de 30 não move PV', async () => {
  const p = await guerreiro5();
  const { pv_max, pv_atual } = p;
  redistribuirCon(p, 18);
  assert.equal(p.pv_max, pv_max);
  assert.equal(p.pv_atual, pv_atual);
});

/** Equipa ou tira o item de CON mínimo 40 e sincroniza. */
function usarItem(p, equipado) {
  if (!p.inventario.length) p.inventario = [item('constituicao', 40)];
  p.inventario[0].equipado = equipado;
  levelup.sincronizarBonusPvNivel(p);
}

/** Sobe ao 6 a partir de uma foto tirada agora e volta ao 5. */
async function subirEVoltar(p) {
  const foto = criarFoto(p);
  await subirAo6(p);
  p.historico_niveis = [foto];
  return restaurarNivel(p, 5);
}

const ACOES_COM_ITEM = {
  'subir do 5 ao 6': { comItem: true, agir: async (p) => { await subirAo6(p); return p; } },
  'equipar o item': { comItem: false, agir: (p) => { usarItem(p, true); return p; } },
  'tirar o item': { comItem: true, agir: (p) => { usarItem(p, false); return p; } },
  'CON 14 → 45': { comItem: true, agir: (p) => { mudarCon(p, 45); return p; } },
  'voltar de nível': { comItem: true, agir: subirEVoltar },
};

for (const [nome, { comItem, agir }] of Object.entries(ACOES_COM_ITEM)) {
  for (const [rotulo, valor] of [['máximo+10', (p) => p.pv_max + 10], ['30', () => 30]]) {
    test(`item de CON 40 e temporário ${rotulo}, opção marcada: ${nome}`, async () => {
      const base = await guerreiro5();
      if (comItem) usarItem(base, true);
      temporario(base, valor(base));
      const p = structuredClone(base);
      const gemeo = structuredClone(base);
      ignorar(p, true);
      const marcado = await agir(p);
      const nunca = await agir(gemeo);
      assert.equal(marcado.pv_max_override, nunca.pv_max_override, 'temporário com a opção marcada');
      ignorar(marcado, false);
      conferirGemeo(marcado, nunca);
      assert.equal('bonus_pv_itens_con_limitado' in marcado, false);
    });
  }
}

test('voltar de nível com item de CON tirado depois e a opção trocada: igual a quem nunca marcou', async () => {
  for (const marcadaNaFoto of [false, true]) {
    const montar = async (marcada) => {
      const p = await guerreiro5();
      p.inventario = [item('constituicao', 20)];
      levelup.sincronizarBonusPvNivel(p);
      temporario(p, p.pv_max + 10);
      if (marcada) ignorar(p, true);
      const foto = criarFoto(p);
      await subirAo6(p);
      p.historico_niveis = [foto];
      usarItem(p, false);
      return p;
    };
    const nunca = restaurarNivel(await montar(false), 5);
    const p = await montar(marcadaNaFoto);
    ignorar(p, !marcadaNaFoto);
    const volta = restaurarNivel(p, 5);
    assert.equal(volta.pv_max_override, nunca.pv_max_override, `foto marcada: ${marcadaNaFoto}`);
    ignorar(volta, false);
    conferirGemeo(volta, nunca);
  }
});

// ---- PV máximo de magia e a opção de limite ----

const pvTemporario = await importarDoApp('regras-pv-temporario.js');

/** Conjura em si uma magia de PV máximo, com os mesmos passos de sheet/magias.js. */
function conjurar(p, valor, nome = 'Banquete de Heróis') {
  pvTemporario.aplicarBonusPvMax(p, valor);
  p.efeitos_magicos = [...(p.efeitos_magicos || []), { nome: `${nome} (PV Máx)`, tipo: 'bonus_pv_max', valor }];
  levelup.sincronizarBonusPvNivel(p);
}

/** Encerra todas as magias, com os mesmos passos do Descanso Longo em sheet/hp-descanso.js. */
function encerrarMagias(p) {
  pvTemporario.removerBonusPvMax(p, p.efeitos_magicos);
  p.efeitos_magicos = [];
  levelup.sincronizarBonusPvNivel(p);
}

/** PV máximo em jogo. */
const emJogo = (p) => p.pv_max_override || p.pv_max;

/** Guerreiro 5/Mago 3 com CON 45 e PV máximo 126. */
async function guerreiroMago126() {
  const p = await personagemMulticlasse([{ classe: 'Guerreiro', nivel: 5 }, { classe: 'Mago', nivel: 3 }]);
  p.inventario = [];
  p.atributos.constituicao = 45;
  levelup.sincronizarBonusPvNivel(p);
  p.pv_max = 126;
  p.pv_atual = 126;
  return p;
}

test('magia de PV máximo com a opção marcada, desmarcar e encerrar: 126, 182, 192, 136, 126', async () => {
  const p = await guerreiroMago126();
  const passos = [emJogo(p)];
  for (const passo of [(f) => ignorar(f, true), (f) => conjurar(f, 10), (f) => ignorar(f, false), encerrarMagias]) {
    passo(p);
    passos.push(emJogo(p));
    assert.equal(p.pv_atual, emJogo(p));
  }
  assert.deepEqual(passos, [126, 182, 192, 136, 126]);
  assert.equal('pv_override_excedente' in p, false);
  assert.equal('pv_max_override' in p, false);
});

test('magia, marcar, encerrar e desmarcar: 136, 192, 182, 126', async () => {
  const p = await guerreiroMago126();
  const passos = [];
  for (const passo of [(f) => conjurar(f, 10), (f) => ignorar(f, true), encerrarMagias, (f) => ignorar(f, false)]) {
    passo(p);
    passos.push(emJogo(p));
  }
  assert.deepEqual(passos, [136, 192, 182, 126]);
});

test('temporário digitado não acompanha a opção, nem com magia por cima', async () => {
  const p = await guerreiroMago126();
  ignorar(p, true);
  pvTemporario.definirPvMaxTemporario(p, 150);
  ignorar(p, false);
  assert.equal(p.pv_max_override, 150);
  ignorar(p, true);
  assert.equal(p.pv_max_override, 150);
  conjurar(p, 10);
  ignorar(p, false);
  assert.equal(p.pv_max_override, 160);
  ignorar(p, true);
  encerrarMagias(p);
  assert.equal(p.pv_max_override, 150);
});

test('digitar sobre o temporário de magia o torna absoluto; repetir o mesmo valor não', async () => {
  const p = await guerreiroMago126();
  ignorar(p, true);
  conjurar(p, 10);
  const igual = structuredClone(p);
  pvTemporario.definirPvMaxTemporario(igual, 192);
  ignorar(igual, false);
  assert.equal(igual.pv_max_override, 136);
  pvTemporario.definirPvMaxTemporario(p, 200);
  assert.equal('pv_override_excedente' in p, false);
  ignorar(p, false);
  assert.equal(p.pv_max_override, 200);
  pvTemporario.definirPvMaxTemporario(p, p.pv_max);
  assert.equal('pv_max_override' in p, false);
});

test('CON ou item mudando com a magia ativa e a opção marcada: igual a quem nunca marcou', async () => {
  const mudancas = {
    'CON 45 → 60': (p) => mudarCon(p, 60),
    'CON 45 → 14': (p) => mudarCon(p, 14),
    'equipar item 60': (p) => { p.inventario = [item('constituicao', 60)]; levelup.sincronizarBonusPvNivel(p); },
  };
  for (const [nome, mudar] of Object.entries(mudancas)) {
    const gemeo = await guerreiroMago126();
    const p = structuredClone(gemeo);
    ignorar(p, true);
    for (const f of [p, gemeo]) { conjurar(f, 10); mudar(f); }
    if (nome !== 'CON 45 → 14') assert.equal(emJogo(p), p.pv_max + 10, nome);
    const desmarcada = structuredClone(p);
    ignorar(desmarcada, false);
    conferirGemeo(desmarcada, gemeo);
    encerrarMagias(p);
    encerrarMagias(gemeo);
    ignorar(p, false);
    conferirGemeo(p, gemeo);
  }
});

test('item de CON 40 com a magia ativa e a opção marcada: sobe e desce o valor real', async () => {
  const p = await guerreiro5();
  const m = p.pv_max;
  ignorar(p, true);
  conjurar(p, 10);
  usarItem(p, true);
  assert.deepEqual([p.pv_max, p.pv_max_override], [m + 65, m + 75]);
  usarItem(p, false);
  assert.deepEqual([p.pv_max, p.pv_max_override], [m, m + 10]);
});

test('temporarioAcompanhaLimite: verdadeiro só para temporário de magia', async () => {
  const p = await guerreiroMago126();
  assert.equal(pvTemporario.temporarioAcompanhaLimite(p), false);
  pvTemporario.definirPvMaxTemporario(p, 150);
  assert.equal(pvTemporario.temporarioAcompanhaLimite(p), false);
  pvTemporario.limparPvMaxTemporario(p);
  conjurar(p, 10);
  assert.equal(pvTemporario.temporarioAcompanhaLimite(p), true);
  ignorar(p, true);
  assert.equal(pvTemporario.temporarioAcompanhaLimite(p), true);
});

test('saneamento: excedente em texto vira número; sem temporário ele sai', async () => {
  const p = await guerreiroMago126();
  ignorar(p, true);
  conjurar(p, 10);
  p.pv_override_excedente = '56';
  p.pv_con_nao_contado = 'abc';
  const { ficha } = sanearFicha(structuredClone(p));
  assert.equal(ficha.pv_override_excedente, 56);
  assert.equal('pv_con_nao_contado' in ficha, false);
  p.pv_max_override = 'abc';
  assert.equal('pv_override_excedente' in sanearFicha(p).ficha, false);
});

test('voltar de nível com a magia na foto e a opção trocada depois: igual a quem nunca marcou', async () => {
  for (const naFoto of [false, true]) {
    const montar = async (marcada) => {
      const { p } = await con45();
      if (marcada) ignorar(p, true);
      conjurar(p, 10);
      const foto = criarFoto(p);
      await subirAo6(p);
      p.historico_niveis = [foto];
      return p;
    };
    const nunca = restaurarNivel(await montar(false), 5);
    const p = await montar(naFoto);
    ignorar(p, !naFoto);
    const volta = restaurarNivel(p, 5);
    assert.equal(emJogo(volta), volta.pv_max + 10, `foto marcada: ${naFoto}`);
    ignorar(volta, false);
    conferirGemeo(volta, nunca);
  }
});

// ---- Reversão depois de redistribuição e edição manual acima de 30 ----

/** Edição manual da Constituição pelo mesmo caminho do Salvar. */
function conManual(p, valor) {
  regrasCasa.aplicarAtributosManuais(p, { ...p.atributos, constituicao: valor });
  levelup.sincronizarBonusPvNivel(p);
}

/** Guerreiro 5/Mago 3 com CON 14 e PV 62. */
async function guerreiroMago62() {
  const p = await guerreiroMago126();
  p.atributos.constituicao = 14;
  p.pv_max = 62;
  p.pv_atual = 62;
  return p;
}

test('redistribuir para 16, manual 45 e reverter: 62, 118, 62', async () => {
  for (const ligado of [false, true]) {
    const p = await guerreiroMago62();
    if (ligado) ignorar(p, true);
    redistribuirCon(p, 16);
    assert.equal(p.pv_max, 62);
    assert.equal(p.pv_con_nao_contado, 8);
    conManual(p, 45);
    assert.equal(p.pv_max, ligado ? 174 : 118);
    reverterAtributos(p);
    assert.equal(p.atributos.constituicao, 14);
    assert.deepEqual([p.pv_max, p.pv_atual], [62, 62]);
    assert.equal('pv_con_nao_contado' in p, false);
  }
});

test('redistribuir para 16, subir de nível, manual 45 e reverter: igual a só subir de nível', async () => {
  const nunca = await guerreiro5();
  const p = structuredClone(nunca);
  await subirAo6(nunca);
  redistribuirCon(p, 16);
  await subirAo6(p);
  conManual(p, 45);
  reverterAtributos(p);
  assert.equal(p.atributos.constituicao, 14);
  assert.equal(p.pv_max, nunca.pv_max);
});

test('redistribuição para baixo registra com sinal; reverter sem passar de 30 zera o registro', async () => {
  const p = await guerreiroMago62();
  redistribuirCon(p, 8);
  assert.deepEqual([p.pv_max, p.pv_con_nao_contado], [62, -24]);
  reverterAtributos(p);
  assert.equal(p.pv_max, 62);
  assert.equal('pv_con_nao_contado' in p, false);
  redistribuirCon(p, 8);
  conManual(p, 45);
  reverterAtributos(p);
  assert.equal(p.pv_max, 62);
});

test('manual acima de 30, redistribuição que volta a 30 ou menos e reversão: PV máximo volta a M', async () => {
  for (const [manual, redistribuida] of [[36, 30], [45, 19]]) {
    for (const ligado of [false, true]) {
      const p = await guerreiro5();
      const m = p.pv_max;
      if (ligado) ignorar(p, true);
      conManual(p, manual);
      redistribuirCon(p, redistribuida);
      reverterAtributos(p);
      assert.equal(p.atributos.constituicao, 14);
      assert.equal(p.pv_max, m, `${manual} → ${redistribuida}, opção ${ligado}`);
    }
  }
});

test('reversão limita o PV atual uma vez só: ferido não cai a 0 nem perde PV a mais', async () => {
  const ferido = await guerreiroMago62();
  conManual(ferido, 45);
  redistribuirCon(ferido, 39);
  conManual(ferido, 12);
  ferido.pv_atual = 14;
  redistribuirCon(ferido, 7);
  reverterAtributos(ferido);
  assert.deepEqual([ferido.pv_max, ferido.pv_atual], [62, 22]);

  const comTemporario = await guerreiroMago62();
  redistribuirCon(comTemporario, 16);
  conManual(comTemporario, 45);
  comTemporario.pv_max_override = 100;
  comTemporario.pv_atual = 100;
  reverterAtributos(comTemporario);
  assert.deepEqual([comTemporario.pv_max, comTemporario.pv_atual], [62, 44]);
});

test('reverter ficha redistribuída antes de o registro existir: PV não muda e nada é anotado', async () => {
  const p = await guerreiroMago62();
  redistribuirCon(p, 16);
  delete p.pv_con_nao_contado;
  reverterAtributos(p);
  assert.equal(p.pv_max, 62);
  assert.equal('pv_con_nao_contado' in p, false);
});

test('o PV não contado volta com a foto do nível', async () => {
  const p = await guerreiro5();
  const m = p.pv_max;
  redistribuirCon(p, 16);
  const foto = criarFoto(p);
  await subirAo6(p);
  p.historico_niveis = [foto];
  conManual(p, 45);
  reverterAtributos(p);
  const volta = restaurarNivel(p, 5);
  assert.equal(volta.pv_con_nao_contado, 5);
  conManual(volta, 45);
  reverterAtributos(volta);
  assert.equal(volta.pv_max, m);
});

// ---- Sequências aleatórias ----

/** Gerador pseudoaleatório com semente (mulberry32); devolve inteiro em [min, max]. */
function sorteador(semente) {
  let a = semente;
  return (min, max) => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min + 1));
  };
}

/** Sorteia uma operação da ficha; a mesma função roda na ficha e no gêmeo que nunca marcou. */
function sortearOperacao(n, fichas) {
  const valorItem = [19, 25, 40, 60][n(0, 3)];
  const con = [8, 14, 20, 30, 31, 45, 60, 999][n(0, 7)];
  const redistribuida = n(8, 20);
  const bonus = n(1, 20);
  let digitado = n(1, 250);
  // Digitar o máximo exibido é o mesmo que Resetar: fica fora, porque ele difere entre as fichas.
  while (fichas.some((f) => f.pv_max === digitado)) digitado++;
  return [
    ['item', (p) => { p.inventario = p.inventario.length ? [] : [item('constituicao', valorItem)]; return p; }],
    [`manual ${con}`, (p) => { conManual(p, con); return p; }],
    [`redistribuir ${redistribuida}`, (p) => { redistribuirCon(p, redistribuida); return p; }],
    ['reverter', (p) => { if (p.edicoes?.campos?.atributos) reverterAtributos(p); return p; }],
    [`magia ${bonus}`, (p) => { conjurar(p, bonus); return p; }],
    ['fim da última magia', (p) => {
      const ultima = p.efeitos_magicos?.at(-1);
      pvTemporario.removerBonusPvMax(p, ultima ? [ultima] : []);
      p.efeitos_magicos = (p.efeitos_magicos || []).slice(0, -1);
      return p;
    }],
    ['descanso longo', (p) => { encerrarMagias(p); p.pv_atual = emJogo(p); return p; }],
    [`digitar ${digitado}`, (p) => { pvTemporario.definirPvMaxTemporario(p, digitado); return p; }],
    ['resetar', (p) => { pvTemporario.limparPvMaxTemporario(p); p.pv_atual = Math.min(p.pv_atual, p.pv_max); return p; }],
    ['nível', async (p) => {
      if (p.nivel !== 5) return restaurarNivel(p, 5);
      const foto = criarFoto(p, '2026-01-01');
      await subirAo6(p);
      p.historico_niveis = [foto];
      return p;
    }],
  ][n(0, 9)];
}

/** Ficha sem PV atual, opção, histórico e datas de edição: o que tem de ser igual ao gêmeo. */
function comparavel(p) {
  const { pv_atual, config, historico_niveis, ...resto } = structuredClone(p);
  for (const entrada of Object.values(resto.edicoes?.campos || {})) delete entrada.editadoEm;
  // Ausente e 0 têm o mesmo efeito neste campo.
  resto.bonus_pv_itens_con_aplicado ??= 0;
  return JSON.parse(JSON.stringify(resto));
}

test('sequências aleatórias: desmarcar em qualquer ponto deixa a ficha igual a quem nunca marcou', async () => {
  for (let semente = 1; semente <= 400; semente++) {
    const n = sorteador(semente);
    let p = await guerreiro5();
    let gemeo = structuredClone(p);
    const passos = [];
    for (let i = 0; i < 14; i++) {
      if (n(0, 2) === 0) {
        const ligado = p.config?.ignora_limite_atributo !== true;
        ignorar(p, ligado);
        passos.push(ligado ? 'marcar' : 'desmarcar');
        assert.ok(p.pv_atual >= 0 && p.pv_atual <= emJogo(p), `semente ${semente}: PV atual; ${passos.join(', ')}`);
      } else {
        const [nome, agir] = sortearOperacao(n, [p, gemeo]);
        passos.push(nome);
        p = await agir(p);
        gemeo = await agir(gemeo);
        levelup.sincronizarBonusPvNivel(p);
        levelup.sincronizarBonusPvNivel(gemeo);
        // Desmarcada, subir de nível com temporário digitado já deixava o PV atual acima dele.
        if (p.config?.ignora_limite_atributo) assert.ok(p.pv_atual <= emJogo(p), `semente ${semente}: PV atual; ${passos.join(', ')}`);
      }
      const desmarcada = structuredClone(p);
      ignorar(desmarcada, false);
      assert.deepEqual(comparavel(desmarcada), comparavel(gemeo), `semente ${semente}: ${passos.join(', ')}`);
    }
  }
});

test('ficha sem atributo acima de 30: marcar não muda nenhum PV', async () => {
  const p = await guerreiro5();
  usarItem(p, false);
  conjurar(p, 10);
  const { pv_max, pv_max_override, pv_atual } = p;
  ignorar(p, true);
  assert.deepEqual([p.pv_max, p.pv_max_override, p.pv_atual], [pv_max, pv_max_override, pv_atual]);
  encerrarMagias(p);
  assert.deepEqual([p.pv_max, p.pv_max_override], [pv_max, undefined]);
});
