// Histórico de níveis: foto gravada na subida e volta a um nível guardado.
import { test, expect } from '@playwright/test';
import { abrirFicha, abrirModalLevelUp, assentar, ATRIBUTOS_REGRAS } from './helpers-regras.mjs';

const GUERREIRO = {
  nome: 'Bruna', classe: 'Guerreiro', subclasse: 'Campeão', nivel: 4, xp: 355000,
  atributos: ATRIBUTOS_REGRAS, atributos_base: ATRIBUTOS_REGRAS, pericias_proficientes: ['Atletismo', 'História'],
  classes: [{ classe: 'Guerreiro', subclasse: 'Campeão', nivel: 4, ordem: 0 }], schema_versao: 2,
  pv_max: 36, pv_atual: 36, notas: 'minha nota',
};

/** Ficha gravada no aparelho. */
function gravada(page, id) {
  return page.evaluate((pid) => JSON.parse(localStorage.getItem('dnd_personagens')).find((p) => p.id === pid), id);
}

/** Foto mínima de um nível de Guerreiro, para semear histórico. */
function fotoDe(nivel) {
  const classes = [{ classe: 'Guerreiro', subclasse: 'Campeão', nivel }];
  return { nivel, classes, em: '2026-01-02T00:00:00.000Z', dados: { classes: [{ ...classes[0], ordem: 0 }], nivel, pv_max: 40, atributos: ATRIBUTOS_REGRAS } };
}

/** Abre o assistente e avança até o passo de revisão. */
async function irAteRevisao(page) {
  expect(await abrirModalLevelUp(page)).toBe(true);
  for (let i = 0; i < 10 && !await page.locator('#btn-confirmar-levelup').count(); i++) {
    await page.locator('#btn-step-proximo').click();
    await assentar(page).catch(() => {});
  }
  await expect(page.locator('#btn-confirmar-levelup')).toBeVisible();
}

/** Confirma a subida e espera o resumo. */
async function confirmar(page) {
  await page.locator('#btn-confirmar-levelup').click();
  await expect(page.locator('#modal-titulo')).toHaveText('Subida de Nível Concluída!');
}

test('subir guarda a foto do nível anterior, sem inventário, imagem nem notas', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, GUERREIRO, 'hist-1');
  const antes = await gravada(page, 'hist-1');
  await irAteRevisao(page);
  await confirmar(page);
  const depois = await gravada(page, 'hist-1');
  expect(depois.historico_niveis).toHaveLength(1);
  const [foto] = depois.historico_niveis;
  expect(foto.nivel).toBe(4);
  expect(foto.dados.pv_max).toBe(antes.pv_max);
  for (const campo of ['inventario', 'imagem', 'notas']) expect(foto.dados).not.toHaveProperty(campo);
  expect(erros).toEqual([]);
});

test('cancelar na revisão não cria histórico', async ({ context }) => {
  const { page } = await abrirFicha(context, GUERREIRO, 'hist-2');
  await irAteRevisao(page);
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  expect((await gravada(page, 'hist-2')).historico_niveis).toBeUndefined();
});

test('subir com níveis guardados acima avisa e apaga só eles', async ({ context }) => {
  const { page } = await abrirFicha(context, { ...GUERREIRO, historico_niveis: [fotoDe(5), fotoDe(6)] }, 'hist-3');
  await irAteRevisao(page);
  await expect(page.locator('#levelup-aviso-historico')).toHaveText('Subir agora apaga os níveis 5 e 6 guardados.');
  await confirmar(page);
  expect((await gravada(page, 'hist-3')).historico_niveis.map((f) => f.nivel)).toEqual([4]);
});

test('o aviso usa o singular com um nível e some sem níveis acima', async ({ context }) => {
  const um = await abrirFicha(context, { ...GUERREIRO, historico_niveis: [fotoDe(5)] }, 'hist-4');
  await irAteRevisao(um.page);
  await expect(um.page.locator('#levelup-aviso-historico')).toHaveText('Subir agora apaga o nível 5 guardado.');
  const nenhum = await abrirFicha(context, GUERREIRO, 'hist-5');
  await irAteRevisao(nenhum.page);
  await expect(nenhum.page.locator('#levelup-aviso-historico')).toHaveCount(0);
});

