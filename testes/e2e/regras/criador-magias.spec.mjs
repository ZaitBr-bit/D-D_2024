// ============================================================
// Criador, passo Magias: uma aba por escolha, cards que abrem o detalhe, busca
// por aba, Iniciado em Magia com confirmação de troca de lista (390 px).
// ============================================================
import { expect, test } from '@playwright/test';
import { abrirAba, irPara, marcarPrimeiros, preencherAte } from './criador-helpers.mjs';
import { abrirSite, assentar, personagemEmCriacao } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const MAGO = {
  classe: 'Mago', pericias: 2, equip: ['A', 'A'], especie: 'Anão',
  antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
};
const CLERIGO_HUMANO = {
  classe: 'Clérigo', escolhasClasse: ['Protetor'], pericias: 2, equip: ['A', 'A'],
  especie: 'Humano', periciaEspecie: ['Natureza'], versatil: 'Iniciado em Magia',
  antecedente: 'Acólito', bonus: ['Sabedoria', 'Carisma'],
};
const TAUMATURGO = { escolhasClasse: ['Taumaturgo'], versatil: 'Habilidoso', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'] };
const PALADINO = {
  classe: 'Paladino', pericias: 2, equip: ['A', 'A'], especie: 'Anão',
  antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const MAGO_HUMANO = {
  ...MAGO, especie: 'Humano', periciaEspecie: ['Medicina'], versatil: 'Iniciado em Magia',
  antecedente: 'Acólito', bonus: ['Inteligência', 'Sabedoria'],
};

const aba = (page, id) => page.locator(`#tabs-magias [data-aba="${id}"]`);
const conta = (page, id) => aba(page, id).locator('.magias-aba-conta');
const daClasse = (page, nome) => page.locator(`#magias-lista [data-magia-nome="${nome}"]`);
const preparada = (page, nome) => page.locator(`#magias-lista [data-mago-preparada="${nome}"]`);
const doTalento = (page, nome, i = 0) => page.locator(`#im-lista-magias-${i} [data-im-magia="${nome}"]`);
const subAba = (page, nome, i = 0) => page.locator(`#tabs-im-${i} [data-im-tab="${nome}"]`);
const radio = (page, grupo, valor) => page.locator(`#${grupo} input[value="${valor}"]`);
const marcarCard = (card) => card.locator('.opcao-check').click();
const busca = (page) => page.locator('#busca-magia');
const falta = (page) => page.locator('#criador-falta');
const visiveis = (page) => page.locator('#magias-painel .opcao-card:visible');
const popup = (page) => page.locator('#modal-container');

/** Abre a criação e vai ao passo Magias, sem escolher nada nele. */
async function nasMagias(context, roteiro) {
  const aberto = await abrirSite(context, '#criar');
  await preencherAte(aberto.page, roteiro, 4);
  await irPara(aberto.page, 5);
  return aberto;
}

/** Marca magias da aba de classe aberta pelo círculo. */
async function marcarDaClasse(page, qtd) {
  await marcarPrimeiros(page, '#magias-lista [data-magia-nome]', '[data-creator-check]', qtd);
}

/** Distância do topo da tela até a lista de magias, sem rolagem. */
async function topoDaLista(page) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  return page.locator('#magias-lista').evaluate((el) => el.getBoundingClientRect().top);
}

/** Clica no meio do card (fora do círculo), confere o detalhe e fecha o popup. */
async function conferirDetalhe(page, card, nome) {
  await card.locator('.opcao-nome').click();
  await expect(page.locator('#modal-titulo')).toHaveText(nome);
  await page.locator('#modal-overlay .modal-fechar').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(card).not.toHaveClass(/selecionada/);
}

test('quatro abas com contador, atributo e espaços, e a lista no topo', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO);
  await expect(page.locator('#wizard-content h3').first()).toHaveText('Magias do Mago');
  await expect(page.locator('.magias-atributo'))
    .toHaveText('Atributo de conjuração: Inteligência · 2 espaços de 1º círculo');
  await expect(page.locator('#tabs-magias [role="tab"]')).toHaveCount(4);
  for (const [id, rotulo, texto] of [['truques', 'Truques', '0 de 3'], ['grimorio', 'Grimório', '0 de 6'],
    ['preparadas', 'Preparadas', '0 de 4'], ['talento-0', 'Talento', '0 de 3']]) {
    await expect(aba(page, id)).toContainText(rotulo);
    await expect(conta(page, id)).toHaveText(texto);
  }
  await expect(aba(page, 'truques')).toHaveAttribute('aria-selected', 'true');
  const cards = await page.locator('#magias-lista .opcao-card').count();
  await expect(busca(page)).toHaveAttribute('placeholder', `Buscar entre ${cards} magias...`);
  expect(await topoDaLista(page)).toBeLessThanOrEqual(330);

  await marcarCard(daClasse(page, 'Luz'));
  await expect(conta(page, 'truques')).toHaveText('1 de 3');
  await expect(falta(page)).toContainText('2 truques,');
  await expect(aba(page, 'truques'), 'escolher não troca de aba').toHaveAttribute('aria-selected', 'true');

  await abrirAba(page, 'preparadas');
  expect(await topoDaLista(page)).toBeLessThanOrEqual(330);
  expect(erros).toEqual([]);
});

test('Preparadas vazia leva ao Grimório, e tirar do grimório tira das preparadas', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO);
  await abrirAba(page, 'preparadas');
  await expect(page.locator('#magias-lista')).toContainText('Escolha primeiro as 6 magias do grimório.');
  await expect(page.locator('#btn-ir-grimorio')).toHaveText('Ir para o grimório');
  await page.locator('#btn-ir-grimorio').click();
  await expect(aba(page, 'grimorio')).toHaveAttribute('aria-selected', 'true');
  await marcarDaClasse(page, 6);

  await abrirAba(page, 'preparadas');
  await expect(page.locator('#magias-lista [data-mago-preparada]')).toHaveCount(6);
  await marcarPrimeiros(page, '#magias-lista [data-mago-preparada]', '[data-creator-check]', 4);
  await expect(conta(page, 'preparadas')).toHaveText('4 de 4');
  const nome = await page.locator('#magias-lista [data-mago-preparada].selecionada').first()
    .getAttribute('data-mago-preparada');
  await marcarCard(page.locator('#magias-lista [data-mago-preparada]:not(.selecionada)').first());
  await expect(page.locator('.toast').last()).toHaveText('Máximo de 4 magias preparadas');

  await abrirAba(page, 'grimorio');
  await marcarCard(daClasse(page, nome));
  await expect(conta(page, 'grimorio')).toHaveText('5 de 6');
  await expect(conta(page, 'preparadas')).toHaveText('3 de 4');
  const p = await personagemEmCriacao(page);
  expect(p.magias_preparadas.map((m) => m.nome)).not.toContain(nome);
  expect(erros).toEqual([]);
});

test('em cada aba o nome abre o detalhe sem marcar, e o círculo marca', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO);
  await conferirDetalhe(page, daClasse(page, 'Luz'), 'Luz');
  await marcarCard(daClasse(page, 'Luz'));
  await expect(daClasse(page, 'Luz')).toHaveClass(/selecionada/);

  await abrirAba(page, 'grimorio');
  await conferirDetalhe(page, daClasse(page, 'Alarme'), 'Alarme');
  await marcarCard(daClasse(page, 'Alarme'));
  await expect(daClasse(page, 'Alarme')).toHaveClass(/selecionada/);

  await abrirAba(page, 'preparadas');
  await conferirDetalhe(page, preparada(page, 'Alarme'), 'Alarme');
  await marcarCard(preparada(page, 'Alarme'));
  await expect(preparada(page, 'Alarme')).toHaveClass(/selecionada/);

  await abrirAba(page, 'talento-0');
  await expect(page.locator('#im-lista-0')).toHaveText('Lista do Mago, dada pelo antecedente');
  await conferirDetalhe(page, doTalento(page, 'Amigos'), 'Amigos');
  await marcarCard(doTalento(page, 'Amigos'));
  await expect(doTalento(page, 'Amigos')).toHaveClass(/selecionada/);
  await expect(subAba(page, 'truques')).toContainText('1 de 2');
  await subAba(page, 'c1').click();
  await expect(subAba(page, 'c1')).toContainText('0 de 1');
  await conferirDetalhe(page, doTalento(page, 'Convocar Familiar'), 'Convocar Familiar');
  await marcarCard(doTalento(page, 'Convocar Familiar'));
  await expect(conta(page, 'talento-0')).toHaveText('2 de 3');

  // Card bloqueado também mostra o detalhe.
  await abrirAba(page, 'truques');
  await conferirDetalhe(page, daClasse(page, 'Amigos'), 'Amigos');

  // "Escolhidas" só aparece a partir de 1.100 px.
  const escolhidas = page.locator('#magias-escolhidas');
  await expect(escolhidas).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(escolhidas).toBeVisible();
  await expect(escolhidas.locator('section')).toHaveCount(4);
  await expect(escolhidas).toContainText('Truques 1 de 3');
  await expect(escolhidas.locator('[data-magia-info="Convocar Familiar"]')).toBeVisible();
  // Enter duas vezes no nome abre um popup só.
  await escolhidas.locator('[data-magia-info="Convocar Familiar"]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-titulo')).toHaveText('Convocar Familiar');
  // A segunda ativação responde depois da primeira, do cache.
  await page.waitForTimeout(300);
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('a busca filtra a aba aberta e é limpa na troca de aba', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO);
  const todos = await visiveis(page).count();
  await busca(page).fill('raio');
  await expect(visiveis(page)).toHaveCount(2);
  await marcarCard(daClasse(page, 'Raio de Fogo'));
  await expect(visiveis(page), 'o filtro continua depois de marcar').toHaveCount(2);
  await abrirAba(page, 'grimorio');
  await expect(busca(page)).toHaveValue('');
  await abrirAba(page, 'truques');
  await expect(visiveis(page)).toHaveCount(todos);

  await abrirAba(page, 'talento-0');
  await expect(doTalento(page, 'Luz')).toBeVisible();
  await busca(page).fill('raio');
  await expect(visiveis(page)).toHaveCount(2);
  await expect(doTalento(page, 'Luz')).toBeHidden();
  const cards = await page.locator('#im-lista-magias-0 .opcao-card').count();
  await expect(busca(page)).toHaveAttribute('placeholder', `Buscar entre ${cards} magias...`);
  expect(erros).toEqual([]);
});