test('sem espaço para a foto, a subida é salva sem ela e avisa', async ({ context }) => {
  const { page } = await abrirFicha(context, GUERREIRO, 'hist-6');
  await irAteRevisao(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItem(chave, valor) {
      if (chave === 'dnd_personagens' && valor.includes('"historico_niveis":[{"nivel":4')) {
        throw new DOMException('cheio', 'QuotaExceededError');
      }
      return original.call(this, chave, valor);
    };
  });
  await confirmar(page);
  await expect(page.getByText('Sem espaço no aparelho para guardar o histórico deste nível.')).toBeVisible();
  const ficha = await gravada(page, 'hist-6');
  expect(ficha.nivel).toBe(5);
  expect(ficha.historico_niveis || []).toEqual([]);
});

// ---------- Botão, popups e volta ----------

/** Sobe o Guerreiro do 4 ao 5 e acrescenta, na ficha gravada, o que não veio da subida. */
async function fichaNoCinco(context, id) {
  const lado = await abrirFicha(context, GUERREIRO, id);
  await irAteRevisao(lado.page);
  await confirmar(lado.page);
  await lado.page.evaluate((pid) => {
    const lista = JSON.parse(localStorage.getItem('dnd_personagens'));
    const p = lista.find((x) => x.id === pid);
    p.inventario.push({ nome: 'Corda de Cânhamo', tipo: 'equipamento', quantidade: 1, dados: {} });
    p.moedas.po = 50;
    p.notas = 'nota nova';
    p.talentos.push('Alerta');
    localStorage.setItem('dnd_personagens', JSON.stringify(lista));
  }, id);
  await recarregar(lado.page);
  return lado;
}

/** Recarrega a ficha aberta e espera o card de identidade. */
async function recarregar(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await page.waitForSelector('#card-identidade', { state: 'attached', timeout: 20_000 });
}

/** Abre o histórico e a confirmação do `nivel`. */
async function abrirConfirmacao(page, nivel) {
  await page.locator('#btn-historico-niveis').click();
  await page.locator(`[data-historico-nivel-acao="ver"][data-nivel="${nivel}"]`).click();
  await expect(page.locator('#btn-voltar-nivel')).toBeVisible();
}

/** Volta ao `nivel` pelo popup e espera o aviso. */
async function voltarAo(page, nivel) {
  await abrirConfirmacao(page, nivel);
  await page.locator('#btn-voltar-nivel').click();
  await expect(page.getByText(`Personagem de volta ao nível ${nivel}.`)).toBeVisible();
}

/** Popup do topo: o sub-modal quando existe. */
const popup = (page) => page.locator('.sub-modal-overlay').last();

test('o botão só existe com histórico, inclusive no nível 20', async ({ context }) => {
  const sem = await abrirFicha(context, GUERREIRO, 'volta-1');
  await expect(sem.page.locator('#btn-historico-niveis')).toHaveCount(0);
  const classes = [{ classe: 'Guerreiro', subclasse: 'Campeão', nivel: 20, ordem: 0 }];
  const vinte = await abrirFicha(context, { ...GUERREIRO, nivel: 20, classes, historico_niveis: [fotoDe(19)] }, 'volta-1b');
  await expect(vinte.page.locator('#btn-historico-niveis')).toBeVisible();
});

test('a lista marca o nível atual e a confirmação mostra o que muda', async ({ context }) => {
  const { page, erros } = await fichaNoCinco(context, 'volta-2');
  const antes = await gravada(page, 'volta-2');
  await page.locator('#btn-historico-niveis').click();
  await expect(page.locator('#modal-titulo')).toHaveText('Histórico de níveis');
  await expect(page.locator('#modal-corpo')).toContainText('atual');
  await page.locator('[data-historico-nivel-acao="ver"][data-nivel="4"]').click();
  await expect(popup(page)).toContainText(`PV máximo: ${antes.pv_max} → 36`);
  await expect(popup(page)).toContainText('Alerta');
  await expect(popup(page)).toContainText('Itens, dinheiro, XP, textos e condições ficam como estão.');
  await popup(page).getByText('Cancelar').click();
  expect(await gravada(page, 'volta-2')).toEqual(antes);
  expect(erros).toEqual([]);
});