test('"Falta" e a entrada no passo abrem a aba com falta', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO);
  await marcarDaClasse(page, 3);
  await falta(page).click();
  await expect(aba(page, 'grimorio')).toHaveAttribute('aria-selected', 'true');
  await expect(aba(page, 'grimorio')).toHaveClass(/criador-alvo/);

  await page.locator('#btn-prev').click();
  await assentar(page);
  await irPara(page, 5);
  await expect(aba(page, 'grimorio')).toHaveAttribute('aria-selected', 'true');

  await marcarDaClasse(page, 6);
  await abrirAba(page, 'preparadas');
  await marcarPrimeiros(page, '#magias-lista [data-mago-preparada]', '[data-creator-check]', 4);
  await abrirAba(page, 'talento-0');
  await marcarPrimeiros(page, '#im-lista-magias-0 [data-im-magia]', '[data-im-check]', 2);
  await subAba(page, 'c1').click();
  await marcarPrimeiros(page, '#im-lista-magias-0 [data-im-magia]', '[data-im-check]', 1);
  await abrirAba(page, 'truques');
  await expect(falta(page)).toHaveText('Falta: atributo do talento');
  await falta(page).click();
  await expect(aba(page, 'talento-0')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#im-atributo-0')).toHaveClass(/criador-alvo/);
  await radio(page, 'im-atributo-0', 'inteligencia').check();
  await expect(falta(page)).toHaveText('Tudo certo neste passo');
  expect(erros).toEqual([]);
});

test('duas instâncias do talento, lista fixa, já usada e confirmação ao trocar de lista', async ({ context }) => {
  const { page, erros } = await nasMagias(context, CLERIGO_HUMANO);
  await expect(aba(page, 'talento-0')).toContainText('Talento 1');
  await expect(aba(page, 'talento-1')).toContainText('Talento 2');
  await abrirAba(page, 'talento-0');
  await expect(page.locator('#im-lista-0')).toHaveText('Lista do Clérigo, dada pelo antecedente');
  await expect(page.locator('#im-lista-0 input')).toHaveCount(0);

  await abrirAba(page, 'talento-1');
  await expect(radio(page, 'im-lista-1', 'Clérigo')).toBeDisabled();
  await expect(page.locator('#im-lista-1')).toContainText('Clérigo (já usada)');
  await radio(page, 'im-lista-1', 'Druida').check();
  await expect(page.locator('#modal-overlay'), 'sem nada marcado, troca direto').toBeHidden();
  await marcarCard(doTalento(page, 'Orientação', 1));
  await subAba(page, 'c1', 1).click();
  await marcarCard(doTalento(page, 'Bom Fruto', 1));
  const antes = (await personagemEmCriacao(page)).iniciado_em_magia_instancias;

  await radio(page, 'im-lista-1', 'Mago').check();
  await expect(popup(page)).toContainText('Trocar a lista para Mago? Saem: Orientação, Bom Fruto.');
  await expect(popup(page).locator('#btn-trocar-lista')).toHaveText('Trocar');
  await expect(popup(page).locator('#btn-manter-lista')).toHaveText('Manter Druida');
  await popup(page).locator('#btn-manter-lista').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(radio(page, 'im-lista-1', 'Druida')).toBeChecked();
  expect((await personagemEmCriacao(page)).iniciado_em_magia_instancias).toEqual(antes);

  await radio(page, 'im-lista-1', 'Mago').check();
  await page.locator('#modal-overlay .modal-fechar').click();
  await expect(radio(page, 'im-lista-1', 'Druida')).toBeChecked();
  expect((await personagemEmCriacao(page)).iniciado_em_magia_instancias).toEqual(antes);

  await radio(page, 'im-lista-1', 'Mago').check();
  await popup(page).locator('#btn-trocar-lista').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(radio(page, 'im-lista-1', 'Mago')).toBeChecked();
  await expect(doTalento(page, 'Amigos', 1)).toBeVisible();
  await expect(conta(page, 'talento-1')).toHaveText('0 de 3');
  const depois = (await personagemEmCriacao(page)).iniciado_em_magia_instancias[1];
  expect([depois.lista, depois.truques, depois.magia]).toEqual(['Mago', [], '']);
  expect(erros).toEqual([]);
});