test('voltar mantém itens e dinheiro, e o caminho anterior permite retornar', async ({ context }) => {
  const { page, erros } = await fichaNoCinco(context, 'volta-3');
  await voltarAo(page, 4);
  const conferir = async () => {
    const ficha = await gravada(page, 'volta-3');
    expect(ficha.nivel).toBe(4);
    expect(ficha.talentos).not.toContain('Alerta');
    expect(ficha.inventario.map((i) => i.nome)).toContain('Corda de Cânhamo');
    expect(ficha.moedas.po).toBe(50);
    expect(ficha.notas).toBe('nota nova');
    expect(ficha.xp).toBe(355000);
    await expect(page.locator('#btn-levelup')).toHaveAttribute('title', 'Subir de Nível (Nível 5)');
  };
  await conferir();
  await recarregar(page);
  await conferir();
  await page.locator('#btn-historico-niveis').click();
  await expect(page.locator('[data-nivel="5"]')).toContainText('caminho anterior');
  await page.locator('#modal-acoes').getByText('Fechar').click();
  await voltarAo(page, 5);
  const ficha = await gravada(page, 'volta-3');
  expect(ficha.nivel).toBe(5);
  expect(ficha.talentos).toContain('Alerta');
  expect(erros).toEqual([]);
});

test('dois cliques em Voltar fazem uma volta só', async ({ context }) => {
  const { page, erros } = await fichaNoCinco(context, 'volta-4');
  await abrirConfirmacao(page, 4);
  await page.evaluate(() => {
    const botao = document.getElementById('btn-voltar-nivel');
    botao.click();
    botao.click();
  });
  await expect(page.getByText('Personagem de volta ao nível 4.')).toHaveCount(1);
  const ficha = await gravada(page, 'volta-4');
  expect(ficha.nivel).toBe(4);
  expect(ficha.historico_niveis.map((f) => f.nivel)).toEqual([4, 5]);
  expect(erros).toEqual([]);
});

test('sem espaço, a volta não altera a ficha', async ({ context }) => {
  const { page } = await fichaNoCinco(context, 'volta-5');
  await abrirConfirmacao(page, 4);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); };
  });
  await page.locator('#btn-voltar-nivel').click();
  await expect(page.getByText('Não foi possível voltar de nível: sem espaço no aparelho.')).toBeVisible();
  expect((await gravada(page, 'volta-5')).nivel).toBe(5);
});

test('nome com HTML aparece como texto', async ({ context }) => {
  const nome = '<img src=x onerror=alert(1)>';
  const campos = { ...GUERREIRO, talentos: [nome], historico_niveis: [fotoDe(3)] };
  const { page } = await abrirFicha(context, campos, 'volta-6');
  await abrirConfirmacao(page, 3);
  await expect(popup(page)).toContainText(nome);
  await expect(popup(page).locator('img')).toHaveCount(0);
});

/** Foto de um nível de Mago/Ladino. */
function fotoMulti(mago, ladino) {
  const classes = [{ classe: 'Mago', subclasse: '', nivel: mago, ordem: 0 }];
  if (ladino) classes.push({ classe: 'Ladino', subclasse: '', nivel: ladino, ordem: 1 });
  return {
    nivel: mago + ladino, classes: classes.map(({ ordem, ...c }) => c), em: '2026-01-02T00:00:00.000Z',
    dados: { classes, classe: 'Mago', nivel: mago + ladino, pv_max: 30, schema_versao: 2, atributos: ATRIBUTOS_REGRAS },
  };
}

test('multiclasse: os cards mostram a divisão e voltar tira a segunda classe', async ({ context }) => {
  const campos = {
    nome: 'Mira', classe: 'Mago', nivel: 8, atributos: ATRIBUTOS_REGRAS, pv_max: 50, pv_atual: 50, schema_versao: 2,
    classes: [{ classe: 'Mago', subclasse: '', nivel: 5, ordem: 0 }, { classe: 'Ladino', subclasse: '', nivel: 3, ordem: 1 }],
    historico_niveis: [fotoMulti(5, 0), fotoMulti(5, 1), fotoMulti(5, 2)],
  };
  const { page, erros } = await abrirFicha(context, campos, 'volta-7');
  await page.locator('#btn-historico-niveis').click();
  await expect(page.locator('[data-nivel="7"]')).toContainText('Mago 5 / Ladino 2');
  await page.locator('#modal-acoes').getByText('Fechar').click();
  await voltarAo(page, 5);
  expect((await gravada(page, 'volta-7')).classes.map((c) => c.classe)).toEqual(['Mago']);
  await expect(page.locator('#card-identidade .identidade-resumo')).not.toContainText('Ladino');
  expect(erros).toEqual([]);
});