test('no talento, o sublinhado da sub-aba ativa cabe na faixa', async ({ context }) => {
  const { page, erros } = await nasMagias(context, CLERIGO_HUMANO);
  await abrirAba(page, 'talento-0');
  await subAba(page, 'c1').waitFor();
  const sobra = await page.locator('#tabs-im-0').evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(sobra, 'px cortados na faixa das sub-abas').toBeLessThanOrEqual(0);
  expect(erros).toEqual([]);
});

test('em "Escolhidas" o contador fica separado do nome do talento', async ({ context }) => {
  const { page, erros } = await nasMagias(context, CLERIGO_HUMANO);
  await page.setViewportSize({ width: 1440, height: 900 });
  const titulo = page.locator('#magias-escolhidas h5', { hasText: 'Talento 1' });
  await expect(titulo).toBeVisible();
  const vao = await titulo.evaluate((h5) => {
    const rotulo = document.createRange();
    rotulo.selectNodeContents(h5.firstChild);
    return h5.querySelector('span').getBoundingClientRect().left - rotulo.getBoundingClientRect().right;
  });
  expect(vao, 'px entre o nome e o contador').toBeGreaterThanOrEqual(12);
  expect(erros).toEqual([]);
});

test('o que foi escolhido num lado aparece "(já conhecido)" no outro', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO);
  await marcarCard(daClasse(page, 'Luz'));
  await abrirAba(page, 'talento-0');
  await expect(doTalento(page, 'Luz')).toContainText('(já conhecido)');
  await expect(doTalento(page, 'Luz')).toHaveClass(/bloqueada/);
  await marcarCard(doTalento(page, 'Amigos'));
  await abrirAba(page, 'truques');
  await expect(daClasse(page, 'Amigos')).toContainText('(já conhecido)');
  await expect(daClasse(page, 'Amigos')).toHaveClass(/bloqueada/);
  expect(erros).toEqual([]);
});

test('Paladino só tem a aba Magias', async ({ context }) => {
  const { page, erros } = await nasMagias(context, PALADINO);
  await expect(page.locator('#tabs-magias [role="tab"]')).toHaveCount(1);
  await expect(aba(page, 'magias')).toContainText('Magias');
  await expect(conta(page, 'magias')).toHaveText('0 de 2');
  await expect(page.locator('.magias-atributo'))
    .toHaveText('Atributo de conjuração: Carisma · 2 espaços de 1º círculo');
  await expect(page.locator('#magias-painel')).toContainText('Magias preparadas de 1º círculo.');
  expect(erros).toEqual([]);
});

test('cinco abas sem nome cortado nem rolagem lateral em 360 e 390 px', async ({ context }) => {
  const { page, erros } = await nasMagias(context, MAGO_HUMANO);
  await expect(page.locator('#tabs-magias [role="tab"]')).toHaveCount(5);
  for (const [width, height] of [[360, 740], [390, 844]]) {
    await page.setViewportSize({ width, height });
    for (const id of ['truques', 'preparadas', 'talento-0', 'talento-1']) {
      await abrirAba(page, id);
      const medidas = await page.evaluate(() => ({
        sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cortadas: [...document.querySelectorAll('#tabs-magias .magias-aba-rotulo, #tabs-magias .magias-aba-conta')]
          .filter((el) => el.scrollWidth > el.parentElement.clientWidth).length,
      }));
      expect(medidas, `aba ${id} em ${width} px`).toEqual({ sobra: 0, cortadas: 0 });
    }
  }
  expect(erros).toEqual([]);
});