/** Artífice 7 com um item replicado e a foto do nível 6 sem o plano dele. */
function artificeComReplicado() {
  const classes = (nivel) => [{ classe: 'Artífice', subclasse: 'Alquimista', nivel, ordem: 0 }];
  const campos = {
    nome: 'Tico', classe: 'Artífice', subclasse: 'Alquimista', nivel: 7, classes: classes(7), schema_versao: 2,
    atributos: ATRIBUTOS_REGRAS, pv_max: 50, pv_atual: 50,
    recursos: { artifice: { planos: [{ id: 'novo', item_id: 'inexistente' }] } },
    inventario: [{ nome: 'Replicado Novo', tipo: 'equipamento', quantidade: 1, dados: {}, origem: { tipo: 'replicado', conhecido_id: 'novo', criado_em: 1 } }],
    historico_niveis: [{
      nivel: 6, classes: [{ classe: 'Artífice', subclasse: 'Alquimista', nivel: 6 }], em: '2026-01-02T00:00:00.000Z',
      dados: { classes: classes(6), classe: 'Artífice', subclasse: 'Alquimista', nivel: 6, pv_max: 40, atributos: ATRIBUTOS_REGRAS, recursos: { artifice: { planos: [] } } },
    }],
  };
  return campos;
}

test('Artífice: item replicado de plano que sai é listado e removido', async ({ context }) => {
  const { page } = await abrirFicha(context, artificeComReplicado(), 'volta-8');
  await abrirConfirmacao(page, 6);
  await expect(popup(page)).toContainText('Itens que somem');
  await expect(popup(page)).toContainText('Replicado Novo');
  await page.locator('#btn-voltar-nivel').click();
  await expect(page.getByText('Personagem de volta ao nível 6.')).toBeVisible();
  expect((await gravada(page, 'volta-8')).inventario).toEqual([]);
});

test('em 390 px os botões não cortam o texto e os popups não rolam para o lado', async ({ context }) => {
  const { page } = await abrirFicha(context, { ...GUERREIRO, historico_niveis: [fotoDe(3)] }, 'volta-9');
  await page.setViewportSize({ width: 390, height: 844 });
  const cortado = (seletor) => page.locator(seletor).evaluate((b) => b.scrollWidth > b.clientWidth);
  expect(await cortado('#btn-levelup')).toBe(false);
  expect(await cortado('#btn-historico-niveis')).toBe(false);
  await page.locator('#btn-historico-niveis').click();
  expect(await cortado('#modal-corpo')).toBe(false);
  await page.locator('[data-nivel="3"]').click();
  await expect(page.locator('#btn-voltar-nivel')).toBeVisible();
  expect(await popup(page).locator('.modal-container').evaluate((b) => b.scrollWidth > b.clientWidth)).toBe(false);
});

test('ficha em somente leitura não tem o botão', async ({ context }) => {
  const { page } = await abrirFicha(context, { ...GUERREIRO, historico_niveis: [fotoDe(3)] }, 'volta-10');
  const achados = await page.evaluate(async () => {
    const sheet = await import(new URL('./js/pages/sheet.js', location.href).href);
    const store = await import(new URL('./js/store.js', location.href).href);
    const alvo = document.getElementById('modal-corpo');
    await sheet.renderSheet(alvo, 'volta-10', { personagem: store.getPersonagem('volta-10'), somenteLeitura: true });
    const dentro = [alvo, ...[...alvo.querySelectorAll('iframe')].map((f) => f.contentDocument).filter(Boolean)];
    return dentro.reduce((n, raiz) => n + raiz.querySelectorAll('#btn-historico-niveis').length, 0);
  });
  expect(achados).toBe(0);
});

test('foto incompleta não grava a volta e avisa', async ({ context }) => {
  const foto = { nivel: 3, dados: {} };
  const { page } = await abrirFicha(context, { ...GUERREIRO, historico_niveis: [foto] }, 'volta-11');
  await page.locator('#btn-historico-niveis').click();
  await page.locator('[data-nivel="3"]').click();
  await expect(page.getByText('Não foi possível voltar de nível.')).toBeVisible();
  await expect(page.locator('#btn-voltar-nivel')).toHaveCount(0);
});

test('Artífice: sem o acervo, a volta é recusada e nenhum item é apagado', async ({ context }) => {
  await context.route('**/capitulo7/itens_magicos.json', (rota) => rota.abort());
  const { page } = await abrirFicha(context, artificeComReplicado(), 'volta-12');
  await page.locator('#btn-historico-niveis').click();
  await page.locator('[data-nivel="6"]').click();
  await expect(page.getByText('Não foi possível voltar de nível.')).toBeVisible();
  await expect(page.locator('#btn-voltar-nivel')).toHaveCount(0);
});

test('toque duplo no card abre uma confirmação só', async ({ context }) => {
  await context.route('**/capitulo7/itens_magicos.json', async (rota) => {
    await new Promise((r) => setTimeout(r, 800));
    await rota.continue();
  });
  const { page } = await abrirFicha(context, artificeComReplicado(), 'volta-13');
  await page.locator('#btn-historico-niveis').click();
  await page.evaluate(() => {
    const card = document.querySelector('[data-nivel="6"]');
    card.click();
    card.click();
  });
  await expect(page.locator('#btn-voltar-nivel')).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(page.locator('#btn-voltar-nivel')).toHaveCount(1);
});

test('foto com classes em formato errado ainda abre a lista', async ({ context }) => {
  const foto = { ...fotoDe(3), classes: 'x' };
  const { page, erros } = await abrirFicha(context, { ...GUERREIRO, historico_niveis: [foto] }, 'volta-14');
  await page.locator('#btn-historico-niveis').click();
  await expect(page.locator('[data-nivel="3"]')).toContainText('Guerreiro 3');
  expect(erros).toEqual([]);
});

test('subida recusada não deixa as magias escolhidas na ficha', async ({ context }) => {
  const mago = {
    nome: 'Lia', classe: 'Mago', nivel: 3, atributos: ATRIBUTOS_REGRAS, pv_max: 20, pv_atual: 20, schema_versao: 2,
    classes: [{ classe: 'Mago', subclasse: '', nivel: 3, ordem: 0 }],
  };
  const { page } = await abrirFicha(context, mago, 'hist-7');
  expect(await abrirModalLevelUp(page, { pularEscolhaDeClasse: false })).toBe(true);
  await page.locator('#levelup-escolha-classe input[data-classe="Clérigo"]').click();
  await expect(page.locator('#levelup-escolha-classe')).toHaveAttribute('data-classe-ctx', 'Clérigo');
  const passo = async (rotulo) => {
    await page.locator('.levelup-progress .levelup-step', { hasText: rotulo }).click();
    await assentar(page).catch(() => {});
  };
  await passo('Ordem Divina/Primal');
  await page.locator('#select-ordem-classe-nova').selectOption('Protetor');
  await passo('Seleção de Magias');
  await page.locator('#btn-lvlup-truques').click();
  for (let i = 0; i < 3; i++) await page.locator('[data-grid-check]').nth(i).click();
  await page.locator('.modal-acoes button', { hasText: 'Confirmar Seleção' }).click();
  await passo('Revisão e Confirmação');
  // Nível 20 na ficha em memória faz o motor recusar a subida.
  const emMemoria = (nivel) => page.evaluate(async (n) => {
    const { char } = await import(new URL('./js/sheet/estado.js', location.href).href);
    if (n) char.classes[0].nivel = n;
    return (char.magias_conhecidas || []).length;
  }, nivel);
  const antes = await emMemoria(20);
  await page.locator('#btn-confirmar-levelup').click();
  await expect(page.getByText('Nível máximo já alcançado', { exact: false })).toBeVisible();
  expect(await emMemoria()).toBe(antes);
});

test('falha ao reabrir a ficha não diz que a volta falhou', async ({ context }) => {
  const { page } = await fichaNoCinco(context, 'volta-15');
  await abrirConfirmacao(page, 4);
  // Falha no redesenho, depois de a ficha já ter sido gravada.
  await page.evaluate(() => { window.definirTituloHeader = () => { throw new Error('redesenho falhou'); }; });
  await page.locator('#btn-voltar-nivel').click();
  await expect(page.getByText('Voltou ao nível 4, mas a ficha não foi redesenhada. Recarregue a página.')).toBeVisible();
  await expect(page.getByText('Não foi possível voltar de nível.')).toHaveCount(0);
});