test('lista que não carrega mostra o aviso, e o botão recarrega', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...CLERIGO_HUMANO, versatil: 'Habilidoso', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'] }, 4);
  await context.route('**/classes/magias_clerigo.json', (rota) => rota.abort());
  await irPara(page, 5);
  await expect(page.locator('#wizard-content')).toContainText('Não foi possível carregar as magias');
  await expect(page.locator('#btn-recarregar-magias')).toHaveText('Recarregar magias');
  await context.unroute('**/classes/magias_clerigo.json');
  await page.locator('#btn-recarregar-magias').click();
  await expect(aba(page, 'truques')).toBeVisible();
  await expect(daClasse(page, 'Luz')).toBeVisible();
});

test('o truque a mais da Ordem vale no contador e no bloqueio, com o mesmo total', async ({ context }) => {
  const { page, erros } = await nasMagias(context, { ...CLERIGO_HUMANO, ...TAUMATURGO });
  await expect(conta(page, 'truques')).toHaveText('0 de 4');
  await marcarDaClasse(page, 4);
  await marcarCard(page.locator('#magias-lista [data-magia-nome]:not(.selecionada)').first());
  await expect(page.locator('.toast').last()).toHaveText('Máximo de 4 truques');
  await expect(conta(page, 'truques')).toHaveText('4 de 4');

  // Rascunho sem o extra da Ordem: o bloqueio continua igual ao contador.
  await page.evaluate(async () => {
    const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
    delete wizard.personagem.extras_classe;
    wizard.personagem.magias_conhecidas = [];
  });
  await page.locator('#btn-prev').click();
  await assentar(page);
  await irPara(page, 5);
  await expect(conta(page, 'truques')).toHaveText('0 de 3');
  await marcarDaClasse(page, 3);
  await marcarCard(page.locator('#magias-lista [data-magia-nome]:not(.selecionada)').first());
  await expect(page.locator('.toast').last()).toHaveText('Máximo de 3 truques');
  await expect(conta(page, 'truques')).toHaveText('3 de 3');
  expect(erros).toEqual([]);
});

test('lista do talento que não carrega mostra o aviso, e o botão traz os cards', async ({ context }) => {
  const { page } = await nasMagias(context, CLERIGO_HUMANO);
  await abrirAba(page, 'talento-1');
  await context.route('**/classes/magias_druida.json', (rota) => rota.abort());
  await radio(page, 'im-lista-1', 'Druida').check();
  await expect(page.locator('#im-magias-area-1')).toContainText('Não foi possível carregar as magias');
  await context.unroute('**/classes/magias_druida.json');
  await page.locator('#btn-recarregar-magias').click();
  await expect(doTalento(page, 'Orientação', 1)).toBeVisible();
  await expect(page.locator('#btn-recarregar-magias')).toHaveCount(0);
});

test('sair da aba do talento com a lista carregando não mexe na aba aberta', async ({ context }) => {
  const { page, erros } = await nasMagias(context, CLERIGO_HUMANO);
  await marcarDaClasse(page, 1);
  await abrirAba(page, 'talento-1');
  let liberar;
  const porta = new Promise((resolve) => { liberar = resolve; });
  await context.route('**/classes/magias_druida.json', async (rota) => { await porta; await rota.continue(); });
  await radio(page, 'im-lista-1', 'Druida').check();
  await abrirAba(page, 'truques');
  const cards = await page.locator('#magias-lista .opcao-card').count();
  const resposta = page.waitForResponse('**/classes/magias_druida.json');
  liberar();
  await (await resposta).finished();
  await assentar(page);
  await expect(page.locator('#magias-painel .opcao-card')).toHaveCount(cards);
  await expect(page.locator('#im-lista-magias-1')).toHaveCount(0);
  await expect(busca(page)).toHaveAttribute('placeholder', `Buscar entre ${cards} magias...`);
  await expect(conta(page, 'truques')).toHaveText('1 de 3');
  await expect(conta(page, 'talento-1')).toHaveText('0 de 3');

  await abrirAba(page, 'talento-1');
  await expect(doTalento(page, 'Orientação', 1)).toBeVisible();
  expect(erros).toEqual([]);
});
